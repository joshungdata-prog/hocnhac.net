/** Danh sách tài nguyên theo phạm vi + tìm kiếm + lọc + sắp xếp + phân trang (phía server). */
import { and, asc, desc, eq, inArray, isNotNull, isNull, like, sql, type SQL } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { permContext, type AssetRow } from "./access";
import type { PermUser } from "./permissions";
import { normalizeSearch } from "./text";

const A = schema.mediaAssets;
export interface ListQuery { scope: string; q?: string; kind?: string; sort?: string; page?: number; size?: number }

export async function listAssets(u: PermUser, query: ListQuery) {
  const db = getDb();
  const isAdmin = u.role === "admin";
  const [scope, scopeId] = query.scope.split(/:(.*)/s);
  const conds: SQL[] = [];
  if (scope === "trash") conds.push(isNotNull(A.deletedAt));
  else conds.push(isNull(A.deletedAt));
  if (scope === "library" && scopeId) conds.push(eq(A.libraryId, scopeId));
  if (scope === "folder" && scopeId) {
    const ids = (await db.select({ a: schema.folderItems.assetId }).from(schema.folderItems).where(eq(schema.folderItems.folderId, scopeId))).map((r) => r.a);
    conds.push(ids.length ? inArray(A.id, ids) : sql`1=0`);
  }
  if (scope === "category" && scopeId) {
    const ids = (await db.select({ a: schema.entityCategories.entityId }).from(schema.entityCategories).where(and(eq(schema.entityCategories.entityType, "asset"), eq(schema.entityCategories.categoryId, scopeId)))).map((r) => r.a);
    conds.push(ids.length ? inArray(A.id, ids) : sql`1=0`);
  }
  if (scope === "review") conds.push(isNotNull(A.needsReview));
  if (scope === "mine" || ((scope === "trash" || scope === "review") && !isAdmin)) conds.push(eq(A.ownerId, u.id));
  if (scope === "shared" && !isAdmin) conds.push(sql`(${A.ownerId} is null or ${A.ownerId} <> ${u.id})`);
  if (scope === "recent" || scope === "favorites") {
    const t = scope === "recent" ? schema.recentAssets : schema.assetFavorites;
    const ids = (await db.select({ a: t.assetId }).from(t).where(eq(t.userId, u.id))).map((r) => r.a);
    conds.push(ids.length ? inArray(A.id, ids) : sql`1=0`);
  }
  if (query.kind) conds.push(eq(A.kind, query.kind));
  const words = normalizeSearch(query.q).split(" ").filter(Boolean).slice(0, 8);
  for (const w of words) conds.push(like(A.searchText, `%${w.replace(/[%_]/g, "")}%`));
  const order = { name: asc(A.title), date: desc(A.createdAt), size: desc(sql`(select size from storage_objects so where so.id = ${A.storageObjectId})`), kind: asc(A.kind) }[query.sort ?? "name"] ?? asc(A.title);
  const rows = await db.select().from(A).where(and(...conds)).orderBy(order, asc(A.id)).limit(5000);
  const ctx = await permContext(rows);
  const visible = rows.filter((a) => ctx.can(u, scope === "trash" ? "restore" : "view", a).allowed);
  const size = Math.min(200, Math.max(10, query.size ?? 50));
  const page = Math.max(1, query.page ?? 1);
  const slice = visible.slice((page - 1) * size, page * size);
  return { total: visible.length, page, size, items: await present(slice, u, ctx) };
}

export async function present(rows: AssetRow[], u: PermUser, ctx?: Awaited<ReturnType<typeof permContext>>) {
  if (!rows.length) return [];
  const db = getDb();
  ctx ??= await permContext(rows);
  const objs = await db.select().from(schema.storageObjects).where(inArray(schema.storageObjects.id, [...new Set(rows.map((r) => r.storageObjectId))]));
  const obj = new Map(objs.map((o) => [o.id, o]));
  const ownerIds = [...new Set(rows.map((r) => r.ownerId).filter(Boolean))] as string[];
  const owners = ownerIds.length ? await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(inArray(schema.users.id, ownerIds)) : [];
  const ownerName = new Map(owners.map((o) => [o.id, o.name]));
  const usage = await db.select({ a: schema.lessonAssets.assetId, n: sql<number>`count(distinct ${schema.lessonAssets.lessonId})` }).from(schema.lessonAssets).where(inArray(schema.lessonAssets.assetId, rows.map((r) => r.id))).groupBy(schema.lessonAssets.assetId);
  const used = new Map(usage.map((x) => [x.a, Number(x.n)]));
  return rows.map((a) => {
    const o = obj.get(a.storageObjectId);
    return {
      id: a.id, title: a.title, kind: a.kind, ext: a.ext, size: o?.size ?? null, missing: !!o?.missing, ownerId: a.ownerId,
      ownerName: a.ownerId ? ownerName.get(a.ownerId) ?? null : null, mine: a.ownerId === u.id, libraryId: a.libraryId, visibility: a.visibility,
      status: a.status, needsReview: a.needsReview, createdAt: a.createdAt, deletedAt: a.deletedAt, lessons: used.get(a.id) ?? 0,
      can: {
        preview: ctx!.can(u, "preview", a).allowed, download: ctx!.can(u, "download", a).allowed, edit: ctx!.can(u, "editMeta", a).allowed,
        delete: ctx!.can(u, "delete", a).allowed, restore: ctx!.can(u, "restore", a).allowed, purge: ctx!.can(u, "purge", a).allowed,
      },
    };
  });
}
