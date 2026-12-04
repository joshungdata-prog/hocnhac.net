"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/components/library/uploader";

interface Row { id: string; title: string; lessonCode: string | null; accessType: string; approvalStatus: string; updatedAt: string | null; courses: { id: string; name: string; order: number }[]; hasScore: boolean; deletedAt: string | null }
interface Course { id: string; name: string }

const ACCESS: Record<string, string> = { private: "Riêng", free: "Miễn phí", paid: "Trả phí" };
const STATUS: Record<string, [string, string]> = { approved: ["Đã duyệt", "ok"], pending: ["Chờ duyệt", "warn"], rejected: ["Bị trả lại", "bad"] };
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

/** Danh sách bài để soạn, nhóm theo giáo trình chính. */
export default function LessonListView({ role }: { role: string }) {
  const [data, setData] = useState<{ courses: Course[]; lessons: Row[] } | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [msg, setMsg] = useState("");
  const load = () => api<{ courses: Course[]; lessons: Row[] }>("/api/soan-bai", "GET").then(setData, (e) => setErr((e as Error).message));
  useEffect(() => void load(), []);
  const restore = async (r: Row) => {
    setMsg("");
    try {
      await api(`/api/soan-bai/${encodeURIComponent(r.id)}/thung-rac`, "DELETE");
      setMsg(`Đã khôi phục “${r.title}”.`);
      await load();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const groups = useMemo(() => {
    if (!data) return [];
    const n = fold(q.trim());
    const rows = data.lessons.filter((r) => (!n || fold(`${r.title} ${r.lessonCode ?? ""}`).includes(n)) && (status === "deleted" ? r.approvalStatus === "deleted" : r.approvalStatus !== "deleted" && (!status || r.approvalStatus === status)));
    const by = new Map<string, { name: string; rows: Row[] }>();
    for (const r of rows) {
      const c = r.courses[0];
      const key = c?.id ?? "none";
      if (!by.has(key)) by.set(key, { name: c?.name ?? "Chưa thuộc giáo trình", rows: [] });
      by.get(key)!.rows.push(r);
    }
    for (const g of by.values()) g.rows.sort((a, b) => (a.courses[0]?.order ?? 0) - (b.courses[0]?.order ?? 0) || a.title.localeCompare(b.title, "vi"));
    return [...by.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, "vi"));
  }, [data, q, status]);
  const pending = data?.lessons.filter((r) => r.approvalStatus === "pending").length ?? 0;
  const trashed = data?.lessons.filter((r) => r.approvalStatus === "deleted").length ?? 0;

  if (err) return <p className="err">{err}</p>;
  if (!data) return <p className="muted">Đang tải…</p>;
  return (
    <div className="lesson-ed">
      <div className="ed-row-between">
        <h1>Soạn bài <span className="muted small">{data.lessons.length - trashed} bài</span></h1>
        <div className="ed-actions">
          <Link className="ed-ghost as-btn" href="/soan-bai/giao-trinh">Giáo trình</Link>
          {data.courses.length > 0 && <Link className="ed-primary as-btn" href="/soan-bai/moi">＋ Bài mới</Link>}
        </div>
      </div>
      {role !== "admin" && data.courses.length === 0 && <p className="muted">Bạn chưa có giáo trình riêng nên chưa soạn được bài. <Link href="/soan-bai/giao-trinh">Tạo giáo trình</Link> trước, rồi thêm bài vào đó.</p>}
      {msg && <p className="ed-ok">{msg}</p>}
      <div className="ed-picker-tools">
        <input placeholder="Tìm bài theo tên hoặc mã, có dấu hoặc không dấu…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm bài" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Lọc trạng thái">
          <option value="">Mọi trạng thái</option>
          <option value="pending">Chờ duyệt{pending ? ` (${pending})` : ""}</option>
          <option value="approved">Đã duyệt</option>
          <option value="rejected">Bị trả lại</option>
          <option value="deleted">Thùng rác{trashed ? ` (${trashed})` : ""}</option>
        </select>
      </div>
      {groups.map(([key, g]) => (
        <section key={key} className="ed-card">
          <h2>{g.name} <span className="muted small">{g.rows.length}</span></h2>
          <ul className="ed-lessons">
            {g.rows.map((r) => {
              const st = STATUS[r.approvalStatus];
              return (
                <li key={r.id}>
                  <Link href={`/soan-bai/${encodeURIComponent(r.id)}`} className="t">{r.courses[0] ? `${r.courses[0].order}. ` : ""}{r.title}</Link>
                  <span className="muted small">{ACCESS[r.accessType] ?? r.accessType}{r.hasScore ? " · có bản nhạc" : ""}{r.courses.length > 1 ? ` · ${r.courses.length} giáo trình` : ""}</span>
                  {st && r.approvalStatus !== "approved" && <span className={`ed-badge ${st[1]}`}>{st[0]}</span>}
                  {r.deletedAt !== null && <button type="button" className="ed-ghost" onClick={() => restore(r)}>Khôi phục</button>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {groups.length === 0 && <p className="muted">Không có bài phù hợp.</p>}
    </div>
  );
}
