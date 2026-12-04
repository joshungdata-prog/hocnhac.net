/**
 * Kế hoạch dựng thư viện từ dữ liệu cũ (phương án mục 10). Hàm thuần, chạy lại cho cùng kết quả:
 * ID sinh từ khóa cố định nên áp dụng nhiều lần không nhân bản. Không xóa, không dời, không đổi chủ file nào.
 */
import { createHash } from "node:crypto";
import { DEFAULT_CATEGORIES, type CatSeed } from "./default-categories";
import { kindForExt, normalizeSearch, titleFromFileName } from "./text";

export const COMMON_LIBRARY_ID = "lib_common";
export const LEGACY_CATALOG_ROOT = "cat_legacy_root";

export const stableId = (prefix: string, key: string) => `${prefix}_${createHash("sha1").update(key).digest("hex").slice(0, 16)}`;

export interface LegacyMediaRow {
  id: string;
  name: string | null;
  title: string | null;
  ext: string | null;
  size: number | null;
  objectKey: string;
  folderId: string | null;
  ownerId: string | null;
  createdAt: string | null;
}
export interface LegacyFolderRow { id: string; name: string; parentId: string | null; ownerId: string | null; sortOrder: number | null }
export interface LegacyLessonRow { id: string; title: string; legacy: Record<string, unknown>; ownerId: string | null }
export interface LegacyCatalogNode { id: string; parent?: string | null; name: string; hidden?: boolean }
export interface LegacyUser { id: string; name: string | null; role: string }

export interface PlanInput {
  media: LegacyMediaRow[];
  folders: LegacyFolderRow[];
  lessons: LegacyLessonRow[];
  catalogNodes: LegacyCatalogNode[];
  catalogLinks: Record<string, string[]>;
  users: LegacyUser[];
  now: string;
}

export interface Plan {
  libraries: { id: string; kind: string; ownerId: string | null; name: string; createdAt: string }[];
  folders: { id: string; libraryId: string; parentId: string | null; name: string; sortOrder: number; ownerId: string | null; legacyFolderId: string | null; createdAt: string }[];
  objects: { id: string; provider: string; objectKey: string; size: number | null; ext: string | null; createdAt: string }[];
  assets: {
    id: string; title: string; originalName: string | null; kind: string; ext: string | null; storageObjectId: string; libraryId: string;
    ownerId: string | null; status: string; visibility: string; searchText: string; needsReview: string | null; legacyMediaId: string | null; createdAt: string;
  }[];
  folderItems: { folderId: string; assetId: string; sortOrder: number }[];
  lessonAssets: { lessonId: string; role: string; assetId: string; sortOrder: number; legacyField: string }[];
  categories: { id: string; parentId: string | null; name: string; sortOrder: number; hidden: boolean; legacyNodeId: string | null; createdAt: string }[];
  entityCategories: { entityType: string; entityId: string; categoryId: string }[];
  report: { media: number; lessonRefs: number; lessonRefsResolved: number; orphanFiles: string[]; skippedRefs: string[] };
}

/** Trường bài học cũ → vai trò tài nguyên. */
const LESSON_FIELDS: Record<string, string> = { xml: "score", backing: "beat", sample: "vocal", pdf: "pdf", video: "video", home_image: "image", xml_source: "extra" };

function normKey(p: string): string | null {
  let s = String(p ?? "").trim().replace(/\\/g, "/");
  try {
    s = decodeURIComponent(s);
  } catch {
    return null;
  }
  s = s.replace(/^https?:\/\/(www\.)?hocnhac\.net\//i, "").replace(/^\.?\/+/, "");
  if (!s.startsWith("uploads/") || s.split("/").includes("..")) return null;
  return s;
}

/** Mọi chuỗi "uploads/..." trong một giá trị JSON, kèm đường dẫn trường. */
function findUploadRefs(v: unknown, path: string, out: { path: string; key: string }[]) {
  if (typeof v === "string") {
    for (const m of v.matchAll(/(?:https?:\/\/(?:www\.)?hocnhac\.net\/|\/)?uploads\/[^"'\s\\)<>]+/gi)) {
      const k = normKey(m[0]);
      if (k) out.push({ path, key: k });
    }
  } else if (Array.isArray(v)) v.forEach((x, i) => findUploadRefs(x, `${path}[${i}]`, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) findUploadRefs(x, path ? `${path}.${k}` : k, out);
}

export function buildLegacyPlan(inp: PlanInput): Plan {
  const now = inp.now;
  const userName = new Map(inp.users.map((u) => [u.id, u.name || u.id]));
  const plan: Plan = {
    libraries: [{ id: COMMON_LIBRARY_ID, kind: "common", ownerId: null, name: "Thư viện chung Học Nhạc", createdAt: now }],
    folders: [], objects: [], assets: [], folderItems: [], lessonAssets: [], categories: [], entityCategories: [],
    report: { media: inp.media.length, lessonRefs: 0, lessonRefsResolved: 0, orphanFiles: [], skippedRefs: [] },
  };
  const libs = new Map<string, string>();
  const personal = (ownerId: string | null) => {
    if (!ownerId) return COMMON_LIBRARY_ID;
    let id = libs.get(ownerId);
    if (!id) {
      id = stableId("lib", `personal:${ownerId}`);
      libs.set(ownerId, id);
      plan.libraries.push({ id, kind: "personal", ownerId, name: `Thư viện của ${userName.get(ownerId) ?? ownerId}`, createdAt: now });
    }
    return id;
  };
  // Mọi giáo viên/Admin có thư viện cá nhân, kể cả chưa có file.
  for (const u of inp.users) if (u.role === "admin" || u.role === "teacher") personal(u.id);

  // Thư mục cũ → thư mục trong thư viện cá nhân của chủ (giữ cha/con nếu có).
  // Thư mục cũ thường không ghi chủ: lấy chủ của phần lớn file trong thư mục, rồi tới Admin 1 đầu tiên.
  const firstAdmin = inp.users.find((u) => u.role === "admin")?.id ?? null;
  const folderOwner = (f: LegacyFolderRow) => {
    if (f.ownerId) return f.ownerId;
    const count = new Map<string, number>();
    for (const m of inp.media) if (m.folderId === f.id && m.ownerId) count.set(m.ownerId, (count.get(m.ownerId) ?? 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? firstAdmin;
  };
  const folderLib = new Map<string, string>();
  for (const f of inp.folders) {
    const lib = personal(folderOwner(f));
    folderLib.set(f.id, lib);
    plan.folders.push({
      id: stableId("fld", `legacy:${f.id}`), libraryId: lib, parentId: f.parentId ? stableId("fld", `legacy:${f.parentId}`) : null,
      name: f.name, sortOrder: f.sortOrder ?? 0, ownerId: folderOwner(f), legacyFolderId: f.id, createdAt: now,
    });
  }

  // File vật lý + tài nguyên logic (giữ ID media cũ).
  const byKey = new Map<string, string>();
  const objectFor = (key: string, size: number | null, ext: string | null) => {
    const id = stableId("obj", `legacy-hostinger:${key}`);
    if (!byKey.has(key)) {
      byKey.set(key, id);
      plan.objects.push({ id, provider: "legacy-hostinger", objectKey: key, size, ext, createdAt: now });
    }
    return id;
  };
  const assetByKey = new Map<string, string>();
  for (const m of inp.media) {
    const key = normKey(m.objectKey) ?? m.objectKey.replace(/^\/+/, "");
    const ext = (m.ext || key.split(".").pop() || "").toLowerCase();
    const raw = (m.title || "").trim();
    // Tiêu đề cũ thường là tên file ("115153-a92c46-ave-maria.musicxml"): làm gọn cho dễ đọc.
    const title = !raw || /^\d{6}-[0-9a-f]{6}-/i.test(raw) || /\.[a-z0-9]{2,8}$/i.test(raw) ? titleFromFileName(raw || m.name || key) : raw;
    const lib = personal(m.ownerId);
    plan.assets.push({
      id: m.id, title, originalName: m.name, kind: kindForExt(ext), ext, storageObjectId: objectFor(key, m.size, ext), libraryId: lib,
      ownerId: m.ownerId, status: "approved", visibility: "private", searchText: normalizeSearch(`${title} ${m.name ?? ""}`),
      needsReview: m.folderId ? null : "unclassified", legacyMediaId: m.id, createdAt: m.createdAt || now,
    });
    if (!assetByKey.has(key)) assetByKey.set(key, m.id);
    if (m.folderId && folderLib.get(m.folderId) === lib) plan.folderItems.push({ folderId: stableId("fld", `legacy:${m.folderId}`), assetId: m.id, sortOrder: 0 });
  }

  // Liên kết bài học → tài nguyên. File bài học dùng nhưng chưa có bản ghi media: tạo tài nguyên Chờ phân loại.
  for (const l of inp.lessons) {
    const refs: { path: string; key: string }[] = [];
    for (const [field, v] of Object.entries(l.legacy)) findUploadRefs(v, field, refs);
    const seen = new Set<string>();
    let order = 0;
    for (const r of refs) {
      const top = r.path.split(/[.[]/)[0];
      const role = r.path === top && LESSON_FIELDS[top] ? LESSON_FIELDS[top] : "extra";
      const dedupe = `${role}|${r.key}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      plan.report.lessonRefs++;
      let assetId = assetByKey.get(r.key);
      if (assetId) plan.report.lessonRefsResolved++;
      else {
        assetId = stableId("ast", `legacy-file:${r.key}`);
        assetByKey.set(r.key, assetId);
        const ext = (r.key.split(".").pop() || "").toLowerCase();
        const title = titleFromFileName(r.key);
        plan.assets.push({
          id: assetId, title, originalName: r.key.split("/").pop() ?? r.key, kind: kindForExt(ext), ext, storageObjectId: objectFor(r.key, null, ext),
          libraryId: personal(l.ownerId), ownerId: l.ownerId, status: "approved", visibility: "private", searchText: normalizeSearch(title),
          needsReview: "no-media-record", legacyMediaId: null, createdAt: now,
        });
        plan.report.orphanFiles.push(r.key);
      }
      plan.lessonAssets.push({ lessonId: l.id, role, assetId, sortOrder: order++, legacyField: r.path.slice(0, 60) });
    }
  }

  // Danh mục mặc định theo đặc tả + cây danh mục bài học cũ (giữ nguyên dưới một nhánh riêng).
  const addSeed = (nodes: CatSeed[], parentId: string | null, path: string) =>
    nodes.forEach((n, i) => {
      const p = `${path}/${n.n}`;
      const id = stableId("cat", `seed:${p}`);
      plan.categories.push({ id, parentId, name: n.n, sortOrder: i, hidden: false, legacyNodeId: null, createdAt: now });
      if (n.c) addSeed(n.c, id, p);
    });
  addSeed(DEFAULT_CATEGORIES, null, "");
  if (inp.catalogNodes.length) {
    plan.categories.push({ id: LEGACY_CATALOG_ROOT, parentId: null, name: "Danh mục bài học (bản cũ)", sortOrder: 99, hidden: false, legacyNodeId: null, createdAt: now });
    inp.catalogNodes.forEach((n, i) =>
      plan.categories.push({
        id: stableId("cat", `legacy:${n.id}`), parentId: n.parent ? stableId("cat", `legacy:${n.parent}`) : LEGACY_CATALOG_ROOT,
        name: n.name, sortOrder: i, hidden: !!n.hidden, legacyNodeId: n.id, createdAt: now,
      }),
    );
    const known = new Set(inp.catalogNodes.map((n) => n.id));
    for (const [lessonId, ids] of Object.entries(inp.catalogLinks)) {
      for (const c of ids ?? []) if (known.has(c)) plan.entityCategories.push({ entityType: "lesson", entityId: lessonId, categoryId: stableId("cat", `legacy:${c}`) });
    }
  }
  return plan;
}
