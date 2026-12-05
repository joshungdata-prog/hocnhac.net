import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import { loadLessonWithAccess, toPlayerLesson, type LegacyLesson } from "@/lib/lesson";
import { drivePreview, htmlToText, lessonModuleOrder, moduleClientConfig, videoSource } from "@/lib/lesson-modules";
import { lessonObjects } from "@/lib/library/serve";
import LessonPlayer from "@/components/player/LessonPlayer";
import Whiteboard from "@/components/lesson/Whiteboard";
import SolfegeTrainer from "@/components/lesson/solfege/SolfegeTrainer";
import DrumStudio from "@/components/lesson/drum/DrumStudio";
import BrassStudio, { type BrassConfig } from "@/components/lesson/brass/BrassStudio";
import BandStudio from "@/components/lesson/band/BandStudio";
import { lessonOffsets } from "@/lib/audio-offsets";
import { getStageSettings } from "@/lib/stage-theme";

/** Module đã chạy trên web mới. Module lớn còn lại hiện thẻ "đang chuyển". */
const READY = new Set(["video", "lesson", "note", "whiteboard", "solfege", "drum", "brass", "band"]);
const SUB: Record<string, string> = {
  video: "Video, bản nhạc và hướng dẫn của giáo viên",
  lesson: "Bản nhạc tương tác: nghe, xem bi chạy, luyện theo tempo",
  note: "Ghi chú của bài học",
  whiteboard: "Viết, vẽ, ký hiệu ngay trên bảng (chỉ trên máy này)",
  drum: "Bộ trống tương tác: nghe mẫu theo bản trống, rồi tự đánh và được chấm điểm",
  band: "Tổng phổ band, đệm hát và backing track: đổi tempo, tông, cấu trúc bài và xuất file WAV",
  brass: "Chọn bè kèn của bạn, xem thế bấm theo từng nốt, nghe hòa tấu và luyện thổi đúng cao độ",
  solfege: "Hát đúng tên nốt để tiến tới: dùng micro hoặc phím ảo, chọn kiểu luyện bạn thích",
};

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
  const local = (p?: string) => !!p && !/^(library:|[a-z][a-z0-9+.-]*:|\/\/)/i.test(String(p).trim());
  const has = (role: string, p?: string) => objs.has(role) || local(p);
  const offsets = await lessonOffsets(id).catch(() => null);
  const stage = await getStageSettings();
  Object.assign(lesson, { hasXml: has("score", lg.xml), hasBeat: has("beat", lg.backing), hasVocal: has("vocal", lg.sample), offsets: offsets ?? undefined });

  const media = (kind: string) => `/api/bai-hoc/${encodeURIComponent(id)}/media/${kind}`;
  const pdfSrc = has("pdf", lg.pdf) ? `${media("pdf")}${res.role === "student" ? "#toolbar=0&navpanes=0" : ""}` : drivePreview(String(lg.pdf ?? ""));
  const video = videoSource(String(lg.video ?? ""));
  const content = htmlToText(String(lg.content ?? ""));
  const excerpt = htmlToText(String(lg.excerpt ?? ""));
  // Xướng âm không còn dùng người que: tên cũ lưu trong bài được hiện theo tên mới.
  const mods = lessonModuleOrder(lg.modules).map((m) =>
    m.key === "solfege" ? { ...m, name: m.name.replace(/\s*[–-]\s*Người que\s*$/i, ""), icon: m.icon === "🏃" || !m.icon ? "🎤" : m.icon }
      : m.key === "drum" && /^HỌC TRỐNG/i.test(m.name) ? { ...m, name: "Học trống" } : m);
  const ready = mods.filter((m) => READY.has(m.key));
  const pending = mods.filter((m) => !READY.has(m.key));
  const numbered = ready.length > 1;
  const solfegeConfig = moduleClientConfig(id, "solfege", lg.modules, objs);
  const drumConfig = moduleClientConfig(id, "drum", lg.modules, objs);
  const brassConfig = moduleClientConfig(id, "brass", lg.modules, objs) as BrassConfig;
  const bandConfig = moduleClientConfig(id, "band", lg.modules, objs);
  const num = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? undefined : Number(v));

  return (
    <main className="wide lesson-page">
      <p className="crumbs"><Link href="/bai-hoc">← Danh sách bài</Link></p>
      <header className="lesson-head">
        <small className="lesson-no">Tiết số {String(lg.lesson_no ?? 1)}</small>
        <h1 className="lesson-title">{lesson.title}</h1>
        {excerpt && <p className="lesson-excerpt">{excerpt}</p>}
        {numbered && (
          <nav className="lesson-toc" aria-label="Các phần của bài">
            {ready.map((m, i) => <a key={m.key} href={`#mod-${m.key}`}><b>{i + 1}</b> {m.icon} {m.name}</a>)}
          </nav>
        )}
      </header>

      {ready.map((m, i) => (
        <section key={m.key} id={`mod-${m.key}`} className="lesson-mod">
          <div className="lesson-mod-title">
            {numbered && <span className="num">{i + 1}</span>}
            <div><h2>{m.icon} {m.name}</h2><small>{SUB[m.key]}</small></div>
          </div>
          {m.key === "video" && (
            <div className="lesson-guide">
              <div className="lesson-video">
                {video?.kind === "youtube" ? <iframe loading="lazy" src={video.src} title="Video mẫu" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
                  : video?.kind === "file" ? <video src={video.src} controls playsInline controlsList="nodownload" />
                    : video?.kind === "link" ? <p><a href={video.src} target="_blank" rel="noopener noreferrer">Mở video mẫu ↗</a></p>
                      : <p className="muted">Chưa có video mẫu.</p>}
              </div>
              <div className="lesson-pdf">
                {pdfSrc ? <iframe loading="lazy" src={pdfSrc} title="Bản nhạc PDF" /> : <p className="muted">Chưa có PDF bản nhạc.</p>}
              </div>
              {content && !mods.some((x) => x.key === "note") && <p className="lesson-content">{content}</p>}
            </div>
          )}
          {m.key === "lesson" && (lesson.hasXml ? <LessonPlayer lesson={lesson} /> : <p className="muted">Bài này chưa có file MusicXML.</p>)}
          {m.key === "note" && (content ? <p className="lesson-content">{content}</p> : <p className="muted">Chưa có ghi chú.</p>)}
          {m.key === "whiteboard" && <Whiteboard />}
          {m.key === "solfege" && <SolfegeTrainer config={solfegeConfig} />}
          {m.key === "drum" && <DrumStudio config={drumConfig} lessonTempo={lesson.tempo} />}
          {m.key === "brass" && <BrassStudio config={brassConfig} lessonTempo={lesson.tempo} stage={stage.theme} stageFx={stage.fx} />}
          {m.key === "band" && (
            <BandStudio lessonId={id} title={lesson.title} tempo={Number(lg.tempo) || 0} offsets={offsets}
              xmlUrl={lesson.hasXml ? media("xml") : null}
              beatUrl={String(bandConfig.beat || "") || (lesson.hasBeat ? media("beat") : null)}
              vocalUrl={String(bandConfig.vocal || "") || (lesson.hasVocal ? media("vocal") : null)}
              moduleOffsets={{ beat: num(bandConfig.beat_offset), vocal: num(bandConfig.vocal_offset) }}
              staff={res.role === "admin" || res.role === "teacher"} />
          )}
        </section>
      ))}
      {ready.length === 0 && <p className="muted">Bài này chưa bật phần nào chạy được trên web mới.</p>}
      {pending.length > 0 && (
        <aside className="lesson-pending">
          <strong>Đang chuyển sang web mới:</strong> {pending.map((m) => `${m.icon} ${m.name}`).join(" · ")}.
          <span className="muted"> Các phần này vẫn dùng được ở web cũ trong lúc chuyển.</span>
        </aside>
      )}
    </main>
  );
}
