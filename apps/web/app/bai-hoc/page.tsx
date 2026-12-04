import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { asc } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { loadAccessContext, type LegacyLesson } from "@/lib/lesson";
import { lessonAccessCourse } from "@/lib/lesson-access";

export default async function LessonList() {
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/dang-nhap");
  const rows = await getDb()
    .select({
      id: schema.lessons.id, title: schema.lessons.title, legacy: schema.lessons.legacy,
      accessType: schema.lessons.accessType, approvalStatus: schema.lessons.approvalStatus,
    })
    .from(schema.lessons)
    .orderBy(asc(schema.lessons.title));
  const scored = rows.filter((r) => (r.legacy as LegacyLesson).xml && r.approvalStatus !== "deleted");
  // Chỉ liệt kê bài người này được mở, theo đúng luật của bản cũ.
  const ctx = await loadAccessContext(scored.map((r) => r.id), session.uid);
  const withScore = scored.filter((r) => lessonAccessCourse(ctx.user, ctx.accessLesson(r), ctx.data));
  return (
    <main className="wide">
      <h1>Bài học có bản nhạc ({withScore.length})</h1>
      <p className="muted">Trang thử trình phát mới. Danh sách gồm các bài bạn được mở.</p>
      <ul className="lesson-list">
        {withScore.map((r) => {
          const l = r.legacy as LegacyLesson;
          return (
            <li key={r.id}>
              <Link href={`/bai-hoc/${encodeURIComponent(r.id)}`}>{r.title}</Link>
              <span className="muted small"> · tempo {String(l.tempo ?? 60)}{l.backing ? " · có beat" : ""}{l.sample ? " · có vocal" : ""}</span>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
