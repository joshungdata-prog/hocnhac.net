/**
 * Tác phẩm và phiên bản (đặc tả mục V). Một tác phẩm có nhiều phiên bản (bản gốc, bản đệm Piano, bản hợp xướng…);
 * mỗi phiên bản gắn nhiều tài nguyên. Tài nguyên vẫn giữ quyền riêng: người xem chỉ thấy tài nguyên mình được phép.
 */
import { and, eq, inArray, isNull, like, type SQL } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { audit, loadAsset, permContext, type AssetRow } from "./access";
import { present } from "./list";
import { LibError, newId, nowStr } from "./ops";
import type { PermUser } from "./permissions";
import { normalizeSearch } from "./text";
import { extractMxl, isZip, scoreMetadata, type ScoreMeta } from "@hocnhac/music-engine";
import { serveObject } from "./serve";

export const ARRANGEMENT_KINDS = [
  "Bản gốc", "Bản giản lược", "Bản nâng cao", "Bản chuyển giọng", "Bản chuyển soạn", "Bản Piano Solo", "Bản đệm Piano", "Bản đệm Organ",
  "Bản Guitar", "Bản dàn kèn", "Bản trống", "Bản hợp xướng", "Bản Band", "Bản hòa tấu", "Bản xướng âm",
];

const W = schema.works;
const R = schema.arrangements;
type WorkRow = typeof W.$inferSelect;
type ArrRow = typeof R.$inferSelect;
const isAdmin = (u: PermUser) => u.active && u.role === "admin";
const str = (v: unknown, max: number) => {
  const s = String(v ?? "").replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
  return s || null;
};
const workSearch = (w: { title: string; composer?: string | null; lyricist?: string | null; code?: string | null; altTitles?: unknown }) =>
  normalizeSearch([w.title, w.composer, w.lyricist, w.code, ...(Array.isArray(w.altTitles) ? w.altTitles : [])].filter(Boolean).join(" "));

/** Tài nguyên (chưa xóa) của các phiên bản, lọc theo quyền xem của người dùng. */
async function visibleAssetsOf(u: PermUser, arrangementIds: string[]): Promise<AssetRow[]> {
  if (!arrangementIds.length) return [];
  const rows = await getDb().select().from(schema.mediaAssets).where(and(inArray(schema.mediaAssets.arrangementId, arrangementIds), isNull(schema.mediaAssets.deletedAt)));
  const pc = await permContext(rows);
  return rows.filter((a) => pc.can(u, "view", a).allowed);
}

/** Tác phẩm hiện ra với: Admin, người tạo, tác phẩm do Admin tạo (danh mục chung), hoặc có ít nhất một tài nguyên mình được xem. */
async function canSeeWork(u: PermUser, w: WorkRow, visibleCount: number, adminIds: Set<string>) {
  return isAdmin(u) || w.ownerId === u.id || (!!w.ownerId && adminIds.has(w.ownerId)) || visibleCount > 0;
}
const canEditWork = (u: PermUser, w: { ownerId: string | null }) => isAdmin(u) || (!!w.ownerId && w.ownerId === u.id);

async function adminIds() {
  const rows = await getDb().select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.role, "admin"));
  return new Set(rows.map((r) => r.id));
}

export async function listWorks(u: PermUser, q = "", limit = 200) {
  const db = getDb();
  const conds: SQL[] = [isNull(W.deletedAt)];
  for (const w of normalizeSearch(q).split(" ").filter(Boolean).slice(0, 8)) conds.push(like(W.searchText, `%${w.replace(/[%_]/g, "")}%`));
  const works = await db.select().from(W).where(and(...conds)).orderBy(W.title).limit(2000);
  if (!works.length) return [];
  const arrs = await db.select().from(R).where(and(inArray(R.workId, works.map((w) => w.id)), isNull(R.deletedAt)));
  const assets = await visibleAssetsOf(u, arrs.map((a) => a.id));
  const admins = await adminIds();
  const out = [];
  for (const w of works) {
    const myArrs = arrs.filter((a) => a.workId === w.id);
    const n = assets.filter((a) => myArrs.some((r) => r.id === a.arrangementId)).length;
    if (!(await canSeeWork(u, w, n, admins))) continue;
    out.push({ id: w.id, title: w.title, composer: w.composer, lyricist: w.lyricist, code: w.code, arrangements: myArrs.length, assets: n, mine: w.ownerId === u.id });
    if (out.length >= limit) break;
  }
  return out;
}

async function loadWork(id: string): Promise<WorkRow> {
  const [w] = await getDb().select().from(W).where(eq(W.id, id));
  if (!w || w.deletedAt) throw new LibError(404, "Không tìm thấy tác phẩm.");
  return w;
}
async function loadArrangement(id: string): Promise<ArrRow> {
  const [a] = await getDb().select().from(R).where(eq(R.id, id));
  if (!a || a.deletedAt) throw new LibError(404, "Không tìm thấy phiên bản.");
  return a;
}

export async function getWork(u: PermUser, id: string) {
  const w = await loadWork(id);
  const arrs = await getDb().select().from(R).where(and(eq(R.workId, id), isNull(R.deletedAt))).orderBy(R.createdAt);
  const assets = await visibleAssetsOf(u, arrs.map((a) => a.id));
  if (!(await canSeeWork(u, w, assets.length, await adminIds()))) throw new LibError(404, "Không tìm thấy tác phẩm.");
  const items = await present(assets, u);
  return {
    id: w.id, title: w.title, code: w.code, composer: w.composer, lyricist: w.lyricist, altTitles: w.altTitles ?? [], liturgicalUse: w.liturgicalUse,
    canEdit: canEditWork(u, w), kinds: ARRANGEMENT_KINDS,
    arrangements: arrs.map((a) => ({
      id: a.id, name: a.name, kind: a.kind, arranger: a.arranger, keySignature: a.keySignature, timeSignature: a.timeSignature, tempo: a.tempo, level: a.level,
      canEdit: canEditWork(u, a) || canEditWork(u, w),
      assets: items.filter((i) => assets.find((x) => x.id === i.id)?.arrangementId === a.id),
    })),
  };
}

export interface WorkInput { title?: string; composer?: string | null; lyricist?: string | null; code?: string | null; altTitles?: string[]; liturgicalUse?: boolean | null }

function workFields(p: WorkInput) {
  const set: Partial<WorkRow> = {};
  if (p.title !== undefined) {
    const t = str(p.title, 250);
    if (!t) throw new LibError(400, "Tên tác phẩm không được để trống.");
    set.title = t;
  }
  if (p.composer !== undefined) set.composer = str(p.composer, 190);
  if (p.lyricist !== undefined) set.lyricist = str(p.lyricist, 190);
  if (p.code !== undefined) set.code = str(p.code, 40);
  if (p.altTitles !== undefined) set.altTitles = (Array.isArray(p.altTitles) ? p.altTitles : []).map((x) => str(x, 200)).filter(Boolean).slice(0, 20);
  if (p.liturgicalUse !== undefined) set.liturgicalUse = p.liturgicalUse === null ? null : !!p.liturgicalUse;
  return set;
}

async function codeTaken(code: string | null | undefined, exceptId?: string) {
  if (!code) return false;
  const rows = await getDb().select({ id: W.id }).from(W).where(eq(W.code, code));
  return rows.some((r) => r.id !== exceptId);
}

export async function createWork(u: PermUser, p: WorkInput & { fromAssetId?: string; arrangementName?: string }) {
  const db = getDb();
  let asset: AssetRow | null = null;
  let meta: { title?: string | null; composer?: string | null; lyricist?: string | null; arranger?: string | null; keyFifths?: number | null; keyMode?: string | null; time?: string | null; tempo?: number | null } = {};
  if (p.fromAssetId) {
    asset = await loadAsset(p.fromAssetId);
    if (!asset || asset.deletedAt) throw new LibError(404, "Không tìm thấy tài nguyên.");
    const pc = await permContext([asset]);
    if (!pc.can(u, "editMeta", asset).allowed) throw new LibError(403, "Bạn không được sửa tài nguyên này.");
    meta = ((asset.metadata as { score?: typeof meta } | null)?.score) ?? (await readScoreMeta(asset)) ?? {};
  }
  const fields = workFields({ title: p.title ?? meta.title ?? asset?.title, composer: p.composer ?? meta.composer ?? null, lyricist: p.lyricist ?? meta.lyricist ?? null, code: p.code, altTitles: p.altTitles, liturgicalUse: p.liturgicalUse });
  if (await codeTaken(fields.code)) throw new LibError(409, "Mã tác phẩm đã có.");
  const work = { id: newId("wrk"), title: fields.title!, composer: fields.composer ?? null, lyricist: fields.lyricist ?? null, code: fields.code ?? null, altTitles: fields.altTitles ?? [], liturgicalUse: fields.liturgicalUse ?? null, ownerId: u.id, createdAt: nowStr() };
  await db.insert(W).values({ ...work, searchText: workSearch(work) });
  await audit(u.id, "work.create", "work", work.id, null, work);
  if (asset) {
    const arr = await createArrangement(u, work.id, {
      name: p.arrangementName || "Bản gốc", kind: "Bản gốc", arranger: meta.arranger ?? null, keySignature: keyName(meta.keyFifths, meta.keyMode), timeSignature: meta.time ?? null, tempo: meta.tempo ?? null,
    });
    await linkAsset(u, asset.id, arr.id);
    return { ...work, arrangementId: arr.id };
  }
  return work;
}

export async function updateWork(u: PermUser, id: string, p: WorkInput) {
  const w = await loadWork(id);
  if (!canEditWork(u, w)) throw new LibError(403, "Chỉ người tạo hoặc Admin 1 sửa được tác phẩm.");
  const set = workFields(p);
  if (set.code && (await codeTaken(set.code, id))) throw new LibError(409, "Mã tác phẩm đã có.");
  const next = { ...w, ...set };
  await getDb().update(W).set({ ...set, searchText: workSearch(next), updatedAt: nowStr() }).where(eq(W.id, id));
  await audit(u.id, "work.update", "work", id, { title: w.title }, set);
  return { ok: true };
}

/** Xóa mềm tác phẩm: phiên bản ẩn theo, tài nguyên bỏ liên kết nhưng KHÔNG bị xóa. */
export async function deleteWork(u: PermUser, id: string) {
  const w = await loadWork(id);
  if (!canEditWork(u, w)) throw new LibError(403, "Chỉ người tạo hoặc Admin 1 xóa được tác phẩm.");
  const db = getDb();
  const arrs = await db.select({ id: R.id }).from(R).where(eq(R.workId, id));
  if (arrs.length) {
    await db.update(schema.mediaAssets).set({ arrangementId: null }).where(inArray(schema.mediaAssets.arrangementId, arrs.map((a) => a.id)));
    await db.update(R).set({ deletedAt: nowStr() }).where(eq(R.workId, id));
  }
  await db.update(W).set({ deletedAt: nowStr() }).where(eq(W.id, id));
  await audit(u.id, "work.delete", "work", id, { title: w.title }, null);
  return { ok: true };
}

export interface ArrInput { name?: string; kind?: string | null; arranger?: string | null; keySignature?: string | null; timeSignature?: string | null; tempo?: number | null; level?: string | null }

function arrFields(p: ArrInput) {
  const set: Partial<ArrRow> = {};
  if (p.name !== undefined) {
    const n = str(p.name, 190);
    if (!n) throw new LibError(400, "Tên phiên bản không được để trống.");
    set.name = n;
  }
  if (p.kind !== undefined) set.kind = str(p.kind, 60);
  if (p.arranger !== undefined) set.arranger = str(p.arranger, 190);
  if (p.keySignature !== undefined) set.keySignature = str(p.keySignature, 20);
  if (p.timeSignature !== undefined) set.timeSignature = str(p.timeSignature, 20);
  if (p.level !== undefined) set.level = str(p.level, 60);
  if (p.tempo !== undefined) {
    const t = Number(p.tempo);
    set.tempo = p.tempo === null || !Number.isFinite(t) || t <= 0 ? null : Math.min(400, Math.round(t));
  }
  return set;
}

/** Ai cũng có thể thêm phiên bản của mình vào một tác phẩm mình thấy (ví dụ bản đệm Organ cho bài của Admin). */
export async function createArrangement(u: PermUser, workId: string, p: ArrInput) {
  await getWork(u, workId);
  const f = arrFields({ name: p.name ?? p.kind ?? "Bản gốc", ...p });
  const row = { id: newId("arr"), workId, name: f.name ?? p.kind ?? "Bản gốc", kind: f.kind ?? null, arranger: f.arranger ?? null, keySignature: f.keySignature ?? null, timeSignature: f.timeSignature ?? null, tempo: f.tempo ?? null, level: f.level ?? null, ownerId: u.id, createdAt: nowStr() };
  await getDb().insert(R).values(row);
  await audit(u.id, "arrangement.create", "arrangement", row.id, null, row);
  return row;
}

export async function updateArrangement(u: PermUser, id: string, p: ArrInput) {
  const a = await loadArrangement(id);
  const w = await loadWork(a.workId);
  if (!canEditWork(u, a) && !canEditWork(u, w)) throw new LibError(403, "Bạn không được sửa phiên bản này.");
  const set = arrFields(p);
  await getDb().update(R).set(set).where(eq(R.id, id));
  await audit(u.id, "arrangement.update", "arrangement", id, { name: a.name }, set);
  return { ok: true };
}

export async function deleteArrangement(u: PermUser, id: string) {
  const a = await loadArrangement(id);
  const w = await loadWork(a.workId);
  if (!canEditWork(u, a) && !canEditWork(u, w)) throw new LibError(403, "Bạn không được xóa phiên bản này.");
  await getDb().update(schema.mediaAssets).set({ arrangementId: null }).where(eq(schema.mediaAssets.arrangementId, id));
  await getDb().update(R).set({ deletedAt: nowStr() }).where(eq(R.id, id));
  await audit(u.id, "arrangement.delete", "arrangement", id, { name: a.name }, null);
  return { ok: true };
}

/** Gắn/bỏ gắn tài nguyên vào phiên bản: cần quyền sửa thông tin tài nguyên và thấy được tác phẩm. */
export async function linkAsset(u: PermUser, assetId: string, arrangementId: string | null) {
  const a = await loadAsset(assetId);
  if (!a || a.deletedAt) throw new LibError(404, "Không tìm thấy tài nguyên.");
  const pc = await permContext([a]);
  if (!pc.can(u, "editMeta", a).allowed) throw new LibError(403, "Bạn không được sửa tài nguyên này.");
  if (arrangementId) {
    const arr = await loadArrangement(arrangementId);
    await getWork(u, arr.workId);
  }
  await getDb().update(schema.mediaAssets).set({ arrangementId, updatedAt: nowStr() }).where(eq(schema.mediaAssets.id, assetId));
  await audit(u.id, arrangementId ? "asset.link_work" : "asset.unlink_work", "asset", assetId, { arrangementId: a.arrangementId }, { arrangementId });
  return { ok: true };
}

/** Tác phẩm/phiên bản đang gắn với một tài nguyên, kèm gợi ý tác phẩm trùng tên để gắn nhanh. */
export async function assetWorkInfo(u: PermUser, a: AssetRow) {
  const db = getDb();
  if (a.arrangementId) {
    const [arr] = await db.select().from(R).where(eq(R.id, a.arrangementId));
    const [w] = arr ? await db.select().from(W).where(eq(W.id, arr.workId)) : [];
    if (arr && w && !arr.deletedAt && !w.deletedAt) return { work: { id: w.id, title: w.title, composer: w.composer }, arrangement: { id: arr.id, name: arr.name }, suggestions: [] };
  }
  const meta = (a.metadata as { score?: { title?: string | null } } | null)?.score;
  const words = normalizeSearch(meta?.title || a.title).split(" ").filter((w) => w.length > 1).slice(0, 4);
  const suggestions = words.length ? (await listWorks(u, words.join(" "), 5)) : [];
  return { work: null, arrangement: null, suggestions: suggestions.map((s) => ({ id: s.id, title: s.title, composer: s.composer })) };
}

const KEYS_MAJOR = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
const KEYS_MINOR = ["Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#"];
/** Tên giọng từ số dấu hóa: 1, "major" → "G"; -3, "minor" → "Cm". */
export function keyName(fifths: number | null | undefined, mode?: string | null): string | null {
  if (fifths == null || fifths < -7 || fifths > 7) return null;
  return mode === "minor" ? `${KEYS_MINOR[fifths + 7]}m` : KEYS_MAJOR[fifths + 7];
}


/**
 * Đọc thông tin MusicXML của một tài nguyên cũ (chưa có metadata), lưu lại vào tài nguyên và asset_parts để lần sau khỏi đọc.
 * Không sửa file. Lỗi đọc thì trả null.
 */
export async function readScoreMeta(a: AssetRow): Promise<ScoreMeta | null> {
  if (a.kind !== "score" || a.ext === "mscz") return null;
  try {
    const db = getDb();
    const [obj] = await db.select().from(schema.storageObjects).where(eq(schema.storageObjects.id, a.storageObjectId));
    if (!obj) return null;
    const res = await serveObject(obj, new Request("http://local/"));
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > 30 * 1024 * 1024) return null;
    const meta = scoreMetadata(isZip(buf) ? extractMxl(buf) : new TextDecoder().decode(buf));
    await db.update(schema.mediaAssets).set({ metadata: { ...((a.metadata as object) ?? {}), score: { ...meta, parts: meta.parts.map((p) => p.name) } } }).where(eq(schema.mediaAssets.id, a.id));
    if (meta.parts.length) {
      await db.insert(schema.assetParts).ignore().values(meta.parts.map((p) => ({ assetId: a.id, partIndex: p.index, partId: p.id, name: p.name.slice(0, 190), instrument: p.instrument?.slice(0, 190) ?? null, staves: p.staves, voices: p.voices })));
    }
    return meta;
  } catch {
    return null;
  }
}
