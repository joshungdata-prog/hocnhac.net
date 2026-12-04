/**
 * Thao tác ghi của Media Library: thư mục, sửa thông tin, thùng rác, chia sẻ, yêu thích.
 * Mọi hàm kiểm quyền trước khi ghi và ghi nhật ký (audit_logs). Không hàm nào xóa file cũ (legacy).
 */
import { randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { audit, loadAsset, permContext, type AssetRow } from "./access";
import { canGrant, decide, FLAGS, type PermResource, type PermShare, type PermUser } from "./permissions";
import { stableId } from "./legacy-plan";
import { ensureLibrarySchema, resolveObjectPath } from "./server";
import { normalizeSearch } from "./text";

export class LibError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}
export const nowStr = () => new Date().toISOString().slice(0, 19).replace("T", " ");
export const newId = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
const isAdmin = (u: PermUser) => u.active && u.role === "admin";

/** Thư viện cá nhân của người dùng (tạo nếu chưa có; cùng ID với lúc dựng từ dữ liệu cũ). */
export async function personalLibrary(u: PermUser): Promise<string> {
  await ensureLibrarySchema();
  const db = getDb();
  const [lib] = await db.select().from(schema.libraries).where(and(eq(schema.libraries.kind, "personal"), eq(schema.libraries.ownerId, u.id)));
  if (lib) return lib.id;
  const [usr] = await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, u.id));
  const id = stableId("lib", `personal:${u.id}`);
  await db.insert(schema.libraries).ignore().values({ id, kind: "personal", ownerId: u.id, name: `Thư viện của ${usr?.name || u.id}`, createdAt: nowStr() });
  return id;
}

/* ---------- Thư mục ---------- */

type FolderRow = typeof schema.libraryFolders.$inferSelect;

async function loadFolder(id: string): Promise<FolderRow> {
  const [f] = await getDb().select().from(schema.libraryFolders).where(eq(schema.libraryFolders.id, id));
  if (!f) throw new LibError(404, "Không tìm thấy thư mục.");
  return f;
}

/** Chủ thư viện/thư mục và Admin 1 quản lý thư mục; người khác cần cờ "quản lý thư mục con" trên thư mục đó. */
async function canManageFolder(u: PermUser, libraryId: string, folderId: string | null): Promise<boolean> {
  if (isAdmin(u)) return true;
  const db = getDb();
  const [lib] = await db.select().from(schema.libraries).where(eq(schema.libraries.id, libraryId));
  if (!lib) return false;
  if (lib.ownerId === u.id) return true;
  if (!folderId) return false;
  const all = await db.select({ id: schema.libraryFolders.id, parentId: schema.libraryFolders.parentId, ownerId: schema.libraryFolders.ownerId }).from(schema.libraryFolders).where(eq(schema.libraryFolders.libraryId, libraryId));
  const byId = new Map(all.map((f) => [f.id, f]));
  const chain: string[] = [];
  for (let cur: string | null | undefined = folderId; cur && !chain.includes(cur) && chain.length < 32; cur = byId.get(cur)?.parentId) chain.push(cur);
  if (chain.some((id) => byId.get(id)?.ownerId === u.id)) return true;
  const shares = await getDb().select().from(schema.resourceShares).where(and(isNull(schema.resourceShares.revokedAt), eq(schema.resourceShares.resourceType, "folder"), inArray(schema.resourceShares.resourceId, chain)));
  const r: PermResource = { id: "", ownerId: null, libraryId, folderChains: [chain], visibility: "private", status: "approved", deleted: false };
  return decide(u, "manageSubfolders", r, shares.map(toPermShare)).allowed;
}

export async function createFolder(u: PermUser, input: { name: string; parentId?: string | null; libraryId?: string | null }) {
  const name = cleanName(input.name);
  let libraryId = input.libraryId || null;
  const parentId = input.parentId || null;
  if (parentId) {
    const p = await loadFolder(parentId);
    if (p.deletedAt) throw new LibError(400, "Thư mục cha đang ở thùng rác.");
    libraryId = p.libraryId;
  }
  libraryId ??= await personalLibrary(u);
  if (!(await canManageFolder(u, libraryId, parentId))) throw new LibError(403, "Bạn không được tạo thư mục ở đây.");
  const row = { id: newId("fld"), libraryId, parentId, name, sortOrder: 0, ownerId: u.id, legacyFolderId: null, createdAt: nowStr() };
  await getDb().insert(schema.libraryFolders).values(row);
  await audit(u.id, "folder.create", "folder", row.id, null, row);
  return row;
}

export async function updateFolder(u: PermUser, id: string, input: { name?: string; parentId?: string | null }) {
  const f = await loadFolder(id);
  if (!(await canManageFolder(u, f.libraryId, f.id))) throw new LibError(403, "Bạn không được sửa thư mục này.");
  const set: Partial<FolderRow> = {};
  if (input.name !== undefined) set.name = cleanName(input.name);
  if (input.parentId !== undefined) {
    const parentId = input.parentId || null;
    if (parentId) {
      const p = await loadFolder(parentId);
      if (p.libraryId !== f.libraryId) throw new LibError(400, "Chỉ chuyển thư mục trong cùng một thư viện.");
      if (!(await canManageFolder(u, p.libraryId, p.id))) throw new LibError(403, "Bạn không được chuyển vào thư mục đó.");
      // Không cho chuyển vào chính nó hoặc thư mục con của nó.
      const all = await getDb().select({ id: schema.libraryFolders.id, parentId: schema.libraryFolders.parentId }).from(schema.libraryFolders).where(eq(schema.libraryFolders.libraryId, f.libraryId));
      const parent = new Map(all.map((x) => [x.id, x.parentId]));
      for (let cur: string | null | undefined = parentId, n = 0; cur && n < 64; cur = parent.get(cur), n++) if (cur === f.id) throw new LibError(400, "Không chuyển thư mục vào chính nó.");
    }
    set.parentId = parentId;
  }
  if (!Object.keys(set).length) return f;
  await getDb().update(schema.libraryFolders).set(set).where(eq(schema.libraryFolders.id, id));
  await audit(u.id, "folder.update", "folder", id, { name: f.name, parentId: f.parentId }, set);
  return { ...f, ...set };
}

/** Bỏ thư mục vào thùng rác (cả thư mục con). Tài nguyên bên trong KHÔNG bị xóa, vẫn ở thư viện. */
export async function trashFolder(u: PermUser, id: string) {
  const f = await loadFolder(id);
  if (!(await canManageFolder(u, f.libraryId, f.id))) throw new LibError(403, "Bạn không được xóa thư mục này.");
  const ids = await descendants(f);
  await getDb().update(schema.libraryFolders).set({ deletedAt: nowStr() }).where(and(inArray(schema.libraryFolders.id, ids), isNull(schema.libraryFolders.deletedAt)));
  await audit(u.id, "folder.trash", "folder", id, null, { folders: ids.length });
  return { folders: ids.length };
}

export async function restoreFolder(u: PermUser, id: string) {
  const f = await loadFolder(id);
  if (!(await canManageFolder(u, f.libraryId, f.id))) throw new LibError(403, "Bạn không được khôi phục thư mục này.");
  const ids = await descendants(f);
  await getDb().update(schema.libraryFolders).set({ deletedAt: null }).where(inArray(schema.libraryFolders.id, ids));
  await audit(u.id, "folder.restore", "folder", id);
  return { folders: ids.length };
}

async function descendants(f: FolderRow) {
  const all = await getDb().select({ id: schema.libraryFolders.id, parentId: schema.libraryFolders.parentId }).from(schema.libraryFolders).where(eq(schema.libraryFolders.libraryId, f.libraryId));
  const out = [f.id];
  for (let i = 0; i < out.length && out.length < 5000; i++) for (const x of all) if (x.parentId === out[i] && !out.includes(x.id)) out.push(x.id);
  return out;
}

const cleanName = (s: unknown) => {
  const n = String(s ?? "").replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!n) throw new LibError(400, "Tên không được để trống.");
  return n;
};

/* ---------- Tài nguyên ---------- */

async function assetWithCtx(id: string) {
  const a = await loadAsset(id);
  if (!a) throw new LibError(404, "Không tìm thấy tài nguyên.");
  return { a, pc: await permContext([a]) };
}

export interface AssetPatch { title?: string; visibility?: "private" | "public"; addFolderId?: string; removeFolderId?: string; categoryIds?: string[]; reviewed?: boolean; commercial?: string; license?: string | null }

export async function updateAsset(u: PermUser, id: string, p: AssetPatch) {
  const { a, pc } = await assetWithCtx(id);
  if (!pc.can(u, "editMeta", a).allowed) throw new LibError(403, "Bạn không được sửa tài nguyên này.");
  const db = getDb();
  const set: Partial<AssetRow> = {};
  if (p.title !== undefined) {
    set.title = cleanName(p.title);
    set.searchText = normalizeSearch(`${set.title} ${a.originalName ?? ""}`);
  }
  if (p.visibility !== undefined && p.visibility !== a.visibility) {
    // Công khai ra ngoài là quyết định của Admin 1 (đặc tả: không tự công khai tài nguyên giáo viên).
    if (!isAdmin(u)) throw new LibError(403, "Chỉ Admin 1 được công khai tài nguyên.");
    set.visibility = p.visibility === "public" ? "public" : "private";
  }
  if (p.commercial !== undefined) set.commercial = ["free", "paid", "internal"].includes(p.commercial) ? p.commercial : "free";
  if (p.license !== undefined) set.license = p.license ? String(p.license).slice(0, 2000) : null;
  if (p.reviewed) set.needsReview = null;
  if (p.addFolderId) {
    const f = await loadFolder(p.addFolderId);
    if (f.deletedAt) throw new LibError(400, "Thư mục đang ở thùng rác.");
    if (!(await canManageFolder(u, f.libraryId, f.id))) throw new LibError(403, "Bạn không được thêm vào thư mục đó.");
    await db.insert(schema.folderItems).ignore().values({ folderId: f.id, assetId: id, sortOrder: 0 });
    if (a.needsReview === "unclassified") set.needsReview = null;
  }
  if (p.removeFolderId) {
    const f = await loadFolder(p.removeFolderId);
    if (!(await canManageFolder(u, f.libraryId, f.id))) throw new LibError(403, "Bạn không được bỏ khỏi thư mục đó.");
    await db.delete(schema.folderItems).where(and(eq(schema.folderItems.folderId, f.id), eq(schema.folderItems.assetId, id)));
  }
  if (p.categoryIds) {
    const ids = [...new Set(p.categoryIds.map(String))].slice(0, 50);
    const known = ids.length ? (await db.select({ id: schema.categories.id }).from(schema.categories).where(inArray(schema.categories.id, ids))).map((c) => c.id) : [];
    await db.delete(schema.entityCategories).where(and(eq(schema.entityCategories.entityType, "asset"), eq(schema.entityCategories.entityId, id)));
    if (known.length) await db.insert(schema.entityCategories).ignore().values(known.map((categoryId) => ({ entityType: "asset", entityId: id, categoryId })));
  }
  if (Object.keys(set).length) await db.update(schema.mediaAssets).set({ ...set, updatedAt: nowStr() }).where(eq(schema.mediaAssets.id, id));
  await audit(u.id, "asset.update", "asset", id, { title: a.title, visibility: a.visibility }, p);
  return { ok: true };
}

/** Bỏ vào thùng rác (xóa mềm). Đang dùng trong bài học thì phải xác nhận (force). */
export async function trashAsset(u: PermUser, id: string, force = false) {
  const { a, pc } = await assetWithCtx(id);
  const d = pc.can(u, "delete", a);
  if (!d.allowed) throw new LibError(403, d.reason);
  const used = await lessonUse(id);
  if (used > 0 && !force) throw new LibError(409, `Tài nguyên đang dùng trong ${used} bài học.`, { lessons: used });
  await getDb().update(schema.mediaAssets).set({ deletedAt: nowStr(), deletedBy: u.id }).where(eq(schema.mediaAssets.id, id));
  await audit(u.id, "asset.trash", "asset", id, null, { lessons: used });
  return { ok: true, lessons: used };
}

export async function restoreAsset(u: PermUser, id: string) {
  const { a, pc } = await assetWithCtx(id);
  const d = pc.can(u, "restore", a);
  if (!d.allowed) throw new LibError(403, d.reason);
  await getDb().update(schema.mediaAssets).set({ deletedAt: null, deletedBy: null }).where(eq(schema.mediaAssets.id, id));
  await audit(u.id, "asset.restore", "asset", id);
  return { ok: true };
}

/**
 * Xóa vĩnh viễn (chỉ Admin 1, chỉ từ thùng rác, không còn bài học nào dùng).
 * File vật lý chỉ bị xóa khi là file mới (local) và không tài nguyên/phiên bản nào khác dùng. File cũ không bao giờ bị xóa ở đây.
 */
export async function purgeAsset(u: PermUser, id: string) {
  const { a, pc } = await assetWithCtx(id);
  const d = pc.can(u, "purge", a);
  if (!d.allowed) throw new LibError(403, d.reason);
  if (!a.deletedAt) throw new LibError(400, "Chỉ xóa vĩnh viễn tài nguyên đã ở thùng rác.");
  if ((await lessonUse(id)) > 0) throw new LibError(409, "Tài nguyên vẫn đang dùng trong bài học.");
  const db = getDb();
  const objIds = [a.storageObjectId, ...(await db.select({ o: schema.assetVersions.storageObjectId }).from(schema.assetVersions).where(eq(schema.assetVersions.assetId, id))).map((x) => x.o)];
  await db.transaction(async (tx) => {
    await tx.delete(schema.folderItems).where(eq(schema.folderItems.assetId, id));
    await tx.delete(schema.assetParts).where(eq(schema.assetParts.assetId, id));
    await tx.delete(schema.assetVersions).where(eq(schema.assetVersions.assetId, id));
    await tx.delete(schema.assetFavorites).where(eq(schema.assetFavorites.assetId, id));
    await tx.delete(schema.recentAssets).where(eq(schema.recentAssets.assetId, id));
    await tx.delete(schema.entityCategories).where(and(eq(schema.entityCategories.entityType, "asset"), eq(schema.entityCategories.entityId, id)));
    await tx.update(schema.resourceShares).set({ revokedAt: nowStr() }).where(and(eq(schema.resourceShares.resourceType, "asset"), eq(schema.resourceShares.resourceId, id)));
    await tx.delete(schema.mediaAssets).where(eq(schema.mediaAssets.id, id));
  });
  let filesRemoved = 0;
  for (const oid of [...new Set(objIds)]) {
    const [stillA] = await db.select({ n: sql<number>`count(*)` }).from(schema.mediaAssets).where(eq(schema.mediaAssets.storageObjectId, oid));
    const [stillV] = await db.select({ n: sql<number>`count(*)` }).from(schema.assetVersions).where(eq(schema.assetVersions.storageObjectId, oid));
    if (Number(stillA?.n) || Number(stillV?.n)) continue;
    const [o] = await db.select().from(schema.storageObjects).where(eq(schema.storageObjects.id, oid));
    if (!o || o.provider !== "local") continue;
    const file = resolveObjectPath(o);
    if (file) await unlink(file).catch(() => undefined);
    await db.delete(schema.storageObjects).where(eq(schema.storageObjects.id, oid));
    filesRemoved++;
  }
  await audit(u.id, "asset.purge", "asset", id, { title: a.title, storageObjectId: a.storageObjectId }, { filesRemoved });
  return { ok: true, filesRemoved };
}

async function lessonUse(assetId: string) {
  const [r] = await getDb().select({ n: sql<number>`count(distinct ${schema.lessonAssets.lessonId})` }).from(schema.lessonAssets).where(eq(schema.lessonAssets.assetId, assetId));
  return Number(r?.n ?? 0);
}

/* ---------- Yêu thích, gần đây ---------- */

export async function setFavorite(u: PermUser, id: string, on: boolean) {
  const { a, pc } = await assetWithCtx(id);
  if (!pc.can(u, "view", a).allowed) throw new LibError(404, "Không tìm thấy tài nguyên.");
  const db = getDb();
  if (on) await db.insert(schema.assetFavorites).ignore().values({ userId: u.id, assetId: id, createdAt: nowStr() });
  else await db.delete(schema.assetFavorites).where(and(eq(schema.assetFavorites.userId, u.id), eq(schema.assetFavorites.assetId, id)));
  return { favorite: on };
}

export async function isFavorite(uid: string, id: string) {
  const r = await getDb().select().from(schema.assetFavorites).where(and(eq(schema.assetFavorites.userId, uid), eq(schema.assetFavorites.assetId, id)));
  return r.length > 0;
}

export async function touchRecent(uid: string, id: string) {
  await getDb().insert(schema.recentAssets).values({ userId: uid, assetId: id, usedAt: nowStr() }).onDuplicateKeyUpdate({ set: { usedAt: nowStr() } });
}

/* ---------- Chia sẻ ---------- */

export type ShareTarget = { type: "asset" | "folder" | "library" | "collection"; id: string };
const toPermShare = (r: typeof schema.resourceShares.$inferSelect): PermShare => ({
  resourceType: r.resourceType as PermShare["resourceType"], resourceId: r.resourceId, granteeType: r.granteeType as PermShare["granteeType"], granteeId: r.granteeId, flags: r.flags, deny: !!r.deny,
});

/** Người được quản lý chia sẻ của một đối tượng. Tài nguyên: chủ/Admin, hoặc có cờ "chia sẻ tiếp". Thư mục/thư viện: chủ/Admin. */
async function shareGate(u: PermUser, t: ShareTarget, flags: number) {
  if (isAdmin(u)) return;
  const db = getDb();
  if (t.type === "asset") {
    const { a, pc } = await assetWithCtx(t.id);
    if (!canGrant(u, pc.resource(a), pc.shares, flags)) throw new LibError(403, "Bạn không thể chia sẻ quyền mình không có.");
    return;
  }
  if (t.type === "collection") {
    const [c] = await db.select().from(schema.collections).where(eq(schema.collections.id, t.id));
    if (!c || c.ownerId !== u.id) throw new LibError(403, "Chỉ chủ bộ sách chia sẻ được.");
    return;
  }
  if (t.type === "library") {
    const [lib] = await db.select().from(schema.libraries).where(eq(schema.libraries.id, t.id));
    if (lib?.ownerId !== u.id) throw new LibError(403, "Chỉ chủ thư viện chia sẻ được.");
    return;
  }
  const f = await loadFolder(t.id);
  const [lib] = await db.select().from(schema.libraries).where(eq(schema.libraries.id, f.libraryId));
  if (f.ownerId !== u.id && lib?.ownerId !== u.id) throw new LibError(403, "Chỉ chủ thư mục chia sẻ được.");
}

export async function listShares(u: PermUser, t: ShareTarget) {
  await shareGate(u, t, 0);
  const db = getDb();
  const rows = await db.select().from(schema.resourceShares).where(and(eq(schema.resourceShares.resourceType, t.type), eq(schema.resourceShares.resourceId, t.id), isNull(schema.resourceShares.revokedAt)));
  const userIds = rows.filter((r) => r.granteeType === "user" && r.granteeId).map((r) => r.granteeId!) as string[];
  const groupIds = rows.filter((r) => r.granteeType === "group" && r.granteeId).map((r) => r.granteeId!) as string[];
  const [users, groups] = await Promise.all([
    userIds.length ? db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(inArray(schema.users.id, userIds)) : [],
    groupIds.length ? db.select().from(schema.teacherGroups).where(inArray(schema.teacherGroups.id, groupIds)) : [],
  ]);
  const name = new Map<string, string>([...users.map((x) => [x.id, x.name ?? x.id] as [string, string]), ...groups.map((g) => [g.id, g.name] as [string, string])]);
  return rows.map((r) => ({
    id: r.id, granteeType: r.granteeType, granteeId: r.granteeId, flags: r.flags, deny: !!r.deny, createdAt: r.createdAt,
    granteeName: r.granteeType === "all_teachers" ? "Tất cả giáo viên" : r.granteeType === "public" ? "Công khai" : r.granteeId ? name.get(r.granteeId) ?? r.granteeId : "",
  }));
}

export async function addShare(u: PermUser, t: ShareTarget, input: { granteeType: string; granteeId?: string | null; flags: number; deny?: boolean }) {
  const granteeType = input.granteeType;
  if (!["user", "group", "all_teachers"].includes(granteeType)) throw new LibError(400, "Đối tượng chia sẻ không hợp lệ.");
  const flags = Number(input.flags) & Object.values(FLAGS).reduce((x, y) => x | y, 0);
  if (!flags) throw new LibError(400, "Chọn ít nhất một quyền.");
  const granteeId = granteeType === "all_teachers" ? null : String(input.granteeId ?? "");
  const db = getDb();
  if (granteeType === "user") {
    const [g] = await db.select({ role: schema.users.role }).from(schema.users).where(eq(schema.users.id, granteeId!));
    // Học viên không vào thư viện: chỉ chia sẻ cho giáo viên/Admin.
    if (!g || (g.role !== "teacher" && g.role !== "admin")) throw new LibError(400, "Chỉ chia sẻ được cho giáo viên.");
  }
  if (granteeType === "group" && !(await db.select().from(schema.teacherGroups).where(eq(schema.teacherGroups.id, granteeId!))).length) throw new LibError(400, "Không có nhóm này.");
  await shareGate(u, t, input.deny ? 0 : flags);
  // Một người nhận chỉ có một dòng còn hiệu lực trên mỗi đối tượng: thay dòng cũ.
  await db.update(schema.resourceShares).set({ revokedAt: nowStr() }).where(and(
    eq(schema.resourceShares.resourceType, t.type), eq(schema.resourceShares.resourceId, t.id), eq(schema.resourceShares.granteeType, granteeType),
    granteeId ? eq(schema.resourceShares.granteeId, granteeId) : isNull(schema.resourceShares.granteeId), isNull(schema.resourceShares.revokedAt),
  ));
  const row = { id: newId("shr"), resourceType: t.type, resourceId: t.id, granteeType, granteeId, flags, deny: !!input.deny, grantedBy: u.id, createdAt: nowStr() };
  await db.insert(schema.resourceShares).values(row);
  await audit(u.id, "share.add", t.type, t.id, null, row);
  return row;
}

export async function revokeShare(u: PermUser, shareId: string) {
  const db = getDb();
  const [s] = await db.select().from(schema.resourceShares).where(eq(schema.resourceShares.id, shareId));
  if (!s || s.revokedAt) throw new LibError(404, "Không tìm thấy chia sẻ.");
  const t = { type: s.resourceType as ShareTarget["type"], id: s.resourceId };
  if (!isAdmin(u) && s.grantedBy !== u.id) await shareGate(u, t, s.flags);
  await db.update(schema.resourceShares).set({ revokedAt: nowStr() }).where(eq(schema.resourceShares.id, shareId));
  await audit(u.id, "share.revoke", t.type, t.id, s, null);
  return { ok: true };
}

/** Danh sách người nhận có thể chọn: giáo viên đang hoạt động và nhóm giáo viên. */
export async function shareCandidates(u: PermUser) {
  const db = getDb();
  const [users, groups] = await Promise.all([
    db.select({ id: schema.users.id, name: schema.users.name, role: schema.users.role }).from(schema.users).where(and(or(eq(schema.users.role, "teacher"), eq(schema.users.role, "admin")), eq(schema.users.active, true))),
    db.select().from(schema.teacherGroups),
  ]);
  return { users: users.filter((x) => x.id !== u.id).map((x) => ({ id: x.id, name: x.name ?? x.id, role: x.role })), groups: groups.map((g) => ({ id: g.id, name: g.name })) };
}
