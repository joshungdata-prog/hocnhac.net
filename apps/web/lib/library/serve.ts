/** Trả nội dung một file vật lý (cũ hoặc mới) sau khi nơi gọi đã kiểm quyền. */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { fetchUpload, mimeFor } from "@/lib/media";
import { resolveObjectPath } from "./server";

export type StorageObject = typeof schema.storageObjects.$inferSelect;

export async function serveObject(obj: StorageObject, req: Request): Promise<Response> {
  if (obj.provider === "legacy-hostinger") return fetchUpload(obj.objectKey, req.headers.get("range"));
  const file = resolveObjectPath(obj);
  const info = file ? await stat(file).catch(() => null) : null;
  if (!file || !info?.isFile()) return new Response("Thiếu file.", { status: 404 });
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, {
    headers: { "Content-Type": obj.mime || mimeFor(file), "Content-Length": String(info.size), "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}

/**
 * File vật lý của bài học theo vai trò (score/beat/vocal…) từ lesson_assets.
 * Bỏ qua tài nguyên đã vào thùng rác. null khi bảng thư viện chưa có hoặc bài chưa liên kết (nơi gọi dùng đường dẫn cũ).
 */
export async function lessonObjects(lessonId: string): Promise<Map<string, StorageObject>> {
  const out = new Map<string, StorageObject>();
  try {
    const db = getDb();
    const links = await db.select().from(schema.lessonAssets).where(eq(schema.lessonAssets.lessonId, lessonId)).orderBy(asc(schema.lessonAssets.sortOrder));
    if (!links.length) return out;
    const assets = await db.select().from(schema.mediaAssets).where(and(inArray(schema.mediaAssets.id, links.map((l) => l.assetId)), isNull(schema.mediaAssets.deletedAt)));
    if (!assets.length) return out;
    // Bài được ghim vào một phiên bản cũ thì lấy file của phiên bản đó, không theo bản mới nhất.
    const pinned = links.filter((l) => l.versionId).map((l) => l.versionId!) as string[];
    const versions = pinned.length ? await db.select().from(schema.assetVersions).where(inArray(schema.assetVersions.id, pinned)) : [];
    const objIds = [...assets.map((a) => a.storageObjectId), ...versions.map((v) => v.storageObjectId)];
    const objs = await db.select().from(schema.storageObjects).where(inArray(schema.storageObjects.id, objIds));
    for (const l of links) {
      const a = assets.find((x) => x.id === l.assetId);
      if (!a) continue;
      const v = l.versionId ? versions.find((x) => x.id === l.versionId && x.assetId === a.id) : null;
      const o = objs.find((x) => x.id === (v?.storageObjectId ?? a.storageObjectId));
      if (o && !out.has(l.role)) out.set(l.role, o);
    }
  } catch {
    // Bảng thư viện chưa được tạo (chưa ai mở /thu-vien): dùng đường dẫn cũ.
  }
  return out;
}
