/**
 * Phiên bản file của một tài nguyên (đặc tả mục V và XVIII).
 * Tải phiên bản mới thì tài nguyên trỏ sang file mới, nhưng KHÔNG tự đổi toàn bộ bài học:
 * bài nào không được chọn cập nhật thì được ghim vào phiên bản cũ (lesson_assets.version_id).
 */
import { and, desc, eq, inArray, isNull, max } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { audit, loadAsset, permContext } from "./access";
import { LibError, newId, nowStr } from "./ops";
import type { PermUser } from "./permissions";
import { readScoreMeta } from "./works";

const V = schema.assetVersions;
const LA = schema.lessonAssets;

async function assetFor(u: PermUser, id: string, action: "view" | "createVersion") {
  const a = await loadAsset(id);
  if (!a || a.deletedAt) throw new LibError(404, "Không tìm thấy tài nguyên.");
  const pc = await permContext([a]);
  if (!pc.can(u, action, a).allowed) throw new LibError(action === "view" ? 404 : 403, action === "view" ? "Không tìm thấy tài nguyên." : "Bạn không được tạo phiên bản mới cho tài nguyên này.");
  return a;
}

/** File cũ (dựng từ dữ liệu cũ) chưa có dòng phiên bản: tạo "phiên bản 1" cho file hiện tại. */
async function ensureFirstVersion(assetId: string, storageObjectId: string, createdBy: string | null) {
  const db = getDb();
  const rows = await db.select().from(V).where(eq(V.assetId, assetId));
  if (rows.length) return rows;
  const row = { id: newId("ver"), assetId, storageObjectId, versionNo: 1, note: "Bản ban đầu", createdBy, createdAt: nowStr() };
  await db.insert(V).values(row);
  return [row];
}

export async function listVersions(u: PermUser, assetId: string) {
  const a = await assetFor(u, assetId, "view");
  const db = getDb();
  const versions = await ensureFirstVersion(a.id, a.storageObjectId, a.ownerId);
  const objs = await db.select().from(schema.storageObjects).where(inArray(schema.storageObjects.id, versions.map((v) => v.storageObjectId)));
  const links = await db.select().from(LA).where(eq(LA.assetId, assetId));
  const lessons = links.length ? await db.select({ id: schema.lessons.id, title: schema.lessons.title }).from(schema.lessons).where(inArray(schema.lessons.id, [...new Set(links.map((l) => l.lessonId))])) : [];
  const current = versions.find((v) => v.storageObjectId === a.storageObjectId) ?? versions.sort((x, y) => y.versionNo - x.versionNo)[0];
  return {
    current: current?.id ?? null,
    versions: versions.sort((x, y) => y.versionNo - x.versionNo).map((v) => {
      const o = objs.find((x) => x.id === v.storageObjectId);
      return { id: v.id, versionNo: v.versionNo, note: v.note, createdAt: v.createdAt, size: o?.size ?? null, ext: o?.ext ?? null, pinnedLessons: links.filter((l) => l.versionId === v.id).length };
    }),
    lessons: lessons.map((l) => ({ id: l.id, title: l.title, pinnedVersionId: links.find((x) => x.lessonId === l.id && x.versionId)?.versionId ?? null })),
  };
}

/**
 * Đặt file mới (đã tải lên, đã có storage object) làm phiên bản mới của tài nguyên.
 * updateLessons: "all" = mọi bài theo bản mới; "none" = mọi bài giữ bản cũ; mảng ID = chỉ các bài đó theo bản mới.
 */
export async function addVersion(u: PermUser, assetId: string, storageObjectId: string, opts: { note?: string | null; updateLessons: "all" | "none" | string[] }) {
  const a = await assetFor(u, assetId, "createVersion");
  const db = getDb();
  const versions = await ensureFirstVersion(a.id, a.storageObjectId, a.ownerId);
  if (versions.some((v) => v.storageObjectId === storageObjectId) && a.storageObjectId === storageObjectId) throw new LibError(409, "File này giống hệt phiên bản hiện tại.");
  const prev = versions.find((v) => v.storageObjectId === a.storageObjectId) ?? versions.sort((x, y) => y.versionNo - x.versionNo)[0];
  const [{ n }] = await db.select({ n: max(V.versionNo) }).from(V).where(eq(V.assetId, assetId));
  const row = { id: newId("ver"), assetId, storageObjectId, versionNo: Number(n ?? 0) + 1, note: opts.note ? String(opts.note).slice(0, 255) : null, createdBy: u.id, createdAt: nowStr() };
  // Bài học đang theo bản mới nhất (version_id null) mà không được chọn cập nhật: ghim vào bản trước.
  const links = await db.select().from(LA).where(and(eq(LA.assetId, assetId), isNull(LA.versionId)));
  const keep = opts.updateLessons === "all" ? [] : links.filter((l) => opts.updateLessons === "none" || !(opts.updateLessons as string[]).includes(l.lessonId));
  await db.transaction(async (tx) => {
    await tx.insert(V).values(row);
    for (const l of keep) await tx.update(LA).set({ versionId: prev.id }).where(and(eq(LA.lessonId, l.lessonId), eq(LA.role, l.role), eq(LA.assetId, assetId)));
    // Bài được chọn cập nhật mà đang ghim bản cũ: bỏ ghim để theo bản mới.
    if (Array.isArray(opts.updateLessons) && opts.updateLessons.length) {
      await tx.update(LA).set({ versionId: null }).where(and(eq(LA.assetId, assetId), inArray(LA.lessonId, opts.updateLessons)));
    }
    if (opts.updateLessons === "all") await tx.update(LA).set({ versionId: null }).where(eq(LA.assetId, assetId));
    await tx.update(schema.mediaAssets).set({ storageObjectId, updatedAt: nowStr() }).where(eq(schema.mediaAssets.id, assetId));
  });
  await audit(u.id, "asset.version", "asset", assetId, { storageObjectId: a.storageObjectId, versionId: prev.id }, { storageObjectId, versionId: row.id, pinnedLessons: keep.length });
  return { versionId: row.id, versionNo: row.versionNo, pinnedLessons: keep.length };
}

/** Quay về một phiên bản cũ: tài nguyên trỏ lại file đó (bài đang ghim giữ nguyên). */
export async function restoreVersion(u: PermUser, assetId: string, versionId: string) {
  const a = await assetFor(u, assetId, "createVersion");
  const [v] = await getDb().select().from(V).where(and(eq(V.id, versionId), eq(V.assetId, assetId)));
  if (!v) throw new LibError(404, "Không tìm thấy phiên bản.");
  await getDb().update(schema.mediaAssets).set({ storageObjectId: v.storageObjectId, updatedAt: nowStr() }).where(eq(schema.mediaAssets.id, assetId));
  // Thông tin bản nhạc (bè, giọng…) đọc lại theo file vừa chọn.
  await getDb().delete(schema.assetParts).where(eq(schema.assetParts.assetId, assetId));
  await readScoreMeta({ ...a, storageObjectId: v.storageObjectId });
  await audit(u.id, "asset.version_restore", "asset", assetId, { storageObjectId: a.storageObjectId }, { versionId });
  return { ok: true };
}

/** Ghim/bỏ ghim một bài học vào phiên bản (versionId null = theo bản mới nhất). */
export async function pinLesson(u: PermUser, assetId: string, lessonId: string, versionId: string | null) {
  await assetFor(u, assetId, "createVersion");
  const db = getDb();
  if (versionId) {
    const [v] = await db.select().from(V).where(and(eq(V.id, versionId), eq(V.assetId, assetId)));
    if (!v) throw new LibError(404, "Không tìm thấy phiên bản.");
  }
  await db.update(LA).set({ versionId }).where(and(eq(LA.assetId, assetId), eq(LA.lessonId, lessonId)));
  await audit(u.id, "lesson.pin_version", "lesson", lessonId, null, { assetId, versionId });
  return { ok: true };
}

export async function latestVersions(assetIds: string[]) {
  if (!assetIds.length) return [];
  return getDb().select().from(V).where(inArray(V.assetId, assetIds)).orderBy(desc(V.versionNo));
}
