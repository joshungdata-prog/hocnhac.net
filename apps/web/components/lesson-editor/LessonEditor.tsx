"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/components/library/uploader";
import type { BrassEdit } from "@/lib/lesson-modules";
import AssetPicker, { type PickedAsset } from "./AssetPicker";
import BrassPartsEditor from "./BrassPartsEditor";

type FileField = "xml" | "backing" | "sample" | "pdf" | "solfegeXml" | "drumXml" | "drumBeat" | "brassXml" | "brassBeat" | "bandBeat" | "bandVocal";
const FIELDS: { key: FileField; label: string; kind: string; exts: readonly string[] | null; module: string; hint: string }[] = [
  { key: "xml", label: "Bản nhạc tương tác (MusicXML)", kind: "score", exts: ["xml", "musicxml", "mxl"], module: "lesson", hint: "Trình phát đọc file này để hiện bản nhạc và chạy bi." },
  { key: "backing", label: "Beat (nhạc đệm)", kind: "audio", exts: null, module: "lesson", hint: "Phát cùng bản nhạc, theo tempo của bài." },
  { key: "sample", label: "Vocal / audio mẫu", kind: "audio", exts: null, module: "lesson", hint: "Giọng hát hoặc bản thu mẫu." },
  { key: "pdf", label: "PDF bản nhạc", kind: "pdf", exts: null, module: "video", hint: "Cho học viên xem hoặc in." },
  { key: "solfegeXml", label: "Bản nhạc cho Xướng âm (MusicXML)", kind: "score", exts: ["xml", "musicxml", "mxl"], module: "solfege", hint: "Bài luyện xướng âm đọc file này. Không chọn thì dùng bài mẫu Đô trưởng." },
  { key: "drumXml", label: "Bản trống (MusicXML)", kind: "score", exts: ["xml", "musicxml", "mxl"], module: "drum", hint: "Bản nhạc trống cho phần Học trống. Không chọn thì dùng bài mẫu nhịp rock." },
  { key: "drumBeat", label: "Nhạc beat cho Học trống", kind: "audio", exts: null, module: "drum", hint: "Beat không có tiếng trống, phát cùng bản trống theo tempo." },
  { key: "brassXml", label: "Tổng phổ Học kèn (MusicXML)", kind: "score", exts: ["xml", "musicxml", "mxl"], module: "brass", hint: "Tổng phổ nhiều bè kèn. Mỗi bè tự nhận tiếng kèn và bảng thế bấm theo tên bè." },
  { key: "brassBeat", label: "Nhạc beat cho Học kèn", kind: "audio", exts: null, module: "brass", hint: "Beat nền phát cùng tổng phổ theo tempo." },
  { key: "bandBeat", label: "Beat riêng cho Band Studio", kind: "audio", exts: null, module: "band", hint: "Không chọn thì Band Studio dùng Beat của bài." },
  { key: "bandVocal", label: "Vocal riêng cho Band Studio", kind: "audio", exts: null, module: "band", hint: "Không chọn thì Band Studio dùng Vocal của bài." },
];

interface Course { id: string; name: string }
interface Mod { key: string; name: string; icon: string; enabled: boolean; order: number }
type AutoPiano = { enabled: boolean; style: string; level: string; melody: string; left: string; form: string };
const AP_OPTIONS: { key: Exclude<keyof AutoPiano, "enabled">; label: string; opts: [string, string][] }[] = [
  { key: "style", label: "Kiểu đệm", opts: [["mixed", "Hỗn hợp, tự đổi theo câu/đoạn"], ["ballad", "Ballad"], ["pop", "Pop"], ["folk", "Folk / Dân ca"], ["rumba", "Rumba"], ["waltz", "Waltz"], ["slowrock", "Slow Rock"], ["block", "Hợp âm cơ bản"]] },
  { key: "level", label: "Trình độ", opts: [["basic", "Cơ bản"], ["intermediate", "Trung bình"], ["advanced", "Nâng cao"]] },
  { key: "melody", label: "Giai điệu gốc", opts: [["separate", "Giữ nguyên khuông Melody"], ["right", "Melody ở tay phải (đang phát triển)"]] },
  { key: "left", label: "Tay trái", opts: [["root", "Bass đơn"], ["octave", "Bass quãng tám"], ["arpeggio", "Bass rải"]] },
  { key: "form", label: "Áp dụng", opts: [["vocal", "Đệm cho ca sĩ"], ["solo", "Solo Piano (thử nghiệm)"], ["both", "Cả hai (thử nghiệm)"]] },
];
interface FileRef { assetId: string; title: string; ext: string | null; pinned?: boolean }
interface Lesson {
  id: string; title: string; lessonCode: string; level: string; accessType: string; price: number; approvalStatus: string; commercialStatus: string;
  guestPreview: boolean; previewStart: number; previewEnd: number; showHome: boolean; excerpt: string; content: string; video: string;
  tempo: number; showMeasureNumbers: boolean; accuracy: number; catalogAuthor: string; catalogSinger: string; lessonNo: number;
  primaryCourseId: string; order: number; courseIds: string[]; files: Partial<Record<FileField, FileRef | null>>;
  allowedModules: string[] | null; legacyFiles: Record<FileField, string>; modules: Mod[]; autoPiano: AutoPiano; brass: BrassEdit; deletedAt?: string | null; canDelete?: boolean;
}

const BLANK: Lesson = {
  id: "", title: "", lessonCode: "", level: "", accessType: "private", price: 0, approvalStatus: "", commercialStatus: "", guestPreview: false,
  previewStart: 1, previewEnd: 8, showHome: false, excerpt: "", content: "", video: "", tempo: 60, showMeasureNumbers: false, accuracy: 90,
  catalogAuthor: "", catalogSinger: "", lessonNo: 1, primaryCourseId: "", order: 1, courseIds: [], files: {}, allowedModules: null,
  legacyFiles: { xml: "", backing: "", sample: "", pdf: "", solfegeXml: "", drumXml: "", drumBeat: "", brassXml: "", brassBeat: "", bandBeat: "", bandVocal: "" }, modules: [],
  autoPiano: { enabled: false, style: "mixed", level: "basic", melody: "separate", left: "root", form: "vocal" },
  brass: { intro: "", parts: {} },
};
const STATUS: Record<string, [string, string]> = { approved: ["Đã duyệt", "ok"], pending: ["Chờ duyệt", "warn"], rejected: ["Bị trả lại", "bad"] };

export default function LessonEditor({ id, role }: { id: string | null; role: string }) {
  const router = useRouter();
  const admin = role === "admin";
  const [l, setL] = useState<Lesson | null>(id ? null : BLANK);
  const [courses, setCourses] = useState<Course[]>([]);
  const [changed, setChanged] = useState<Partial<Record<FileField, string | null>>>({});
  const [picker, setPicker] = useState<FileField | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (id) {
          const r = await api<{ lesson: Lesson; courses: Course[] }>(`/api/soan-bai/${encodeURIComponent(id)}`, "GET");
          setL(r.lesson);
          setCourses(r.courses);
        } else {
          const r = await api<{ courses: Course[] }>("/api/soan-bai", "GET");
          setCourses(r.courses);
          setL((x) => (x && !x.primaryCourseId && r.courses[0] ? { ...x, primaryCourseId: r.courses[0].id } : x));
        }
      } catch (e) {
        setMsg({ ok: false, text: (e as Error).message });
      }
    })();
  }, [id]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  if (!l) return <p className="muted">{msg?.text ?? "Đang tải bài…"}</p>;
  const set = <K extends keyof Lesson>(k: K, v: Lesson[K]) => {
    setL({ ...l, [k]: v });
    setDirty(true);
  };
  const canModule = (m: string) => !l.allowedModules || l.allowedModules.includes(m);
  const pick = (field: FileField, a: PickedAsset | null) => {
    setL({ ...l, files: { ...l.files, [field]: a ? { assetId: a.assetId, title: a.title, ext: a.ext } : null } });
    setChanged({ ...changed, [field]: a ? a.assetId : null });
    setPicker(null);
    setDirty(true);
  };

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const body = {
        ...l, files: changed, allowedModules: undefined, legacyFiles: undefined,
        modules: l.modules.length ? l.modules.map((m) => ({ key: m.key, enabled: m.enabled })) : undefined,
        autoPiano: admin ? l.autoPiano : undefined,
        brass: canModule("brass") ? l.brass : undefined,
      };
      const r = id
        ? await api<{ id: string; approvalStatus: string }>(`/api/soan-bai/${encodeURIComponent(id)}`, "PUT", body)
        : await api<{ id: string; approvalStatus: string }>("/api/soan-bai", "POST", body);
      setDirty(false);
      setChanged({});
      const text = r.approvalStatus === "pending" ? "Đã lưu. Bài đang chờ Admin duyệt; học viên chưa thấy thay đổi cho tới khi được duyệt." : "Đã lưu và duyệt.";
      if (!id) router.replace(`/soan-bai/${encodeURIComponent(r.id)}?saved=1`);
      else {
        setL({ ...l, approvalStatus: r.approvalStatus });
        setMsg({ ok: true, text });
      }
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  };

  const review = async (decision: "approved" | "rejected") => {
    if (!id) return;
    const note = decision === "rejected" ? prompt("Lý do trả lại (giáo viên sẽ thấy):") ?? "" : "";
    try {
      await api(`/api/soan-bai/${encodeURIComponent(id)}/duyet`, "POST", { decision, note });
      setL({ ...l, approvalStatus: decision });
      setMsg({ ok: true, text: decision === "approved" ? "Đã duyệt bài." : "Đã trả lại bài cho giáo viên." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };

  const trash = async (restore: boolean) => {
    if (!id) return;
    if (!restore && !confirm("Đưa bài này vào thùng rác? Học viên sẽ không thấy bài nữa. Có thể khôi phục lại sau.")) return;
    try {
      const r = await api<{ approvalStatus?: string }>(`/api/soan-bai/${encodeURIComponent(id)}/thung-rac`, restore ? "DELETE" : "POST");
      setL({ ...l, deletedAt: restore ? null : new Date().toISOString(), approvalStatus: restore ? r.approvalStatus ?? "approved" : "deleted" });
      setMsg({ ok: true, text: restore ? "Đã khôi phục bài." : "Đã đưa bài vào thùng rác." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };

  const st = STATUS[l.approvalStatus];
  const extra = l.courseIds.filter((c) => c !== l.primaryCourseId);
  const courseName = (cid: string) => courses.find((c) => c.id === cid)?.name;

  return (
    <div className="lesson-ed">
      <p className="crumbs"><Link href="/soan-bai">← Danh sách bài</Link>{id && <> · <Link href={`/bai-hoc/${encodeURIComponent(id)}`}>Xem bài như học viên</Link></>}</p>
      <div className="ed-row-between">
        <h1>{id ? l.title || "Bài học" : "Bài học mới"} {st && <span className={`ed-badge ${st[1]}`}>{st[0]}</span>}</h1>
        {admin && id && l.approvalStatus === "pending" && (
          <div className="ed-actions">
            <button type="button" className="ed-primary" onClick={() => review("approved")}>Duyệt bài</button>
            <button type="button" className="ed-ghost" onClick={() => review("rejected")}>Trả lại</button>
          </div>
        )}
        {id && l.canDelete && !l.deletedAt && <button type="button" className="ed-ghost danger" onClick={() => trash(false)}>Xóa bài</button>}
      </div>
      {l.deletedAt && (
        <div className="ed-trash-banner">
          <span>Bài này đang ở thùng rác: học viên không thấy, không sửa được.</span>
          {l.canDelete && <button type="button" className="ed-primary" onClick={() => trash(true)}>Khôi phục bài</button>}
        </div>
      )}
      {!admin && <p className="muted small">Bài giáo viên lưu sẽ chờ Admin duyệt (như web cũ). Học viên chỉ thấy bài đã duyệt.</p>}

      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <section className="ed-card">
          <h2>Thông tin chung</h2>
          <div className="ed-grid">
            <Field label="Tên bài học" wide><input required value={l.title} maxLength={255} onChange={(e) => set("title", e.target.value)} /></Field>
            <Field label="Mã bài"><input value={l.lessonCode} maxLength={60} placeholder="Tự tạo nếu để trống" onChange={(e) => set("lessonCode", e.target.value)} /></Field>
            <Field label="Cấp độ"><input value={l.level} maxLength={60} onChange={(e) => set("level", e.target.value)} /></Field>
            <Field label="Tác giả"><input value={l.catalogAuthor} maxLength={180} onChange={(e) => set("catalogAuthor", e.target.value)} /></Field>
            <Field label="Ca sĩ / trình bày"><input value={l.catalogSinger} maxLength={180} onChange={(e) => set("catalogSinger", e.target.value)} /></Field>
            <Field label="Tóm tắt" wide><textarea rows={2} value={l.excerpt} maxLength={2000} onChange={(e) => set("excerpt", e.target.value)} /></Field>
          </div>
        </section>

        <section className="ed-card">
          <h2>Giáo trình</h2>
          {courses.length === 0 ? <p className="err">Bạn chưa có giáo trình nào để gắn bài. Giáo viên cần có giáo trình riêng trước.</p> : (
            <div className="ed-grid">
              <Field label="Giáo trình chính">
                <select value={l.primaryCourseId} onChange={(e) => set("primaryCourseId", e.target.value)}>
                  {!courses.some((c) => c.id === l.primaryCourseId) && <option value={l.primaryCourseId}>{l.primaryCourseId ? "(giáo trình khác)" : "Chọn giáo trình"}</option>}
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Thứ tự trong giáo trình chính"><input type="number" min={1} max={9999} value={l.order} onChange={(e) => set("order", Number(e.target.value))} /></Field>
              <Field label="Cũng nằm trong giáo trình" wide>
                <div className="ed-chips">
                  {courses.filter((c) => c.id !== l.primaryCourseId).map((c) => (
                    <label key={c.id} className="ed-check">
                      <input type="checkbox" checked={extra.includes(c.id)} onChange={(e) => set("courseIds", e.target.checked ? [...l.courseIds, c.id] : l.courseIds.filter((x) => x !== c.id))} />
                      {c.name}
                    </label>
                  ))}
                  {extra.filter((c) => !courseName(c)).length > 0 && <span className="muted small">và {extra.filter((c) => !courseName(c)).length} giáo trình của người khác (giữ nguyên)</span>}
                </div>
              </Field>
            </div>
          )}
        </section>

        <section className="ed-card">
          <h2>Quyền truy cập</h2>
          <div className="ed-grid">
            <Field label="Loại bài">
              <select value={l.accessType} onChange={(e) => set("accessType", e.target.value)}>
                <option value="private">Riêng (học viên được cấp mới học)</option>
                <option value="free">Miễn phí</option>
                <option value="paid">Trả phí</option>
              </select>
            </Field>
            {l.accessType === "paid" && <Field label="Giá (đồng)"><input type="number" min={0} step={1000} value={l.price} onChange={(e) => set("price", Number(e.target.value))} /></Field>}
            {l.accessType === "paid" && l.commercialStatus && <p className="small muted ed-wide">Trạng thái bán: {l.commercialStatus === "approved" ? "đã duyệt" : l.commercialStatus === "rejected" ? "bị từ chối" : "chờ duyệt"}. {admin ? "" : "Đổi giá sẽ phải duyệt lại."}</p>}
            {l.accessType === "free" && (
              <label className="ed-check ed-wide"><input type="checkbox" checked={l.guestPreview} onChange={(e) => set("guestPreview", e.target.checked)} /> Cho khách chưa đăng nhập xem thử</label>
            )}
            {l.accessType === "free" && l.guestPreview && (
              <>
                <Field label="Xem thử từ ô nhịp"><input type="number" min={1} max={999} value={l.previewStart} onChange={(e) => set("previewStart", Number(e.target.value))} /></Field>
                <Field label="Đến ô nhịp"><input type="number" min={1} max={999} value={l.previewEnd} onChange={(e) => set("previewEnd", Number(e.target.value))} /></Field>
              </>
            )}
            {admin && <label className="ed-check ed-wide"><input type="checkbox" checked={l.showHome} onChange={(e) => set("showHome", e.target.checked)} /> Hiện trên trang chủ</label>}
          </div>
        </section>

        <section className="ed-card">
          <h2>Bản nhạc và âm thanh</h2>
          <p className="muted small">Chọn file từ thư viện hoặc tải file mới. File được gắn theo thư viện, đổi tên hay dời thư mục không làm hỏng bài.</p>
          {FIELDS.map((f) => {
            const cur = l.files[f.key];
            const locked = !canModule(f.module);
            const legacyOnly = !cur && l.legacyFiles[f.key] && changed[f.key] === undefined;
            return (
              <div key={f.key} className="ed-file">
                <div className="ed-file-info">
                  <strong>{f.label}</strong>
                  <span className="muted small">{f.hint}</span>
                  {cur ? <span className="ed-file-name">📎 {cur.title} <span className="muted small">{(cur.ext ?? "").toUpperCase()}</span>{cur.pinned && <span className="ed-badge warn">ghim phiên bản cũ</span>}</span>
                    : legacyOnly ? <span className="ed-file-name muted">📎 {l.legacyFiles[f.key].split("/").pop()} (file web cũ)</span>
                      : <span className="muted small">Chưa có file.</span>}
                </div>
                {locked ? <span className="muted small">Module này Admin chưa mở cho bạn.</span> : (
                  <div className="ed-actions">
                    <button type="button" className="ed-ghost" onClick={() => setPicker(f.key)}>{cur || legacyOnly ? "Đổi file" : "Chọn file"}</button>
                    {(cur || legacyOnly) && <button type="button" className="ed-ghost danger" onClick={() => pick(f.key, null)}>Bỏ</button>}
                  </div>
                )}
              </div>
            );
          })}
          <div className="ed-grid">
            <Field label="Video mẫu (đường dẫn YouTube hoặc file)" wide><input value={l.video} disabled={!canModule("video")} maxLength={1000} onChange={(e) => set("video", e.target.value)} /></Field>
          </div>
        </section>

        <section className="ed-card">
          <h2>Luyện tập</h2>
          <div className="ed-grid">
            <Field label="Tempo mặc định"><input type="number" min={20} max={400} value={l.tempo} disabled={!canModule("lesson")} onChange={(e) => set("tempo", Number(e.target.value))} /></Field>
            <Field label="Độ chính xác cần đạt (%)"><input type="number" min={0} max={100} value={l.accuracy} disabled={!canModule("lesson")} onChange={(e) => set("accuracy", Number(e.target.value))} /></Field>
            <label className="ed-check ed-wide"><input type="checkbox" checked={l.showMeasureNumbers} disabled={!canModule("lesson")} onChange={(e) => set("showMeasureNumbers", e.target.checked)} /> Hiện số ô nhịp</label>
          </div>
        </section>

        <section className="ed-card">
          <h2>Nội dung bài</h2>
          <textarea rows={8} value={l.content} disabled={!canModule("note")} onChange={(e) => set("content", e.target.value)} aria-label="Nội dung bài" placeholder="Hướng dẫn, ghi chú cho học viên…" />
        </section>

        <section className="ed-card">
          <h2>Các phần của bài (module)</h2>
          <p className="muted small">Bật phần học viên được dùng và sắp xếp thứ tự hiện trong bài.{!admin && " Phần Admin chưa mở cho bạn được giữ nguyên."}</p>
          {l.modules.length === 0 ? <p className="muted small">Bài mới sẽ dùng bộ module mặc định.</p> : (
            <ul className="ed-mods">
              {l.modules.map((m, i) => (
                <li key={m.key} className={m.enabled ? "" : "off"}>
                  <label className="ed-check"><input type="checkbox" checked={m.enabled} onChange={(e) => set("modules", l.modules.map((x) => (x.key === m.key ? { ...x, enabled: e.target.checked } : x)))} /> <span aria-hidden>{m.icon}</span> {m.name}</label>
                  <span className="ed-actions">
                    <button type="button" className="ed-ghost" disabled={i === 0} aria-label={`Đưa ${m.name} lên`} onClick={() => { const a = [...l.modules]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set("modules", a); }}>↑</button>
                    <button type="button" className="ed-ghost" disabled={i === l.modules.length - 1} aria-label={`Đưa ${m.name} xuống`} onClick={() => { const a = [...l.modules]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; set("modules", a); }}>↓</button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {canModule("brass") && (l.modules.some((m) => m.key === "brass" && m.enabled) || l.files.brassXml || l.legacyFiles.brassXml) && (
          <section className="ed-card">
            <h2>🎺 Cấu hình bè Học kèn</h2>
            <p className="muted small">Mỗi bè tự nhận tiếng kèn và bảng thế bấm theo tên bè. Chỉ cần chỉnh khi tên bè không rõ hoặc cây kèn khác tông, khác hệ van.</p>
            <BrassPartsEditor
              value={l.brass}
              onChange={(v) => set("brass", v)}
              xmlUrl={(() => {
                const c = changed.brassXml;
                if (c === null) return null;
                const asset = c ?? l.files.brassXml?.assetId;
                if (asset) return `/api/thu-vien/assets/${encodeURIComponent(asset)}/file`;
                return id && l.legacyFiles.brassXml ? `/api/bai-hoc/${encodeURIComponent(id)}/mo-dun/brass/xml/tong-pho` : null;
              })()}
            />
          </section>
        )}

        {admin && (
          <section className="ed-card">
            <h2>🎹 Đệm piano tự động</h2>
            <label className="ed-check"><input type="checkbox" checked={l.autoPiano.enabled} onChange={(e) => set("autoPiano", { ...l.autoPiano, enabled: e.target.checked })} /> Cho phép hiện nút tạo đệm ở bài này</label>
            {l.autoPiano.enabled && (
              <div className="ed-grid">
                {AP_OPTIONS.map((o) => (
                  <Field key={o.key} label={o.label}>
                    <select value={l.autoPiano[o.key]} onChange={(e) => set("autoPiano", { ...l.autoPiano, [o.key]: e.target.value })}>
                      {o.opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </select>
                  </Field>
                ))}
              </div>
            )}
            <p className="muted small">Mặc định tắt. Dùng tốt nhất với MusicXML giai điệu một part; hòa âm tự suy luận chỉ là gợi ý học tập.</p>
          </section>
        )}

        <div className="ed-savebar">
          {msg && <span className={msg.ok ? "ed-ok" : "err"}>{msg.text}</span>}
          {dirty && !msg && <span className="muted small">Có thay đổi chưa lưu.</span>}
          <button type="submit" className="ed-primary" disabled={busy || !courses.length || !!l.deletedAt}>{busy ? "Đang lưu…" : id ? "Lưu bài" : "Tạo bài"}</button>
        </div>
      </form>

      {picker && (() => {
        const f = FIELDS.find((x) => x.key === picker)!;
        return <AssetPicker kind={f.kind} exts={f.exts} label={f.label} onPick={(a) => pick(picker, a)} onClose={() => setPicker(null)} />;
      })()}
    </div>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={`ed-field${wide ? " ed-wide" : ""}`}>
      <label>{label}</label>
      {children}
    </div>
  );
}
