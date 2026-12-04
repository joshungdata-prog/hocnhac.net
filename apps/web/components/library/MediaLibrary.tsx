"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ScorePreview from "./ScorePreview";
import ShareDialog from "./ShareDialog";
import WorksView from "./WorksView";
import CollectionsView from "./CollectionsView";
import AdminView from "./AdminView";
import { api, uploadFile } from "./uploader";

interface Lib { id: string; kind: string; name: string; ownerName: string | null; mine: boolean }
interface Folder { id: string; libraryId: string; parentId: string | null; name: string; sortOrder: number }
interface Cat { id: string; parentId: string | null; name: string; sortOrder: number }
interface Tree { synced: boolean; user: { id: string; role: string }; libraries: Lib[]; folders: Folder[]; categories: Cat[]; counts: { review: number; trash: number } }
interface Item {
  id: string; title: string; kind: string; ext: string | null; size: number | null; missing: boolean; ownerName: string | null; mine: boolean;
  visibility: string; status: string; needsReview: string | null; createdAt: string | null; deletedAt: string | null; lessons: number;
  can: { preview: boolean; download: boolean; edit: boolean; delete: boolean; restore: boolean; purge: boolean };
}
type Detail = Omit<Item, "lessons"> & {
  originalName: string | null; sha256: string | null; folders: { id: string; name: string }[]; lessons: { id: string; title: string; roles: string[] }[];
  favorite: boolean; canShare: boolean; workInfo: WorkInfo | null; tags: string[]; categoryIds: string[]; parts: { name: string | null; instrument: string | null; staves: number }[];
};
interface WorkInfo { work: { id: string; title: string; composer: string | null } | null; arrangement: { id: string; name: string } | null; suggestions: { id: string; title: string; composer: string | null }[] }
interface Upload { key: string; name: string; size: number; sent: number; state: "wait" | "up" | "done" | "error"; msg?: string; assetId?: string }
type ShareTarget = { type: "asset" | "folder" | "library" | "collection"; id: string; name: string };

const KINDS: [string, string][] = [["", "Mọi loại"], ["score", "Bản nhạc"], ["pdf", "PDF"], ["audio", "Âm thanh"], ["video", "Video"], ["image", "Hình ảnh"], ["midi", "MIDI"], ["document", "Tài liệu"]];
const KIND_ICON: Record<string, string> = { score: "♫", pdf: "📄", audio: "🔊", video: "🎬", image: "🖼", midi: "🎹", document: "📃", other: "📦" };
const REVIEW: Record<string, string> = { unclassified: "Chưa phân loại", "no-media-record": "Bài học đang dùng, chưa có hồ sơ", duplicate: "Nghi trùng", pending: "Chờ duyệt" };
const ACCEPT = ".musicxml,.xml,.mxl,.mscz,.mid,.midi,.pdf,.mp3,.wav,.m4a,.ogg,.flac,.aac,.mp4,.webm,.mov,.m4v,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.txt,.rtf,.odt,.sf2,.sty";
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
  const [bump, setBump] = useState(0);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [naming, setNaming] = useState<{ mode: "new" | "rename"; value: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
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
  }, [scope, qDebounced, kind, sort, page, tree?.synced, bump]);

  useEffect(() => {
    if (!sel) return setDetail(null);
    let live = true;
    fetch(`/api/thu-vien/assets/${encodeURIComponent(sel)}`).then((r) => (r.ok ? r.json() : null)).then((d) => live && setDetail(d));
    return () => {
      live = false;
    };
  }, [sel, bump]);

  const refresh = useCallback(async () => {
    setBump((b) => b + 1);
    await loadTree();
  }, [loadTree]);

  // Thư mục/thư viện đang mở: đích tải lên và tạo thư mục.
  const [scopeKind, scopeId] = scope.split(/:(.*)/s);
  const curFolder = scopeKind === "folder" ? tree?.folders.find((f) => f.id === scopeId) ?? null : null;
  const curLib = scopeKind === "library" ? tree?.libraries.find((l) => l.id === scopeId) ?? null : curFolder ? tree?.libraries.find((l) => l.id === curFolder.libraryId) ?? null : null;
  const canMakeFolder = role === "admin" || !curLib || curLib.mine;

  const startUploads = async (files: FileList | File[]) => {
    const list = [...files].map((f, i) => ({ f, key: `${Date.now()}-${i}-${f.name}` }));
    if (!list.length) return;
    setUploads((u) => [...u.filter((x) => x.state !== "done"), ...list.map(({ f, key }) => ({ key, name: f.name, size: f.size, sent: 0, state: "wait" as const }))]);
    const folderId = curFolder?.id ?? null;
    const patch = (key: string, p: Partial<Upload>) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, ...p } : x)));
    for (const { f, key } of list) {
      patch(key, { state: "up" });
      try {
        const r = await uploadFile(f, { folderId, onProgress: (sent) => patch(key, { sent }) });
        const msg = r.duplicates.length ? `Trùng nội dung với: ${r.duplicates.map((d) => d.title).join(", ")}` : r.folderError ?? undefined;
        patch(key, { state: "done", sent: f.size, assetId: r.assetId, msg });
      } catch (e) {
        patch(key, { state: "error", msg: (e as Error).message });
      }
    }
    await refresh();
  };

  const saveName = async () => {
    if (!naming) return;
    setErr("");
    try {
      if (naming.mode === "new") {
        const f = await api<{ id: string }>("/api/thu-vien/folders", "POST", { name: naming.value, parentId: curFolder?.id ?? null, libraryId: curFolder ? null : curLib?.id ?? null });
        await loadTree();
        if (curFolder) setOpen((s) => new Set(s).add(curFolder.id));
        else if (curLib) setOpen((s) => new Set(s).add(curLib.id));
        setScope(`folder:${f.id}`);
      } else if (curFolder) {
        await api(`/api/thu-vien/folders/${curFolder.id}`, "PATCH", { name: naming.value });
        await loadTree();
      }
      setNaming(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const trashFolder = async () => {
    if (!curFolder || !confirm(`Bỏ thư mục “${curFolder.name}” vào thùng rác? Tài nguyên bên trong vẫn giữ nguyên trong thư viện.`)) return;
    try {
      await api(`/api/thu-vien/folders/${curFolder.id}`, "DELETE");
      setScope(curLib ? `library:${curLib.id}` : "mine");
      await loadTree();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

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
        <button type="button" onClick={() => fileInput.current?.click()} title="Tải file lên">⬆ Tải lên</button>
        <input ref={fileInput} type="file" multiple accept={ACCEPT} hidden onChange={(e) => {
          if (e.target.files) void startUploads(e.target.files);
          e.target.value = "";
        }} />
        <div className="seg" role="group" aria-label="Kiểu xem">
          <button type="button" className={view === "list" ? "on" : ""} onClick={() => setView("list")} title="Danh sách">☰</button>
          <button type="button" className={view === "grid" ? "on" : ""} onClick={() => setView("grid")} title="Lưới">▦</button>
        </div>
      </header>

      <nav className="mlib-nav" aria-label="Điều hướng thư viện">
        <NavItem depth={0} active={scope === "all"} icon="🗂" label={role === "admin" ? "Toàn bộ tài nguyên" : "Tất cả tôi được dùng"} onClick={() => go("all")} />
        <NavItem depth={0} active={scope === "mine"} icon="🟢" label="Của tôi" onClick={() => go("mine")} />
        <NavItem depth={0} active={scope === "shared"} icon="🟣" label="Được chia sẻ" onClick={() => go("shared")} />
        <NavItem depth={0} active={scope === "works"} icon="🎼" label="Tác phẩm" onClick={() => go("works")} />
        <NavItem depth={0} active={scope === "collections"} icon="📚" label="Bộ sách & tuyển tập" onClick={() => go("collections")} />
        <NavItem depth={0} active={scope === "favorites"} icon="★" label="Yêu thích" onClick={() => go("favorites")} />
        <NavItem depth={0} active={scope === "recent"} icon="🕘" label="Gần đây" onClick={() => go("recent")} />
        <NavItem depth={0} active={scope === "review"} icon="⚪" label={`Chờ phân loại${tree?.counts.review ? ` (${tree.counts.review})` : ""}`} onClick={() => go("review")} />
        <NavItem depth={0} active={scope === "trash"} icon="🗑" label={`Thùng rác${tree?.counts.trash ? ` (${tree.counts.trash})` : ""}`} onClick={() => go("trash")} />
        {role === "admin" && <NavItem depth={0} active={scope === "admin"} icon="⚙" label="Quản trị thư viện" onClick={() => go("admin")} />}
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

      <section
        className={`mlib-main${dragging ? " dragging" : ""}`}
        aria-live="polite"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) void startUploads(e.dataTransfer.files);
        }}
      >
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
        {scope === "admin" && role === "admin" ? <AdminView onTreeChanged={() => void loadTree()} /> : scope === "works" ? <WorksView q={qDebounced} bump={bump} onOpenAsset={(id) => setSel(id)} /> : scope === "collections" ? (
          <CollectionsView bump={bump} onOpenAsset={(id) => setSel(id)} onShare={(t) => setShareTarget(t)} />
        ) : (<>
        <div className="mlib-head">
          <h1>{scopeTitle}</h1>
          <span className="muted small">{loading ? "Đang tải…" : data ? `${data.total} tài nguyên` : ""}</span>
          <span className="mlib-head-actions">
            {canMakeFolder && ["mine", "library", "folder"].includes(scopeKind) && <button type="button" className="ghost small" onClick={() => setNaming({ mode: "new", value: "" })}>＋ Thư mục</button>}
            {curFolder && canMakeFolder && (
              <>
                <button type="button" className="ghost small" onClick={() => setNaming({ mode: "rename", value: curFolder.name })}>Đổi tên</button>
                <button type="button" className="ghost small" onClick={() => setShareTarget({ type: "folder", id: curFolder.id, name: curFolder.name })}>Chia sẻ</button>
                <button type="button" className="ghost small" onClick={trashFolder}>Xóa thư mục</button>
              </>
            )}
            {scopeKind === "library" && curLib && (curLib.mine || role === "admin") && (
              <button type="button" className="ghost small" onClick={() => setShareTarget({ type: "library", id: curLib.id, name: curLib.name })}>Chia sẻ thư viện</button>
            )}
          </span>
        </div>
        {naming && (
          <form className="mlib-naming" onSubmit={(e) => {
            e.preventDefault();
            void saveName();
          }}>
            <input autoFocus value={naming.value} onChange={(e) => setNaming({ ...naming, value: e.target.value })} placeholder={naming.mode === "new" ? `Tên thư mục mới${curFolder ? ` trong “${curFolder.name}”` : ""}` : "Tên mới"} maxLength={200} aria-label="Tên thư mục" />
            <button type="submit" disabled={!naming.value.trim()}>{naming.mode === "new" ? "Tạo" : "Lưu"}</button>
            <button type="button" className="ghost" onClick={() => setNaming(null)}>Hủy</button>
          </form>
        )}
        {uploads.length > 0 && (
          <div className="card mlib-uploads">
            <div className="row-between">
              <strong className="small">Tải lên{curFolder ? ` vào “${curFolder.name}”` : " vào thư viện của tôi"}</strong>
              {uploads.every((x) => x.state === "done" || x.state === "error") && <button type="button" className="ghost small" onClick={() => setUploads([])}>Ẩn</button>}
            </div>
            {uploads.map((x) => (
              <div key={x.key} className={`up-row ${x.state}`}>
                <span className="t">{x.name}</span>
                <progress max={x.size} value={x.sent} />
                <span className="small">{x.state === "wait" ? "Chờ" : x.state === "up" ? `${Math.round((100 * x.sent) / x.size)}%` : x.state === "done" ? "Xong" : "Lỗi"}</span>
                {x.msg && <span className={`small msg${x.state === "error" ? " err" : ""}`}>{x.msg}</span>}
                {x.assetId && <button type="button" className="ghost small" onClick={() => setSel(x.assetId!)}>Mở</button>}
              </div>
            ))}
          </div>
        )}
        {dragging && <div className="mlib-drop">Thả file vào đây để tải lên{curFolder ? ` thư mục “${curFolder.name}”` : ""}</div>}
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
        </>)}
      </section>

      {sel && (
        <aside className="mlib-detail" aria-label="Chi tiết tài nguyên">
          <button type="button" className="ghost close" onClick={() => setSel(null)} aria-label="Đóng">✕</button>
          {!detail ? <p className="muted">Đang tải…</p> : (
            <DetailPane
              d={detail}
              cats={tree?.categories ?? []}
              myFolders={(tree?.folders ?? []).filter((f) => role === "admin" || tree?.libraries.find((l) => l.id === f.libraryId)?.mine)}
              onChanged={refresh}
              onClosed={() => {
                setSel(null);
                void refresh();
              }}
              onShare={() => setShareTarget({ type: "asset", id: detail.id, name: detail.title })}
            />
          )}
        </aside>
      )}
      {shareTarget && <ShareDialog {...shareTarget} onClose={() => setShareTarget(null)} />}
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

function DetailPane({ d, cats, myFolders, onChanged, onClosed, onShare }: { d: Detail; cats: Cat[]; myFolders: Folder[]; onChanged: () => void; onClosed: () => void; onShare: () => void }) {
  const src = `/api/thu-vien/assets/${encodeURIComponent(d.id)}/file`;
  const base = `/api/thu-vien/assets/${encodeURIComponent(d.id)}`;
  const [title, setTitle] = useState(d.title);
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    setTitle(d.title);
    setEditing(false);
    setErr("");
  }, [d.id, d.title]);
  const run = async (fn: () => Promise<unknown>, after: () => void = onChanged) => {
    setErr("");
    try {
      await fn();
      after();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const trash = () =>
    run(async () => {
      try {
        await api(base, "DELETE");
      } catch (e) {
        const lessons = (e as { body?: { lessons?: number } }).body?.lessons;
        if (!lessons) throw e;
        if (!confirm(`Tài nguyên đang dùng trong ${lessons} bài học. Vẫn bỏ vào thùng rác? Bài học có thể không mở được file này cho tới khi khôi phục.`)) return;
        await api(`${base}?force=1`, "DELETE");
      }
    }, onClosed);
  const inFolder = new Set(d.folders.map((f) => f.id));
  return (
    <div className="detail-body">
      {editing ? (
        <form className="mlib-naming" onSubmit={(e) => {
          e.preventDefault();
          void run(() => api(base, "PATCH", { title }), () => {
            setEditing(false);
            onChanged();
          });
        }}>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} aria-label="Tên tài nguyên" />
          <button type="submit" disabled={!title.trim()}>Lưu</button>
          <button type="button" className="ghost" onClick={() => setEditing(false)}>Hủy</button>
        </form>
      ) : (
        <h2>
          {d.title}{" "}
          {d.can.edit && !d.deletedAt && <button type="button" className="ghost small" onClick={() => setEditing(true)} aria-label="Đổi tên">✎</button>}
          {!d.deletedAt && (
            <button type="button" className={`ghost small fav${d.favorite ? " on" : ""}`} onClick={() => run(() => api(`${base}/favorite`, d.favorite ? "DELETE" : "PUT"))} aria-label={d.favorite ? "Bỏ yêu thích" : "Yêu thích"} title={d.favorite ? "Bỏ yêu thích" : "Yêu thích"}>
              {d.favorite ? "★" : "☆"}
            </button>
          )}
        </h2>
      )}
      {err && <p className="err small">{err}</p>}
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
        {d.folders.length > 0 && (
          <>
            <dt>Thư mục</dt>
            <dd>
              {d.folders.map((f) => (
                <span key={f.id} className="chip">
                  {f.name}
                  {d.can.edit && <button type="button" className="ghost" onClick={() => run(() => api(base, "PATCH", { removeFolderId: f.id }))} aria-label={`Bỏ khỏi ${f.name}`}>×</button>}
                </span>
              ))}
            </dd>
          </>
        )}
        {d.parts.length > 0 && (<><dt>Bè</dt><dd>{d.parts.map((p) => p.name).join(", ")}</dd></>)}
        {d.originalName && (<><dt>Tên file gốc</dt><dd className="break">{d.originalName}</dd></>)}
        {d.sha256 && (<><dt>Mã kiểm tra</dt><dd className="mono">{d.sha256.slice(0, 16)}…</dd></>)}
        {d.createdAt && (<><dt>Ngày tải lên</dt><dd>{d.createdAt.slice(0, 10)}</dd></>)}
      </dl>
      {!d.deletedAt && <TagSection d={d} cats={cats} onChanged={onChanged} />}
      {d.workInfo && <WorkSection d={d} onChanged={onChanged} />}
      {!d.deletedAt && <VersionSection d={d} onChanged={onChanged} />}
      <h3>Bài học đang dùng ({d.lessons.length})</h3>
      {d.lessons.length ? (
        <ul className="small">
          {d.lessons.map((l) => <li key={l.id}><a href={`/bai-hoc/${encodeURIComponent(l.id)}`}>{l.title}</a> <span className="muted">({l.roles.join(", ")})</span></li>)}
        </ul>
      ) : (
        <p className="muted small">Chưa gắn vào bài học nào.</p>
      )}
      {d.can.edit && !d.deletedAt && myFolders.length > 0 && (
        <label className="field small">
          <span>Thêm vào thư mục</span>
          <select value="" onChange={(e) => e.target.value && run(() => api(base, "PATCH", { addFolderId: e.target.value }))}>
            <option value="">Chọn thư mục…</option>
            {myFolders.filter((f) => !inFolder.has(f.id)).sort((a, b) => a.name.localeCompare(b.name, "vi")).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
      )}
      <div className="tool-actions">
        {d.can.download && !d.missing && <a className="btn ghost" href={`${src}?download=1`}>Tải file gốc</a>}
        {d.canShare && !d.deletedAt && <button type="button" className="ghost" onClick={onShare}>Chia sẻ</button>}
        {d.needsReview && d.can.edit && !d.deletedAt && <button type="button" className="ghost" onClick={() => run(() => api(base, "PATCH", { reviewed: true }))}>Đã phân loại xong</button>}
        {!d.deletedAt && d.can.delete && <button type="button" className="ghost danger" onClick={trash}>Bỏ vào thùng rác</button>}
        {d.deletedAt && d.can.restore && <button type="button" onClick={() => run(() => api(`${base}/restore`, "POST"), onClosed)}>Khôi phục</button>}
        {d.deletedAt && d.can.purge && (
          <button type="button" className="ghost danger" onClick={() => confirm("Xóa vĩnh viễn tài nguyên này? Không hoàn tác được.") && run(() => api(`${base}?purge=1`, "DELETE"), onClosed)}>Xóa vĩnh viễn</button>
        )}
      </div>
    </div>
  );
}

/** Gắn tài nguyên vào tác phẩm/phiên bản (đặc tả mục V). */
function WorkSection({ d, onChanged }: { d: Detail; onChanged: () => void }) {
  const info = d.workInfo!;
  const base = `/api/thu-vien/assets/${encodeURIComponent(d.id)}`;
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ id: string; title: string; composer: string | null }[]>([]);
  const [pick, setPick] = useState<{ id: string; title: string; arrangements: { id: string; name: string }[] } | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (q.trim().length < 2) return setFound([]);
    const t = setTimeout(() => {
      api<{ items: { id: string; title: string; composer: string | null }[] }>(`/api/thu-vien/works?q=${encodeURIComponent(q)}`, "GET").then((r) => setFound(r.items.slice(0, 8))).catch(() => setFound([]));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const run = async (fn: () => Promise<unknown>) => {
    setErr("");
    try {
      await fn();
      setPick(null);
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const choose = async (id: string) => {
    setErr("");
    try {
      const w = await api<{ id: string; title: string; arrangements: { id: string; name: string }[] }>(`/api/thu-vien/works/${id}`, "GET");
      if (!w.arrangements.length) {
        const a = await api<{ id: string }>(`/api/thu-vien/works/${id}/arrangements`, "POST", { name: "Bản gốc", kind: "Bản gốc" });
        await run(() => api(`${base}/work`, "PUT", { arrangementId: a.id }));
      } else setPick(w);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <>
      <h3>Tác phẩm</h3>
      {info.work ? (
        <p className="small">
          🎼 <strong>{info.work.title}</strong>{info.work.composer ? ` (${info.work.composer})` : ""} › {info.arrangement?.name}{" "}
          {d.can.edit && <button type="button" className="ghost small" onClick={() => run(() => api(`${base}/work`, "PUT", { arrangementId: null }))}>Bỏ gắn</button>}
        </p>
      ) : !d.can.edit ? (
        <p className="muted small">Chưa gắn vào tác phẩm nào.</p>
      ) : pick ? (
        <div className="small">
          <p>Gắn vào phiên bản nào của “{pick.title}”?</p>
          <div className="tool-actions">
            {pick.arrangements.map((a) => <button type="button" key={a.id} className="ghost small" onClick={() => run(() => api(`${base}/work`, "PUT", { arrangementId: a.id }))}>{a.name}</button>)}
            <button type="button" className="ghost small" onClick={() => setPick(null)}>Hủy</button>
          </div>
        </div>
      ) : (
        <div className="small">
          {info.suggestions.length > 0 && (
            <p>Có thể là: {info.suggestions.map((s) => <button type="button" key={s.id} className="ghost small" onClick={() => choose(s.id)}>{s.title}</button>)}</p>
          )}
          <input className="mini-input" placeholder="Tìm tác phẩm để gắn…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm tác phẩm" />
          {found.length > 0 && <ul className="pick-list">{found.map((w) => <li key={w.id}><button type="button" className="linkish" onClick={() => choose(w.id)}>{w.title}{w.composer ? ` · ${w.composer}` : ""}</button></li>)}</ul>}
          <div className="tool-actions">
            <button type="button" className="ghost small" onClick={() => run(() => api("/api/thu-vien/works", "POST", { fromAssetId: d.id }))}>＋ Tạo tác phẩm từ file này</button>
          </div>
        </div>
      )}
      {err && <p className="err small">{err}</p>}
    </>
  );
}

interface Versions { current: string | null; versions: { id: string; versionNo: number; note: string | null; createdAt: string; size: number | null; ext: string | null; pinnedLessons: number }[]; lessons: { id: string; title: string; pinnedVersionId: string | null }[] }

/** Phiên bản file: tải bản mới có kiểm soát, không tự đổi mọi bài học (đặc tả mục V). */
function VersionSection({ d, onChanged }: { d: Detail; onChanged: () => void }) {
  const base = `/api/thu-vien/assets/${encodeURIComponent(d.id)}/versions`;
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Versions | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"none" | "all" | "some">("none");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");
  const [sent, setSent] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => {
    try {
      setV(await api<Versions>(base, "GET"));
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [base]);
  useEffect(() => {
    if (open) void load();
  }, [open, load]);
  const upload = async () => {
    if (!file) return;
    setErr("");
    setSent(0);
    try {
      await uploadFile(file, {
        onProgress: setSent,
        complete: { replaceAssetId: d.id, note, updateLessons: mode === "some" ? [...chosen] : mode },
      });
      setFile(null);
      setNote("");
      await load();
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    }
    setSent(null);
  };
  const run = async (fn: () => Promise<unknown>) => {
    setErr("");
    try {
      await fn();
      await load();
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <>
      <h3><button type="button" className="linkish" onClick={() => setOpen((x) => !x)}>{open ? "▾" : "▸"} Phiên bản file</button></h3>
      {open && (
        <div className="small">
          {v?.versions.map((x) => (
            <div key={x.id} className="ver-row">
              <span>
                <strong>Bản {x.versionNo}</strong>{x.id === v.current && <span className="badge gray">Đang dùng</span>} <span className="muted">{x.createdAt.slice(0, 10)} · {fmtSize(x.size)}{x.note ? ` · ${x.note}` : ""}{x.pinnedLessons ? ` · ${x.pinnedLessons} bài ghim bản này` : ""}</span>
              </span>
              {x.id !== v.current && d.can.edit && <button type="button" className="ghost small" onClick={() => confirm(`Quay về bản ${x.versionNo}? Bài học đang ghim bản khác giữ nguyên.`) && run(() => api(base, "POST", { restore: x.id }))}>Dùng lại</button>}
            </div>
          ))}
          {v && v.lessons.length > 0 && (
            <>
              <p className="muted">Bài học dùng file này:</p>
              {v.lessons.map((l) => (
                <div key={l.id} className="ver-row">
                  <span>{l.title}</span>
                  <select value={l.pinnedVersionId ?? ""} disabled={!d.can.edit} onChange={(e) => run(() => api(base, "POST", { pin: { lessonId: l.id, versionId: e.target.value || null } }))} aria-label={`Phiên bản cho ${l.title}`}>
                    <option value="">Theo bản mới nhất</option>
                    {v.versions.map((x) => <option key={x.id} value={x.id}>Giữ bản {x.versionNo}</option>)}
                  </select>
                </div>
              ))}
            </>
          )}
          {d.can.edit && (
            <div className="card mlib-form">
              <strong>Tải phiên bản mới</strong>
              <input ref={input} type="file" hidden accept={d.ext ? `.${d.ext}` : undefined} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <div className="tool-actions"><button type="button" className="ghost small" onClick={() => input.current?.click()}>{file ? file.name : "Chọn file…"}</button></div>
              {file && (
                <>
                  <input className="mini-input" placeholder="Ghi chú (ví dụ: sửa nốt ô 12)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
                  {v && v.lessons.length > 0 && (
                    <fieldset className="flags">
                      <legend>Bài học đang dùng</legend>
                      <label className="check"><input type="radio" checked={mode === "none"} onChange={() => setMode("none")} /><span>Giữ bản cũ cho mọi bài (an toàn)</span></label>
                      <label className="check"><input type="radio" checked={mode === "all"} onChange={() => setMode("all")} /><span>Cập nhật mọi bài sang bản mới</span></label>
                      <label className="check"><input type="radio" checked={mode === "some"} onChange={() => setMode("some")} /><span>Chỉ cập nhật các bài chọn dưới đây</span></label>
                      {mode === "some" && v.lessons.map((l) => (
                        <label key={l.id} className="check indent"><input type="checkbox" checked={chosen.has(l.id)} onChange={(e) => setChosen((s) => { const n = new Set(s); if (e.target.checked) n.add(l.id); else n.delete(l.id); return n; })} /><span>{l.title}</span></label>
                      ))}
                    </fieldset>
                  )}
                  {sent !== null && <progress max={file.size} value={sent} style={{ width: "100%" }} />}
                  <div className="tool-actions"><button type="button" onClick={upload} disabled={sent !== null}>Tải lên làm bản mới</button></div>
                </>
              )}
            </div>
          )}
          {err && <p className="err">{err}</p>}
        </div>
      )}
    </>
  );
}

/** Danh mục và thẻ của tài nguyên (đặc tả mục IV: phân loại đa chiều). */
function TagSection({ d, cats, onChanged }: { d: Detail; cats: Cat[]; onChanged: () => void }) {
  const base = `/api/thu-vien/assets/${encodeURIComponent(d.id)}`;
  const [tagText, setTagText] = useState(d.tags.join(", "));
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => setTagText(d.tags.join(", ")), [d.id, d.tags]);
  const paths = useMemo(() => {
    const byId = new Map(cats.map((c) => [c.id, c]));
    const path = (c: Cat) => {
      const out = [c.name];
      for (let p = c.parentId ? byId.get(c.parentId) : undefined, k = 0; p && k < 10; p = p.parentId ? byId.get(p.parentId) : undefined, k++) out.unshift(p.name);
      return out.join(" › ");
    };
    return new Map(cats.map((c) => [c.id, path(c)]));
  }, [cats]);
  const matches = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (n.length < 2) return [];
    const strip = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase();
    return [...paths.entries()].filter(([id, p]) => !d.categoryIds.includes(id) && strip(p).includes(strip(n))).slice(0, 8);
  }, [q, paths, d.categoryIds]);
  const run = async (fn: () => Promise<unknown>) => {
    setErr("");
    try {
      await fn();
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const setCats = (ids: string[]) => run(() => api(base, "PATCH", { categoryIds: ids }));
  const saveTags = () => {
    const next = tagText.split(",").map((t) => t.trim()).filter(Boolean);
    if (next.join("|") !== d.tags.join("|")) void run(() => api(`${base}/tags`, "PUT", { tags: next }));
  };
  return (
    <>
      <h3>Danh mục & thẻ</h3>
      <div className="small">
        {d.categoryIds.length ? d.categoryIds.map((id) => (
          <span key={id} className="chip">{paths.get(id) ?? id}{d.can.edit && <button type="button" className="ghost" onClick={() => setCats(d.categoryIds.filter((x) => x !== id))} aria-label="Bỏ danh mục">×</button>}</span>
        )) : <span className="muted">Chưa có danh mục.</span>}
        {d.can.edit && (
          <>
            <input className="mini-input" placeholder="Thêm danh mục: gõ để tìm (ví dụ: mùa vọng)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm danh mục" />
            {matches.length > 0 && <ul className="pick-list">{matches.map(([id, p]) => <li key={id}><button type="button" className="linkish" onClick={() => { setQ(""); void setCats([...d.categoryIds, id]); }}>{p}</button></li>)}</ul>}
            <input className="mini-input" placeholder="Thẻ, cách nhau bằng dấu phẩy" value={tagText} onChange={(e) => setTagText(e.target.value)} onBlur={saveTags} onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()} aria-label="Thẻ" />
          </>
        )}
        {!d.can.edit && d.tags.length > 0 && <p>{d.tags.map((t) => <span key={t} className="chip">#{t}</span>)}</p>}
      </div>
      {err && <p className="err small">{err}</p>}
    </>
  );
}
