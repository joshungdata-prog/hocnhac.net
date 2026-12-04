/**
 * Giáo trình trên web mới. Luật chép từ admin_save_course / teacher_save_course của V10.14F:
 * - Admin 1 tạo/sửa mọi giáo trình, giao cho giáo viên (owner), lưu là duyệt.
 * - Giáo viên tạo/sửa giáo trình của mình; giáo trình luôn riêng tư và về "chờ duyệt" sau mỗi lần lưu;
 *   trả phí thì chờ duyệt bán, trừ khi giá không đổi so với lần đã duyệt.
 * Xóa giáo trình là xóa mềm (thùng rác, khôi phục được); bản cũ xóa hẳn cả bài và ghi danh nên không chép.
 */
import { randomBytes } from "node:crypto";
import { asc, eq, inArray } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { audit } from "@/lib/library/access";
import { LibError, nowStr } from "@/lib/library/ops";
import type { PermUser } from "@/lib/library/permissions";

const C = schema.courses;
type Legacy = Record<string, unknown>;
const isAdmin = (u: PermUser) => u.active && u.role === "admin";
const isTeacher = (u: PermUser) => u.active && u.role === "teacher";
const str = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
const isoNow = () => new Date().toISOString().replace(/\.\d{3}Z$/, "+00:00");

export interface CourseInput {
  id?: string | null;
  name: string;
  instrument?: string;
  category?: string;
  description?: string;
  accessType?: string;
  price?: number;
  /** Chỉ Admin: giao cho giáo viên ("" = Admin quản lý). */
  ownerId?: string | null;
  /** Chỉ Admin. */
  visibility?: string;
}

export async function listCourses(u: PermUser) {
  if (!isAdmin(u) && !isTeacher(u)) throw new LibError(403, "Không có quyền.");
  const db = getDb();
  const rows = await db.select().from(C).orderBy(asc(C.name));
  const mine = isAdmin(u) ? rows : rows.filter((c) => c.ownerId === u.id);
  const counts = mine.length ? await db.select({ c: schema.courseLessons.courseId, l: schema.courseLessons.lessonId }).from(schema.courseLessons).where(inArray(schema.courseLessons.courseId, mine.map((c) => c.id))) : [];
  const deleted = new Set((await db.select({ id: schema.lessons.id }).from(schema.lessons).where(eq(schema.lessons.approvalStatus, "deleted"))).map((r) => r.id));
  const teachers = isAdmin(u) ? await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(eq(schema.users.role, "teacher")).orderBy(asc(schema.users.name)) : [];
  const name = new Map(teachers.map((t) => [t.id, t.name]));
  return {
    teachers,
    courses: mine.map((c) => ({
      id: c.id, name: c.name, instrument: c.instrument ?? "", category: c.category ?? "", description: c.description ?? "",
      ownerId: c.ownerId ?? "", ownerName: c.ownerId ? name.get(c.ownerId) ?? null : null, visibility: c.visibility ?? "public",
      accessType: c.accessType ?? "private", price: Number(c.price ?? 0), commercialStatus: c.commercialStatus ?? "", approvalStatus: c.approvalStatus ?? "approved",
      approvalNote: String((c.legacy as Legacy).approval_note ?? ""),
      lessons: counts.filter((x) => x.c === c.id && !deleted.has(x.l)).length,
      deletedAt: c.approvalStatus === "deleted" ? String((c.legacy as Legacy).deleted_at ?? "") : null,
    })),
  };
}

export async function saveCourse(u: PermUser, input: CourseInput) {
  const admin = isAdmin(u);
  if (!admin && !isTeacher(u)) throw new LibError(403, "Không có quyền.");
  const db = getDb();
  const [old] = input.id ? await db.select().from(C).where(eq(C.id, String(input.id))) : [];
  if (input.id && !old) throw new LibError(404, "Không tìm thấy giáo trình.");
  if (old && !admin && old.ownerId !== u.id) throw new LibError(403, "Không có quyền sửa giáo trình này.");
  if (old?.approvalStatus === "deleted") throw new LibError(409, "Giáo trình đang ở thùng rác. Hãy khôi phục trước khi sửa.");
  const oldLg: Legacy = old ? { ...(old.legacy as Legacy) } : {};

  const name = str(input.name, 255);
  if (!name) throw new LibError(400, "Tên giáo trình không được trống.");
  let accessType = String(input.accessType ?? old?.accessType ?? "private");
  if (!["private", "free", "paid"].includes(accessType)) accessType = "private";
  const price = accessType === "paid" ? Math.max(0, Math.min(1e10, Math.trunc(Number(input.price) || 0))) : 0;

  let ownerId: string | null;
  let visibility: string;
  let commercial: string;
  if (admin) {
    ownerId = input.ownerId === undefined ? old?.ownerId ?? null : str(input.ownerId, 64) || null;
    if (ownerId) {
      const [t] = await db.select({ role: schema.users.role }).from(schema.users).where(eq(schema.users.id, ownerId));
      if (!t || t.role !== "teacher") throw new LibError(400, "Người được giao phải là giáo viên.");
    }
    visibility = ["public", "private"].includes(String(input.visibility)) ? String(input.visibility) : old?.visibility ?? "public";
    const prev = String(old?.commercialStatus ?? "");
    commercial = accessType === "paid" ? (["pending", "approved", "rejected"].includes(prev) ? prev : "approved") : accessType;
  } else {
    ownerId = u.id;
    visibility = "private";
    commercial = accessType === "paid" ? "pending" : accessType;
    if (old && old.commercialStatus === "approved" && accessType === "paid" && Number(old.price ?? 0) === price) commercial = "approved";
  }

  const id = old?.id ?? `course_${randomBytes(6).toString("hex")}`;
  const lg: Legacy = {
    ...oldLg, id, name, instrument: str(input.instrument, 120) || "Piano", category: str(input.category, 120) || (admin ? "Cơ bản" : "Cá nhân"),
    description: String(input.description ?? "").slice(0, 20_000), owner_id: ownerId ?? "", visibility, access_type: accessType, price,
    commercial_status: commercial, template: oldLg.template ?? "piano-4.9.15", created_at: oldLg.created_at ?? isoNow(),
  };
  if (old) lg.updated_at = isoNow();
  const now = nowStr();
  if (admin) Object.assign(lg, { approval_status: "approved", approved_by: u.id, approved_at: isoNow() });
  else Object.assign(lg, { approval_status: "pending", approval_requested_at: isoNow(), approval_note: "" });
  const values = {
    name, instrument: lg.instrument as string, category: lg.category as string, description: lg.description as string, ownerId, visibility, accessType,
    price: String(price), commercialStatus: commercial, approvalStatus: lg.approval_status as string,
    approvedBy: admin ? u.id : old?.approvedBy ?? null, approvedAt: admin ? now : old?.approvedAt ?? null, updatedAt: now, legacy: lg,
  };
  if (old) await db.update(C).set(values).where(eq(C.id, id));
  else await db.insert(C).values({ id, ...values, createdAt: now });
  await audit(u.id, old ? "course.update" : "course.create", "course", id, old ? { name: old.name, ownerId: old.ownerId, approvalStatus: old.approvalStatus } : null, { name, ownerId, approvalStatus: lg.approval_status });
  return { id, approvalStatus: lg.approval_status as string };
}

/** Admin 1 duyệt hoặc trả lại giáo trình giáo viên gửi. */
export async function reviewCourse(u: PermUser, id: string, decision: "approved" | "rejected", note?: string) {
  if (!isAdmin(u)) throw new LibError(403, "Chỉ Admin 1.");
  const db = getDb();
  const [c] = await db.select().from(C).where(eq(C.id, id));
  if (!c) throw new LibError(404, "Không tìm thấy giáo trình.");
  if (c.approvalStatus === "deleted") throw new LibError(409, "Giáo trình đang ở thùng rác.");
  const lg: Legacy = { ...(c.legacy as Legacy), approval_status: decision, approval_note: str(note, 500) };
  if (decision === "approved") Object.assign(lg, { approved_by: u.id, approved_at: isoNow() });
  await db.update(C).set({ approvalStatus: decision, approvedBy: decision === "approved" ? u.id : c.approvedBy, approvedAt: decision === "approved" ? nowStr() : c.approvedAt, legacy: lg, updatedAt: nowStr() }).where(eq(C.id, id));
  await audit(u.id, `course.${decision}`, "course", id, { approvalStatus: c.approvalStatus }, { approvalStatus: decision });
  return { ok: true };
}

async function ownCourse(u: PermUser, id: string) {
  if (!isAdmin(u) && !isTeacher(u)) throw new LibError(403, "Không có quyền.");
  const [c] = await getDb().select().from(C).where(eq(C.id, id));
  if (!c) throw new LibError(404, "Không tìm thấy giáo trình.");
  if (!isAdmin(u) && c.ownerId !== u.id) throw new LibError(403, "Chỉ chủ giáo trình hoặc Admin mới được xóa.");
  return c;
}

/**
 * Xóa mềm giáo trình: học viên không vào được giáo trình (coi như chưa duyệt), bài và ghi danh giữ nguyên.
 * Bài nằm cả ở giáo trình khác vẫn học được qua giáo trình đó.
 */
export async function trashCourse(u: PermUser, id: string) {
  const c = await ownCourse(u, id);
  if (c.approvalStatus === "deleted") return { ok: true };
  const lg: Legacy = { ...(c.legacy as Legacy), deleted_at: isoNow(), deleted_by: u.id, deleted_prev_status: c.approvalStatus ?? "approved" };
  await getDb().update(C).set({ approvalStatus: "deleted", legacy: lg, updatedAt: nowStr() }).where(eq(C.id, id));
  await audit(u.id, "course.trash", "course", id, { approvalStatus: c.approvalStatus }, { approvalStatus: "deleted" });
  return { ok: true };
}

export async function restoreCourse(u: PermUser, id: string) {
  const c = await ownCourse(u, id);
  if (c.approvalStatus !== "deleted") return { ok: true, approvalStatus: c.approvalStatus };
  const lg: Legacy = { ...(c.legacy as Legacy) };
  const status = String(lg.deleted_prev_status ?? "approved");
  delete lg.deleted_at;
  delete lg.deleted_by;
  delete lg.deleted_prev_status;
  lg.approval_status = status;
  await getDb().update(C).set({ approvalStatus: status, legacy: lg, updatedAt: nowStr() }).where(eq(C.id, id));
  await audit(u.id, "course.restore", "course", id, { approvalStatus: "deleted" }, { approvalStatus: status });
  return { ok: true, approvalStatus: status };
}
