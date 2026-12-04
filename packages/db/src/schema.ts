/**
 * Schema MySQL cho Học Nhạc V11.
 * Nguyên tắc (ADDENDUM §1):
 *  - Giữ nguyên ID cũ (usr_…, lesson_…, course_…) làm khóa chính, không đổi.
 *  - Mỗi bảng có cột `legacy` lưu nguyên bản ghi JSON gốc để không mất trường nào chưa được chuẩn hóa.
 *  - Bản ghi lỗi/mồ côi không bị bỏ: đưa vào `migration_quarantine` kèm lý do.
 * Không dùng tính năng riêng của PostgreSQL để sau này đổi CSDL dễ.
 */
import {
  mysqlTable, varchar, text, int, boolean, datetime, json, primaryKey, index, uniqueIndex, bigint, decimal,
} from "drizzle-orm/mysql-core";

const id = (name = "id") => varchar(name, { length: 64 });
const ts = (name: string) => datetime(name, { mode: "string" });

export const users = mysqlTable("users", {
  id: id().primaryKey(),
  username: varchar("username", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 20 }),
  email: varchar("email", { length: 190 }),
  name: varchar("name", { length: 190 }),
  nickname: varchar("nickname", { length: 120 }),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).notNull(), // admin | teacher | student
  approvalStatus: varchar("approval_status", { length: 20 }),
  active: boolean("active").notNull().default(true),
  teachingStatus: varchar("teaching_status", { length: 20 }),
  accessCode: varchar("access_code", { length: 40 }),
  gender: varchar("gender", { length: 10 }),
  birthYear: int("birth_year"),
  address: text("address"),
  avatar: varchar("avatar", { length: 500 }),
  onboardingDone: boolean("onboarding_done").notNull().default(false),
  phoneVerifiedAt: ts("phone_verified_at"),
  passwordResetAt: ts("password_reset_at"),
  createdAt: ts("created_at"),
  legacy: json("legacy").notNull(),
}, (t) => [
  uniqueIndex("users_username_uq").on(t.username),
  uniqueIndex("users_phone_uq").on(t.phone),
  index("users_role_idx").on(t.role),
]);

export const teacherProfiles = mysqlTable("teacher_profiles", {
  userId: id("user_id").primaryKey(),
  displayName: varchar("display_name", { length: 190 }),
  specialties: text("specialties"),
  bio: text("bio"),
  approvalStatus: varchar("approval_status", { length: 20 }),
  updatedAt: ts("updated_at"),
  legacy: json("legacy").notNull(),
});

export const courses = mysqlTable("courses", {
  id: id().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  instrument: varchar("instrument", { length: 120 }),
  category: varchar("category", { length: 120 }),
  description: text("description"),
  ownerId: id("owner_id"),
  visibility: varchar("visibility", { length: 20 }),
  accessType: varchar("access_type", { length: 20 }),
  price: decimal("price", { precision: 12, scale: 0 }),
  commercialStatus: varchar("commercial_status", { length: 30 }),
  approvalStatus: varchar("approval_status", { length: 20 }),
  approvedBy: id("approved_by"),
  approvedAt: ts("approved_at"),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
  legacy: json("legacy").notNull(),
}, (t) => [index("courses_owner_idx").on(t.ownerId)]);

export const lessons = mysqlTable("lessons", {
  id: id().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  lessonCode: varchar("lesson_code", { length: 60 }),
  accessType: varchar("access_type", { length: 20 }),
  price: decimal("price", { precision: 12, scale: 0 }),
  level: varchar("level", { length: 60 }),
  approvalStatus: varchar("approval_status", { length: 20 }),
  guestPreview: boolean("guest_preview").notNull().default(false),
  showHome: boolean("show_home").notNull().default(false),
  modules: json("modules"),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
  /** Toàn bộ bản ghi gốc: xml, pdf, beat/vocal, tempo, cấu hình đệm piano… */
  legacy: json("legacy").notNull(),
});

/** Một bài có thể thuộc nhiều khóa (course_ids + course_orders ở bản cũ). */
export const courseLessons = mysqlTable("course_lessons", {
  courseId: id("course_id").notNull(),
  lessonId: id("lesson_id").notNull(),
  sortOrder: int("sort_order").notNull(),
  isPrimary: boolean("is_primary").notNull().default(false),
}, (t) => [primaryKey({ columns: [t.courseId, t.lessonId] }), index("cl_lesson_idx").on(t.lessonId)]);

export const enrollments = mysqlTable("enrollments", {
  id: id().primaryKey(),
  userId: id("user_id").notNull(),
  courseId: id("course_id").notNull(),
  teacherId: id("teacher_id"),
  shareType: varchar("share_type", { length: 30 }),
  openMode: varchar("open_mode", { length: 30 }),
  openThroughOrder: int("open_through_order"),
  createdBy: id("created_by"),
  createdAt: ts("created_at"),
  legacy: json("legacy").notNull(),
}, (t) => [index("enr_user_idx").on(t.userId), index("enr_course_idx").on(t.courseId)]);

export const accessCodes = mysqlTable("access_codes", {
  id: id().primaryKey(),
  code: varchar("code", { length: 60 }).notNull(),
  type: varchar("type", { length: 40 }),
  role: varchar("role", { length: 20 }),
  userId: id("user_id"),
  courseId: id("course_id"),
  ownerId: id("owner_id"),
  recipientPhone: varchar("recipient_phone", { length: 20 }),
  active: boolean("active").notNull().default(true),
  usedAt: ts("used_at"),
  createdAt: ts("created_at"),
  legacy: json("legacy").notNull(),
}, (t) => [index("codes_code_idx").on(t.code)]);

/** teacher_requests.json: yêu cầu duyệt tài khoản, HV xin vào/rời lớp GV. */
export const accessRequests = mysqlTable("access_requests", {
  id: id().primaryKey(),
  type: varchar("type", { length: 40 }),
  userId: id("user_id"),
  teacherId: id("teacher_id"),
  studentId: id("student_id"),
  status: varchar("status", { length: 20 }),
  createdAt: ts("created_at"),
  legacy: json("legacy").notNull(),
});

/** Chữ ký cam kết/hợp đồng: dữ liệu pháp lý, giữ cả khi tài khoản đã bị xóa (không đặt FK). */
export const agreements = mysqlTable("agreements", {
  id: id().primaryKey(),
  userId: id("user_id"),
  userExists: boolean("user_exists").notNull().default(true),
  type: varchar("type", { length: 40 }),
  version: varchar("version", { length: 20 }),
  documentHash: varchar("document_hash", { length: 64 }),
  acceptedAt: ts("accepted_at"),
  legacy: json("legacy").notNull(),
});

export const mediaFolders = mysqlTable("media_folders", {
  id: id().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  parentId: id("parent_id"),
  ownerId: id("owner_id"),
  sortOrder: int("sort_order"),
  createdAt: ts("created_at"),
  legacy: json("legacy").notNull(),
});

/** Media ID bất biến + provider/object key để đổi nơi lưu (Hostinger → R2/S3) mà không đổi dữ liệu. */
export const media = mysqlTable("media", {
  id: id().primaryKey(),
  name: varchar("name", { length: 255 }),
  title: varchar("title", { length: 255 }),
  kind: varchar("kind", { length: 20 }),
  ext: varchar("ext", { length: 12 }),
  size: bigint("size", { mode: "number" }),
  storageProvider: varchar("storage_provider", { length: 20 }).notNull().default("legacy-hostinger"),
  objectKey: varchar("object_key", { length: 500 }).notNull(),
  legacyUrl: varchar("legacy_url", { length: 500 }).notNull(),
  folderId: id("folder_id"),
  ownerId: id("owner_id"),
  createdAt: ts("created_at"),
  legacy: json("legacy").notNull(),
}, (t) => [index("media_owner_idx").on(t.ownerId), index("media_key_idx").on(t.objectKey)]);

export const favorites = mysqlTable("favorites", {
  id: id().primaryKey(),
  userId: id("user_id").notNull(),
  lessonId: id("lesson_id").notNull(),
  courseId: id("course_id"),
  createdAt: ts("created_at"),
});

export const progress = mysqlTable("progress", {
  userId: id("user_id").notNull(),
  lessonId: id("lesson_id").notNull(),
  stage: varchar("stage", { length: 60 }).notNull(),
  value: json("value"),
  updatedAt: ts("updated_at"),
}, (t) => [primaryKey({ columns: [t.userId, t.lessonId, t.stage] })]);

export const omrJobs = mysqlTable("omr_jobs", {
  id: id().primaryKey(),
  ownerId: id("owner_id"),
  status: varchar("status", { length: 30 }),
  createdAt: ts("created_at"),
  legacy: json("legacy").notNull(),
});

/** Cấu hình dạng tài liệu: settings, home, catalog_*, icon_posts, avatar_library, agreement_terms… */
export const siteDocuments = mysqlTable("site_documents", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: json("value").notNull(),
  sourceSha256: varchar("source_sha256", { length: 64 }),
  updatedAt: ts("updated_at"),
});

export const migrationQuarantine = mysqlTable("migration_quarantine", {
  id: int("id").autoincrement().primaryKey(),
  sourceFile: varchar("source_file", { length: 80 }).notNull(),
  sourceKey: varchar("source_key", { length: 190 }).notNull(),
  reason: varchar("reason", { length: 255 }).notNull(),
  raw: json("raw").notNull(),
}, (t) => [uniqueIndex("mq_src_uq").on(t.sourceFile, t.sourceKey, t.reason)]);

export const migrationRuns = mysqlTable("migration_runs", {
  id: int("id").autoincrement().primaryKey(),
  startedAt: ts("started_at").notNull(),
  finishedAt: ts("finished_at"),
  mode: varchar("mode", { length: 10 }).notNull(),
  sourceChecksums: json("source_checksums").notNull(),
  summary: json("summary"),
});
