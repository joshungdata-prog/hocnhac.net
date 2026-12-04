import { eq, inArray } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import type { SessionData as Session } from "@/lib/auth";
import { lessonAccessCourse, toAccessEnrollment, type AccessData, type AccessLesson, type AccessUser } from "@/lib/lesson-access";

/** Các trường của bản ghi bài học gốc (V10.14F) mà trình phát cần. */
export interface LegacyLesson {
  xml?: string;
  sample?: string;
  backing?: string;
  pdf?: string;
  video?: string;
  content?: string;
  excerpt?: string;
  lesson_no?: number | string;
  modules?: unknown;
  tempo?: number | string;
  tempo_start?: number | string;
  tempo_max?: number | string;
  show_measure_numbers?: number | string;
  course_ids?: string[];
}

export const MEDIA_KINDS = { xml: "xml", beat: "backing", vocal: "sample", pdf: "pdf" } as const;
export type MediaKind = keyof typeof MEDIA_KINDS;

export interface LessonForPlayer {
  id: string;
  title: string;
  tempo: number;
  tempoMin: number;
  tempoMax: number;
  hasXml: boolean;
  hasBeat: boolean;
  hasVocal: boolean;
  showMeasureNumbers: boolean;
  /** Giây trong file beat/vocal tại đầu ô 1 (Căn Beat/Vocal), ≥ 0 như Piano bản cũ. */
  offsets?: { beat: number; demo: number };
}

function clampTempo(v: unknown, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.max(20, Math.min(400, n)) : fallback;
}

export function toPlayerLesson(row: { id: string; title: string; legacy: unknown }): LessonForPlayer {
  const l = (row.legacy ?? {}) as LegacyLesson;
  // Như bản cũ: tempo bài học mặc định 60, giới hạn 30–300.
  const tempo = Math.max(30, Math.min(300, clampTempo(l.tempo, 60)));
  return {
    id: row.id,
    title: row.title,
    tempo,
    tempoMin: Math.max(20, clampTempo(l.tempo_start, 30)),
    tempoMax: Math.min(400, clampTempo(l.tempo_max, 300)),
    hasXml: !!l.xml,
    hasBeat: !!l.backing,
    hasVocal: !!l.sample,
    showMeasureNumbers: Number(l.show_measure_numbers ?? 0) === 1,
  };
}

/** Đọc đủ dữ liệu để xét quyền một bài (bài, giáo trình, ghi danh, người dùng hiện tại). */
export async function loadAccessContext(lessonIds: string[], userId: string) {
  const db = getDb();
  const links = lessonIds.length
    ? await db.select().from(schema.courseLessons).where(inArray(schema.courseLessons.lessonId, lessonIds))
    : [];
  const courseIds = [...new Set(links.map((l) => l.courseId))];
  const [courseRows, enrollRows, [user]] = await Promise.all([
    courseIds.length ? db.select().from(schema.courses).where(inArray(schema.courses.id, courseIds)) : Promise.resolve([]),
    courseIds.length ? db.select().from(schema.enrollments).where(inArray(schema.enrollments.courseId, courseIds)) : Promise.resolve([]),
    db.select({ id: schema.users.id, role: schema.users.role, active: schema.users.active }).from(schema.users).where(eq(schema.users.id, userId)).limit(1),
  ]);
  const data: AccessData = {
    courses: new Map(courseRows.map((c) => [c.id, { id: c.id, ownerId: c.ownerId, accessType: c.accessType, approvalStatus: c.approvalStatus }])),
    enrollments: enrollRows.map(toAccessEnrollment),
  };
  const accessLesson = (row: { id: string; accessType: string | null; approvalStatus: string | null }): AccessLesson => {
    const mine = links.filter((l) => l.lessonId === row.id).sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
    return {
      id: row.id,
      accessType: row.accessType,
      approvalStatus: row.approvalStatus,
      courseIds: mine.map((l) => l.courseId),
      orders: Object.fromEntries(mine.map((l) => [l.courseId, l.sortOrder])),
    };
  };
  const accessUser: AccessUser | null = user ? { id: user.id, role: user.role, active: user.active } : null;
  return { data, accessLesson, user: accessUser };
}

export async function loadLessonWithAccess(id: string, session: Session) {
  const db = getDb();
  const [row] = await db.select().from(schema.lessons).where(eq(schema.lessons.id, id)).limit(1);
  // Bài trong thùng rác: không ai mở được ở trình phát, kể cả Admin (xem/khôi phục ở trang soạn bài).
  if (!row || row.approvalStatus === "deleted") return { status: "not_found" as const };
  // Đọc lại tài khoản từ DB: tài khoản bị khóa hay đổi vai trò thì phiên cũ không còn tác dụng.
  const ctx = await loadAccessContext([id], session.uid);
  const course = lessonAccessCourse(ctx.user, ctx.accessLesson(row), ctx.data);
  if (!course) return { status: "forbidden" as const };
  return { status: "ok" as const, row, courseId: course, role: ctx.user?.role ?? "student" };
}
