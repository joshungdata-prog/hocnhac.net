/**
 * Danh mục, thẻ và thống kê dung lượng (đặc tả mục III, IV, XV).
 * Cây danh mục sửa được trong giao diện, không viết cứng trong mã. Chỉ Admin 1 sửa cây danh mục;
 * giáo viên gắn danh mục/thẻ cho tài nguyên mình được sửa.
 */
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { audit, loadAsset, permContext } from "./access";
import { LibError, newId, nowStr } from "./ops";
import type { PermUser } from "./permissions";
import { inventoryObjects } from "./server";
import { normalizeSearch } from "./text";

const CAT = schema.categories;
const isAdmin = (u: PermUser) => u.active && u.role === "admin";
const needAdmin = (u: PermUser) => {
  if (!isAdmin(u)) throw new LibError(403, "Chỉ Admin 1.");
};
const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/* ---------- Danh mục ---------- */

export async function adminCategories(u: PermUser) {
  needAdmin(u);
  const db = getDb();
  const [cats, counts] = await Promise.all([
    db.select().from(CAT).orderBy(asc(CAT.sortOrder)),
    db.select({ c: schema.entityCategories.categoryId, n: sql<number>`count(*)` }).from(schema.entityCategories).groupBy(schema.entityCategories.categoryId),
  ]);
  const n = new Map(counts.map((x) => [x.c, Number(x.n)]));
  return cats.map((c) => ({ id: c.id, parentId: c.parentId, name: c.name, sortOrder: c.sortOrder, hidden: !!c.hidden, legacy: !!c.legacyNodeId, uses: n.get(c.id) ?? 0 }));
}

export async function createCategory(u: PermUser, p: { name: string; parentId?: string | null }) {
  needAdmin(u);
  const name = clean(p.name, 190);
  if (!name) throw new LibError(400, "Tên danh mục không được để trống.");
  const db = getDb();
  if (p.parentId && !(await db.select().from(CAT).where(eq(CAT.id, p.parentId))).length) throw new LibError(400, "Không có danh mục cha này.");
  const sib = await db.select({ s: CAT.sortOrder }).from(CAT).where(p.parentId ? eq(CAT.parentId, p.parentId) : isNull(CAT.parentId));
  const row = { id: newId("cat"), parentId: p.parentId || null, name, sortOrder: Math.max(-1, ...sib.map((x) => x.s)) + 1, hidden: false, legacyNodeId: null, createdAt: nowStr() };
  await db.insert(CAT).values(row);
  await audit(u.id, "category.create", "category", row.id, null, row);
  return row;
}

export async function updateCategory(u: PermUser, id: string, p: { name?: string; hidden?: boolean; parentId?: string | null; move?: "up" | "down" }) {
  needAdmin(u);
  const db = getDb();
  const all = await db.select().from(CAT);
  const c = all.find((x) => x.id === id);
  if (!c) throw new LibError(404, "Không tìm thấy danh mục.");
  const set: Partial<typeof c> = {};
  if (p.name !== undefined) {
    const n = clean(p.name, 190);
    if (!n) throw new LibError(400, "Tên danh mục không được để trống.");
    set.name = n;
  }
  if (p.hidden !== undefined) set.hidden = !!p.hidden;
  if (p.parentId !== undefined) {
    const parentId = p.parentId || null;
    const parent = new Map(all.map((x) => [x.id, x.parentId]));
    for (let cur = parentId, k = 0; cur && k < 64; cur = parent.get(cur) ?? null, k++) if (cur === id) throw new LibError(400, "Không chuyển danh mục vào chính nó.");
    set.parentId = parentId;
  }
  if (Object.keys(set).length) await db.update(CAT).set(set).where(eq(CAT.id, id));
  if (p.move) {
    const sib = all.filter((x) => (x.parentId ?? null) === (c.parentId ?? null)).sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
    const i = sib.findIndex((x) => x.id === id);
    const j = p.move === "up" ? i - 1 : i + 1;
    if (j >= 0 && j < sib.length) {
      [sib[i], sib[j]] = [sib[j], sib[i]];
      for (let k = 0; k < sib.length; k++) await db.update(CAT).set({ sortOrder: k }).where(eq(CAT.id, sib[k].id));
    }
  }
  await audit(u.id, "category.update", "category", id, { name: c.name, hidden: c.hidden, parentId: c.parentId }, p);
  return { ok: true };
}

/** Chỉ xóa danh mục trống (không có danh mục con, không gắn với gì). Còn dùng thì ẩn thay vì xóa. */
export async function deleteCategory(u: PermUser, id: string) {
  needAdmin(u);
  const db = getDb();
  const [kids, uses] = await Promise.all([
    db.select({ n: sql<number>`count(*)` }).from(CAT).where(eq(CAT.parentId, id)),
    db.select({ n: sql<number>`count(*)` }).from(schema.entityCategories).where(eq(schema.entityCategories.categoryId, id)),
  ]);
  if (Number(kids[0]?.n) || Number(uses[0]?.n)) throw new LibError(409, "Danh mục còn danh mục con hoặc đang được dùng. Hãy ẩn thay vì xóa.");
  await db.delete(CAT).where(eq(CAT.id, id));
  await audit(u.id, "category.delete", "category", id);
  return { ok: true };
}

/* ---------- Thẻ ---------- */

export async function searchTags(q: string) {
  const n = normalizeSearch(q);
  const db = getDb();
  const rows = await db.select({ id: schema.tags.id, name: schema.tags.name, uses: sql<number>`(select count(*) from entity_tags et where et.tag_id = ${schema.tags.id})` })
    .from(schema.tags).where(n ? sql`${schema.tags.normalized} like ${`%${n.replace(/[%_]/g, "")}%`}` : sql`1=1`).orderBy(asc(schema.tags.name)).limit(30);
  return rows.map((r) => ({ ...r, uses: Number(r.uses) }));
}

/** Đặt danh sách thẻ cho tài nguyên (thẻ mới được tạo, không phân biệt dấu/hoa thường). */
export async function setAssetTags(u: PermUser, assetId: string, names: string[]) {
  const a = await loadAsset(assetId);
  if (!a || a.deletedAt) throw new LibError(404, "Không tìm thấy tài nguyên.");
  if (!(await permContext([a])).can(u, "editMeta", a).allowed) throw new LibError(403, "Bạn không được sửa tài nguyên này.");
  const db = getDb();
  const want = new Map<string, string>();
  for (const raw of names.slice(0, 30)) {
    const name = clean(raw, 60).replace(/^#/, "");
    const norm = normalizeSearch(name);
    if (norm && !want.has(norm)) want.set(norm, name);
  }
  const existing = want.size ? await db.select().from(schema.tags).where(inArray(schema.tags.normalized, [...want.keys()])) : [];
  const missing = [...want.entries()].filter(([n]) => !existing.some((t) => t.normalized === n));
  if (missing.length) await db.insert(schema.tags).ignore().values(missing.map(([normalized, name]) => ({ id: newId("tag"), name, normalized })));
  const tags = want.size ? await db.select().from(schema.tags).where(inArray(schema.tags.normalized, [...want.keys()])) : [];
  await db.delete(schema.entityTags).where(and(eq(schema.entityTags.entityType, "asset"), eq(schema.entityTags.entityId, assetId)));
  if (tags.length) await db.insert(schema.entityTags).ignore().values(tags.map((t) => ({ entityType: "asset", entityId: assetId, tagId: t.id })));
  // Thẻ cũng vào chuỗi tìm kiếm để gõ tên thẻ là ra tài nguyên.
  await db.update(schema.mediaAssets).set({ searchText: normalizeSearch(`${a.title} ${a.originalName ?? ""} ${tags.map((t) => t.name).join(" ")}`), updatedAt: nowStr() }).where(eq(schema.mediaAssets.id, assetId));
  await audit(u.id, "asset.tags", "asset", assetId, null, { tags: tags.map((t) => t.name) });
  return { tags: tags.map((t) => t.name) };
}

export async function assetTags(assetId: string) {
  return getDb().select({ name: schema.tags.name }).from(schema.entityTags).innerJoin(schema.tags, eq(schema.tags.id, schema.entityTags.tagId))
    .where(and(eq(schema.entityTags.entityType, "asset"), eq(schema.entityTags.entityId, assetId))).then((r) => r.map((x) => x.name));
}

/* ---------- Dung lượng ---------- */

export async function storageStats(u: PermUser) {
  needAdmin(u);
  const db = getDb();
  const q = async <T>(s: ReturnType<typeof sql>) => ((await db.execute(s))[0] as unknown as T[]);
  const [byProvider, byOwner, byKind, dupes, pending] = await Promise.all([
    q<{ provider: string; files: number; bytes: number; missing: number }>(sql`select provider, count(*) files, coalesce(sum(size),0) bytes, sum(missing) missing from storage_objects group by provider`),
    q<{ owner_id: string | null; name: string | null; assets: number; bytes: number }>(sql`
      select a.owner_id, u.name, count(*) assets, coalesce(sum(o.size),0) bytes
      from media_assets a join storage_objects o on o.id = a.storage_object_id left join users u on u.id = a.owner_id
      where a.deleted_at is null group by a.owner_id, u.name order by bytes desc limit 50`),
    q<{ kind: string; assets: number; bytes: number }>(sql`
      select a.kind, count(*) assets, coalesce(sum(o.size),0) bytes from media_assets a join storage_objects o on o.id = a.storage_object_id
      where a.deleted_at is null group by a.kind order by bytes desc`),
    // Nhiều tài nguyên dùng chung một file vật lý (đã chống trùng) và file khác nhau cùng nội dung (cần xem lại).
    q<{ sha256: string; files: number; bytes: number }>(sql`select sha256, count(*) files, max(size) bytes from storage_objects where sha256 is not null group by sha256 having count(*) > 1 order by bytes desc limit 30`),
    q<{ n_left: number }>(sql`select count(*) n_left from storage_objects where sha256 is null and missing = false`),
  ]);
  const trash = await q<{ assets: number; bytes: number }>(sql`select count(*) assets, coalesce(sum(o.size),0) bytes from media_assets a join storage_objects o on o.id = a.storage_object_id where a.deleted_at is not null`);
  const num = <T extends Record<string, unknown>>(rows: T[]) => rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" && /^\d+$/.test(v) && k !== "sha256" && k !== "owner_id" ? Number(v) : v])));
  return { byProvider: num(byProvider), byOwner: num(byOwner), byKind: num(byKind), duplicateContent: num(dupes), trash: num(trash)[0], notHashed: Number(pending[0]?.n_left ?? 0) };
}

export async function runInventory(u: PermUser) {
  needAdmin(u);
  return inventoryObjects(300);
}
