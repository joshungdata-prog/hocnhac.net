/**
 * Phần chạy trên server của Media Library: tạo bảng (idempotent), dựng thư viện từ dữ liệu cũ,
 * kiểm kê file, tìm file vật lý. Chỉ THÊM dữ liệu vào bảng mới; bảng cũ và file cũ không bị sửa.
 */
import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { sql } from "drizzle-orm";
import { LIBRARY_DDL, schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { localMediaRoot } from "@/lib/media";
import { buildLegacyPlan, type LegacyCatalogNode } from "./legacy-plan";

const nowStr = () => new Date().toISOString().slice(0, 19).replace("T", " ");

type Exec = (q: string) => Promise<unknown>;
const g = globalThis as unknown as { __hnLibReady?: Promise<void> };

/** Tạo các bảng thư viện nếu chưa có. Lỗi "trùng chỉ mục" (đã tạo) được bỏ qua. */
export async function runLibraryDdl(exec: Exec) {
  for (const stmt of LIBRARY_DDL) {
    try {
      await exec(stmt);
    } catch (e) {
      if (isDuplicateIndex(e)) continue;
      throw e;
    }
  }
}

/** Lỗi "chỉ mục đã có" (1061). Drizzle bọc lỗi mysql2 trong "Failed query", mã nằm ở cause. */
export function isDuplicateIndex(e: unknown): boolean {
  for (let cur = e as { code?: string; errno?: number; cause?: unknown } | undefined, n = 0; cur && n < 5; cur = cur.cause as typeof cur, n++) {
    if (cur.code === "ER_DUP_KEYNAME" || cur.errno === 1061) return true;
  }
  return false;
}

export function ensureLibrarySchema(): Promise<void> {
  g.__hnLibReady ??= (async () => {
    const db = getDb();
    await runLibraryDdl((q) => db.execute(sql.raw(q)));
  })().catch((e) => {
    g.__hnLibReady = undefined;
    throw e;
  });
  return g.__hnLibReady;
}

/** Đã dựng thư viện từ dữ liệu cũ chưa. */
export async function librarySynced(): Promise<boolean> {
  await ensureLibrarySchema();
  const rows = await getDb().select().from(schema.libraryMigrations).where(sql`${schema.libraryMigrations.key} = 'legacy-sync-v1'`);
  return rows.length > 0;
}

/** Dựng thư viện từ bảng cũ. Chạy lại an toàn: bản ghi đã có thì bỏ qua (INSERT IGNORE). */
export async function syncLegacyLibrary() {
  await ensureLibrarySchema();
  const db = getDb();
  const [media, folders, lessons, courses, users, docs] = await Promise.all([
    db.select().from(schema.media),
    db.select().from(schema.mediaFolders),
    db.select({ id: schema.lessons.id, title: schema.lessons.title, legacy: schema.lessons.legacy }).from(schema.lessons),
    db.select({ id: schema.courses.id, ownerId: schema.courses.ownerId }).from(schema.courses),
    db.select({ id: schema.users.id, name: schema.users.name, role: schema.users.role }).from(schema.users),
    db.select().from(schema.siteDocuments),
  ]);
  const courseOwner = new Map(courses.map((c) => [c.id, c.ownerId]));
  const doc = (k: string) => docs.find((d) => d.key === k)?.value;
  const plan = buildLegacyPlan({
    now: nowStr(),
    media: media.map((m) => ({ id: m.id, name: m.name, title: m.title, ext: m.ext, size: m.size, objectKey: m.objectKey, folderId: m.folderId, ownerId: m.ownerId, createdAt: m.createdAt })),
    folders: folders.map((f) => ({ id: f.id, name: f.name, parentId: f.parentId || null, ownerId: f.ownerId, sortOrder: f.sortOrder })),
    lessons: lessons.map((l) => {
      const lg = (l.legacy ?? {}) as Record<string, unknown>;
      const cids = [lg.course_id, ...(Array.isArray(lg.course_ids) ? lg.course_ids : [])].map(String).filter(Boolean);
      return { id: l.id, title: l.title, legacy: lg, ownerId: cids.map((c) => courseOwner.get(c)).find(Boolean) ?? null };
    }),
    catalogNodes: (Array.isArray(doc("catalog_nodes")) ? doc("catalog_nodes") : []) as LegacyCatalogNode[],
    catalogLinks: (doc("catalog_links") ?? {}) as Record<string, string[]>,
    users: users.map((u) => ({ id: u.id, name: u.name, role: u.role })),
  });
  await db.transaction(async (tx) => {
    const ins = async <T extends Record<string, unknown>>(table: Parameters<typeof tx.insert>[0], rows: T[]) => {
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (chunk.length) await tx.insert(table).ignore().values(chunk as any);
      }
    };
    await ins(schema.libraries, plan.libraries);
    await ins(schema.libraryFolders, plan.folders);
    await ins(schema.storageObjects, plan.objects);
    await ins(schema.mediaAssets, plan.assets);
    await ins(schema.folderItems, plan.folderItems);
    await ins(schema.lessonAssets, plan.lessonAssets);
    await ins(schema.categories, plan.categories);
    await ins(schema.entityCategories, plan.entityCategories);
  });
  const summary = {
    libraries: plan.libraries.length, folders: plan.folders.length, objects: plan.objects.length, assets: plan.assets.length,
    lessonAssets: plan.lessonAssets.length, categories: plan.categories.length, ...plan.report,
  };
  await db.insert(schema.libraryMigrations).values({ key: "legacy-sync-v1", appliedAt: nowStr(), summary }).onDuplicateKeyUpdate({ set: { summary, appliedAt: nowStr() } });
  return summary;
}

/** Thư mục gốc cho file mới (ngoài thư mục app, vì mỗi lần deploy app được dựng lại). */
export function storageRoot(env = process.env): string | null {
  if (env.STORAGE_ROOT) return env.STORAGE_ROOT;
  const home = process.env.HOME;
  return home ? path.join(home, "hocnhac-storage") : null;
}

/** Đường dẫn tuyệt đối của một file vật lý, hoặc null. Luôn ghép từ thư mục gốc cố định. */
export function resolveObjectPath(obj: { provider: string; objectKey: string }): string | null {
  const key = obj.objectKey.replace(/\\/g, "/");
  if (key.includes("\0") || key.split("/").includes("..") || path.isAbsolute(key)) return null;
  const root = obj.provider === "legacy-hostinger" ? localMediaRoot() : obj.provider === "local" ? storageRoot() : null;
  if (!root) return null;
  const full = path.resolve(root, key);
  if (!full.startsWith(path.resolve(root) + path.sep)) return null;
  return full;
}

export function sha256File(file: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = createHash("sha256");
    createReadStream(file).on("data", (d) => h.update(d)).on("end", () => resolve(h.digest("hex"))).on("error", reject);
  });
}

/** Kiểm kê: tính SHA-256, kích thước và đánh dấu file thiếu. Chỉ đọc file, giới hạn số file mỗi lần (120 giây/request). */
export async function inventoryObjects(limit = 200) {
  await ensureLibrarySchema();
  const db = getDb();
  const rows = await db.select().from(schema.storageObjects).where(sql`${schema.storageObjects.sha256} is null and ${schema.storageObjects.missing} = false`).limit(limit);
  let hashed = 0;
  let missing = 0;
  const started = Date.now();
  for (const o of rows) {
    if (Date.now() - started > 60_000) break;
    const file = resolveObjectPath(o);
    if (!file || !existsSync(file)) {
      missing++;
      await db.update(schema.storageObjects).set({ missing: true }).where(sql`${schema.storageObjects.id} = ${o.id}`);
      continue;
    }
    const [st, sha] = await Promise.all([stat(file), sha256File(file)]);
    await db.update(schema.storageObjects).set({ sha256: sha, size: st.size }).where(sql`${schema.storageObjects.id} = ${o.id}`);
    hashed++;
  }
  const [{ n_left: left }] = (await db.execute(sql`select count(*) as n_left from storage_objects where sha256 is null and missing = false`))[0] as unknown as { n_left: number }[];
  return { hashed, missing, remaining: Number(left) };
}
