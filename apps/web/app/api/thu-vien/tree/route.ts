import { and, eq, isNull, sql } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { canOpenLibrary, currentLibraryUser } from "@/lib/library/access";
import { librarySynced, syncLegacyLibrary } from "@/lib/library/server";

/** Cột điều hướng: thư viện, thư mục, danh mục (chỉ những gì người dùng được thấy). */
export async function GET() {
  const u = await currentLibraryUser();
  if (!canOpenLibrary(u)) return Response.json({ error: "Không có quyền." }, { status: 403 });
  let synced = await librarySynced();
  // Lần đầu Admin 1 mở thư viện: tự dựng từ dữ liệu cũ (chỉ thêm bản ghi mới, chạy lại an toàn).
  if (!synced && u.role === "admin") {
    try {
      await syncLegacyLibrary();
      synced = true;
    } catch (e) {
      console.error("[thu-vien] Dựng thư viện lỗi:", e instanceof Error ? e.message : e);
    }
  }
  const db = getDb();
  const isAdmin = u.role === "admin";
  const libs = await db.select().from(schema.libraries);
  const owners = await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users);
  const ownerName = new Map(owners.map((o) => [o.id, o.name]));
  const visibleLibs = libs.filter((l) => isAdmin || l.kind === "common" || l.ownerId === u.id);
  const folders = await db.select().from(schema.libraryFolders).where(isNull(schema.libraryFolders.deletedAt));
  const cats = await db.select().from(schema.categories).where(eq(schema.categories.hidden, false));
  const own = isAdmin ? sql`1=1` : eq(schema.mediaAssets.ownerId, u.id);
  const [[review], [trash]] = await Promise.all([
    db.select({ n: sql<number>`count(*)` }).from(schema.mediaAssets).where(and(own, isNull(schema.mediaAssets.deletedAt), sql`${schema.mediaAssets.needsReview} is not null`)),
    db.select({ n: sql<number>`count(*)` }).from(schema.mediaAssets).where(and(own, sql`${schema.mediaAssets.deletedAt} is not null`)),
  ]);
  return Response.json({
    synced,
    user: { id: u.id, role: u.role },
    libraries: visibleLibs
      .map((l) => ({ id: l.id, kind: l.kind, name: l.name, ownerId: l.ownerId, ownerName: l.ownerId ? ownerName.get(l.ownerId) ?? null : null, mine: l.ownerId === u.id }))
      .sort((a, b) => Number(b.kind === "common") - Number(a.kind === "common") || Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name, "vi")),
    folders: folders
      .filter((f) => visibleLibs.some((l) => l.id === f.libraryId))
      .map((f) => ({ id: f.id, libraryId: f.libraryId, parentId: f.parentId, name: f.name, sortOrder: f.sortOrder })),
    categories: cats.map((c) => ({ id: c.id, parentId: c.parentId, name: c.name, sortOrder: c.sortOrder })),
    counts: { review: Number(review?.n ?? 0), trash: Number(trash?.n ?? 0) },
  });
}
