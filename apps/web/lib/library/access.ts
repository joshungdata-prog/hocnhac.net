/** Nạp người dùng, tài nguyên và chia sẻ để hàm decide() xét quyền. Mọi API thư viện đi qua đây. */
import { cookies } from "next/headers";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { decide, type Action, type PermResource, type PermShare, type PermUser } from "./permissions";
import { ensureLibrarySchema } from "./server";

export type AssetRow = typeof schema.mediaAssets.$inferSelect;

export async function currentLibraryUser(): Promise<PermUser | null> {
  const s = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) return null;
  await ensureLibrarySchema();
  const db = getDb();
  const [u] = await db.select({ id: schema.users.id, role: schema.users.role, active: schema.users.active }).from(schema.users).where(eq(schema.users.id, s.uid));
  if (!u) return null;
  const [groups, modules] = await Promise.all([
    db.select({ g: schema.teacherGroupMembers.groupId }).from(schema.teacherGroupMembers).where(eq(schema.teacherGroupMembers.userId, u.id)),
    db.select({ m: schema.userModulePermissions.module }).from(schema.userModulePermissions).where(and(eq(schema.userModulePermissions.userId, u.id), eq(schema.userModulePermissions.enabled, true))),
  ]);
  return { id: u.id, role: u.role, active: !!u.active, groups: groups.map((x) => x.g), modules: modules.map((x) => x.m) };
}

/** Người được vào giao diện Media Library: Admin 1 và giáo viên đang hoạt động. */
export const canOpenLibrary = (u: PermUser | null): u is PermUser => !!u && u.active && (u.role === "admin" || u.role === "teacher");

/** Chuỗi thư mục cha (gần → xa) cho từng thư mục. */
export async function folderChains(folderIds: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!folderIds.length) return out;
  const all = await getDb().select({ id: schema.libraryFolders.id, parentId: schema.libraryFolders.parentId }).from(schema.libraryFolders);
  const parent = new Map(all.map((f) => [f.id, f.parentId]));
  for (const id of folderIds) {
    const chain: string[] = [];
    let cur: string | null | undefined = id;
    while (cur && !chain.includes(cur) && chain.length < 32) {
      chain.push(cur);
      cur = parent.get(cur);
    }
    out.set(id, chain);
  }
  return out;
}

/** Chia sẻ còn hiệu lực trên các tài nguyên/thư mục/thư viện liên quan. */
export async function sharesFor(refs: { type: PermShare["resourceType"]; ids: string[] }[]): Promise<PermShare[]> {
  const conds = refs.filter((r) => r.ids.length).map((r) => and(eq(schema.resourceShares.resourceType, r.type), inArray(schema.resourceShares.resourceId, r.ids)));
  if (!conds.length) return [];
  const rows = await getDb().select().from(schema.resourceShares).where(and(isNull(schema.resourceShares.revokedAt), or(...conds)));
  return rows.map((r) => ({
    resourceType: r.resourceType as PermShare["resourceType"], resourceId: r.resourceId, granteeType: r.granteeType as PermShare["granteeType"],
    granteeId: r.granteeId, flags: r.flags, deny: !!r.deny,
  }));
}

/** Gắn ngữ cảnh quyền cho nhiều tài nguyên một lần (thư mục chứa, chia sẻ). */
export async function permContext(assets: AssetRow[]) {
  const ids = assets.map((a) => a.id);
  const items = ids.length ? await getDb().select().from(schema.folderItems).where(inArray(schema.folderItems.assetId, ids)) : [];
  const chains = await folderChains([...new Set(items.map((i) => i.folderId))]);
  const folderIds = [...new Set([...chains.values()].flat())];
  const shares = await sharesFor([
    { type: "asset", ids },
    { type: "folder", ids: folderIds },
    { type: "library", ids: [...new Set(assets.map((a) => a.libraryId))] },
  ]);
  const resource = (a: AssetRow): PermResource => ({
    id: a.id, ownerId: a.ownerId, libraryId: a.libraryId,
    folderChains: items.filter((i) => i.assetId === a.id).map((i) => chains.get(i.folderId) ?? [i.folderId]),
    visibility: a.visibility === "public" ? "public" : "private", status: a.status, deleted: !!a.deletedAt,
  });
  return { shares, resource, can: (u: PermUser | null, action: Action, a: AssetRow) => decide(u, action, resource(a), shares) };
}

export async function loadAsset(id: string): Promise<AssetRow | null> {
  await ensureLibrarySchema();
  const [a] = await getDb().select().from(schema.mediaAssets).where(eq(schema.mediaAssets.id, id));
  return a ?? null;
}

/** Ghi nhật ký thao tác quan trọng (người, lúc, trước/sau). */
export async function audit(actorId: string | null, action: string, entityType: string, entityId: string, before?: unknown, after?: unknown) {
  await getDb().insert(schema.auditLogs).values({
    actorId, action, entityType, entityId, before: before ?? null, after: after ?? null,
    createdAt: sql`UTC_TIMESTAMP()` as unknown as string,
  });
}
