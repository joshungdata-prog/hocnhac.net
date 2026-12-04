/**
 * Chuyển dữ liệu JSON của bản PHP V10.14F sang các dòng cho schema MySQL.
 * Hàm thuần (không đụng CSDL) để chạy dry-run và test được.
 * Không bỏ bản ghi nào: bản ghi lỗi hoặc mồ côi vào quarantine kèm lý do.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

type Rec = Record<string, any>;

/** Các file JSON được đọc. otp_codes (mã tạm) và session token không chuyển. */
export const ENTITY_FILES = [
  "users.json", "teacher_profiles.json", "courses.json", "lessons.json", "enrollments.json",
  "codes.json", "teacher_requests.json", "agreements.json", "media_folders.json", "media.json",
  "favorites.json", "progress.json", "omr_jobs.json", "schedules.json",
] as const;
export const DOCUMENT_FILES = [
  "settings.json", "home.json", "catalog_links.json", "catalog_nodes.json", "catalog_order.json",
  "catalog_config.json", "icon_posts.json", "avatar_library.json", "agreement_terms.json",
  "agreement_updates.json", "audio_offsets.json", "media_scan_state.json", "omr_engine_settings.json",
] as const;
export const SKIPPED_FILES: Record<string, string> = {
  "otp_codes.json": "Mã OTP tạm thời, hết hạn sau vài phút",
  "otp_settings.json": "Chứa webhook/token SMS: cấu hình lại bằng biến môi trường, không lưu vào CSDL",
};

export interface Source {
  dir: string;
  files: Record<string, unknown>;
  checksums: Record<string, string>;
  missing: string[];
  unknown: string[];
}

export function loadSource(dir: string): Source {
  const files: Record<string, unknown> = {};
  const checksums: Record<string, string> = {};
  const missing: string[] = [];
  const known = new Set<string>([...ENTITY_FILES, ...DOCUMENT_FILES, ...Object.keys(SKIPPED_FILES)]);
  for (const f of [...ENTITY_FILES, ...DOCUMENT_FILES]) {
    const p = join(dir, f);
    if (!existsSync(p)) { missing.push(f); continue; }
    const buf = readFileSync(p);
    checksums[f] = createHash("sha256").update(buf).digest("hex");
    files[f] = JSON.parse(buf.toString("utf8"));
  }
  const unknown = readdirSync(dir).filter((f) => f.endsWith(".json") && !known.has(f));
  return { dir, files, checksums, missing, unknown };
}

/** "2026-11-30T10:00:00+07:00" → "2026-11-30 03:00:00" (UTC, dạng DATETIME). Trả null nếu không đọc được. */
export function toDatetime(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const d = typeof v === "number" ? new Date(v < 1e12 ? v * 1000 : v) : new Date(String(v));
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace("T", " ");
}

const str = (v: unknown, max = 255): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s.slice(0, max);
};
const digits = (v: unknown) => { const s = String(v ?? "").replace(/\D+/g, ""); return s === "" ? null : s; };
const int = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && v !== "" && v !== null ? Math.trunc(n) : null; };
const money = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && v !== "" && v !== null ? String(Math.round(n)) : null; };

/** Giống user_is_active() của PHP (api/config.php dòng 59). */
export function legacyActive(v: unknown): boolean {
  if (v === undefined) return true;
  if (v === true || v === 1) return true;
  if (v === false || v === 0 || v === null) return false;
  const s = String(v).trim().toLowerCase();
  return ["1", "true", "yes", "active", "approved", "hoat_dong", "đang học", "dang hoc", "đang dạy", "dang day"].includes(s);
}
const bool = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";

export interface QuarantineRow { sourceFile: string; sourceKey: string; reason: string; raw: unknown }

export interface Plan {
  rows: Record<string, Rec[]>;
  quarantine: QuarantineRow[];
  sourceCounts: Record<string, number>;
  notes: string[];
}

const asList = (v: unknown): Rec[] => (Array.isArray(v) ? (v as Rec[]) : []);

export function buildPlan(src: Source): Plan {
  const f = src.files;
  const q: QuarantineRow[] = [];
  const notes: string[] = [];
  const rows: Record<string, Rec[]> = {};
  const sourceCounts: Record<string, number> = {};
  for (const name of ENTITY_FILES) sourceCounts[name] = asList(f[name]).length;

  const quarantine = (file: string, key: unknown, reason: string, raw: unknown) =>
    q.push({ sourceFile: file, sourceKey: String(key ?? "(không có id)"), reason, raw });

  // ---- users
  const userIds = new Set<string>();
  const seenUsername = new Set<string>();
  const seenPhone = new Set<string>();
  rows.users = [];
  for (const u of asList(f["users.json"])) {
    const id = str(u.id, 64);
    const hash = String(u.password ?? "");
    if (!id) { quarantine("users.json", null, "Thiếu id", u); continue; }
    if (!/^\$2[aby]\$\d{2}\$/.test(hash)) { quarantine("users.json", id, "Mật khẩu không phải bcrypt (không chuyển plaintext)", { ...u, password: "[ẩn]" }); continue; }
    const username = str(u.username, 120) ?? id;
    const phone = digits(u.phone);
    if (seenUsername.has(username.toLowerCase())) { quarantine("users.json", id, "Trùng username", { ...u, password: "[ẩn]" }); continue; }
    if (phone && seenPhone.has(phone)) { quarantine("users.json", id, "Trùng số điện thoại (không tự gộp)", { ...u, password: "[ẩn]" }); continue; }
    seenUsername.add(username.toLowerCase()); if (phone) seenPhone.add(phone);
    userIds.add(id);
    const { password: _pw, active_session_token: _t, active_session_agent_hash: _h, ...legacyRest } = u;
    rows.users.push({
      id, username, phone, email: str(u.email, 190), name: str(u.name, 190), nickname: str(u.nickname, 120),
      passwordHash: hash, role: String(u.role ?? "student"), approvalStatus: str(u.approval_status, 20),
      active: legacyActive(u.active), teachingStatus: str(u.teaching_status, 20), accessCode: str(u.access_code, 40),
      gender: str(u.gender, 10), birthYear: int(u.birth_year) || null, address: str(u.address, 2000), avatar: str(u.avatar, 500),
      onboardingDone: bool(u.onboarding_done), phoneVerifiedAt: toDatetime(u.phone_verified_at),
      passwordResetAt: toDatetime(u.password_reset_at), createdAt: toDatetime(u.created_at), legacy: legacyRest,
    });
  }
  notes.push("Phiên đăng nhập cũ (active_session_token) không chuyển: người dùng đăng nhập lại một lần bằng mật khẩu cũ.");

  const refUser = (file: string, key: unknown, field: string, v: unknown, raw: unknown, required: boolean) => {
    const s = str(v, 64);
    if (!s) { if (required) quarantine(file, key, `Thiếu ${field}`, raw); return required ? false : true; }
    if (!userIds.has(s)) { quarantine(file, key, `${field} trỏ tới tài khoản không tồn tại (${s})`, raw); return false; }
    return true;
  };

  // ---- teacher profiles
  rows.teacherProfiles = [];
  for (const p of asList(f["teacher_profiles.json"])) {
    if (!refUser("teacher_profiles.json", p.user_id, "user_id", p.user_id, p, true)) continue;
    rows.teacherProfiles.push({
      userId: p.user_id, displayName: str(p.display_name, 190), specialties: str(p.specialties, 5000), bio: str(p.bio, 20000),
      approvalStatus: str(p.approval_status, 20), updatedAt: toDatetime(p.updated_at), legacy: p,
    });
  }

  // ---- courses
  const courseIds = new Set<string>();
  rows.courses = [];
  for (const c of asList(f["courses.json"])) {
    const id = str(c.id, 64);
    if (!id || courseIds.has(id)) { quarantine("courses.json", id, id ? "Trùng id" : "Thiếu id", c); continue; }
    if (c.owner_id && !userIds.has(String(c.owner_id))) notes.push(`Khóa ${id}: chủ sở hữu ${c.owner_id} không còn tồn tại, giữ khóa và để trống chủ.`);
    courseIds.add(id);
    rows.courses.push({
      id, name: str(c.name) ?? id, instrument: str(c.instrument, 120), category: str(c.category, 120), description: str(c.description, 20000),
      ownerId: c.owner_id && userIds.has(String(c.owner_id)) ? String(c.owner_id) : null, visibility: str(c.visibility, 20),
      accessType: str(c.access_type, 20) ?? "private", price: money(c.price), commercialStatus: str(c.commercial_status, 30),
      approvalStatus: str(c.approval_status, 20), approvedBy: str(c.approved_by, 64), approvedAt: toDatetime(c.approved_at),
      createdAt: toDatetime(c.created_at), updatedAt: toDatetime(c.updated_at), legacy: c,
    });
  }
  if (asList(f["courses.json"]).some((c) => !c.access_type)) notes.push("Khóa thiếu access_type được ghi là 'private' (giống mặc định của PHP: courses_for_user).");

  // ---- lessons + course_lessons
  const lessonIds = new Set<string>();
  rows.lessons = []; rows.courseLessons = [];
  for (const l of asList(f["lessons.json"])) {
    const id = str(l.id, 64);
    if (!id || lessonIds.has(id)) { quarantine("lessons.json", id, id ? "Trùng id" : "Thiếu id", l); continue; }
    lessonIds.add(id);
    rows.lessons.push({
      id, title: str(l.title) ?? id, lessonCode: str(l.lesson_code, 60), accessType: str(l.access_type, 20), price: money(l.price),
      level: str(l.level, 60), approvalStatus: str(l.approval_status, 20), guestPreview: bool(l.guest_preview), showHome: bool(l.show_home),
      modules: l.modules ?? null, createdAt: toDatetime(l.created_at), updatedAt: toDatetime(l.updated_at), legacy: l,
    });
    const ids = new Set<string>([...(Array.isArray(l.course_ids) ? l.course_ids : []), l.course_id].filter(Boolean).map(String));
    for (const cid of ids) {
      if (!courseIds.has(cid)) { quarantine("lessons.json", `${id}→${cid}`, `Bài thuộc khóa không tồn tại (${cid})`, { lesson_id: id, course_id: cid }); continue; }
      const order = l.course_orders && typeof l.course_orders === "object" && cid in l.course_orders ? Number(l.course_orders[cid]) : Number(l.order ?? 999999);
      rows.courseLessons.push({ courseId: cid, lessonId: id, sortOrder: Number.isFinite(order) ? order : 999999, isPrimary: cid === String(l.course_id) });
    }
  }

  // ---- enrollments
  rows.enrollments = [];
  for (const e of asList(f["enrollments.json"])) {
    const uid = e.user_id ?? e.student_id;
    if (!refUser("enrollments.json", e.id, "user_id", uid, e, true)) continue;
    if (!courseIds.has(String(e.course_id))) { quarantine("enrollments.json", e.id, `Khóa không tồn tại (${e.course_id})`, e); continue; }
    rows.enrollments.push({
      id: String(e.id), userId: String(uid), courseId: String(e.course_id), teacherId: str(e.teacher_id, 64), shareType: str(e.share_type, 30),
      openMode: str(e.open_mode, 30), openThroughOrder: int(e.open_through_order), createdBy: str(e.created_by, 64), createdAt: toDatetime(e.created_at), legacy: e,
    });
  }

  // ---- codes (mã không có user vẫn giữ: mã mời chưa dùng)
  rows.accessCodes = asList(f["codes.json"]).map((c) => ({
    id: String(c.id), code: String(c.code ?? ""), type: str(c.type, 40), role: str(c.role, 20), userId: str(c.user_id, 64), courseId: str(c.course_id, 64),
    ownerId: str(c.owner_id, 64), recipientPhone: digits(c.recipient_phone), active: c.active === undefined ? true : bool(c.active),
    usedAt: toDatetime(c.used_at), createdAt: toDatetime(c.created_at), legacy: c,
  }));

  // ---- teacher_requests
  rows.accessRequests = [];
  for (const r of asList(f["teacher_requests.json"])) {
    if (r.user_id && !userIds.has(String(r.user_id))) { quarantine("teacher_requests.json", r.id, `user_id trỏ tới tài khoản không tồn tại (${r.user_id})`, r); continue; }
    rows.accessRequests.push({ id: String(r.id), type: str(r.type, 40), userId: str(r.user_id, 64), teacherId: str(r.teacher_id, 64), studentId: str(r.student_id, 64), status: str(r.status, 20), createdAt: toDatetime(r.created_at), legacy: r });
  }

  // ---- agreements: dữ liệu pháp lý, giữ hết, đánh dấu tài khoản đã xóa
  rows.agreements = asList(f["agreements.json"]).map((a) => ({
    id: String(a.id), userId: str(a.user_id, 64), userExists: userIds.has(String(a.user_id)), type: str(a.type, 40), version: str(a.version, 20),
    documentHash: str(a.document_hash, 64), acceptedAt: toDatetime(a.accepted_at), legacy: a,
  }));
  const orphanAgreements = rows.agreements.filter((a) => !a.userExists).length;
  if (orphanAgreements) notes.push(`${orphanAgreements} chữ ký cam kết thuộc tài khoản đã bị xóa: vẫn giữ trong bảng agreements (user_exists = false).`);

  // ---- media
  const folderIds = new Set(asList(f["media_folders.json"]).map((x) => String(x.id)));
  rows.mediaFolders = asList(f["media_folders.json"]).map((m) => ({
    id: String(m.id), name: str(m.name) ?? String(m.id), parentId: m.parent_id && folderIds.has(String(m.parent_id)) ? String(m.parent_id) : null,
    ownerId: str(m.owner_id, 64), sortOrder: int(m.order), createdAt: toDatetime(m.created_at), legacy: m,
  }));
  rows.media = asList(f["media.json"]).map((m) => {
    const url = String(m.url ?? "");
    return {
      id: String(m.id), name: str(m.name), title: str(m.title), kind: str(m.kind, 20), ext: str(m.ext, 12), size: int(m.size),
      storageProvider: /^https?:\/\//i.test(url) ? "external" : "legacy-hostinger", objectKey: url.replace(/^\/+/, ""), legacyUrl: url,
      folderId: m.library_folder_id && folderIds.has(String(m.library_folder_id)) ? String(m.library_folder_id) : null,
      ownerId: str(m.owner_id, 64), createdAt: toDatetime(m.created_at), legacy: m,
    };
  });

  // ---- favorites / progress
  rows.favorites = [];
  for (const x of asList(f["favorites.json"])) {
    if (!refUser("favorites.json", x.id, "user_id", x.user_id, x, true)) continue;
    if (!lessonIds.has(String(x.lesson_id))) { quarantine("favorites.json", x.id, `Bài không tồn tại (${x.lesson_id})`, x); continue; }
    rows.favorites.push({ id: String(x.id), userId: String(x.user_id), lessonId: String(x.lesson_id), courseId: str(x.course_id, 64), createdAt: toDatetime(x.created_at) });
  }
  rows.progress = [];
  const seenProgress = new Set<string>();
  for (const p of asList(f["progress.json"])) {
    const key = `${p.user_id}|${p.lesson_id}|${p.stage}`;
    if (!refUser("progress.json", key, "user_id", p.user_id, p, true)) continue;
    if (!lessonIds.has(String(p.lesson_id))) { quarantine("progress.json", key, `Bài không tồn tại (${p.lesson_id})`, p); continue; }
    if (seenProgress.has(key)) { quarantine("progress.json", key, "Trùng (user, bài, stage)", p); continue; }
    seenProgress.add(key);
    rows.progress.push({ userId: String(p.user_id), lessonId: String(p.lesson_id), stage: String(p.stage ?? "default").slice(0, 60), value: p.value ?? null, updatedAt: toDatetime(p.updated_at) });
  }

  rows.omrJobs = asList(f["omr_jobs.json"]).map((o) => ({ id: String(o.id), ownerId: str(o.owner_id, 64), status: str(o.status, 30), createdAt: toDatetime(o.created_at), legacy: o }));
  if (asList(f["schedules.json"]).length) notes.push("schedules.json có dữ liệu nhưng chưa có bảng riêng: lưu vào site_documents.schedules.");

  rows.siteDocuments = [];
  for (const name of DOCUMENT_FILES) if (name in f) rows.siteDocuments.push({ key: name.replace(/\.json$/, ""), value: f[name], sourceSha256: src.checksums[name] });
  if (asList(f["schedules.json"]).length) rows.siteDocuments.push({ key: "schedules", value: f["schedules.json"], sourceSha256: src.checksums["schedules.json"] });

  return { rows, quarantine: q, sourceCounts, notes };
}

/** Đối soát: mỗi bản ghi nguồn phải nằm ở đích hoặc trong quarantine. */
export function reconcile(plan: Plan) {
  const map: Record<string, string> = {
    "users.json": "users", "teacher_profiles.json": "teacherProfiles", "courses.json": "courses", "lessons.json": "lessons",
    "enrollments.json": "enrollments", "codes.json": "accessCodes", "teacher_requests.json": "accessRequests", "agreements.json": "agreements",
    "media_folders.json": "mediaFolders", "media.json": "media", "favorites.json": "favorites", "progress.json": "progress", "omr_jobs.json": "omrJobs",
  };
  return Object.entries(map).map(([file, table]) => {
    const source = plan.sourceCounts[file] ?? 0;
    const migrated = plan.rows[table]?.length ?? 0;
    // lessons.json có quarantine cho liên kết khóa (không phải bản ghi bài) → chỉ đếm bản ghi có id không chứa "→"
    const quarantined = new Set(plan.quarantine.filter((x) => x.sourceFile === file && !x.sourceKey.includes("→")).map((x) => x.sourceKey)).size;
    return { file, table, source, migrated, quarantined, explained: migrated + quarantined === source };
  });
}
