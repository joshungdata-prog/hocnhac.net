"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./uploader";

interface WorkRow { id: string; title: string; composer: string | null; lyricist: string | null; code: string | null; arrangements: number; assets: number; mine: boolean }
interface AssetItem { id: string; title: string; kind: string; ext: string | null }
interface Arr { id: string; name: string; kind: string | null; arranger: string | null; keySignature: string | null; timeSignature: string | null; tempo: number | null; level: string | null; canEdit: boolean; assets: AssetItem[] }
interface Work { id: string; title: string; code: string | null; composer: string | null; lyricist: string | null; altTitles: string[]; canEdit: boolean; kinds: string[]; arrangements: Arr[] }

const KIND_ICON: Record<string, string> = { score: "♫", pdf: "📄", audio: "🔊", video: "🎬", image: "🖼", midi: "🎹", document: "📃", other: "📦" };

/** Tác phẩm và phiên bản (đặc tả mục V): danh sách bên trái của vùng chính, hồ sơ tác phẩm khi chọn. */
export default function WorksView({ q, onOpenAsset, bump }: { q: string; onOpenAsset: (id: string) => void; bump: number }) {
  const [items, setItems] = useState<WorkRow[] | null>(null);
  const [cur, setCur] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      setItems((await api<{ items: WorkRow[] }>(`/api/thu-vien/works?q=${encodeURIComponent(q)}`, "GET")).items);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [q]);
  useEffect(() => void load(), [load, bump]);

  if (cur) return <WorkDetail id={cur} onBack={() => { setCur(null); void load(); }} onOpenAsset={onOpenAsset} />;
  return (
    <div>
      <div className="mlib-head">
        <h1>Tác phẩm</h1>
        <span className="muted small">{items ? `${items.length} tác phẩm` : "Đang tải…"}</span>
        <span className="mlib-head-actions">
          <button type="button" className="ghost small" onClick={() => setCreating(true)}>＋ Tác phẩm</button>
        </span>
      </div>
      <p className="muted small">Mỗi tác phẩm có một hồ sơ chung, gồm nhiều phiên bản (bản gốc, bản đệm, bản hợp xướng…). Mỗi phiên bản gắn được nhiều file. Mẹo: mở một bản nhạc rồi bấm “Tạo tác phẩm từ file này” để lấy sẵn tên bài và tác giả.</p>
      {creating && (
        <WorkForm
          onCancel={() => setCreating(false)}
          onSave={async (v) => {
            const w = await api<{ id: string }>("/api/thu-vien/works", "POST", v);
            setCreating(false);
            setCur(w.id);
          }}
        />
      )}
      {err && <p className="err">{err}</p>}
      {items && items.length === 0 && <p className="muted">Chưa có tác phẩm nào{q ? " khớp từ khóa" : ""}.</p>}
      <table className="mlib-table">
        <tbody>
          {items?.map((w) => (
            <tr key={w.id} onClick={() => setCur(w.id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setCur(w.id)}>
              <td>
                <span className="kind-ic" aria-hidden>🎼</span>
                <span className="t">{w.title}</span>
                {w.code && <span className="badge gray">{w.code}</span>}
                <div className="muted small">{[w.composer, w.lyricist && `Lời: ${w.lyricist}`].filter(Boolean).join(" · ")}</div>
              </td>
              <td className="hide-sm small">{w.arrangements} phiên bản</td>
              <td className="hide-sm small">{w.assets} file</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WorkForm({ init, onSave, onCancel }: { init?: Partial<Work>; onSave: (v: { title: string; composer: string; lyricist: string; code: string; altTitles: string[] }) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState(init?.title ?? "");
  const [composer, setComposer] = useState(init?.composer ?? "");
  const [lyricist, setLyricist] = useState(init?.lyricist ?? "");
  const [code, setCode] = useState(init?.code ?? "");
  const [alt, setAlt] = useState((init?.altTitles ?? []).join("; "));
  const [err, setErr] = useState("");
  return (
    <form className="card mlib-form" onSubmit={async (e) => {
      e.preventDefault();
      setErr("");
      try {
        await onSave({ title, composer, lyricist, code, altTitles: alt.split(";").map((s) => s.trim()).filter(Boolean) });
      } catch (x) {
        setErr((x as Error).message);
      }
    }}>
      <label className="field"><span>Tên tác phẩm *</span><input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={250} autoFocus /></label>
      <div className="grid2">
        <label className="field"><span>Tác giả nhạc</span><input value={composer} onChange={(e) => setComposer(e.target.value)} maxLength={190} /></label>
        <label className="field"><span>Tác giả lời</span><input value={lyricist} onChange={(e) => setLyricist(e.target.value)} maxLength={190} /></label>
        <label className="field"><span>Mã tác phẩm</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} placeholder="Ví dụ TC-001" /></label>
        <label className="field"><span>Tên gọi khác (cách nhau bằng ;)</span><input value={alt} onChange={(e) => setAlt(e.target.value)} /></label>
      </div>
      {err && <p className="err small">{err}</p>}
      <div className="tool-actions">
        <button type="submit" disabled={!title.trim()}>Lưu</button>
        <button type="button" className="ghost" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}

function WorkDetail({ id, onBack, onOpenAsset }: { id: string; onBack: () => void; onOpenAsset: (id: string) => void }) {
  const [w, setW] = useState<Work | null>(null);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      setW(await api<Work>(`/api/thu-vien/works/${id}`, "GET"));
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [id]);
  useEffect(() => void load(), [load]);
  const run = async (fn: () => Promise<unknown>) => {
    setErr("");
    try {
      await fn();
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  if (!w) return <p className="muted">{err || "Đang tải…"}</p>;
  return (
    <div>
      <p><button type="button" className="ghost small" onClick={onBack}>← Tất cả tác phẩm</button></p>
      {editing ? (
        <WorkForm init={w} onCancel={() => setEditing(false)} onSave={async (v) => {
          await api(`/api/thu-vien/works/${id}`, "PATCH", v);
          setEditing(false);
          await load();
        }} />
      ) : (
        <div className="mlib-head">
          <h1>🎼 {w.title}</h1>
          {w.code && <span className="badge gray">{w.code}</span>}
          <span className="mlib-head-actions">
            {w.canEdit && <button type="button" className="ghost small" onClick={() => setEditing(true)}>Sửa thông tin</button>}
            {w.canEdit && (
              <button type="button" className="ghost small danger" onClick={() => confirm("Xóa hồ sơ tác phẩm? Các file vẫn giữ nguyên trong thư viện, chỉ bỏ liên kết.") && run(async () => {
                await api(`/api/thu-vien/works/${id}`, "DELETE");
                onBack();
              })}>Xóa tác phẩm</button>
            )}
          </span>
        </div>
      )}
      {!editing && (
        <p className="muted small">
          {[w.composer && `Nhạc: ${w.composer}`, w.lyricist && `Lời: ${w.lyricist}`, w.altTitles.length > 0 && `Tên khác: ${w.altTitles.join(", ")}`].filter(Boolean).join(" · ") || "Chưa có thông tin tác giả."}
        </p>
      )}
      {err && <p className="err">{err}</p>}
      <div className="row-between">
        <h2 className="h-sub">Phiên bản ({w.arrangements.length})</h2>
        <button type="button" className="ghost small" onClick={() => setAdding(true)}>＋ Phiên bản</button>
      </div>
      {adding && <ArrForm kinds={w.kinds} onCancel={() => setAdding(false)} onSave={(v) => run(async () => {
        await api(`/api/thu-vien/works/${id}/arrangements`, "POST", v);
        setAdding(false);
      })} />}
      {w.arrangements.length === 0 && <p className="muted small">Chưa có phiên bản. Thêm phiên bản rồi gắn file từ cột chi tiết của từng file.</p>}
      {w.arrangements.map((a) => <ArrCard key={a.id} a={a} kinds={w.kinds} onChanged={load} onOpenAsset={onOpenAsset} />)}
    </div>
  );
}

type ArrValues = { name: string; kind: string; arranger: string; keySignature: string; timeSignature: string; tempo: number | null; level: string };

function ArrForm({ init, kinds, onSave, onCancel }: { init?: Partial<Arr>; kinds: string[]; onSave: (v: ArrValues) => void | Promise<void>; onCancel: () => void }) {
  const [kind, setKind] = useState(init?.kind ?? kinds[0]);
  const [name, setName] = useState(init?.name ?? "");
  const [arranger, setArranger] = useState(init?.arranger ?? "");
  const [keySignature, setKey] = useState(init?.keySignature ?? "");
  const [timeSignature, setTime] = useState(init?.timeSignature ?? "");
  const [tempo, setTempo] = useState(init?.tempo ? String(init.tempo) : "");
  const [level, setLevel] = useState(init?.level ?? "");
  return (
    <form className="card mlib-form" onSubmit={(e) => {
      e.preventDefault();
      void onSave({ name: name.trim() || kind, kind, arranger, keySignature, timeSignature, tempo: tempo ? Number(tempo) : null, level });
    }}>
      <div className="grid2">
        <label className="field"><span>Loại phiên bản</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>{kinds.map((k) => <option key={k}>{k}</option>)}</select>
        </label>
        <label className="field"><span>Tên hiển thị</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind} maxLength={190} /></label>
        <label className="field"><span>Người soạn</span><input value={arranger} onChange={(e) => setArranger(e.target.value)} maxLength={190} /></label>
        <label className="field"><span>Trình độ</span><input value={level} onChange={(e) => setLevel(e.target.value)} maxLength={60} placeholder="Cơ bản, Trung cấp…" /></label>
        <label className="field"><span>Giọng</span><input value={keySignature} onChange={(e) => setKey(e.target.value)} maxLength={20} placeholder="C, Am, Bb…" /></label>
        <label className="field"><span>Nhịp</span><input value={timeSignature} onChange={(e) => setTime(e.target.value)} maxLength={20} placeholder="4/4" /></label>
        <label className="field"><span>Tempo</span><input inputMode="numeric" value={tempo} onChange={(e) => setTempo(e.target.value.replace(/\D/g, ""))} maxLength={3} /></label>
      </div>
      <div className="tool-actions">
        <button type="submit">Lưu</button>
        <button type="button" className="ghost" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}

function ArrCard({ a, kinds, onChanged, onOpenAsset }: { a: Arr; kinds: string[]; onChanged: () => void; onOpenAsset: (id: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");
  const run = async (fn: () => Promise<unknown>) => {
    setErr("");
    try {
      await fn();
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  if (editing) return <ArrForm init={a} kinds={kinds} onCancel={() => setEditing(false)} onSave={(v) => run(async () => {
    await api(`/api/thu-vien/arrangements/${a.id}`, "PATCH", v);
    setEditing(false);
  })} />;
  return (
    <div className="card arr-card">
      <div className="row-between">
        <strong>{a.name}</strong>
        {a.canEdit && (
          <span>
            <button type="button" className="ghost small" onClick={() => setEditing(true)}>Sửa</button>{" "}
            <button type="button" className="ghost small danger" onClick={() => confirm(`Xóa phiên bản “${a.name}”? File vẫn giữ trong thư viện.`) && run(() => api(`/api/thu-vien/arrangements/${a.id}`, "DELETE"))}>Xóa</button>
          </span>
        )}
      </div>
      <div className="muted small">{[a.kind !== a.name && a.kind, a.arranger && `Soạn: ${a.arranger}`, a.keySignature && `Giọng ${a.keySignature}`, a.timeSignature, a.tempo && `♩=${a.tempo}`, a.level].filter(Boolean).join(" · ")}</div>
      {err && <p className="err small">{err}</p>}
      {a.assets.length ? (
        <ul className="arr-assets">
          {a.assets.map((x) => (
            <li key={x.id}><button type="button" className="linkish" onClick={() => onOpenAsset(x.id)}>{KIND_ICON[x.kind] ?? "📦"} {x.title}</button> <span className="muted small">{(x.ext ?? "").toUpperCase()}</span></li>
          ))}
        </ul>
      ) : (
        <p className="muted small">Chưa gắn file nào (hoặc bạn chưa được xem file của phiên bản này).</p>
      )}
    </div>
  );
}
