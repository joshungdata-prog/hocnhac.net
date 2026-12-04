import { eq, inArray } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { canOpenLibrary, currentLibraryUser, loadAsset, permContext } from "@/lib/library/access";
import { present } from "@/lib/library/list";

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
  const [obj] = await db.select().from(schema.storageObjects).where(eq(schema.storageObjects.id, a.storageObjectId));
  return Response.json({
    ...item, originalName: a.originalName, metadata: a.metadata, sha256: obj?.sha256 ?? null, commercial: a.commercial, license: a.license,
    folders, lessons: lessons.map((l) => ({ ...l, roles: links.filter((x) => x.lessonId === l.id).map((x) => x.role) })),
  });
}
