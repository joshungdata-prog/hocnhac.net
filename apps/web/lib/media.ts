import { createReadStream, existsSync } from "node:fs";
import os from "node:os";
import { realpath, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

const MIME: Record<string, string> = {
  ".musicxml": "application/vnd.recordare.musicxml+xml",
  ".xml": "application/xml",
  ".mxl": "application/vnd.recordare.musicxml",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mid": "audio/midi",
  ".midi": "audio/midi",
};

/**
 * Chuẩn hóa đường dẫn tương đối lưu trong bài học cũ ("uploads/..."). Trả null nếu không
 * phải file trong uploads/ (chặn ../, URL ngoài, ký tự rỗng).
 */
export function normalizeUploadPath(source: string): string | null {
  let p = String(source ?? "").trim().replace(/\\/g, "/");
  if (!p || p.includes("\0")) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(p) || p.startsWith("//")) return null;
  try {
    p = decodeURIComponent(p);
  } catch {
    return null;
  }
  p = p.replace(/^\.?\/+/, "");
  if (!p.startsWith("uploads/")) return null;
  const norm = path.posix.normalize(p);
  if (norm !== p || norm.split("/").includes("..")) return null;
  return norm;
}

export function mimeFor(file: string) {
  return MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}

/**
 * Lấy file học liệu: ưu tiên thư mục MEDIA_ROOT (chứa uploads/ của web PHP, cùng hosting),
 * nếu không có thì tải qua MEDIA_BASE_URL (ví dụ https://hocnhac.net). Chỉ gọi sau khi đã kiểm tra quyền.
 */
/**
 * Thư mục chứa uploads/ trên cùng máy: MEDIA_ROOT nếu có; nếu không, thử đường dẫn
 * mặc định của Hostinger cho tên miền trong MEDIA_BASE_URL (~/domains/<tên miền>/public_html).
 */
export function localMediaRoot(
  env: Record<string, string | undefined> = process.env,
  home = os.homedir(),
  exists: (p: string) => boolean = existsSync,
  cwd = process.cwd(),
): string | null {
  if (env.MEDIA_ROOT) return env.MEDIA_ROOT;
  let host = "";
  try {
    host = env.MEDIA_BASE_URL ? new URL(env.MEDIA_BASE_URL).hostname.replace(/^www\./, "") : "";
  } catch {
    host = "";
  }
  if (!host) return null;
  // Thư mục nhà của tài khoản hosting: os.homedir(), hoặc phần trước "/domains/" của thư mục app.
  const homes = [home, cwd.includes("/domains/") ? cwd.slice(0, cwd.indexOf("/domains/")) : ""].filter(Boolean);
  for (const h of [...new Set(homes)]) {
    for (const dir of [path.join(h, "domains", host, "public_html"), path.join(h, "domains", `www.${host}`, "public_html")]) {
      if (exists(path.join(dir, "uploads"))) return dir;
    }
  }
  return null;
}

const sameSite = (a: URL, b: URL) => a.protocol === "https:" && a.hostname.replace(/^www\./, "") === b.hostname.replace(/^www\./, "");

/** Tải từ web PHP, cho phép chuyển hướng trong cùng tên miền (hocnhac.net ↔ www.hocnhac.net). */
async function fetchRemote(url: URL, range: string | null): Promise<{ res: Response | null; detail: string }> {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    let res: Response;
    try {
      res = await fetch(current, {
        headers: { "User-Agent": "HocNhac-Webapp/1.0 (+media)", ...(range ? { Range: range } : {}) },
        redirect: "manual",
        signal: AbortSignal.timeout(20000),
      });
    } catch (err) {
      return { res: null, detail: err instanceof Error ? err.message : "lỗi mạng" };
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      const next = loc ? new URL(loc, current) : null;
      if (!next || !sameSite(next, url)) return { res: null, detail: `chuyển hướng tới ${next?.host ?? "?"}` };
      current = next;
      continue;
    }
    // Web PHP trả trang HTML (ví dụ "Bạn cần đăng nhập") thay vì file: coi là lỗi.
    if (res.ok && (res.headers.get("content-type") ?? "").includes("text/html")) {
      return { res: null, detail: "web cũ trả trang HTML, thường là yêu cầu đăng nhập" };
    }
    return { res, detail: `HTTP ${res.status}` };
  }
  return { res: null, detail: "chuyển hướng quá nhiều lần" };
}

export async function fetchUpload(rel: string, range: string | null): Promise<Response> {
  const root = localMediaRoot();
  const type = mimeFor(rel);
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };
  if (root) {
    const base = await realpath(root);
    const file = await realpath(path.join(base, rel)).catch(() => null);
    if (!file || !file.startsWith(base + path.sep)) return new Response("Không tìm thấy file.", { status: 404 });
    const info = await stat(file);
    if (!info.isFile()) return new Response("Không tìm thấy file.", { status: 404 });
    const m = range?.match(/^bytes=(\d*)-(\d*)$/);
    if (m && (m[1] || m[2])) {
      let start = m[1] ? Number(m[1]) : info.size - Number(m[2]);
      let end = m[1] && m[2] ? Number(m[2]) : info.size - 1;
      start = Math.max(0, start);
      end = Math.min(info.size - 1, end);
      if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
      const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
      return new Response(body, {
        status: 206,
        headers: { ...headers, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${info.size}` },
      });
    }
    const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
    return new Response(body, { headers: { ...headers, "Content-Length": String(info.size) } });
  }

  const baseUrl = process.env.MEDIA_BASE_URL;
  if (!baseUrl) return new Response("Chưa cấu hình MEDIA_ROOT hoặc MEDIA_BASE_URL.", { status: 503 });
  // Ghi chú cho người quản trị: không thấy thư mục uploads trên cùng hosting nên mới tải qua mạng.
  const why = "không thấy thư mục uploads trên cùng hosting; ";
  const url = new URL(rel.split("/").map(encodeURIComponent).join("/"), baseUrl.replace(/\/?$/, "/"));
  const { res: upstream, detail } = await fetchRemote(url, range);
  if (!upstream || (!upstream.ok && upstream.status !== 206)) {
    console.error("[media] Không tải được", url.pathname, detail);
    return new Response(`Không tải được file từ ${url.host} (${why}${detail}).`, { status: 502 });
  }
  for (const h of ["Content-Length", "Content-Range"]) {
    const v = upstream.headers.get(h);
    if (v) headers[h] = v;
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
