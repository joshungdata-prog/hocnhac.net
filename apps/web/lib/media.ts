import { createReadStream } from "node:fs";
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
export async function fetchUpload(rel: string, range: string | null): Promise<Response> {
  const root = process.env.MEDIA_ROOT;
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
  const url = new URL(rel.split("/").map(encodeURIComponent).join("/"), baseUrl.replace(/\/?$/, "/"));
  const upstream = await fetch(url, { headers: range ? { Range: range } : {}, redirect: "error" }).catch(() => null);
  if (!upstream || (!upstream.ok && upstream.status !== 206)) return new Response("Không tải được file.", { status: 502 });
  for (const h of ["Content-Length", "Content-Range"]) {
    const v = upstream.headers.get(h);
    if (v) headers[h] = v;
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
