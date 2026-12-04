"use client";

import { useEffect, useRef, useState } from "react";
import { api, uploadFile } from "@/components/library/uploader";

export interface PickedAsset { assetId: string; title: string; ext: string | null }
interface Item { id: string; title: string; kind: string; ext: string | null; size: number | null; missing: boolean; ownerName?: string | null }

const ACCEPT: Record<string, string> = { score: ".xml,.musicxml,.mxl", audio: ".mp3,.wav,.ogg,.m4a", pdf: ".pdf" };
const kb = (n: number | null) => (n == null ? "" : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

/**
 * Cửa sổ chọn tài nguyên dùng chung (đặc tả mục XII): chọn từ thư viện hoặc tải file mới.
 * Tự lọc theo loại của trường; file chọn được gắn theo ID, không nhân bản.
 */
export default function AssetPicker({ kind, exts, label, onPick, onClose }: { kind: string; exts: readonly string[] | null; label: string; onPick: (a: PickedAsset) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState("");
  const [upload, setUpload] = useState<{ name: string; pct: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const p = new URLSearchParams({ scope, kind, size: "60", sort: "name" });
        if (q.trim()) p.set("q", q.trim());
        const r = await api<{ items: Item[] }>(`/api/thu-vien/assets?${p}`, "GET");
        setItems(r.items.filter((i) => !exts || exts.includes((i.ext ?? "").toLowerCase())));
      } catch (e) {
        setErr((e as Error).message);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q, scope, kind, exts]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const doUpload = async (f: File) => {
    setErr("");
    setUpload({ name: f.name, pct: 0 });
    try {
      const r = await uploadFile(f, { onProgress: (sent) => setUpload({ name: f.name, pct: Math.round((100 * sent) / Math.max(1, f.size)) }) });
      onPick({ assetId: r.assetId, title: r.title, ext: f.name.split(".").pop()?.toLowerCase() ?? null });
    } catch (e) {
      setErr((e as Error).message);
    }
    setUpload(null);
  };

  return (
    <div className="ed-modal" role="dialog" aria-modal="true" aria-label={`Chọn file: ${label}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ed-modal-box">
        <div className="ed-row-between">
          <h2>{label}</h2>
          <button type="button" className="ed-ghost" onClick={onClose} aria-label="Đóng">✕</button>
        </div>
        <div className="ed-picker-tools">
          <input autoFocus placeholder="Tìm trong thư viện, có dấu hoặc không dấu…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm file" />
          <div className="ed-seg">
            <button type="button" className={scope === "all" ? "on" : ""} onClick={() => setScope("all")}>Tôi được dùng</button>
            <button type="button" className={scope === "mine" ? "on" : ""} onClick={() => setScope("mine")}>Của tôi</button>
          </div>
          <button type="button" className="ed-primary" disabled={!!upload} onClick={() => fileRef.current?.click()}>⬆ Tải file mới</button>
          <input ref={fileRef} type="file" hidden accept={ACCEPT[kind] ?? ""} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void doUpload(f); }} />
        </div>
        {upload && <p className="small">Đang tải {upload.name}: {upload.pct}%</p>}
        {err && <p className="err">{err}</p>}
        <ul className="ed-pick-list">
          {items === null ? <li className="muted">Đang tải…</li> : items.length === 0 ? <li className="muted">Không có file phù hợp. Có thể tải file mới.</li> : items.map((i) => (
            <li key={i.id}>
              <button type="button" className="ed-pick" disabled={i.missing} onClick={() => onPick({ assetId: i.id, title: i.title, ext: i.ext })}>
                <span className="t">{i.title}</span>
                <span className="muted small">{(i.ext ?? "").toUpperCase()} {kb(i.size)}{i.ownerName ? ` · ${i.ownerName}` : ""}{i.missing ? " · thiếu file" : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
