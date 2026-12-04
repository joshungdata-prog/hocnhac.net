"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./uploader";

interface Share { id: string; granteeType: string; granteeId: string | null; granteeName: string; flags: number; deny: boolean }
interface Candidates { users: { id: string; name: string; role: string }[]; groups: { id: string; name: string }[] }

/** Cờ quyền (trùng với lib/library/permissions.ts) gom thành các lựa chọn dễ hiểu. */
const OPTIONS: { label: string; bits: number; hint: string }[] = [
  { label: "Xem, nghe, xem trước", bits: 1 | 2 | 4, hint: "Thấy trong thư viện và mở xem" },
  { label: "Dùng trong bài học, khóa học", bits: 8 | 16, hint: "Gắn vào bài của mình" },
  { label: "Tải file gốc, in", bits: 32 | 64, hint: "" },
  { label: "Sửa thông tin, tạo phiên bản", bits: 128 | 256, hint: "" },
  { label: "Quản lý thư mục con", bits: 1024, hint: "Chỉ có tác dụng với thư mục" },
  { label: "Chia sẻ tiếp", bits: 2048, hint: "Chỉ chia sẻ được quyền mình có" },
];

export default function ShareDialog({ type, id, name, onClose }: { type: "asset" | "folder" | "library" | "collection"; id: string; name: string; onClose: () => void }) {
  const [shares, setShares] = useState<Share[]>([]);
  const [cand, setCand] = useState<Candidates>({ users: [], groups: [] });
  const [who, setWho] = useState("all_teachers:");
  const [bits, setBits] = useState(1 | 2 | 4 | 8 | 16);
  const [deny, setDeny] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ shares: Share[]; candidates: Candidates }>(`/api/thu-vien/shares?type=${type}&id=${encodeURIComponent(id)}`, "GET");
      setShares(d.shares);
      setCand(d.candidates);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [type, id]);
  useEffect(() => void load(), [load]);

  const add = async () => {
    const [granteeType, granteeId] = who.split(/:(.*)/s);
    setBusy(true);
    setErr("");
    try {
      await api("/api/thu-vien/shares", "POST", { type, id, granteeType, granteeId: granteeId || null, flags: bits, deny });
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  const revoke = async (sid: string) => {
    try {
      await api(`/api/thu-vien/shares/${sid}`, "DELETE");
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const describe = (f: number) => OPTIONS.filter((o) => (f & o.bits) === o.bits).map((o) => o.label).join(" · ") || "Một phần quyền";

  return (
    <div className="mlib-modal" role="dialog" aria-modal="true" aria-label={`Chia sẻ ${name}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card mlib-modal-box">
        <div className="row-between">
          <h2>Chia sẻ “{name}”</h2>
          <button type="button" className="ghost" onClick={onClose} aria-label="Đóng">✕</button>
        </div>
        <p className="muted small">
          Mặc định chỉ bạn và Admin 1 thấy. Chia sẻ {type === "asset" ? "tài nguyên" : type === "folder" ? "thư mục (gồm thư mục con)" : type === "collection" ? "bộ sách (file bên trong vẫn theo quyền riêng của từng file)" : "cả thư viện"} cho giáo viên khác. Học viên không vào thư viện, chỉ dùng file qua bài học.
        </p>
        <h3>Đang chia sẻ</h3>
        {shares.length ? (
          <ul className="share-list">
            {shares.map((s) => (
              <li key={s.id}>
                <span>
                  <strong>{s.granteeName}</strong> {s.deny && <span className="badge red">Chặn</span>}
                  <br />
                  <span className="muted small">{describe(s.flags)}</span>
                </span>
                <button type="button" className="ghost small" onClick={() => revoke(s.id)}>Thu hồi</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">Chưa chia sẻ cho ai.</p>
        )}
        <h3>Thêm người nhận</h3>
        <label className="field">
          <span>Chia sẻ cho</span>
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="all_teachers:">Tất cả giáo viên</option>
            {cand.groups.length > 0 && <optgroup label="Nhóm giáo viên">{cand.groups.map((g) => <option key={g.id} value={`group:${g.id}`}>{g.name}</option>)}</optgroup>}
            <optgroup label="Giáo viên">{cand.users.map((x) => <option key={x.id} value={`user:${x.id}`}>{x.name}{x.role === "admin" ? " (Admin)" : ""}</option>)}</optgroup>
          </select>
        </label>
        <fieldset className="flags">
          <legend>Quyền</legend>
          {OPTIONS.map((o) => (
            <label key={o.label} className="check">
              <input type="checkbox" checked={(bits & o.bits) === o.bits} onChange={(e) => setBits((b) => (e.target.checked ? b | o.bits : b & ~o.bits))} />
              <span>{o.label}{o.hint && <span className="muted small"> ({o.hint})</span>}</span>
            </label>
          ))}
          <label className="check">
            <input type="checkbox" checked={deny} onChange={(e) => setDeny(e.target.checked)} />
            <span>Chặn các quyền này (ngoại lệ, thắng quyền được cấp ở thư mục cha)</span>
          </label>
        </fieldset>
        {err && <p className="err">{err}</p>}
        <div className="tool-actions">
          <button type="button" onClick={add} disabled={busy || !bits}>{deny ? "Thêm chặn" : "Chia sẻ"}</button>
        </div>
      </div>
    </div>
  );
}
