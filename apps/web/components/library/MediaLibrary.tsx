"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ScorePreview from "./ScorePreview";

interface Lib { id: string; kind: string; name: string; ownerName: string | null; mine: boolean }
interface Folder { id: string; libraryId: string; parentId: string | null; name: string; sortOrder: number }
interface Cat { id: string; parentId: string | null; name: string; sortOrder: number }
interface Tree { synced: boolean; user: { id: string; role: string }; libraries: Lib[]; folders: Folder[]; categories: Cat[]; counts: { review: number; trash: number } }
interface Item {
  id: string; title: string; kind: string; ext: string | null; size: number | null; missing: boolean; ownerName: string | null; mine: boolean;
  visibility: string; status: string; needsReview: string | null; createdAt: string | null; deletedAt: string | null; lessons: number;
  can: { preview: boolean; download: boolean; edit: boolean; delete: boolean; restore: boolean; purge: boolean };
}
type Detail = Omit<Item, "lessons"> & { originalName: string | null; sha256: string | null; folders: { id: string; name: string }[]; lessons: { id: string; title: string; roles: string[] }[] };

const KINDS: [string, string][] = [["", "Mọi loại"], ["score", "Bản nhạc"], ["pdf", "PDF"], ["audio", "Âm thanh"], ["video", "Video"], ["image", "Hình ảnh"], ["midi", "MIDI"], ["document", "Tài liệu"]];
const KIND_ICON: Record<string, string> = { score: "♫", pdf: "📄", audio: "🔊", video: "🎬", image: "🖼", midi: "🎹", document: "📃", other: "📦" };
const REVIEW: Record<string, string> = { unclassified: "Chưa phân loại", "no-media-record": "Bài học đang dùng, chưa có hồ sơ", duplicate: "Nghi trùng", pending: "Chờ duyệt" };
const fmtSize = (n: number | null) => (n == null ? "" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

/** Media Library: điều hướng | danh sách | chi tiết (phương án mục 6–8). */
export default function MediaLibrary({ role }: { role: string }) {
  const [tree, setTree] = useState<Tree | null>(null);
  const [scope, setScope] = useState(role === "admin" ? "all" : "mine");
  const [q, setQ] = useState("");
  const [qDebounced, setQDebounced] = useState("");
  const [kind, setKind] = useState("");
  const [sort, setSort] = useState("name");
  const [view, setView] = useState<"list" | "grid">("list");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ total: number; items: Item[]; size: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set(["lib_common"]));
  const [syncing, setSyncing] = useState(false);
  const reqId = useRef(0);

  const loadTree = useCallback(async () => {
    const r = await fetch("/api/thu-vien/tree");
    if (r.ok) setTree(await r.json());
    else setErr("Không tải được thư viện.");
  }, []);
  useEffect(() => void loadTree(), [loadTree]);
  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [scope, qDebounced, kind, sort]);

  useEffect(() => {
    const id = ++reqId.current;
    setLoading(true);
    const p = new URLSearchParams({ scope, q: qDebounced, kind, sort, page: String(page), size: "50" });
    fetch(`/api/thu-vien/assets?${p}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => id === reqId.current && setData(d))
      .catch(() => id === reqId.current && setErr("Không tải được danh sách."))
      .finally(() => id === reqId.current && setLoading(false));
  }, [scope, qDebounced, kind, sort, page, tree?.synced]);

  useEffect(() => {
    if (!sel) return setDetail(null);
    let live = true;
    fetch(`/api/thu-vien/assets/${encodeURIComponent(sel)}`).then((r) => (r.ok ? r.json() : null)).then((d) => live && setDetail(d));
    return () => {
      live = false;
    };
  }, [sel]);

  const children = useMemo(() => {
    const m = new Map<string, Folder[]>();
    for (const f of tree?.folders ?? []) {
      const k = f.parentId ?? `lib:${f.libraryId}`;
      m.set(k, [...(m.get(k) ?? []), f].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "vi")));
    }
    return m;
  }, [tree]);
  const catKids = useMemo(() => {
    const m = new Map<string, Cat[]>();
    for (const c of tree?.categories ?? []) m.set(c.parentId ?? "root", [...(m.get(c.parentId ?? "root") ?? []), c].sort((a, b) => a.sortOrder - b.sortOrder));
    return m;
  }, [tree]);

  const toggle = (id: string) => setOpen((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const go = (s: string) => {
    setScope(s);
    setSel(null);
    setNavOpen(false);
  };
  const runSync = async () => {
    setSyncing(true);
    setErr("");
    const r = await fetch("/api/thu-vien/admin/sync", { method: "POST" });
    setSyncing(false);
    if (!r.ok) setErr("Đồng bộ chưa được, thử lại sau.");
    await loadTree();
  };

  const folderNodes = (key: string, depth: number): React.ReactNode =>
    (children.get(key) ?? []).map((f) => (
      <div key={f.id}>
        <NavItem depth={depth} active={scope === `folder:${f.id}`} icon="📁" label={f.name} hasKids={children.has(f.id)} open={open.has(f.id)} onToggle={() => toggle(f.id)} onClick={() => go(`folder:${f.id}`)} />
        {open.has(f.id) && folderNodes(f.id, depth + 1)}
      </div>
    ));
  const catNodes = (key: string, depth: number): React.ReactNode =>
    (catKids.get(key) ?? []).map((c) => (
      <div key={c.id}>
        <NavItem depth={depth} active={scope === `category:${c.id}`} icon="🏷" label={c.name} hasKids={catKids.has(c.id)} open={open.has(c.id)} onToggle={() => toggle(c.id)} onClick={() => go(`category:${c.id}`)} />
        {open.has(c.id) && catNodes(c.id, depth + 1)}
      </div>
    ));

  const scopeTitle = (() => {
    const [k, id] = scope.split(/:(.*)/s);
    if (k === "library") return tree?.libraries.find((l) => l.id === id)?.name ?? "Thư viện";
    if (k === "folder") return tree?.folders.find((f) => f.id === id)?.name ?? "Thư mục";
    if (k === "category") return tree?.categories.find((c) => c.id === id)?.name ?? "Danh mục";
    return { all: role === "admin" ? "Toàn bộ tài nguyên" : "Tất cả tôi được dùng", mine: "Tài nguyên của tôi", shared: "Được chia sẻ với tôi", review: "Chờ phân loại", trash: "Thùng rác", recent: "Gần đây", favorites: "Yêu thích" }[k] ?? "";
  })();

  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;

  return (
    <div className={`mlib${sel ? " has-detail" : ""}${navOpen ? " nav-open" : ""}`}>
      <header className="mlib-top">
        <button type="button" className="ghost only-narrow" onClick={() => setNavOpen((v) => !v)} aria-label="Mở điều hướng">☰</button>
        <strong className="mlib-brand">Thư viện tài nguyên</strong>
        <input className="mlib-search" type="search" placeholder="Tìm tên, có dấu hoặc không dấu…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm kiếm" />
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Lọc loại file">
          {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sắp xếp">
          <option value="name">Tên A–Z</option>
          <option value="date">Mới nhất</option>
          <option value="size">Dung lượng</option>
          <option value="kind">Loại file</option>
        </select>
        <div className="seg" role="group" aria-label="Kiểu xem">
          <button type="button" className={view === "list" ? "on" : ""} onClick={() => setView("list")} title="Danh sách">☰</button>
          <button type="button" className={view === "grid" ? "on" : ""} onClick={() => setView("grid")} title="Lưới">▦</button>
        </div>
      </header>

      <nav className="mlib-nav" aria-label="Điều hướng thư viện">
        <NavItem depth={0} active={scope === "all"} icon="🗂" label={role === "admin" ? "Toàn bộ tài nguyên" : "Tất cả tôi được dùng"} onClick={() => go("all")} />
        <NavItem depth={0} active={scope === "mine"} icon="🟢" label="Của tôi" onClick={() => go("mine")} />
        <NavItem depth={0} active={scope === "shared"} icon="🟣" label="Được chia sẻ" onClick={() => go("shared")} />
        <NavItem depth={0} active={scope === "favorites"} icon="★" label="Yêu thích" onClick={() => go("favorites")} />
        <NavItem depth={0} active={scope === "recent"} icon="🕘" label="Gần đây" onClick={() => go("recent")} />
        <NavItem depth={0} active={scope === "review"} icon="⚪" label={`Chờ phân loại${tree?.counts.review ? ` (${tree.counts.review})` : ""}`} onClick={() => go("review")} />
        <NavItem depth={0} active={scope === "trash"} icon="🗑" label={`Thùng rác${tree?.counts.trash ? ` (${tree.counts.trash})` : ""}`} onClick={() => go("trash")} />
        <div className="mlib-nav-h">Thư viện</div>
        {tree?.libraries.map((l) => (
          <div key={l.id}>
            <NavItem depth={0} active={scope === `library:${l.id}`} icon={l.kind === "common" ? "🔵" : l.mine ? "🟢" : "👤"} label={l.name} hasKids={children.has(`lib:${l.id}`)} open={open.has(l.id)} onToggle={() => toggle(l.id)} onClick={() => go(`library:${l.id}`)} />
            {open.has(l.id) && folderNodes(`lib:${l.id}`, 1)}
          </div>
        ))}
        <div className="mlib-nav-h">Danh mục</div>
        {catNodes("root", 0)}
      </nav>

      <section className="mlib-main" aria-live="polite">
        {tree && !tree.synced && (
          <div className="card mlib-banner">
            {role === "admin" ? (
              <>
                <p>Thư viện chưa được dựng từ dữ liệu cũ. Bấm để tạo hồ sơ cho file hiện có. File cũ giữ nguyên chỗ, không bị xóa hay đổi tên.</p>
                <button type="button" onClick={runSync} disabled={syncing}>{syncing ? "Đang dựng…" : "Dựng thư viện từ dữ liệu cũ"}</button>
              </>
            ) : (
              <p>Thư viện đang được quản trị chuẩn bị.</p>
            )}
          </div>
        )}
        <div className="mlib-head">
          <h1>{scopeTitle}</h1>
          <span className="muted small">{loading ? "Đang tải…" : data ? `${data.total} tài nguyên` : ""}</span>
        </div>
        {err && <p className="err">{err}</p>}
        {data && data.items.length === 0 && !loading && <p className="muted">Không có tài nguyên nào ở đây.</p>}
        {view === "list" ? (
          <table className="mlib-table">
            <thead>
              <tr><th>Tên</th><th className="hide-sm">Loại</th><th className="hide-md">Chủ sở hữu</th><th className="hide-sm">Dung lượng</th><th className="hide-md">Bài học</th></tr>
            </thead>
            <tbody>
              {data?.items.map((it) => (
                <tr key={it.id} className={sel === it.id ? "sel" : ""} onClick={() => setSel(it.id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setSel(it.id)}>
                  <td>
                    <span className="kind-ic" aria-hidden>{KIND_ICON[it.kind] ?? "📦"}</span>
                    <span className="t">{it.title}</span>
                    {it.needsReview && <span className="badge gray">{REVIEW[it.needsReview] ?? "Chờ phân loại"}</span>}
                    {it.missing && <span className="badge red">Thiếu file</span>}
                  </td>
                  <td className="hide-sm">{(it.ext ?? "").toUpperCase()}</td>
                  <td className="hide-md">{it.mine ? "Tôi" : it.ownerName ?? "Học Nhạc"}</td>
                  <td className="hide-sm">{fmtSize(it.size)}</td>
                  <td className="hide-md">{it.lessons || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="mlib-grid">
            {data?.items.map((it) => (
              <button type="button" key={it.id} className={`mlib-tile${sel === it.id ? " sel" : ""}`} onClick={() => setSel(it.id)}>
                <span className="big-ic" aria-hidden>{KIND_ICON[it.kind] ?? "📦"}</span>
                <span className="t">{it.title}</span>
                <span className="muted small">{(it.ext ?? "").toUpperCase()} · {fmtSize(it.size)}</span>
              </button>
            ))}
          </div>
        )}
        {pages > 1 && (
          <div className="mlib-pager">
            <button type="button" className="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Trước</button>
            <span className="small">Trang {page}/{pages}</span>
            <button type="button" className="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Sau →</button>
          </div>
        )}
      </section>

      {sel && (
        <aside className="mlib-detail" aria-label="Chi tiết tài nguyên">
          <button type="button" className="ghost close" onClick={() => setSel(null)} aria-label="Đóng">✕</button>
          {!detail ? <p className="muted">Đang tải…</p> : <DetailPane d={detail} />}
        </aside>
      )}
    </div>
  );
}

function NavItem(p: { depth: number; active: boolean; icon: string; label: string; onClick: () => void; hasKids?: boolean; open?: boolean; onToggle?: () => void }) {
  return (
    <div className={`nav-item${p.active ? " on" : ""}`} style={{ paddingLeft: 6 + p.depth * 14 }}>
      {p.hasKids ? (
        <button type="button" className="caret" onClick={p.onToggle} aria-label={p.open ? "Thu gọn" : "Mở rộng"}>{p.open ? "▾" : "▸"}</button>
      ) : (
        <span className="caret" />
      )}
      <button type="button" className="lbl" onClick={p.onClick} title={p.label}>
        <span aria-hidden>{p.icon}</span> {p.label}
      </button>
    </div>
  );
}

function DetailPane({ d }: { d: Detail }) {
  const src = `/api/thu-vien/assets/${encodeURIComponent(d.id)}/file`;
  return (
    <div className="detail-body">
      <h2>{d.title}</h2>
      <div className="preview">
        {d.missing ? (
          <p className="muted small">Không thấy file trên máy chủ.</p>
        ) : !d.can.preview ? (
          <p className="muted small">Bạn không có quyền xem trước.</p>
        ) : d.kind === "audio" ? (
          <audio controls preload="none" src={src} style={{ width: "100%" }} />
        ) : d.kind === "video" ? (
          <video controls preload="none" src={src} style={{ width: "100%" }} />
        ) : d.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={d.title} style={{ maxWidth: "100%" }} />
        ) : d.kind === "pdf" ? (
          <iframe src={src} title={d.title} className="pdf-frame" />
        ) : d.kind === "score" && d.ext !== "mscz" ? (
          <ScorePreview src={src} />
        ) : (
          <p className="muted small">Chưa xem trước được loại file này.</p>
        )}
      </div>
      <dl className="meta">
        <dt>Loại</dt><dd>{(d.ext ?? "").toUpperCase()} · {fmtSize(d.size)}</dd>
        <dt>Chủ sở hữu</dt><dd>{d.mine ? "Tôi" : d.ownerName ?? "Học Nhạc"}</dd>
        <dt>Quyền truy cập</dt><dd>{d.visibility === "public" ? "Công khai" : "Riêng tư"}{d.status !== "approved" ? ` · ${d.status}` : ""}</dd>
        {d.folders.length > 0 && (<><dt>Thư mục</dt><dd>{d.folders.map((f) => f.name).join(", ")}</dd></>)}
        {d.originalName && (<><dt>Tên file gốc</dt><dd className="break">{d.originalName}</dd></>)}
        {d.sha256 && (<><dt>Mã kiểm tra</dt><dd className="mono">{d.sha256.slice(0, 16)}…</dd></>)}
        {d.createdAt && (<><dt>Ngày tải lên</dt><dd>{d.createdAt.slice(0, 10)}</dd></>)}
      </dl>
      <h3>Bài học đang dùng ({d.lessons.length})</h3>
      {d.lessons.length ? (
        <ul className="small">
          {d.lessons.map((l) => <li key={l.id}><a href={`/bai-hoc/${encodeURIComponent(l.id)}`}>{l.title}</a> <span className="muted">({l.roles.join(", ")})</span></li>)}
        </ul>
      ) : (
        <p className="muted small">Chưa gắn vào bài học nào.</p>
      )}
      <div className="tool-actions">
        {d.can.download && !d.missing && <a className="btn ghost" href={`${src}?download=1`}>Tải file gốc</a>}
      </div>
    </div>
  );
}
