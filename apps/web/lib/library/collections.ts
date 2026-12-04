/**
 * Bộ sách, tuyển tập (đặc tả mục VI): đối tượng độc lập, không phải thư mục.
 * Cấu trúc tập > phần > chương > mục; mỗi mục chứa tác phẩm hoặc tài nguyên, có số trang và thứ tự.
 * Một tác phẩm thuộc nhiều bộ sách mà không cần tải lại. Thứ tự sắp bằng nút lên/xuống (dùng được trên iPad).
 */
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { audit, loadAsset, permContext } from "./access";
import { present } from "./list";
import { LibError, newId, nowStr, personalLibrary } from "./ops";
import { FLAGS, type PermUser } from "./permissions";

const C = schema.collections;
const N = schema.collectionNodes;
const I = schema.collectionItems;
type ColRow = typeof C.$inferSelect;

export const NODE_KINDS = ["Tập", "Phần", "Chương", "Mục"];
export const META_FIELDS = ["author", "editor", "publisher", "year", "edition", "description", "instrument", "level", "topic", "license"] as const;
export type ColMeta = Partial<Record<(typeof META_FIELDS)[number], string>>;

const isAdmin = (u: PermUser) => u.active && u.role === "admin";
const str = (v: unknown, max: number) => {
  const s = String(v ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  return s || null;
};

/** Quyền trên bộ sách: Admin, chủ sở hữu; người khác theo chia sẻ (resource_type = collection), chặn thắng cho phép. */
async function colAccess(u: PermUser, c: ColRow): Promise<{ view: boolean; edit: boolean }> {
  if (isAdmin(u) || (c.ownerId && c.ownerId === u.id)) return { view: true, edit: true };
  const shares = await getDb().select().from(schema.resourceShares).where(and(eq(schema.resourceShares.resourceType, "collection"), eq(schema.resourceShares.resourceId, c.id), isNull(schema.resourceShares.revokedAt)));
  const applies = (s: (typeof shares)[number]) =>
    s.granteeType === "all_teachers" ? u.role === "teacher" : s.granteeType === "user" ? s.granteeId === u.id : s.granteeType === "group" ? (u.groups ?? []).includes(s.granteeId ?? "") : false;
  const flag = (f: number) => {
    const mine = shares.filter((s) => s.flags & f && applies(s));
    return mine.length > 0 && !mine.some((s) => s.deny);
  };
  return { view: flag(FLAGS.view), edit: flag(FLAGS.editMeta) };
}

async function loadCol(u: PermUser, id: string, need: "view" | "edit" = "view") {
  const [c] = await getDb().select().from(C).where(eq(C.id, id));
  if (!c || c.deletedAt) throw new LibError(404, "Không tìm thấy bộ sách.");
  const acc = await colAccess(u, c);
  if (!acc.view) throw new LibError(404, "Không tìm thấy bộ sách.");
  if (need === "edit" && !acc.edit) throw new LibError(403, "Bạn không được sửa bộ sách này.");
  return { c, acc };
}

export async function listCollections(u: PermUser) {
  const rows = await getDb().select().from(C).where(isNull(C.deletedAt)).orderBy(asc(C.title));
  const out = [];
  for (const c of rows) {
    const acc = await colAccess(u, c);
    if (!acc.view) continue;
    out.push({ id: c.id, title: c.title, code: c.code, meta: (c.metadata ?? {}) as ColMeta, mine: c.ownerId === u.id, canEdit: acc.edit });
  }
  return out;
}

function metaFrom(input: ColMeta | undefined, prev: ColMeta = {}): ColMeta {
  const m: ColMeta = { ...prev };
  for (const k of META_FIELDS) if (input && k in input) {
    const v = str(input[k], k === "description" || k === "license" ? 2000 : 190);
    if (v) m[k] = v;
    else delete m[k];
  }
  return m;
}

export async function createCollection(u: PermUser, p: { title: string; code?: string; meta?: ColMeta; template?: string }) {
  const title = str(p.title, 250);
  if (!title) throw new LibError(400, "Tên bộ sách không được để trống.");
  const row = { id: newId("col"), code: str(p.code, 40), title, metadata: metaFrom(p.meta), ownerId: u.id, libraryId: await personalLibrary(u), createdAt: nowStr() };
  const db = getDb();
  await db.insert(C).values(row);
  // Mẫu "Bộ sách kèn thánh ca" theo ví dụ trong đặc tả: tạo sẵn 17 mục.
  if (p.template === "ken-thanh-ca") {
    const parts = ["Rước", "Nhập lễ", "Bộ lễ", "Đáp ca – Alleluia", "Dâng lễ", "Hiệp lễ", "Kết lễ", "Đức Mẹ", "Các Thánh", "Thánh Thể", "Cầu hồn", "Hôn phối", "Mùa Vọng", "Giáng Sinh", "Mùa Chay", "Phục Sinh", "Các chủ đề khác"];
    await db.insert(N).values(parts.map((t, i) => ({ id: newId("cnd"), collectionId: row.id, parentId: null, kind: "Phần", title: `${String(i + 1).padStart(2, "0")}. ${t}`, sortOrder: i })));
  }
  await audit(u.id, "collection.create", "collection", row.id, null, row);
  return row;
}

export async function updateCollection(u: PermUser, id: string, p: { title?: string; code?: string | null; meta?: ColMeta }) {
  const { c } = await loadCol(u, id, "edit");
  const set: Partial<ColRow> = {};
  if (p.title !== undefined) {
    const t = str(p.title, 250);
    if (!t) throw new LibError(400, "Tên bộ sách không được để trống.");
    set.title = t;
  }
  if (p.code !== undefined) set.code = str(p.code, 40);
  if (p.meta) set.metadata = metaFrom(p.meta, (c.metadata ?? {}) as ColMeta);
  await getDb().update(C).set(set).where(eq(C.id, id));
  await audit(u.id, "collection.update", "collection", id, { title: c.title }, set);
  return { ok: true };
}

/** Xóa mềm bộ sách. Tác phẩm và file bên trong không bị động tới. */
export async function deleteCollection(u: PermUser, id: string) {
  const { c } = await loadCol(u, id, "edit");
  if (!isAdmin(u) && c.ownerId !== u.id) throw new LibError(403, "Chỉ chủ bộ sách hoặc Admin 1 xóa được.");
  await getDb().update(C).set({ deletedAt: nowStr() }).where(eq(C.id, id));
  await audit(u.id, "collection.delete", "collection", id, { title: c.title }, null);
  return { ok: true };
}

export async function getCollection(u: PermUser, id: string) {
  const { c, acc } = await loadCol(u, id);
  const db = getDb();
  const [nodes, items] = await Promise.all([
    db.select().from(N).where(eq(N.collectionId, id)).orderBy(asc(N.sortOrder)),
    db.select().from(I).where(eq(I.collectionId, id)).orderBy(asc(I.sortOrder)),
  ]);
  const workIds = [...new Set(items.map((i) => i.workId).filter(Boolean))] as string[];
  const assetIds = [...new Set(items.map((i) => i.assetId).filter(Boolean))] as string[];
  const [works, assets] = await Promise.all([
    workIds.length ? db.select().from(schema.works).where(inArray(schema.works.id, workIds)) : [],
    assetIds.length ? db.select().from(schema.mediaAssets).where(inArray(schema.mediaAssets.id, assetIds)) : [],
  ]);
  // Tài nguyên trong bộ sách vẫn theo quyền từng file: không thấy thì hiện là "tài nguyên riêng tư".
  const pc = await permContext(assets);
  const visible = assets.filter((a) => !a.deletedAt && pc.can(u, "view", a).allowed);
  const shown = new Map((await present(visible, u, pc)).map((x) => [x.id, x]));
  return {
    id: c.id, title: c.title, code: c.code, meta: (c.metadata ?? {}) as ColMeta, canEdit: acc.edit, canShare: isAdmin(u) || c.ownerId === u.id, nodeKinds: NODE_KINDS,
    nodes: nodes.map((n) => ({ id: n.id, parentId: n.parentId, kind: n.kind, title: n.title, sortOrder: n.sortOrder })),
    items: items.map((i) => {
      const w = i.workId ? works.find((x) => x.id === i.workId) : null;
      const a = i.assetId ? shown.get(i.assetId) : null;
      return {
        id: i.id, nodeId: i.nodeId, page: i.page, sortOrder: i.sortOrder,
        work: w && !w.deletedAt ? { id: w.id, title: w.title, composer: w.composer } : null,
        asset: a ? { id: a.id, title: a.title, kind: a.kind, ext: a.ext } : i.assetId ? { id: null, title: "Tài nguyên riêng tư", kind: "other", ext: null } : null,
      };
    }),
  };
}

async function nodeOf(colId: string, nodeId: string | null | undefined) {
  if (!nodeId) return null;
  const [n] = await getDb().select().from(N).where(and(eq(N.id, nodeId), eq(N.collectionId, colId)));
  if (!n) throw new LibError(400, "Không có mục này trong bộ sách.");
  return n;
}

export async function addNode(u: PermUser, colId: string, p: { title: string; kind?: string; parentId?: string | null }) {
  await loadCol(u, colId, "edit");
  const parent = await nodeOf(colId, p.parentId);
  const title = str(p.title, 250);
  if (!title) throw new LibError(400, "Tên mục không được để trống.");
  const siblings = await getDb().select({ s: N.sortOrder }).from(N).where(and(eq(N.collectionId, colId), parent ? eq(N.parentId, parent.id) : isNull(N.parentId)));
  const row = { id: newId("cnd"), collectionId: colId, parentId: parent?.id ?? null, kind: NODE_KINDS.includes(String(p.kind)) ? String(p.kind) : "Mục", title, sortOrder: Math.max(-1, ...siblings.map((x) => x.s)) + 1 };
  await getDb().insert(N).values(row);
  await audit(u.id, "collection.node_add", "collection", colId, null, row);
  return row;
}

export async function updateNode(u: PermUser, colId: string, nodeId: string, p: { title?: string; kind?: string; move?: "up" | "down" }) {
  await loadCol(u, colId, "edit");
  const n = await nodeOf(colId, nodeId);
  if (!n) throw new LibError(404, "Không tìm thấy mục.");
  const db = getDb();
  if (p.title !== undefined || p.kind !== undefined) {
    const set: Partial<typeof n> = {};
    if (p.title !== undefined) set.title = str(p.title, 250) ?? n.title;
    if (p.kind !== undefined && NODE_KINDS.includes(p.kind)) set.kind = p.kind;
    await db.update(N).set(set).where(eq(N.id, nodeId));
  }
  if (p.move) {
    const sib = await db.select().from(N).where(and(eq(N.collectionId, colId), n.parentId ? eq(N.parentId, n.parentId) : isNull(N.parentId))).orderBy(asc(N.sortOrder), asc(N.id));
    await swap(sib, nodeId, p.move, (id, s) => db.update(N).set({ sortOrder: s }).where(eq(N.id, id)));
  }
  return { ok: true };
}

/** Xóa mục: mục con và nội dung bên trong chuyển lên mục cha (không mất tác phẩm nào). */
export async function deleteNode(u: PermUser, colId: string, nodeId: string) {
  await loadCol(u, colId, "edit");
  const n = await nodeOf(colId, nodeId);
  if (!n) throw new LibError(404, "Không tìm thấy mục.");
  const db = getDb();
  await db.update(N).set({ parentId: n.parentId }).where(and(eq(N.collectionId, colId), eq(N.parentId, nodeId)));
  await db.update(I).set({ nodeId: n.parentId }).where(and(eq(I.collectionId, colId), eq(I.nodeId, nodeId)));
  await db.delete(N).where(eq(N.id, nodeId));
  await audit(u.id, "collection.node_delete", "collection", colId, n, null);
  return { ok: true };
}

export async function addItem(u: PermUser, colId: string, p: { nodeId?: string | null; workId?: string | null; assetId?: string | null; page?: string | null }) {
  await loadCol(u, colId, "edit");
  const node = await nodeOf(colId, p.nodeId);
  const db = getDb();
  if (!p.workId === !p.assetId) throw new LibError(400, "Chọn một tác phẩm hoặc một tài nguyên.");
  if (p.workId) {
    const [w] = await db.select().from(schema.works).where(eq(schema.works.id, p.workId));
    if (!w || w.deletedAt) throw new LibError(404, "Không tìm thấy tác phẩm.");
  }
  if (p.assetId) {
    const a = await loadAsset(p.assetId);
    if (!a || a.deletedAt) throw new LibError(404, "Không tìm thấy tài nguyên.");
    const pc = await permContext([a]);
    // Đưa vào bộ sách = dùng tài nguyên trong khóa học/giáo trình.
    if (!pc.can(u, "useInCourse", a).allowed) throw new LibError(403, "Bạn không được dùng tài nguyên này trong bộ sách.");
  }
  const siblings = await db.select({ s: I.sortOrder }).from(I).where(and(eq(I.collectionId, colId), node ? eq(I.nodeId, node.id) : isNull(I.nodeId)));
  const row = { id: newId("cit"), collectionId: colId, nodeId: node?.id ?? null, workId: p.workId || null, arrangementId: null, assetId: p.assetId || null, sortOrder: Math.max(-1, ...siblings.map((x) => x.s)) + 1, page: str(p.page, 20) };
  await db.insert(I).values(row);
  await audit(u.id, "collection.item_add", "collection", colId, null, row);
  return row;
}

export async function updateItem(u: PermUser, colId: string, itemId: string, p: { page?: string | null; nodeId?: string | null; move?: "up" | "down" }) {
  await loadCol(u, colId, "edit");
  const db = getDb();
  const [it] = await db.select().from(I).where(and(eq(I.id, itemId), eq(I.collectionId, colId)));
  if (!it) throw new LibError(404, "Không tìm thấy mục.");
  const set: Partial<typeof it> = {};
  if (p.page !== undefined) set.page = str(p.page, 20);
  if (p.nodeId !== undefined) set.nodeId = (await nodeOf(colId, p.nodeId))?.id ?? null;
  if (Object.keys(set).length) await db.update(I).set(set).where(eq(I.id, itemId));
  if (p.move) {
    const sib = await db.select().from(I).where(and(eq(I.collectionId, colId), it.nodeId ? eq(I.nodeId, it.nodeId) : isNull(I.nodeId))).orderBy(asc(I.sortOrder), asc(I.id));
    await swap(sib, itemId, p.move, (id, s) => db.update(I).set({ sortOrder: s }).where(eq(I.id, id)));
  }
  return { ok: true };
}

export async function removeItem(u: PermUser, colId: string, itemId: string) {
  await loadCol(u, colId, "edit");
  await getDb().delete(I).where(and(eq(I.id, itemId), eq(I.collectionId, colId)));
  await audit(u.id, "collection.item_remove", "collection", colId, { itemId }, null);
  return { ok: true };
}

/** Đổi chỗ với mục liền trên/dưới; đánh lại số thứ tự liên tục để không bị trùng. */
async function swap(list: { id: string }[], id: string, dir: "up" | "down", set: (id: string, sort: number) => Promise<unknown>) {
  const i = list.findIndex((x) => x.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return;
  const order = list.map((x) => x.id);
  [order[i], order[j]] = [order[j], order[i]];
  for (let k = 0; k < order.length; k++) await set(order[k], k);
}
