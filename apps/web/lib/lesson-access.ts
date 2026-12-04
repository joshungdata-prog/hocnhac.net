/**
 * Quyền vào bài học, chép đúng luật của lesson-access.php + api/config.php (V10.14F):
 * tnm_lesson_access_course, courses_for_user, tnm_teacher_lesson_granted, student_lesson_allowed.
 * Không suy quyền từ URL. Phần lõi là hàm thuần để test; phần đọc DB ở cuối file.
 */

export interface AccessUser {
  id: string;
  role: string;
  active: boolean;
}

export interface AccessCourse {
  id: string;
  ownerId: string | null;
  accessType: string | null;
  approvalStatus: string | null;
}

export interface AccessEnrollment {
  userId: string;
  courseId: string;
  teacherId: string | null;
  shareType: string | null;
  openMode: string | null;
  openThroughOrder: number | null;
  /** "all" (mặc định) hoặc "lessons" (chỉ một số bài). */
  shareScope: string;
  lessonIds: string[];
  /** Mở/khóa riêng từng bài cho học viên. */
  lessonOverrides: Record<string, boolean>;
}

export interface AccessLesson {
  id: string;
  accessType: string | null;
  approvalStatus: string | null;
  /** Giáo trình chứa bài, giáo trình chính đứng đầu (lesson_course_ids_safe). */
  courseIds: string[];
  /** Thứ tự bài trong từng giáo trình (course_orders). */
  orders: Record<string, number>;
}

export interface AccessData {
  courses: Map<string, AccessCourse>;
  /** Mọi ghi danh thuộc các giáo trình của bài. */
  enrollments: AccessEnrollment[];
}

/** Dữ liệu cũ chưa có trường duyệt được coi là đã duyệt (tnm_content_approval_status). "deleted" = bài trong thùng rác (web mới). */
export function isApproved(status: string | null | undefined): boolean {
  const s = String(status ?? "").trim().toLowerCase();
  return !(s === "pending" || s === "rejected" || s === "deleted");
}

const freeReady = (l: AccessLesson) => l.accessType === "free" && isApproved(l.approvalStatus);
const canEditCourse = (u: AccessUser, c: AccessCourse) => u.role === "admin" || (u.role === "teacher" && c.ownerId === u.id);

function enrollmentFor(d: AccessData, userId: string, courseId: string) {
  return d.enrollments.find((e) => e.userId === userId && e.courseId === courseId) ?? null;
}

/** courses_for_user, chỉ xét một giáo trình. */
function courseGranted(u: AccessUser, c: AccessCourse, d: AccessData): boolean {
  if (u.role === "admin") return true;
  let ok = c.ownerId === u.id;
  const e = enrollmentFor(d, u.id, c.id);
  if (e && !(u.role === "teacher" && e.shareScope === "lessons")) ok = true;
  if (u.role === "student" && c.accessType === "free" && isApproved(c.approvalStatus)) ok = true;
  if (u.role === "student" && !isApproved(c.approvalStatus)) ok = false;
  return ok;
}

function teacherLessonGranted(teacherId: string, l: AccessLesson, d: AccessData): boolean {
  if (freeReady(l)) return true;
  for (const cid of l.courseIds) {
    const c = d.courses.get(cid);
    if (c && c.ownerId === teacherId) return true;
    const e = enrollmentFor(d, teacherId, cid);
    if (!e || !(e.shareType === "teacher_readonly" || e.shareType === "teacher_teaching")) continue;
    if (e.shareScope === "all" || e.lessonIds.includes(l.id)) return true;
  }
  return false;
}

function studentLessonAllowed(studentId: string, courseId: string, l: AccessLesson, d: AccessData): boolean {
  const course = d.courses.get(courseId);
  if (!course || !isApproved(course.approvalStatus) || !isApproved(l.approvalStatus)) return false;
  if ((course.accessType ?? "private") === "free") return true;
  if (l.accessType === "free") return true;
  const e = enrollmentFor(d, studentId, courseId);
  if (!e) return false;
  // Giáo viên chỉ được chia sẻ một số bài thì học viên của họ cũng chỉ mở được các bài đó.
  if (e.teacherId) {
    const grant = enrollmentFor(d, e.teacherId, courseId);
    if (course.ownerId !== e.teacherId && grant && grant.shareScope === "lessons" && !grant.lessonIds.includes(l.id)) return false;
  }
  if (l.id in e.lessonOverrides) return !!e.lessonOverrides[l.id];
  if ((e.openMode ?? "progressive") === "all") return true;
  const through = Math.max(1, e.openThroughOrder ?? 1);
  return (l.orders[courseId] ?? 999999) <= through;
}

/**
 * Giáo trình mà người dùng được dùng để vào bài, hoặc null nếu không có quyền
 * (tnm_lesson_access_course). `requested` = giáo trình trên URL, chỉ để ưu tiên thứ tự xét.
 */
export function lessonAccessCourse(u: AccessUser | null, l: AccessLesson, d: AccessData, requested = ""): string | null {
  if (!u || !u.active) return null;
  const order = [...new Set([...(l.courseIds.includes(requested) ? [requested] : []), ...l.courseIds])];
  for (const id of order) {
    const course = d.courses.get(id);
    if (!course) continue;
    const granted = courseGranted(u, course, d);
    let ok = u.role === "admin" || canEditCourse(u, course) || granted;
    if (u.role === "teacher") {
      const en = enrollmentFor(d, u.id, id);
      const legacyFull = !!en && en.shareScope === "all" && granted;
      ok = canEditCourse(u, course) || teacherLessonGranted(u.id, l, d) || legacyFull;
    }
    if (u.role === "student") {
      ok = ok || freeReady(l);
      if (ok && !studentLessonAllowed(u.id, id, l, d)) ok = false;
    }
    if (ok) return id;
  }
  return null;
}

/** Đọc ghi danh từ bảng mới + bản ghi gốc (share_scope, lesson_ids, lesson_overrides nằm trong legacy). */
export function toAccessEnrollment(row: {
  userId: string; courseId: string; teacherId: string | null; shareType: string | null;
  openMode: string | null; openThroughOrder: number | null; legacy: unknown;
}): AccessEnrollment {
  const lg = (row.legacy ?? {}) as { share_scope?: unknown; lesson_ids?: unknown; lesson_overrides?: unknown };
  const overrides: Record<string, boolean> = {};
  if (lg.lesson_overrides && typeof lg.lesson_overrides === "object" && !Array.isArray(lg.lesson_overrides)) {
    for (const [k, v] of Object.entries(lg.lesson_overrides as Record<string, unknown>)) overrides[k] = !!v && v !== "0" && v !== "false";
  }
  return {
    userId: row.userId,
    courseId: row.courseId,
    teacherId: row.teacherId || null,
    shareType: row.shareType,
    openMode: row.openMode,
    openThroughOrder: row.openThroughOrder,
    shareScope: String(lg.share_scope ?? "all") || "all",
    lessonIds: Array.isArray(lg.lesson_ids) ? lg.lesson_ids.map(String) : [],
    lessonOverrides: overrides,
  };
}
