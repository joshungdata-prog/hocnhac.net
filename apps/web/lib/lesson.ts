import { eq } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import type { SessionData as Session } from "@/lib/auth";

/** Các trường của bản ghi bài học gốc (V10.14F) mà trình phát cần. */
export interface LegacyLesson {
  xml?: string;
  sample?: string;
  backing?: string;
  tempo?: number | string;
  tempo_start?: number | string;
  tempo_max?: number | string;
  show_measure_numbers?: number | string;
  course_ids?: string[];
}

export const MEDIA_KINDS = { xml: "xml", beat: "backing", vocal: "sample" } as const;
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

/**
 * Quyền vào bài trên bản thử nghiệm (giai đoạn 2). Cố ý HẸP hơn bản cũ để không lỡ mở rộng quyền:
 * admin vào mọi bài; giáo viên chỉ vào bài thuộc giáo trình do mình sở hữu. Học viên chưa vào được
 * cho tới khi chép đủ luật của lesson-access.php (khu học viên, giai đoạn sau).
 */
export function canOpenLessonOnStaging(session: Pick<Session, "uid" | "role">, courseOwners: (string | null)[]): boolean {
  if (session.role === "admin") return true;
  if (session.role === "teacher") return courseOwners.some((o) => o === session.uid);
  return false;
}

export async function loadLessonWithAccess(id: string, session: Session) {
  const db = getDb();
  const [row] = await db.select().from(schema.lessons).where(eq(schema.lessons.id, id)).limit(1);
  if (!row) return { status: "not_found" as const };
  const owners = await db
    .select({ owner: schema.courses.ownerId })
    .from(schema.courseLessons)
    .innerJoin(schema.courses, eq(schema.courses.id, schema.courseLessons.courseId))
    .where(eq(schema.courseLessons.lessonId, id));
  if (!canOpenLessonOnStaging(session, owners.map((o) => o.owner))) return { status: "forbidden" as const };
  return { status: "ok" as const, row };
}
