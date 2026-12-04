"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./uploader";

type Meta = Partial<Record<"author" | "editor" | "publisher" | "year" | "edition" | "description" | "instrument" | "level" | "topic" | "license", string>>;
interface ColRow { id: string; title: string; code: string | null; meta: Meta; mine: boolean; canEdit: boolean }
interface Node { id: string; parentId: string | null; kind: string; title: string; sortOrder: number }
interface Item { id: string; nodeId: string | null; page: string | null; work: { id: string; title: string; composer: string | null } | null; asset: { id: string | null; title: string; kind: string; ext: string | null } | null }
interface Col { id: string; title: string; code: string | null; meta: Meta; canEdit: boolean; canShare: boolean; nodeKinds: string[]; nodes: Node[]; items: Item[] }

const META_LABEL: [keyof Meta, string][] = [["author", "Tác giả"], ["editor", "Người biên soạn"], ["publisher", "Nhà xuất bản"], ["year", "Năm xuất bản"], ["edition", "Phiên bản"], ["instrument", "Nhạc cụ"], ["level", "Trình độ"], ["topic", "Chủ đề"], ["license", "Bản quyền"], ["description", "Mô tả"]];
const KIND_ICON: Record<string, string> = { score: "♫", pdf: "📄", audio: "🔊", video: "🎬", image: "🖼", midi: "🎹", document: "📃", other: "📦" };

/** Bộ sách, tuyển tập (đặc tả mục VI). */
export default function CollectionsView({ onOpenAsset, onShare, bump }: { onOpenAsset: (id: string) => void; onShare: (t: { type: "collection"; id: string; name: string }) => void; bump: number }) {
  const [items, setItems] = useState<ColRow[] | null>(null);
  const [cur, setCur] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      setItems((await api<{ items: ColRow[] }>("/api/thu-vien/collections", "GET")).items);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);
  useEffect(() => void load(), [load, bump]);

  if (cur) return <ColDetail id={cur} onBack={() => { setCur(null); void load(); }} onOpenAsset={onOpenAsset} onShare={onShare} />;
  return (
    <div>
      <div className="mlib-head">
        <h1>Bộ sách & tuyển tập</h1>
        <span className="muted small">{items ? `${items.length} bộ` : "Đang tải…"}</span>
        <span className="mlib-head-actions"><button type="button" className="ghost small" onClick={() => setCreating(true)}>＋ Bộ sách</button></span>
      </div>
      <p className="muted small">Bộ sách là đối tượng riêng, không phải thư mục. Một tác phẩm có thể nằm trong nhiều bộ sách mà không phải tải lại file.</p>
      {creating && <ColForm withTemplate onCancel={() => setCreating(false)} onSave={async (v) => {
        const c = await api<{ id: string }>("/api/thu-vien/collections", "POST", v);
        setCreating(false);
        setCur(c.id);
      }} />}
      {err && <p className="err">{err}</p>}
      {items?.length === 0 && <p className="muted">Chưa có bộ sách nào.</p>}
      <div className="mlib-grid">
        {items?.map((c) => (
          <button type="button" key={c.id} className="mlib-tile" onClick={() => setCur(c.id)}>
            <span className="big-ic" aria-hidden>📚</span>
            <span className="t">{c.title}</span>
            <span className="muted small">{[c.code, c.meta.instrument, c.meta.level].filter(Boolean).join(" · ")}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ColForm({ init, withTemplate, onSave, onCancel }: { init?: Partial<Col>; withTemplate?: boolean; onSave: (v: { title: string; code: string; meta: Meta; template?: string }) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState(init?.title ?? "");
  const [code, setCode] = useState(init?.code ?? "");
  const [meta, setMeta] = useState<Meta>(init?.meta ?? {});
  const [template, setTemplate] = useState("");
  const [err, setErr] = useState("");
  return (
    <form className="card mlib-form" onSubmit={async (e) => {
      e.preventDefault();
      setErr("");
      try {
        await onSave({ title, code, meta, template: template || undefined });
      } catch (x) {
        setErr((x as Error).message);
      }
    }}>
      <div className="grid2">
        <label className="field"><span>Tên bộ sách *</span><input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={250} autoFocus /></label>
        <label className="field"><span>Mã bộ sách</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} /></label>
        {META_LABEL.filter(([k]) => k !== "description").map(([k, l]) => (
          <label key={k} className="field"><span>{l}</span><input value={meta[k] ?? ""} onChange={(e) => setMeta({ ...meta, [k]: e.target.value })} maxLength={190} /></label>
        ))}
      </div>
      <label className="field"><span>Mô tả</span><textarea rows={3} value={meta.description ?? ""} onChange={(e) => setMeta({ ...meta, description: e.target.value })} maxLength={2000} /></label>
      {withTemplate && (
        <label className="field"><span>Bắt đầu từ mẫu</span>
          <select value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="">Trống</option>
            <option value="ken-thanh-ca">Bộ sách kèn thánh ca (17 phần: Rước, Nhập lễ, Bộ lễ…)</option>
          </select>
        </label>
      )}
      {err && <p className="err small">{err}</p>}
      <div className="tool-actions">
        <button type="submit" disabled={!title.trim()}>Lưu</button>
        <button type="button" className="ghost" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}

function ColDetail({ id, onBack, onOpenAsset, onShare }: { id: string; onBack: () => void; onOpenAsset: (id: string) => void; onShare: (t: { type: "collection"; id: string; name: string }) => void }) {
  const [c, setC] = useState<Col | null>(null);
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      setC(await api<Col>(`/api/thu-vien/collections/${id}`, "GET"));
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [id]);
  useEffect(() => void load(), [load]);
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setErr("");
    try {
      await fn();
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [load]);
  if (!c) return <p className="muted">{err || "Đang tải…"}</p>;
  const base = `/api/thu-vien/collections/${id}`;
  return (
    <div>
      <p><button type="button" className="ghost small" onClick={onBack}>← Tất cả bộ sách</button></p>
      {editing ? (
        <ColForm init={c} onCancel={() => setEditing(false)} onSave={async (v) => {
          await api(base, "PATCH", v);
          setEditing(false);
          await load();
        }} />
      ) : (
        <>
          <div className="mlib-head">
            <h1>📚 {c.title}</h1>
            {c.code && <span className="badge gray">{c.code}</span>}
            <span className="mlib-head-actions">
              {c.canEdit && <button type="button" className="ghost small" onClick={() => setEditing(true)}>Sửa thông tin</button>}
              {c.canShare && <button type="button" className="ghost small" onClick={() => onShare({ type: "collection", id: c.id, name: c.title })}>Chia sẻ</button>}
              {c.canShare && <button type="button" className="ghost small danger" onClick={() => confirm("Xóa bộ sách? Tác phẩm và file bên trong vẫn giữ nguyên.") && run(async () => {
                await api(base, "DELETE");
                onBack();
              })}>Xóa</button>}
            </span>
          </div>
          <dl className="meta">{META_LABEL.filter(([k]) => c.meta[k]).flatMap(([k, l]) => [<dt key={`${k}t`}>{l}</dt>, <dd key={`${k}d`}>{c.meta[k]}</dd>])}</dl>
        </>
      )}
      {err && <p className="err">{err}</p>}
      <h2 className="h-sub">Nội dung</h2>
      <Level c={c} parentId={null} depth={0} run={run} onOpenAsset={onOpenAsset} base={base} />
    </div>
  );
}

/** Một cấp của cây: các mục con rồi tới nội dung (tác phẩm/file) trực tiếp của cấp đó. */
function Level({ c, parentId, depth, run, onOpenAsset, base }: { c: Col; parentId: string | null; depth: number; run: (fn: () => Promise<unknown>) => Promise<void>; onOpenAsset: (id: string) => void; base: string }) {
  const nodes = c.nodes.filter((n) => n.parentId === parentId).sort((a, b) => a.sortOrder - b.sortOrder);
  const items = c.items.filter((i) => i.nodeId === parentId);
  const [adding, setAdding] = useState<"node" | "item" | null>(null);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState(depth === 0 ? "Phần" : "Mục");
  return (
    <div className={depth ? "col-level nested" : "col-level"}>
      {nodes.map((n, i) => <NodeBox key={n.id} n={n} first={i === 0} last={i === nodes.length - 1} c={c} depth={depth} run={run} onOpenAsset={onOpenAsset} base={base} />)}
      {items.length > 0 && (
        <ul className="col-items">
          {items.map((it, i) => (
            <li key={it.id}>
              <span className="t">
                {it.work ? <>🎼 {it.work.title}{it.work.composer && <span className="muted small"> · {it.work.composer}</span>}</> : it.asset?.id ? (
                  <button type="button" className="linkish" onClick={() => onOpenAsset(it.asset!.id!)}>{KIND_ICON[it.asset.kind] ?? "📦"} {it.asset.title}</button>
                ) : <span className="muted">🔒 {it.asset?.title}</span>}
              </span>
              {c.canEdit ? (
                <span className="row-tools">
                  <input className="page-input" defaultValue={it.page ?? ""} placeholder="Trang" aria-label="Số trang" onBlur={(e) => e.target.value !== (it.page ?? "") && run(() => api(`${base}/items/${it.id}`, "PATCH", { page: e.target.value }))} />
                  <button type="button" className="ghost small" disabled={i === 0} onClick={() => run(() => api(`${base}/items/${it.id}`, "PATCH", { move: "up" }))} aria-label="Lên">↑</button>
                  <button type="button" className="ghost small" disabled={i === items.length - 1} onClick={() => run(() => api(`${base}/items/${it.id}`, "PATCH", { move: "down" }))} aria-label="Xuống">↓</button>
                  <button type="button" className="ghost small" onClick={() => run(() => api(`${base}/items/${it.id}`, "DELETE"))} aria-label="Bỏ khỏi bộ sách">×</button>
                </span>
              ) : it.page ? <span className="muted small">tr. {it.page}</span> : null}
            </li>
          ))}
        </ul>
      )}
      {!nodes.length && !items.length && !c.canEdit && <p className="muted small">Trống.</p>}
      {c.canEdit && (adding === "node" ? (
        <form className="mlib-naming" onSubmit={(e) => {
          e.preventDefault();
          void run(() => api(`${base}/nodes`, "POST", { title, kind, parentId })).then(() => { setTitle(""); setAdding(null); });
        }}>
          <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Loại mục">{c.nodeKinds.map((k) => <option key={k}>{k}</option>)}</select>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tên mục" maxLength={250} />
          <button type="submit" disabled={!title.trim()}>Thêm</button>
          <button type="button" className="ghost" onClick={() => setAdding(null)}>Hủy</button>
        </form>
      ) : adding === "item" ? (
        <ItemPicker onCancel={() => setAdding(null)} onPick={(p) => run(() => api(`${base}/items`, "POST", { ...p, nodeId: parentId })).then(() => setAdding(null))} />
      ) : (
        <div className="tool-actions">
          <button type="button" className="ghost small" onClick={() => setAdding("node")}>＋ Mục con</button>
          <button type="button" className="ghost small" onClick={() => setAdding("item")}>＋ Tác phẩm / file</button>
        </div>
      ))}
    </div>
  );
}

function NodeBox({ n, first, last, c, depth, run, onOpenAsset, base }: { n: Node; first: boolean; last: boolean; c: Col; depth: number; run: (fn: () => Promise<unknown>) => Promise<void>; onOpenAsset: (id: string) => void; base: string }) {
  const [open, setOpen] = useState(depth === 0 && c.nodes.filter((x) => x.parentId === null).length <= 6);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(n.title);
  const count = c.items.filter((i) => i.nodeId === n.id).length;
  return (
    <div className="col-node">
      <div className="col-node-head">
        <button type="button" className="caret" onClick={() => setOpen((v) => !v)} aria-label={open ? "Thu gọn" : "Mở rộng"}>{open ? "▾" : "▸"}</button>
        {renaming ? (
          <form className="mlib-naming inline" onSubmit={(e) => {
            e.preventDefault();
            void run(() => api(`${base}/nodes/${n.id}`, "PATCH", { title })).then(() => setRenaming(false));
          }}>
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={250} aria-label="Tên mục" />
            <button type="submit">Lưu</button>
          </form>
        ) : (
          <button type="button" className="lbl" onClick={() => setOpen((v) => !v)}><span className="muted small">{n.kind}</span> {n.title} {count > 0 && <span className="muted small">({count})</span>}</button>
        )}
        {c.canEdit && !renaming && (
          <span className="row-tools">
            <button type="button" className="ghost small" onClick={() => setRenaming(true)} aria-label="Đổi tên">✎</button>
            <button type="button" className="ghost small" disabled={first} onClick={() => run(() => api(`${base}/nodes/${n.id}`, "PATCH", { move: "up" }))} aria-label="Lên">↑</button>
            <button type="button" className="ghost small" disabled={last} onClick={() => run(() => api(`${base}/nodes/${n.id}`, "PATCH", { move: "down" }))} aria-label="Xuống">↓</button>
            <button type="button" className="ghost small" onClick={() => confirm(`Xóa mục “${n.title}”? Nội dung bên trong chuyển lên cấp trên.`) && run(() => api(`${base}/nodes/${n.id}`, "DELETE"))} aria-label="Xóa mục">×</button>
          </span>
        )}
      </div>
      {open && <Level c={c} parentId={n.id} depth={depth + 1} run={run} onOpenAsset={onOpenAsset} base={base} />}
    </div>
  );
}

function ItemPicker({ onPick, onCancel }: { onPick: (p: { workId?: string; assetId?: string; page?: string }) => void; onCancel: () => void }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState("");
  const [works, setWorks] = useState<{ id: string; title: string; composer: string | null }[]>([]);
  const [assets, setAssets] = useState<{ id: string; title: string; kind: string; ext: string | null }[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) {
      setWorks([]);
      setAssets([]);
      return;
    }
    const t = setTimeout(async () => {
      const [w, a] = await Promise.all([
        api<{ items: typeof works }>(`/api/thu-vien/works?q=${encodeURIComponent(q)}`, "GET").catch(() => ({ items: [] })),
        api<{ items: typeof assets }>(`/api/thu-vien/assets?scope=all&size=10&q=${encodeURIComponent(q)}`, "GET").catch(() => ({ items: [] })),
      ]);
      setWorks(w.items.slice(0, 8));
      setAssets(a.items.slice(0, 10));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="card mlib-form">
      <div className="mlib-naming">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tác phẩm hoặc file…" aria-label="Tìm" />
        <input className="page-input" value={page} onChange={(e) => setPage(e.target.value)} placeholder="Trang" aria-label="Số trang" />
        <button type="button" className="ghost" onClick={onCancel}>Hủy</button>
      </div>
      {works.length > 0 && <><div className="muted small">Tác phẩm</div><ul className="pick-list">{works.map((w) => <li key={w.id}><button type="button" className="linkish" onClick={() => onPick({ workId: w.id, page })}>🎼 {w.title}{w.composer ? ` · ${w.composer}` : ""}</button></li>)}</ul></>}
      {assets.length > 0 && <><div className="muted small">File</div><ul className="pick-list">{assets.map((a) => <li key={a.id}><button type="button" className="linkish" onClick={() => onPick({ assetId: a.id, page })}>{KIND_ICON[a.kind] ?? "📦"} {a.title} <span className="muted small">{(a.ext ?? "").toUpperCase()}</span></button></li>)}</ul></>}
      {q.trim().length >= 2 && !works.length && !assets.length && <p className="muted small">Không thấy kết quả.</p>}
    </div>
  );
}
