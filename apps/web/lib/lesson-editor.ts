/**
 * Soạn bài trên web mới. Luật chép từ admin_save_lesson / teacher_save_lesson của V10.14F:
 * - Admin 1 sửa mọi bài; lưu là duyệt luôn.
 * - Giáo viên chỉ sửa bài thuộc giáo trình mình sở hữu; lưu xong bài về "chờ duyệt";
 *   không gỡ được liên kết của bài khỏi giáo trình của người khác; module bị Admin 1 ẩn thì giữ nguyên dữ liệu cũ.
 * File bản nhạc, beat, vocal, PDF chọn từ Media Library theo ID (lesson_assets), không nhân bản file.
 */
import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { audit, loadAsset, permContext } from "@/lib/library/access";
import { LibError, nowStr } from "@/lib/library/ops";
import type { PermUser } from "@/lib/library/permissions";
import { AUTO_PIANO, brassEditOf, cleanBrassEdit, setBrassEdit, type BrassEdit, cleanModules, defaultModules, mergeModules, MODULE_CATALOG, MODULE_FILE_FIELDS, moduleConfig, setModuleFile, type ModuleFileField, type AutoPianoField } from "@/lib/lesson-modules";

const L = schema.lessons;
const CL = schema.courseLessons;
const LA = schema.lessonAssets;

/** Trường file của bài cũ → vai trò trong lesson_assets, và loại tài nguyên được phép. */
export const FILE_FIELDS = {
  xml: { role: "score", kinds: ["score"], exts: ["xml", "musicxml", "mxl"], label: "Bản nhạc tương tác (MusicXML)" },
  backing: { role: "beat", kinds: ["audio"], exts: null, label: "Beat (nhạc đệm)" },
  sample: { role: "vocal", kinds: ["audio"], exts: null, label: "Vocal / audio mẫu" },
  pdf: { role: "pdf", kinds: ["pdf"], exts: null, label: "PDF bản nhạc" },
  solfegeXml: { role: "solfege-score", kinds: ["score"], exts: ["xml", "musicxml", "mxl"], label: "Bản nhạc cho Xướng âm (MusicXML)" },
  drumXml: { role: "drum-score", kinds: ["score"], exts: ["xml", "musicxml", "mxl"], label: "Bản trống (MusicXML)" },
  drumBeat: { role: "drum-beat", kinds: ["audio"], exts: null, label: "Nhạc beat cho Học trống" },
  brassXml: { role: "brass-score", kinds: ["score"], exts: ["xml", "musicxml", "mxl"], label: "Tổng phổ Học kèn (MusicXML)" },
  brassBeat: { role: "brass-beat", kinds: ["audio"], exts: null, label: "Nhạc beat cho Học kèn" },
  bandBeat: { role: "band-beat", kinds: ["audio"], exts: null, label: "Beat riêng cho Band Studio" },
  bandVocal: { role: "band-vocal", kinds: ["audio"], exts: null, label: "Vocal riêng cho Band Studio" },
} as const;
export type FileField = keyof typeof FILE_FIELDS;

type Legacy = Record<string, unknown>;
const isAdmin = (u: PermUser) => u.active && u.role === "admin";
const isTeacher = (u: PermUser) => u.active && u.role === "teacher";
const str = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
const int = (v: unknown, def: number, lo: number, hi: number) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def;
};
const isoNow = () => new Date().toISOString().replace(/\.\d{3}Z$/, "+00:00");

/** tnm_teacher_module_keys: danh sách riêng của giáo viên, không có thì theo cài đặt chung, không có nữa thì tất cả. */
async function teacherModuleKeys(userId: string): Promise<string[]> {
  const all = MODULE_CATALOG.map((m) => m[0] as string);
  const db = getDb();
  const [u] = await db.select({ legacy: schema.users.legacy }).from(schema.users).where(eq(schema.users.id, userId));
  let saved = (u?.legacy as Legacy | undefined)?.teacher_module_permissions;
  if (!Array.isArray(saved)) {
    const [s] = await db.select().from(schema.siteDocuments).where(eq(schema.siteDocuments.key, "settings"));
    const v = typeof s?.value === "string" ? (() => { try { return JSON.parse(s.value as string); } catch { return null; } })() : s?.value;
    saved = (v as Legacy | null | undefined)?.teacher_modules_visible;
  }
  if (!Array.isArray(saved)) return all;
  const set = new Set(saved.map(String));
  return all.filter((k) => set.has(k));
}

export async function ownedCourseIds(u: PermUser): Promise<Set<string>> {
  const rows = await getDb().select({ id: schema.courses.id }).from(schema.courses).where(eq(schema.courses.ownerId, u.id));
  return new Set(rows.map((r) => r.id));
}

/** Giáo trình người này được gắn bài vào. */
export async function editorCourses(u: PermUser) {
  const db = getDb();
  if (!isAdmin(u) && !isTeacher(u)) throw new LibError(403, "Không có quyền soạn bài.");
  // Giáo trình trong thùng rác không gắn thêm bài được.
  const rows = (await db.select({ id: schema.courses.id, name: schema.courses.name, ownerId: schema.courses.ownerId, approvalStatus: schema.courses.approvalStatus }).from(schema.courses).orderBy(asc(schema.courses.name)))
    .filter((c) => c.approvalStatus !== "deleted").map(({ approvalStatus: _s, ...c }) => c);
  return isAdmin(u) ? rows : rows.filter((c) => c.ownerId === u.id);
}

/** Danh sách bài người này sửa được (Admin: tất cả; giáo viên: bài trong giáo trình mình sở hữu). */
export async function editableLessons(u: PermUser) {
  const db = getDb();
  const courses = await editorCourses(u);
  const links = await db.select().from(CL);
  const ids = isAdmin(u) ? null : new Set(links.filter((l) => courses.some((c) => c.id === l.courseId)).map((l) => l.lessonId));
  const rows = await db.select({ id: L.id, title: L.title, lessonCode: L.lessonCode, accessType: L.accessType, approvalStatus: L.approvalStatus, updatedAt: L.updatedAt, legacy: L.legacy }).from(L).orderBy(asc(L.title));
  const allCourses = await db.select({ id: schema.courses.id, name: schema.courses.name }).from(schema.courses);
  const name = new Map(allCourses.map((c) => [c.id, c.name]));
  return {
    courses,
    lessons: rows.filter((r) => !ids || ids.has(r.id)).map((r) => {
      const mine = links.filter((l) => l.lessonId === r.id).sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
      const lg = r.legacy as Legacy;
      return {
        id: r.id, title: r.title, lessonCode: r.lessonCode, accessType: r.accessType ?? "private", approvalStatus: r.approvalStatus ?? "approved", updatedAt: r.updatedAt,
        courses: mine.map((l) => ({ id: l.courseId, name: name.get(l.courseId) ?? l.courseId, order: l.sortOrder })), hasScore: !!lg.xml,
        deletedAt: r.approvalStatus === "deleted" ? String(lg.deleted_at ?? "") : null,
      };
    }),
  };
}

export async function loadEditable(u: PermUser, id: string) {
  const db = getDb();
  const [row] = await db.select().from(L).where(eq(L.id, id));
  if (!row) throw new LibError(404, "Không tìm thấy bài học.");
  const links = await db.select().from(CL).where(eq(CL.lessonId, id));
  if (!isAdmin(u)) {
    if (!isTeacher(u)) throw new LibError(403, "Không có quyền soạn bài.");
    const owned = await ownedCourseIds(u);
    if (!links.some((l) => owned.has(l.courseId))) throw new LibError(403, "Không có quyền sửa bài học này.");
  }
  return { row, links };
}

/** Dữ liệu cho form soạn bài. */
export async function lessonForEdit(u: PermUser, id: string) {
  const { row, links } = await loadEditable(u, id);
  const lg = row.legacy as Legacy;
  const db = getDb();
  const la = await db.select().from(LA).where(eq(LA.lessonId, id));
  const assets = la.length ? await db.select({ id: schema.mediaAssets.id, title: schema.mediaAssets.title, ext: schema.mediaAssets.ext, deletedAt: schema.mediaAssets.deletedAt }).from(schema.mediaAssets).where(inArray(schema.mediaAssets.id, la.map((x) => x.assetId))) : [];
  const files: Partial<Record<FileField, { assetId: string; title: string; ext: string | null; pinned: boolean } | null>> = {};
  for (const [field, f] of Object.entries(FILE_FIELDS) as [FileField, (typeof FILE_FIELDS)[FileField]][]) {
    const link = la.filter((x) => x.role === f.role).sort((a, b) => a.sortOrder - b.sortOrder)[0];
    const a = link && assets.find((x) => x.id === link.assetId && !x.deletedAt);
    files[field] = a ? { assetId: a.id, title: a.title, ext: a.ext, pinned: !!link.versionId } : null;
  }
  // Giáo viên: giáo trình chính phải là của mình (teacher_save_lesson), nên form mở sẵn giáo trình của họ.
  const owned = isAdmin(u) ? null : await ownedCourseIds(u);
  const mainLink = links.find((l) => l.isPrimary) ?? links[0];
  const primary = owned && mainLink && !owned.has(mainLink.courseId) ? links.find((l) => owned.has(l.courseId)) ?? mainLink : mainLink;
  const modules = isAdmin(u) ? null : await teacherModuleKeys(u.id);
  return {
    id: row.id,
    title: row.title,
    lessonCode: row.lessonCode ?? "",
    level: row.level ?? "",
    accessType: row.accessType ?? "private",
    price: Number(row.price ?? 0),
    approvalStatus: row.approvalStatus ?? "approved",
    deletedAt: row.approvalStatus === "deleted" ? String(lg.deleted_at ?? "") : null,
    canDelete: isAdmin(u) || (!!mainLink && !!owned?.has(mainLink.courseId)),
    commercialStatus: String(lg.commercial_status ?? ""),
    guestPreview: !!row.guestPreview,
    previewStart: int(lg.preview_start_measure, 1, 1, 999),
    previewEnd: int(lg.preview_end_measure ?? lg.preview_measures, 8, 1, 999),
    showHome: !!row.showHome,
    excerpt: String(lg.excerpt ?? ""),
    content: String(lg.content ?? ""),
    video: String(lg.video ?? ""),
    tempo: int(lg.tempo, 60, 20, 400),
    showMeasureNumbers: Number(lg.show_measure_numbers ?? 0) === 1,
    accuracy: int(lg.accuracy, 90, 0, 100),
    catalogAuthor: String(lg.catalog_author ?? ""),
    catalogSinger: String(lg.catalog_singer ?? ""),
    lessonNo: int(lg.lesson_no, 1, 0, 9999),
    primaryCourseId: primary?.courseId ?? "",
    order: primary?.sortOrder ?? 1,
    courseIds: links.map((l) => l.courseId),
    files,
    /** null = Admin 1 (mọi module); mảng = module giáo viên được thấy. */
    allowedModules: modules,
    /** Module của bài: Admin thấy hết; giáo viên chỉ thấy module được phép. */
    modules: (() => {
      const all = cleanModules(lg.modules);
      const base = all.length ? all : defaultModules();
      // Module có trong danh mục mà bài cũ chưa có: hiện ở cuối, đang tắt, để bật được.
      const list = [...base, ...defaultModules().filter((d) => !base.some((m) => m.key === d.key)).map((d) => ({ ...d, enabled: false }))];
      return modules ? list.filter((m) => modules.includes(m.key)) : list;
    })(),
    autoPiano: {
      enabled: Number(lg.auto_piano_enabled ?? 0) === 1,
      ...(Object.fromEntries((Object.keys(AUTO_PIANO) as AutoPianoField[]).map((f) => [f, (AUTO_PIANO[f] as readonly string[]).includes(String(lg[`auto_piano_${f}`])) ? String(lg[`auto_piano_${f}`]) : AUTO_PIANO[f][0]])) as Record<AutoPianoField, string>),
    },
    brass: brassEditOf(lg.modules),
    legacyFiles: { xml: String(lg.xml ?? ""), backing: String(lg.backing ?? ""), sample: String(lg.sample ?? ""), pdf: String(lg.pdf ?? ""), solfegeXml: String(moduleConfig(lg.modules, "solfege")?.xml ?? ""), drumXml: String(moduleConfig(lg.modules, "drum")?.xml ?? ""), drumBeat: String(moduleConfig(lg.modules, "drum")?.beat ?? ""), brassXml: String(moduleConfig(lg.modules, "brass")?.xml ?? ""), brassBeat: String(moduleConfig(lg.modules, "brass")?.beat ?? ""), bandBeat: String(moduleConfig(lg.modules, "band")?.beat ?? ""), bandVocal: String(moduleConfig(lg.modules, "band")?.vocal ?? "") },
  };
}

export interface LessonInput {
  id?: string | null;
  title: string;
  lessonCode?: string;
  level?: string;
  accessType?: string;
  price?: number;
  guestPreview?: boolean;
  previewStart?: number;
  previewEnd?: number;
  showHome?: boolean;
  excerpt?: string;
  content?: string;
  video?: string;
  tempo?: number;
  showMeasureNumbers?: boolean;
  accuracy?: number;
  catalogAuthor?: string;
  catalogSinger?: string;
  lessonNo?: number;
  primaryCourseId: string;
  courseIds?: string[];
  order?: number;
  /** assetId của từng trường file; null = bỏ file; không gửi = giữ nguyên. */
  files?: Partial<Record<FileField, string | null>>;
  /** Thứ tự và bật/tắt module; không gửi = giữ nguyên. */
  modules?: { key: string; enabled: boolean }[];
  /** Cấu hình bè Học kèn; không gửi = giữ nguyên. */
  brass?: BrassEdit;
  /** Chỉ Admin 1 (như bản cũ). */
  autoPiano?: { enabled: boolean } & Partial<Record<AutoPianoField, string>>;
}

/** Kiểm tra tài nguyên được dùng trong bài và đúng loại cho trường file. */
async function checkAsset(u: PermUser, field: FileField, assetId: string) {
  const a = await loadAsset(assetId);
  if (!a || a.deletedAt) throw new LibError(400, "Không tìm thấy file đã chọn trong thư viện.");
  if (!(await permContext([a])).can(u, "useInLesson", a).allowed) throw new LibError(403, `Bạn không được dùng “${a.title}” trong bài học.`);
  const f = FILE_FIELDS[field];
  const ext = (a.ext ?? "").toLowerCase();
  if (!(f.kinds as readonly string[]).includes(a.kind) || (f.exts && !(f.exts as readonly string[]).includes(ext))) {
    throw new LibError(400, `“${a.title}” không dùng được cho mục ${f.label}.`);
  }
  const [o] = await getDb().select().from(schema.storageObjects).where(eq(schema.storageObjects.id, a.storageObjectId));
  // Trường cũ giữ đường dẫn uploads/ khi file nằm ở web cũ; file mới ghi theo ID thư viện.
  return { asset: a, legacyValue: o?.provider === "legacy-hostinger" ? o.objectKey : `library:${a.id}` };
}

export async function saveLesson(u: PermUser, input: LessonInput) {
  if (!isAdmin(u) && !isTeacher(u)) throw new LibError(403, "Không có quyền soạn bài.");
  const db = getDb();
  const admin = isAdmin(u);
  const old = input.id ? await loadEditable(u, input.id) : null;
  if (old?.row.approvalStatus === "deleted") throw new LibError(409, "Bài đang ở thùng rác. Hãy khôi phục trước khi sửa.");
  const oldLg: Legacy = old ? { ...(old.row.legacy as Legacy) } : {};
  const owned = admin ? null : await ownedCourseIds(u);
  const courseRows = await db.select({ id: schema.courses.id }).from(schema.courses);
  const courseExists = new Set(courseRows.map((c) => c.id));
  const canUseCourse = (id: string) => courseExists.has(id) && (admin || owned!.has(id));

  const primary = String(input.primaryCourseId ?? "");
  if (!canUseCourse(primary)) throw new LibError(400, admin ? "Chưa chọn giáo trình." : "Không có quyền với giáo trình này.");
  const courseIds = [primary];
  for (const c of input.courseIds ?? []) if (canUseCourse(String(c)) && !courseIds.includes(String(c))) courseIds.push(String(c));
  // Giáo viên không tự gỡ bài khỏi giáo trình không thuộc mình.
  if (!admin && old) for (const l of old.links) if (!owned!.has(l.courseId) && !courseIds.includes(l.courseId)) courseIds.push(l.courseId);

  const orders: Record<string, number> = {};
  for (const l of old?.links ?? []) if (courseIds.includes(l.courseId)) orders[l.courseId] = l.sortOrder;
  const postedOrder = int(input.order, 1, 1, 9999);
  for (const c of courseIds) if (orders[c] === undefined) orders[c] = postedOrder;
  orders[primary] = postedOrder;

  const title = str(input.title, 255);
  if (!title) throw new LibError(400, "Tên bài học không được trống.");
  let accessType = String(input.accessType ?? oldLg.access_type ?? "private");
  if (!["private", "free", "paid"].includes(accessType)) accessType = "private";
  const price = accessType === "paid" ? int(input.price, 0, 0, 1e10) : 0;
  const fee = Math.max(0, Math.min(100, Number(oldLg.platform_fee_percent ?? 20)));
  let commercial: string;
  if (admin) commercial = accessType === "paid" ? String(oldLg.commercial_status && oldLg.commercial_status !== "free" && oldLg.commercial_status !== "private" ? oldLg.commercial_status : "pending") : accessType;
  else {
    commercial = accessType === "paid" ? "pending" : accessType;
    if (old && oldLg.commercial_status === "approved" && accessType === "paid" && Number(oldLg.price ?? 0) === price) commercial = "approved";
  }
  const guestPreview = accessType === "free" && !!input.guestPreview;
  const pStart = int(input.previewStart, 1, 1, 999);
  const pEnd = Math.max(pStart, int(input.previewEnd, 8, 1, 999));
  let lessonCode = str(input.lessonCode ?? oldLg.lesson_code, 60);
  if (!lessonCode) lessonCode = `BH-${randomBytes(4).toString("hex").toUpperCase()}`;

  const lg: Legacy = {
    ...oldLg,
    id: old?.row.id ?? `lesson_${randomBytes(6).toString("hex")}`,
    course_id: primary, course_ids: courseIds, course_orders: orders, order: orders[primary],
    title, lesson_code: lessonCode, access_type: accessType, price, platform_fee_percent: fee, commercial_status: commercial,
    guest_preview: guestPreview ? 1 : 0, preview_start_measure: pStart, preview_end_measure: pEnd, preview_measures: pEnd - pStart + 1,
    level: str(input.level, 60), lesson_no: int(input.lessonNo, 1, 0, 9999),
    excerpt: str(input.excerpt, 2000), content: String(input.content ?? "").slice(0, 100_000), video: str(input.video, 1000),
    tempo: int(input.tempo, 60, 20, 400), tempo_start: oldLg.tempo_start ?? 30, tempo_max: oldLg.tempo_max ?? 300,
    show_measure_numbers: input.showMeasureNumbers ? 1 : 0, accuracy: int(input.accuracy, 90, 0, 100),
    catalog_author: str(input.catalogAuthor, 180), catalog_singer: str(input.catalogSinger, 180),
    template: oldLg.template ?? "piano-4.9.15",
    created_at: oldLg.created_at ?? isoNow(),
  };
  if (old) lg.updated_at = isoNow();
  if (admin) {
    lg.show_home = input.showHome ? 1 : 0;
    lg.approval_status = "approved";
    lg.approved_by = u.id;
    lg.approved_at = isoNow();
  } else {
    lg.show_home = oldLg.show_home ?? 0;
    lg.approval_status = "pending";
    lg.approval_requested_at = isoNow();
    lg.approval_note = "";
  }
  const allowed = admin ? null : await teacherModuleKeys(u.id);
  const oldMods = cleanModules(oldLg.modules);
  if (Array.isArray(input.modules)) lg.modules = mergeModules(oldMods, input.modules, allowed);
  else if (!oldMods.length) lg.modules = admin ? defaultModules() : defaultModules().filter((m) => allowed!.includes(m.key));
  if (admin && input.autoPiano) {
    lg.auto_piano_enabled = input.autoPiano.enabled ? 1 : 0;
    for (const f of Object.keys(AUTO_PIANO) as AutoPianoField[]) {
      const v = String(input.autoPiano[f] ?? "");
      lg[`auto_piano_${f}`] = (AUTO_PIANO[f] as readonly string[]).includes(v) ? v : AUTO_PIANO[f][0];
    }
  }

  // Module bị Admin 1 ẩn khỏi giáo viên: giữ nguyên dữ liệu cũ, không nhận thay đổi.
  const hidden = (k: string) => !!allowed && !allowed.includes(k);
  if (old && hidden("video")) for (const k of ["pdf", "video"]) lg[k] = oldLg[k] ?? "";
  if (old && hidden("lesson")) for (const k of ["xml", "sample", "backing", "tempo", "tempo_start", "tempo_max", "show_measure_numbers", "accuracy"]) lg[k] = oldLg[k];
  if (old && hidden("note")) lg.content = oldLg.content ?? "";
  if (input.brass && !hidden("brass")) lg.modules = setBrassEdit(cleanModules(lg.modules), cleanBrassEdit(input.brass));

  // File chọn từ thư viện.
  const fileChanges: { field: FileField; assetId: string | null }[] = [];
  for (const [field, v] of Object.entries(input.files ?? {}) as [FileField, string | null][]) {
    if (!(field in FILE_FIELDS) || v === undefined) continue;
    const modFile = field in MODULE_FILE_FIELDS ? MODULE_FILE_FIELDS[field as ModuleFileField] : null;
    if ((field === "pdf" && hidden("video")) || (modFile && hidden(modFile[0])) || (field !== "pdf" && !modFile && hidden("lesson"))) continue;
    if (modFile) {
      // File riêng của module (Xướng âm, Học trống…) nằm trong cấu hình module (modules[].content) như bản cũ.
      const value = v === null ? "" : (await checkAsset(u, field, String(v))).legacyValue;
      lg.modules = setModuleFile(cleanModules(lg.modules), modFile[0], modFile[1], value);
      fileChanges.push({ field, assetId: v === null ? null : String(v) });
      continue;
    }
    if (v === null) {
      lg[field] = "";
      if (field === "xml") lg.xml_source = "";
      fileChanges.push({ field, assetId: null });
    } else {
      const { legacyValue } = await checkAsset(u, field, String(v));
      lg[field] = legacyValue;
      if (field === "xml") lg.xml_source = "";
      fileChanges.push({ field, assetId: String(v) });
    }
  }

  const id = lg.id as string;
  const now = nowStr();
  const values = {
    title, lessonCode, accessType, price: String(price), level: lg.level as string, approvalStatus: lg.approval_status as string,
    guestPreview, showHome: Number(lg.show_home) === 1, modules: lg.modules, updatedAt: now, legacy: lg,
  };
  await db.transaction(async (tx) => {
    if (old) await tx.update(L).set(values).where(eq(L.id, id));
    else await tx.insert(L).values({ id, ...values, createdAt: now });
    await tx.delete(CL).where(eq(CL.lessonId, id));
    await tx.insert(CL).values(courseIds.map((c) => ({ courseId: c, lessonId: id, sortOrder: orders[c], isPrimary: c === primary })));
    for (const ch of fileChanges) {
      const role = FILE_FIELDS[ch.field].role;
      const cur = await tx.select().from(LA).where(and(eq(LA.lessonId, id), eq(LA.role, role)));
      if (ch.assetId && cur.length === 1 && cur[0].assetId === ch.assetId) continue; // không đổi: giữ cả phiên bản đang ghim
      await tx.delete(LA).where(and(eq(LA.lessonId, id), eq(LA.role, role)));
      if (ch.assetId) await tx.insert(LA).values({ lessonId: id, role, assetId: ch.assetId, versionId: null, sortOrder: 0, legacyField: ch.field });
    }
  });
  await audit(u.id, old ? "lesson.update" : "lesson.create", "lesson", id, old ? { title: old.row.title, approvalStatus: old.row.approvalStatus } : null, { title, approvalStatus: lg.approval_status, files: fileChanges });
  return { id, approvalStatus: lg.approval_status as string };
}

/** Admin 1 duyệt hoặc trả lại bài giáo viên gửi. */
export async function reviewLesson(u: PermUser, id: string, decision: "approved" | "rejected", note?: string) {
  if (!isAdmin(u)) throw new LibError(403, "Chỉ Admin 1.");
  const { row } = await loadEditable(u, id);
  const lg: Legacy = { ...(row.legacy as Legacy), approval_status: decision, approval_note: str(note, 500) };
  if (decision === "approved") Object.assign(lg, { approved_by: u.id, approved_at: isoNow() });
  await getDb().update(L).set({ approvalStatus: decision, legacy: lg, updatedAt: nowStr() }).where(eq(L.id, id));
  await audit(u.id, `lesson.${decision}`, "lesson", id, { approvalStatus: row.approvalStatus }, { approvalStatus: decision, note: lg.approval_note });
  return { ok: true };
}

/** Người được xóa/khôi phục: Admin 1, hoặc giáo viên sở hữu giáo trình chính của bài (teacher_delete_lesson). */
async function loadDeletable(u: PermUser, id: string) {
  const { row, links } = await loadEditable(u, id);
  if (!isAdmin(u)) {
    const owned = await ownedCourseIds(u);
    const main = links.find((l) => l.isPrimary) ?? links[0];
    if (!main || !owned.has(main.courseId)) throw new LibError(403, "Chỉ chủ giáo trình chính của bài mới được xóa bài.");
  }
  return row;
}

/** Xóa mềm: bài vào thùng rác (ẩn với học viên, không xóa file hay liên kết), khôi phục được. */
export async function trashLesson(u: PermUser, id: string) {
  const row = await loadDeletable(u, id);
  if (row.approvalStatus === "deleted") return { ok: true };
  const lg: Legacy = { ...(row.legacy as Legacy), deleted_at: isoNow(), deleted_by: u.id, deleted_prev_status: row.approvalStatus ?? "approved" };
  await getDb().update(L).set({ approvalStatus: "deleted", legacy: lg, updatedAt: nowStr() }).where(eq(L.id, id));
  await audit(u.id, "lesson.trash", "lesson", id, { approvalStatus: row.approvalStatus }, { approvalStatus: "deleted" });
  return { ok: true };
}

export async function restoreLesson(u: PermUser, id: string) {
  const row = await loadDeletable(u, id);
  if (row.approvalStatus !== "deleted") return { ok: true, approvalStatus: row.approvalStatus };
  const lg: Legacy = { ...(row.legacy as Legacy) };
  const prev = String(lg.deleted_prev_status ?? "approved");
  // Giáo viên khôi phục bài thì bài về chờ duyệt nếu trước đó chưa được duyệt.
  const status = prev === "deleted" ? "pending" : prev;
  delete lg.deleted_at;
  delete lg.deleted_by;
  delete lg.deleted_prev_status;
  lg.approval_status = status;
  await getDb().update(L).set({ approvalStatus: status, legacy: lg, updatedAt: nowStr() }).where(eq(L.id, id));
  await audit(u.id, "lesson.restore", "lesson", id, { approvalStatus: "deleted" }, { approvalStatus: status });
  return { ok: true, approvalStatus: status };
}
