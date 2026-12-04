import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import { loadLessonWithAccess, toPlayerLesson } from "@/lib/lesson";
import LessonPlayer from "@/components/player/LessonPlayer";
import { lessonObjects } from "@/lib/library/serve";
import type { LegacyLesson } from "@/lib/lesson";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/dang-nhap");
  const res = await loadLessonWithAccess(id, session);
  if (res.status === "not_found") notFound();
  if (res.status === "forbidden") {
    return (
      <main>
        <div className="card narrow">
          <h1>Chưa mở bài này</h1>
          <p className="muted">Bài này chưa được mở cho tài khoản của bạn. Hãy liên hệ giáo viên hoặc quản trị để được cấp quyền.</p>
          <Link href="/tai-khoan">Quay lại</Link>
        </div>
      </main>
    );
  }
  const lesson = toPlayerLesson(res.row);
  // File gắn từ thư viện (soạn bài mới) có thể không có đường dẫn cũ; file thư viện đã vào thùng rác thì coi như không có.
  const objs = await lessonObjects(id);
  const lg = res.row.legacy as LegacyLesson;
  const has = (role: string, path?: string) => objs.has(role) || (!!path && !String(path).startsWith("library:"));
  Object.assign(lesson, { hasXml: has("score", lg.xml), hasBeat: has("beat", lg.backing), hasVocal: has("vocal", lg.sample) });
  return (
    <main className="wide">
      <p className="crumbs"><Link href="/bai-hoc">← Danh sách bài</Link></p>
      <h1 className="lesson-title">{lesson.title}</h1>
      {lesson.hasXml ? <LessonPlayer lesson={lesson} /> : <p className="muted">Bài này chưa có file MusicXML.</p>}
    </main>
  );
}
