import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { fetchUpload, mimeFor } from "@/lib/media";
import { currentLibraryUser, loadAsset, permContext } from "@/lib/library/access";
import { resolveObjectPath } from "@/lib/library/server";

/** Phát/tải file của tài nguyên sau khi kiểm quyền: xem trước mặc định, ?download=1 cần cờ "tải gốc". */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const download = new URL(req.url).searchParams.get("download") === "1";
  const u = await currentLibraryUser();
  const a = await loadAsset(id);
  if (!a) return new Response("Không tìm thấy.", { status: 404 });
  const pc = await permContext([a]);
  const d = pc.can(u, download ? "download" : "preview", a);
  if (!d.allowed) return new Response(d.reason, { status: u ? 403 : 401 });
  const [obj] = await getDb().select().from(schema.storageObjects).where(eq(schema.storageObjects.id, a.storageObjectId));
  if (!obj) return new Response("Thiếu file.", { status: 404 });
  const name = encodeURIComponent((a.originalName || a.title).replace(/^\d{6}-[0-9a-f]{6}-/i, ""));
  const disp = { "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${name}` };
  let res: Response;
  if (obj.provider === "legacy-hostinger") res = await fetchUpload(obj.objectKey, req.headers.get("range"));
  else {
    const file = resolveObjectPath(obj);
    const info = file ? await stat(file).catch(() => null) : null;
    if (!file || !info?.isFile()) return new Response("Thiếu file.", { status: 404 });
    res = new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, {
      headers: { "Content-Type": obj.mime || mimeFor(file), "Content-Length": String(info.size), "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
    });
  }
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(disp)) h.set(k, v);
  // SVG/HTML không bao giờ chạy như trang: tránh XSS qua file upload.
  h.set("Content-Security-Policy", "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox");
  return new Response(res.body, { status: res.status, headers: h });
}
