/**
 * Tải file lên theo từng phần (chunk) để chạy ổn trên Hostinger (giới hạn 120 giây/request).
 * Khởi tạo → gửi các phần theo thứ tự → hoàn tất: tính SHA-256, chống trùng file vật lý,
 * đọc thông tin MusicXML, tạo tài nguyên ở thư viện của người tải.
 * Chống trùng không làm lộ file người khác: chỉ báo "trùng" khi người tải được xem tài nguyên đã có.
 */
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, open, readFile, readdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray, lt } from "drizzle-orm";
import { extractMxl, isZip, scoreMetadata, type ScoreMeta } from "@hocnhac/music-engine";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { mimeFor } from "@/lib/media";
import { audit, loadAsset, permContext } from "./access";
import { addVersion } from "./versions";
import { LibError, newId, nowStr, personalLibrary, updateAsset } from "./ops";
import type { PermUser } from "./permissions";
import { ensureLibrarySchema, sha256File, storageRoot } from "./server";
import { kindForExt, normalizeSearch, titleFromFileName } from "./text";

export const CHUNK_SIZE = 4 * 1024 * 1024;
export const MAX_FILE = 300 * 1024 * 1024;
/** Chỉ nhận loại file học liệu; không nhận file chạy được (html, js, exe…). */
export const ALLOWED_EXT = new Set([
  "musicxml", "xml", "mxl", "mscz", "mid", "midi", "pdf", "mp3", "wav", "m4a", "ogg", "flac", "aac",
  "mp4", "webm", "mov", "m4v", "png", "jpg", "jpeg", "webp", "gif", "doc", "docx", "txt", "rtf", "odt", "sf2", "sty",
]);

export const extOf = (name: string) => (name.match(/\.([a-z0-9]{1,8})$/i)?.[1] ?? "").toLowerCase();

function root(): string {
  const r = storageRoot();
  if (!r) throw new LibError(500, "Máy chủ chưa cấu hình nơi lưu file (STORAGE_ROOT).");
  return r;
}
const tmpDir = () => path.join(root(), ".uploads");
const tmpFile = (id: string) => path.join(tmpDir(), `${id.replace(/[^a-z0-9_]/gi, "")}.part`);

export async function initUpload(u: PermUser, input: { fileName: string; size: number; folderId?: string | null }) {
  await ensureLibrarySchema();
  const fileName = String(input.fileName ?? "").replace(/[\u0000-\u001f/\\]/g, "").trim().slice(0, 200);
  const size = Number(input.size);
  const ext = extOf(fileName);
  if (!fileName || !ext) throw new LibError(400, "Tên file không hợp lệ.");
  if (!ALLOWED_EXT.has(ext)) throw new LibError(400, `Chưa nhận loại file .${ext}.`);
  if (!Number.isFinite(size) || size <= 0) throw new LibError(400, "File rỗng.");
  if (size > MAX_FILE) throw new LibError(413, `File lớn hơn ${MAX_FILE / 1024 / 1024} MB.`);
  await mkdir(tmpDir(), { recursive: true });
  await cleanupStale();
  const id = newId("upl");
  await getDb().insert(schema.uploadSessions).values({ id, userId: u.id, fileName, size, received: 0, status: "open", targetFolderId: input.folderId || null, createdAt: nowStr() });
  await (await open(tmpFile(id), "w")).close();
  return { id, chunkSize: CHUNK_SIZE };
}

async function loadSession(u: PermUser, id: string) {
  const [s] = await getDb().select().from(schema.uploadSessions).where(eq(schema.uploadSessions.id, id));
  if (!s || s.userId !== u.id) throw new LibError(404, "Không tìm thấy phiên tải lên.");
  return s;
}

/** Nhận một phần. offset phải đúng số byte đã nhận (gửi lại phần cũ sau khi rớt mạng thì bỏ qua). */
export async function putChunk(u: PermUser, id: string, offset: number, body: ReadableStream<Uint8Array> | null) {
  const s = await loadSession(u, id);
  if (s.status !== "open") throw new LibError(409, "Phiên tải lên đã đóng.");
  const file = tmpFile(id);
  const have = existsSync(file) ? (await stat(file)).size : 0;
  if (offset < have) return { received: have };
  if (offset !== have || !body) throw new LibError(409, "Sai vị trí phần file.", { received: have });
  const out = createWriteStream(file, { flags: "a" });
  let n = 0;
  try {
    const reader = body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > CHUNK_SIZE + 1024 || have + n > s.size) throw new LibError(413, "Phần file quá lớn.");
      if (!out.write(value)) await new Promise<void>((r) => out.once("drain", () => r()));
    }
  } finally {
    await new Promise<void>((r) => out.end(() => r()));
  }
  const received = (await stat(file)).size;
  await getDb().update(schema.uploadSessions).set({ received }).where(eq(schema.uploadSessions.id, id));
  return { received };
}

export interface CompleteInput {
  title?: string; folderId?: string | null; categoryIds?: string[];
  /** Tải làm phiên bản mới của tài nguyên này thay vì tạo tài nguyên mới. */
  replaceAssetId?: string; updateLessons?: "all" | "none" | string[]; note?: string;
}

export async function completeUpload(u: PermUser, id: string, input: CompleteInput = {}) {
  const s = await loadSession(u, id);
  if (s.status !== "open") throw new LibError(409, "Phiên tải lên đã đóng.");
  const file = tmpFile(id);
  const size = existsSync(file) ? (await stat(file)).size : -1;
  if (size !== s.size) throw new LibError(409, "File chưa tải đủ.", { received: Math.max(0, size) });
  const db = getDb();
  if (input.replaceAssetId) {
    // Kiểm quyền và loại file trước khi xử lý (không để file lạ thay vào bài học).
    const target = await loadAsset(input.replaceAssetId);
    if (!target || target.deletedAt) throw new LibError(404, "Không tìm thấy tài nguyên.");
    if (!(await permContext([target])).can(u, "createVersion", target).allowed) throw new LibError(403, "Bạn không được tạo phiên bản mới cho tài nguyên này.");
    if (kindForExt(extOf(s.fileName)) !== target.kind) throw new LibError(400, "Phiên bản mới phải cùng loại file với bản cũ.");
  }
  await db.update(schema.uploadSessions).set({ status: "processing" }).where(eq(schema.uploadSessions.id, id));
  try {
    const ext = extOf(s.fileName);
    const kind = kindForExt(ext);
    const sha = await sha256File(file);
    let meta: ScoreMeta | null = null;
    if (kind === "score" && ext !== "mscz") {
      try {
        const buf = new Uint8Array(await readFile(file));
        meta = scoreMetadata(isZip(buf) ? extractMxl(buf) : new TextDecoder().decode(buf));
      } catch {
        meta = null; // File hỏng hoặc không phải MusicXML: vẫn lưu, để Chờ phân loại.
      }
    }

    // Chống trùng file vật lý: cùng SHA-256 thì dùng chung bản ghi, không lưu thêm.
    const same = await db.select().from(schema.storageObjects).where(and(eq(schema.storageObjects.sha256, sha), eq(schema.storageObjects.missing, false)));
    let objectId: string;
    if (same.length) {
      objectId = same[0].id;
      await rm(file, { force: true });
    } else {
      const key = path.posix.join("objects", sha.slice(0, 2), `${sha}.${ext}`);
      const dest = path.join(root(), key);
      await mkdir(path.dirname(dest), { recursive: true });
      await rename(file, dest);
      objectId = newId("obj");
      await db.insert(schema.storageObjects).values({ id: objectId, provider: "local", objectKey: key, sha256: sha, size, mime: mimeFor(`x.${ext}`), ext, missing: false, createdAt: nowStr() });
    }

    if (input.replaceAssetId) {
      const r = await addVersion(u, input.replaceAssetId, objectId, { note: input.note ?? null, updateLessons: input.updateLessons ?? "none" });
      if (meta) await db.update(schema.mediaAssets).set({ metadata: { score: { ...meta, parts: meta.parts.map((p) => p.name) } } }).where(eq(schema.mediaAssets.id, input.replaceAssetId));
      if (meta?.parts.length) {
        await db.delete(schema.assetParts).where(eq(schema.assetParts.assetId, input.replaceAssetId));
        await db.insert(schema.assetParts).values(meta.parts.map((p) => ({ assetId: input.replaceAssetId!, partIndex: p.index, partId: p.id, name: p.name.slice(0, 190), instrument: p.instrument?.slice(0, 190) ?? null, staves: p.staves, voices: p.voices })));
      }
      await db.update(schema.uploadSessions).set({ status: "done" }).where(eq(schema.uploadSessions.id, id));
      return { assetId: input.replaceAssetId, title: s.fileName, kind, duplicates: [], parts: meta?.parts.length ?? 0, folderError: null, version: r };
    }

    // Báo trùng chỉ với tài nguyên người tải được thấy (không lộ file của người khác).
    const sameAssets = same.length ? await db.select().from(schema.mediaAssets).where(inArray(schema.mediaAssets.storageObjectId, same.map((o) => o.id))) : [];
    const pc = sameAssets.length ? await permContext(sameAssets) : null;
    const visibleDupes = sameAssets.filter((a) => !a.deletedAt && pc!.can(u, "view", a).allowed).map((a) => ({ id: a.id, title: a.title }));

    const title = (input.title && String(input.title).trim().slice(0, 200)) || meta?.title || titleFromFileName(s.fileName);
    const assetId = newId("ast");
    const libraryId = await personalLibrary(u);
    const folderId = input.folderId ?? s.targetFolderId;
    await db.insert(schema.mediaAssets).values({
      id: assetId, title, originalName: s.fileName, kind, ext, storageObjectId: objectId, libraryId, ownerId: u.id, status: "approved", visibility: "private",
      searchText: normalizeSearch(`${title} ${s.fileName} ${meta?.composer ?? ""} ${meta?.lyricist ?? ""}`),
      metadata: meta ? { score: { ...meta, parts: meta.parts.map((p) => p.name) } } : null,
      needsReview: visibleDupes.length ? "duplicate" : folderId ? null : "unclassified",
      createdBy: u.id, createdAt: nowStr(),
    });
    await db.insert(schema.assetVersions).values({ id: newId("ver"), assetId, storageObjectId: objectId, versionNo: 1, note: "Tải lên", createdBy: u.id, createdAt: nowStr() });
    if (meta?.parts.length) {
      await db.insert(schema.assetParts).values(meta.parts.map((p) => ({ assetId, partIndex: p.index, partId: p.id, name: p.name.slice(0, 190), instrument: p.instrument?.slice(0, 190) ?? null, staves: p.staves, voices: p.voices })));
    }
    await db.update(schema.uploadSessions).set({ status: "done" }).where(eq(schema.uploadSessions.id, id));
    await audit(u.id, "asset.upload", "asset", assetId, null, { fileName: s.fileName, size, sha256: sha, reusedObject: same.length > 0 });
    // Thư mục/danh mục đi qua cùng đường kiểm quyền với thao tác sửa thông tin.
    let folderError: string | null = null;
    if (folderId || input.categoryIds?.length) {
      try {
        await updateAsset(u, assetId, { addFolderId: folderId || undefined, categoryIds: input.categoryIds });
      } catch (e) {
        folderError = e instanceof Error ? e.message : String(e);
        await db.update(schema.mediaAssets).set({ needsReview: "unclassified" }).where(eq(schema.mediaAssets.id, assetId));
      }
    }
    return { assetId, title, kind, duplicates: visibleDupes, parts: meta?.parts.length ?? 0, folderError };
  } catch (e) {
    await db.update(schema.uploadSessions).set({ status: "failed" }).where(eq(schema.uploadSessions.id, id));
    throw e;
  }
}

export async function cancelUpload(u: PermUser, id: string) {
  await loadSession(u, id);
  await rm(tmpFile(id), { force: true });
  await getDb().update(schema.uploadSessions).set({ status: "cancelled" }).where(eq(schema.uploadSessions.id, id));
  return { ok: true };
}

/** Dọn phần file tải dở quá 24 giờ. */
async function cleanupStale() {
  const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 19).replace("T", " ");
  const db = getDb();
  const old = await db.select({ id: schema.uploadSessions.id }).from(schema.uploadSessions).where(and(eq(schema.uploadSessions.status, "open"), lt(schema.uploadSessions.createdAt, cutoff))).limit(100);
  for (const o of old) await rm(tmpFile(o.id), { force: true });
  if (old.length) await db.update(schema.uploadSessions).set({ status: "expired" }).where(inArray(schema.uploadSessions.id, old.map((o) => o.id)));
  // File .part mồ côi (không còn phiên nào mở).
  const names = await readdir(tmpDir()).catch(() => [] as string[]);
  if (names.length > 200) {
    const open_ = new Set((await db.select({ id: schema.uploadSessions.id }).from(schema.uploadSessions).where(eq(schema.uploadSessions.status, "open"))).map((x) => `${x.id}.part`));
    for (const n of names) if (!open_.has(n)) await rm(path.join(tmpDir(), n), { force: true });
  }
}
