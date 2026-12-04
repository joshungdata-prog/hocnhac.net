"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./uploader";

interface Cat { id: string; parentId: string | null; name: string; sortOrder: number; hidden: boolean; legacy: boolean; uses: number }
interface Stats {
  byProvider: { provider: string; files: number; bytes: number; missing: number }[];
  byOwner: { owner_id: string | null; name: string | null; assets: number; bytes: number }[];
  byKind: { kind: string; assets: number; bytes: number }[];
  duplicateContent: { sha256: string; files: number; bytes: number }[];
  trash: { assets: number; bytes: number };
  notHashed: number;
}

const gb = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`);
const PROVIDER: Record<string, string> = { "legacy-hostinger": "File cũ (uploads/)", local: "File mới (STORAGE_ROOT)" };
const KIND: Record<string, string> = { score: "Bản nhạc", pdf: "PDF", audio: "Âm thanh", video: "Video", image: "Hình ảnh", midi: "MIDI", document: "Tài liệu", other: "Khác" };
/** Gói Business của Hostinger: 50 GB ổ đĩa (đặc tả mục XV: cảnh báo trước khi đầy). */
const DISK_LIMIT = 50e9;

/** Quản trị thư viện (chỉ Admin 1): cây danh mục và dung lượng. */
export default function AdminView({ onTreeChanged }: { onTreeChanged: () => void }) {
  const [tab, setTab] = useState<"cats" | "storage">("cats");
  return (
    <div>
      <div className="mlib-head">
        <h1>Quản trị thư viện</h1>
        <div className="seg" role="tablist">
          <button type="button" className={tab === "cats" ? "on" : ""} onClick={() => setTab("cats")}>Danh mục</button>
          <button type="button" className={tab === "storage" ? "on" : ""} onClick={() => setTab("storage")}>Dung lượng</button>
        </div>
      </div>
      {tab === "cats" ? <Categories onTreeChanged={onTreeChanged} /> : <Storage />}
    </div>
  );
}

function Categories({ onTreeChanged }: { onTreeChanged: () => void }) {
  const [cats, setCats] = useState<Cat[]>([]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      setCats((await api<{ items: Cat[] }>("/api/thu-vien/admin/categories", "GET")).items);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);
  useEffect(() => void load(), [load]);
  const kids = useMemo(() => {
    const m = new Map<string, Cat[]>();
    for (const c of cats) m.set(c.parentId ?? "root", [...(m.get(c.parentId ?? "root") ?? []), c].sort((a, b) => a.sortOrder - b.sortOrder));
    return m;
  }, [cats]);
  const run = async (fn: () => Promise<unknown>) => {
    setErr("");
    try {
      await fn();
      await load();
      onTreeChanged();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const rows = (key: string, depth: number): React.ReactNode =>
    (kids.get(key) ?? []).map((c, i, arr) => (
      <div key={c.id}>
        <CatRow c={c} depth={depth} first={i === 0} last={i === arr.length - 1} hasKids={kids.has(c.id)} open={open.has(c.id)}
          toggle={() => setOpen((s) => { const n = new Set(s); if (n.has(c.id)) n.delete(c.id); else n.add(c.id); return n; })}
          run={run} />
        {open.has(c.id) && rows(c.id, depth + 1)}
      </div>
    ));
  return (
    <div>
      <p className="muted small">Cây danh mục theo đặc tả, sửa được ở đây. Danh mục đang dùng không xóa được, chỉ ẩn. Danh mục ẩn không hiện ở cột điều hướng.</p>
      {err && <p className="err">{err}</p>}
      <AddCat parentId={null} run={run} label="＋ Danh mục gốc" />
      <div className="cat-admin">{rows("root", 0)}</div>
    </div>
  );
}

function AddCat({ parentId, run, label }: { parentId: string | null; run: (fn: () => Promise<unknown>) => Promise<void>; label: string }) {
  const [on, setOn] = useState(false);
  const [name, setName] = useState("");
  if (!on) return <button type="button" className="ghost small" onClick={() => setOn(true)}>{label}</button>;
  return (
    <form className="mlib-naming inline" onSubmit={(e) => {
      e.preventDefault();
      void run(() => api("/api/thu-vien/admin/categories", "POST", { name, parentId })).then(() => { setName(""); setOn(false); });
    }}>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên danh mục" maxLength={190} />
      <button type="submit" disabled={!name.trim()}>Thêm</button>
      <button type="button" className="ghost" onClick={() => setOn(false)}>Hủy</button>
    </form>
  );
}

function CatRow({ c, depth, first, last, hasKids, open, toggle, run }: { c: Cat; depth: number; first: boolean; last: boolean; hasKids: boolean; open: boolean; toggle: () => void; run: (fn: () => Promise<unknown>) => Promise<void> }) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(c.name);
  const [adding, setAdding] = useState(false);
  const url = `/api/thu-vien/admin/categories/${c.id}`;
  return (
    <>
      <div className={`cat-row${c.hidden ? " hidden" : ""}`} style={{ paddingLeft: 4 + depth * 16 }}>
        <button type="button" className="caret" onClick={toggle} aria-label={open ? "Thu gọn" : "Mở rộng"} disabled={!hasKids}>{hasKids ? (open ? "▾" : "▸") : ""}</button>
        {renaming ? (
          <form className="mlib-naming inline" onSubmit={(e) => {
            e.preventDefault();
            void run(() => api(url, "PATCH", { name })).then(() => setRenaming(false));
          }}>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={190} aria-label="Tên danh mục" />
            <button type="submit">Lưu</button>
          </form>
        ) : (
          <span className="lbl">{c.name}{c.uses > 0 && <span className="muted small"> · {c.uses}</span>}{c.hidden && <span className="badge gray">Ẩn</span>}</span>
        )}
        {!renaming && (
          <span className="row-tools">
            <button type="button" className="ghost small" onClick={() => setAdding((x) => !x)} aria-label="Thêm danh mục con">＋</button>
            <button type="button" className="ghost small" onClick={() => setRenaming(true)} aria-label="Đổi tên">✎</button>
            <button type="button" className="ghost small" disabled={first} onClick={() => run(() => api(url, "PATCH", { move: "up" }))} aria-label="Lên">↑</button>
            <button type="button" className="ghost small" disabled={last} onClick={() => run(() => api(url, "PATCH", { move: "down" }))} aria-label="Xuống">↓</button>
            <button type="button" className="ghost small" onClick={() => run(() => api(url, "PATCH", { hidden: !c.hidden }))}>{c.hidden ? "Hiện" : "Ẩn"}</button>
            {!hasKids && c.uses === 0 && <button type="button" className="ghost small danger" onClick={() => confirm(`Xóa danh mục “${c.name}”?`) && run(() => api(url, "DELETE"))} aria-label="Xóa">×</button>}
          </span>
        )}
      </div>
      {adding && <div style={{ paddingLeft: 24 + depth * 16 }}><AddCat parentId={c.id} run={async (fn) => { await run(fn); setAdding(false); }} label="＋ Danh mục con" /></div>}
    </>
  );
}

function Storage() {
  const [s, setS] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    try {
      setS(await api<Stats>("/api/thu-vien/admin/storage", "GET"));
    } catch (e) {
      setMsg((e as Error).message);
    }
  }, []);
  useEffect(() => void load(), [load]);
  if (!s) return <p className="muted">{msg || "Đang tải…"}</p>;
  const total = s.byProvider.reduce((a, b) => a + b.bytes, 0);
  const pct = Math.min(100, (100 * total) / DISK_LIMIT);
  return (
    <div className="storage">
      <div className="card stat-card">
        <div className="row-between"><strong>Tổng file trong thư viện</strong><span>{gb(total)} / {gb(DISK_LIMIT)}</span></div>
        <div className="meter" role="img" aria-label={`Đã dùng ${pct.toFixed(1)}%`}><span style={{ width: `${pct}%` }} className={pct > 85 ? "warn" : ""} /></div>
        <p className="muted small">Chỉ tính file thư viện quản lý; mã nguồn, cơ sở dữ liệu và web cũ cũng dùng chung ổ 50 GB. {pct > 85 && <strong className="err">Sắp đầy, nên dọn thùng rác hoặc chuyển file video ra nơi lưu ngoài.</strong>}</p>
      </div>
      <div className="grid2">
        <div className="card stat-card">
          <strong>Theo nơi lưu</strong>
          <table className="mini-table"><tbody>{s.byProvider.map((p) => <tr key={p.provider}><td>{PROVIDER[p.provider] ?? p.provider}</td><td>{p.files} file</td><td>{gb(p.bytes)}</td><td>{p.missing ? <span className="err">{p.missing} thiếu</span> : ""}</td></tr>)}</tbody></table>
        </div>
        <div className="card stat-card">
          <strong>Theo loại file</strong>
          <table className="mini-table"><tbody>{s.byKind.map((k) => <tr key={k.kind}><td>{KIND[k.kind] ?? k.kind}</td><td>{k.assets}</td><td>{gb(k.bytes)}</td></tr>)}</tbody></table>
        </div>
        <div className="card stat-card">
          <strong>Theo chủ sở hữu</strong>
          <table className="mini-table"><tbody>{s.byOwner.map((o) => <tr key={o.owner_id ?? "none"}><td>{o.name ?? "Thư viện chung"}</td><td>{o.assets}</td><td>{gb(o.bytes)}</td></tr>)}</tbody></table>
        </div>
        <div className="card stat-card">
          <strong>Dọn dẹp</strong>
          <p className="small">Thùng rác: {s.trash?.assets ?? 0} tài nguyên ({gb(s.trash?.bytes ?? 0)}).</p>
          <p className="small">Nội dung giống nhau ở nhiều file vật lý: {s.duplicateContent.length} nhóm{s.duplicateContent.length ? ` (lớn nhất ${gb(s.duplicateContent[0].bytes)})` : ""}.</p>
          <p className="small">File chưa kiểm kê (chưa tính mã SHA-256): {s.notHashed}.</p>
          {s.notHashed > 0 && (
            <button type="button" className="ghost small" disabled={busy} onClick={async () => {
              setBusy(true);
              setMsg("");
              try {
                const r = await api<{ hashed: number; missing: number; remaining: number }>("/api/thu-vien/admin/storage", "POST");
                setMsg(`Đã kiểm ${r.hashed} file, ${r.missing} file thiếu, còn ${r.remaining}.`);
                await load();
              } catch (e) {
                setMsg((e as Error).message);
              }
              setBusy(false);
            }}>{busy ? "Đang kiểm kê…" : "Kiểm kê thêm 300 file"}</button>
          )}
          {msg && <p className="small muted">{msg}</p>}
        </div>
      </div>
    </div>
  );
}
