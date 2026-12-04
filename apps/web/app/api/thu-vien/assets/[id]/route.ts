import { and, eq, inArray } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { canOpenLibrary, currentLibraryUser, loadAsset, permContext } from "@/lib/library/access";
import { present } from "@/lib/library/list";
import { isFavorite, purgeAsset, touchRecent, trashAsset, updateAsset, type AssetPatch } from "@/lib/library/ops";
import { jsonBody, libRoute } from "@/lib/library/http";
import { assetWorkInfo } from "@/lib/library/works";
import { assetTags } from "@/lib/library/taxonomy";

/** Chi tiết tài nguyên: metadata, thư mục chứa, bài học đang dùng, quyền của người xem. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const u = await currentLibraryUser();
  if (!canOpenLibrary(u)) return Response.json({ error: "Không có quyền." }, { status: 403 });
  const a = await loadAsset(id);
  if (!a) return Response.json({ error: "Không tìm thấy." }, { status: 404 });
  const pc = await permContext([a]);
  if (!pc.can(u, a.deletedAt ? "restore" : "view", a).allowed) return Response.json({ error: "Không tìm thấy." }, { status: 404 });
  const db = getDb();
  const [item] = await present([a], u, pc);
  const links = await db.select().from(schema.lessonAssets).where(eq(schema.lessonAssets.assetId, id));
  const lessons = links.length ? await db.select({ id: schema.lessons.id, title: schema.lessons.title }).from(schema.lessons).where(inArray(schema.lessons.id, links.map((l) => l.lessonId))) : [];
  const fi = await db.select().from(schema.folderItems).where(eq(schema.folderItems.assetId, id));
  const folders = fi.length ? await db.select({ id: schema.libraryFolders.id, name: schema.libraryFolders.name }).from(schema.libraryFolders).where(inArray(schema.libraryFolders.id, fi.map((f) => f.folderId))) : [];
  const [parts, cats, fav] = await Promise.all([
    db.select().from(schema.assetParts).where(eq(schema.assetParts.assetId, id)),
    db.select({ id: schema.entityCategories.categoryId }).from(schema.entityCategories).where(and(eq(schema.entityCategories.entityType, "asset"), eq(schema.entityCategories.entityId, id))),
    isFavorite(u.id, id),
  ]);
  const workInfo = a.deletedAt ? null : await assetWorkInfo(u, a);
  const tags = await assetTags(id);
  if (!a.deletedAt) await touchRecent(u.id, id).catch(() => undefined);
  const [obj] = await db.select().from(schema.storageObjects).where(eq(schema.storageObjects.id, a.storageObjectId));
  return Response.json({
    ...item, originalName: a.originalName, metadata: a.metadata, sha256: obj?.sha256 ?? null, commercial: a.commercial, license: a.license,
    folders, favorite: fav, categoryIds: cats.map((c) => c.id), parts: parts.sort((x, y) => x.partIndex - y.partIndex).map((p) => ({ name: p.name, instrument: p.instrument, staves: p.staves })),
    workInfo, tags,
    canShare: item.mine || u.role === "admin",
    lessons: lessons.map((l) => ({ ...l, roles: links.filter((x) => x.lessonId === l.id).map((x) => x.role) })),
  });
}

type Ctx = { params: Promise<{ id: string }> };

/** Sửa thông tin: { title?, visibility?, addFolderId?, removeFolderId?, categoryIds?, reviewed?, commercial?, license? } */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute(async (u) => updateAsset(u, id, await jsonBody<AssetPatch>(req)));
}

/** Bỏ vào thùng rác (?force=1 khi đang dùng trong bài học), hoặc ?purge=1 xóa vĩnh viễn (Admin 1, từ thùng rác). */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const p = new URL(req.url).searchParams;
  return libRoute((u) => (p.get("purge") === "1" ? purgeAsset(u, id) : trashAsset(u, id, p.get("force") === "1")));
}
