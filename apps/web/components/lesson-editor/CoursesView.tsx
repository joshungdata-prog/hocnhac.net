"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/components/library/uploader";

interface Course {
  id: string; name: string; instrument: string; category: string; description: string; ownerId: string; ownerName: string | null;
  visibility: string; accessType: string; price: number; commercialStatus: string; approvalStatus: string; approvalNote: string; lessons: number; deletedAt?: string | null;
}
interface Teacher { id: string; name: string }

const ACCESS: Record<string, string> = { private: "Riêng", free: "Miễn phí", paid: "Trả phí" };
const STATUS: Record<string, [string, string]> = { approved: ["Đã duyệt", "ok"], pending: ["Chờ duyệt", "warn"], rejected: ["Bị trả lại", "bad"] };
const BLANK: Course = { id: "", name: "", instrument: "Piano", category: "", description: "", ownerId: "", ownerName: null, visibility: "public", accessType: "private", price: 0, commercialStatus: "", approvalStatus: "", approvalNote: "", lessons: 0 };

/** Giáo trình: giáo viên tạo/sửa giáo trình của mình (chờ duyệt), Admin sửa mọi giáo trình, giao cho giáo viên và duyệt. */
export default function CoursesView({ role }: { role: string }) {
  const admin = role === "admin";
  const [data, setData] = useState<{ courses: Course[]; teachers: Teacher[] } | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const load = useCallback(async () => {
    try {
      setData(await api<{ courses: Course[]; teachers: Teacher[] }>("/api/giao-trinh", "GET"));
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }, []);
  useEffect(() => void load(), [load]);

  const review = async (c: Course, decision: "approved" | "rejected") => {
    const note = decision === "rejected" ? prompt("Lý do trả lại (giáo viên sẽ thấy):") ?? "" : "";
    try {
      await api(`/api/giao-trinh/${encodeURIComponent(c.id)}/duyet`, "POST", { decision, note });
      setMsg({ ok: true, text: decision === "approved" ? `Đã duyệt “${c.name}”.` : `Đã trả lại “${c.name}”.` });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };

  const trash = async (c: Course, restore: boolean) => {
    if (!restore && !confirm(`Đưa “${c.name}” vào thùng rác? Học viên sẽ không vào được giáo trình này; bài và ghi danh vẫn giữ nguyên, khôi phục được.`)) return;
    try {
      await api(`/api/giao-trinh/${encodeURIComponent(c.id)}/thung-rac`, restore ? "DELETE" : "POST");
      setMsg({ ok: true, text: restore ? `Đã khôi phục “${c.name}”.` : `Đã đưa “${c.name}” vào thùng rác.` });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };

  if (!data) return <p className={msg ? "err" : "muted"}>{msg?.text ?? "Đang tải…"}</p>;
  return (
    <div className="lesson-ed">
      <p className="crumbs"><Link href="/soan-bai">← Soạn bài</Link></p>
      <div className="ed-row-between">
        <h1>Giáo trình <span className="muted small">{data.courses.filter((c) => !c.deletedAt).length}</span></h1>
        {edit !== "new" && <button type="button" className="ed-primary" onClick={() => { setEdit("new"); setMsg(null); }}>＋ Giáo trình mới</button>}
      </div>
      {!admin && <p className="muted small">Giáo trình bạn tạo là riêng tư và cần Admin duyệt; học viên chỉ thấy giáo trình đã duyệt. Mỗi lần sửa, giáo trình về chờ duyệt (như web cũ).</p>}
      {msg && <p className={msg.ok ? "ed-ok" : "err"}>{msg.text}</p>}
      {edit === "new" && <CourseForm c={BLANK} admin={admin} teachers={data.teachers} onDone={async (text) => { setEdit(null); setMsg(text ? { ok: true, text } : null); await load(); }} />}
      {data.courses.filter((c) => !!c.deletedAt === showTrash).length === 0 && edit !== "new" && <p className="muted">{showTrash ? "Thùng rác trống." : "Chưa có giáo trình nào. Bấm “＋ Giáo trình mới” để tạo."}</p>}
      {(() => {
        const n = data.courses.filter((c) => c.deletedAt).length;
        return n > 0 && <label className="ed-check"><input type="checkbox" checked={showTrash} onChange={(e) => setShowTrash(e.target.checked)} /> Xem thùng rác ({n})</label>;
      })()}
      {data.courses.filter((c) => !!c.deletedAt === showTrash).map((c) => {
        const st = STATUS[c.approvalStatus];
        return (
          <section key={c.id} className="ed-card">
            {edit === c.id ? (
              <CourseForm c={c} admin={admin} teachers={data.teachers} onDone={async (text) => { setEdit(null); setMsg(text ? { ok: true, text } : null); await load(); }} />
            ) : (
              <div className="ed-row-between">
                <div className="ed-course-info">
                  <strong>{c.name}</strong>{st && <span className={`ed-badge ${st[1]}`}>{st[0]}</span>}
                  <span className="muted small">
                    {[c.instrument, c.category, ACCESS[c.accessType] ?? c.accessType, c.accessType === "paid" ? `${c.price.toLocaleString("vi-VN")} đ` : "", `${c.lessons} bài`, admin ? (c.ownerName ? `GV: ${c.ownerName}` : "Admin quản lý") : ""].filter(Boolean).join(" · ")}
                  </span>
                  {c.approvalStatus === "rejected" && c.approvalNote && <span className="err small">Lý do trả lại: {c.approvalNote}</span>}
                </div>
                {c.deletedAt ? (
                  <div className="ed-actions"><button type="button" className="ed-primary" onClick={() => trash(c, true)}>Khôi phục</button></div>
                ) : (
                <div className="ed-actions">
                  {admin && c.approvalStatus === "pending" && <>
                    <button type="button" className="ed-primary" onClick={() => review(c, "approved")}>Duyệt</button>
                    <button type="button" className="ed-ghost" onClick={() => review(c, "rejected")}>Trả lại</button>
                  </>}
                  <button type="button" className="ed-ghost" onClick={() => { setEdit(c.id); setMsg(null); }}>Sửa</button>
                  <button type="button" className="ed-ghost danger" onClick={() => trash(c, false)}>Xóa</button>
                </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function CourseForm({ c, admin, teachers, onDone }: { c: Course; admin: boolean; teachers: Teacher[]; onDone: (msg: string | null) => void | Promise<void> }) {
  const [f, setF] = useState(c);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = <K extends keyof Course>(k: K, v: Course[K]) => setF({ ...f, [k]: v });
  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const body = { name: f.name, instrument: f.instrument, category: f.category, description: f.description, accessType: f.accessType, price: f.price, ...(admin ? { ownerId: f.ownerId, visibility: f.visibility } : {}) };
      const r = c.id ? await api<{ approvalStatus: string }>(`/api/giao-trinh/${encodeURIComponent(c.id)}`, "PUT", body) : await api<{ approvalStatus: string }>("/api/giao-trinh", "POST", body);
      await onDone(r.approvalStatus === "pending" ? "Đã lưu. Giáo trình đang chờ Admin duyệt." : "Đã lưu.");
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <h2>{c.id ? `Sửa: ${c.name}` : "Giáo trình mới"}</h2>
      <div className="ed-grid">
        <div className="ed-field ed-wide"><label>Tên giáo trình</label><input required autoFocus maxLength={255} value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
        <div className="ed-field"><label>Nhạc cụ</label><input maxLength={120} value={f.instrument} onChange={(e) => set("instrument", e.target.value)} /></div>
        <div className="ed-field"><label>Nhóm</label><input maxLength={120} value={f.category} placeholder={admin ? "Cơ bản" : "Cá nhân"} onChange={(e) => set("category", e.target.value)} /></div>
        <div className="ed-field">
          <label>Loại</label>
          <select value={f.accessType} onChange={(e) => set("accessType", e.target.value)}>
            <option value="private">Riêng (học viên được cấp mới học)</option>
            <option value="free">Miễn phí</option>
            <option value="paid">Trả phí</option>
          </select>
        </div>
        {f.accessType === "paid" && <div className="ed-field"><label>Giá (đồng)</label><input type="number" min={0} step={1000} value={f.price} onChange={(e) => set("price", Number(e.target.value))} /></div>}
        {admin && (
          <>
            <div className="ed-field">
              <label>Giao cho giáo viên</label>
              <select value={f.ownerId} onChange={(e) => set("ownerId", e.target.value)}>
                <option value="">Admin quản lý</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="ed-field">
              <label>Hiển thị</label>
              <select value={f.visibility} onChange={(e) => set("visibility", e.target.value)}>
                <option value="public">Công khai</option>
                <option value="private">Riêng tư</option>
              </select>
            </div>
          </>
        )}
        <div className="ed-field ed-wide"><label>Mô tả</label><textarea rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="ed-actions ed-form-actions">
        <button type="submit" className="ed-primary" disabled={busy}>{busy ? "Đang lưu…" : c.id ? "Lưu" : "Tạo giáo trình"}</button>
        <button type="button" className="ed-ghost" onClick={() => onDone(null)}>Hủy</button>
      </div>
    </form>
  );
}
