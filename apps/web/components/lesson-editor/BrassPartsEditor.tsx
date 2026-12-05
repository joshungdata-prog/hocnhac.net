"use client";
/**
 * Cấu hình bè cho Học kèn (như "Cấu hình bè theo MusicXML" của web cũ): đọc các bè từ tổng phổ,
 * rồi chọn hiện/ẩn bè, tiếng phát, loại kèn và bảng thế bấm, ghi chú, bảng thế bấm riêng.
 */
import { useState } from "react";
import { BRASS_PRESETS, BRASS_PROFILES, brassParts, extractMxl, isZip, parseMusicXml, type BrassPartInfo } from "@hocnhac/music-engine";
import type { BrassEdit, BrassPartEdit } from "@/lib/lesson-modules";

const ENSEMBLE = [1, 2, 3, 4, 6, 8, 12];
const EMPTY: BrassPartEdit = { visible: true, preset: "", instrument: "", fingering_basis: "", fingering_note: "", fingerings: {}, alto_octave: false, players: 0 };
const NOTE = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const midiName = (m: number) => `${NOTE[m % 12]}${Math.floor(m / 12) - 1}`;

const mapText = (m: Record<string, string>) => Object.entries(m).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, v]) => `${k}=${v}`).join("\n");
function parseMap(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const [m, ...rest] = line.split("=");
    const v = rest.join("=").trim();
    if (/^\d{1,3}$/.test((m ?? "").trim()) && Number(m) <= 127 && v) out[String(Number(m))] = v.slice(0, 12);
  }
  return out;
}

export default function BrassPartsEditor({ value, onChange, xmlUrl, disabled }: { value: BrassEdit; onChange: (v: BrassEdit) => void; xmlUrl: string | null; disabled?: boolean }) {
  const [loaded, setLoaded] = useState<BrassPartInfo[] | null>(null);
  const [msg, setMsg] = useState("");
  const [maps, setMaps] = useState<Record<string, string>>({});

  const read = async () => {
    if (!xmlUrl) return;
    setMsg("Đang đọc tổng phổ…");
    try {
      const r = await fetch(xmlUrl);
      if (!r.ok) throw new Error(r.status === 404 ? "Chưa mở được tổng phổ. Hãy lưu bài (và bật Học kèn) rồi thử lại." : `Không tải được tổng phổ (mã ${r.status}).`);
      const bytes = new Uint8Array(await r.arrayBuffer());
      const score = parseMusicXml(isZip(bytes) ? extractMxl(bytes) : new TextDecoder().decode(bytes));
      const info = brassParts(score);
      setLoaded(info);
      // Bè mới chưa có cấu hình: thêm với giá trị tự động.
      const parts = { ...value.parts };
      for (const p of info) if (!parts[p.id]) parts[p.id] = { ...EMPTY };
      onChange({ ...value, parts });
      setMsg(`Đã đọc ${info.length} bè. Để "Tự động" thì hệ thống tự nhận theo tên bè.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Không đọc được tổng phổ.");
    }
  };

  const setPart = (id: string, patch: Partial<BrassPartEdit>) => onChange({ ...value, parts: { ...value.parts, [id]: { ...(value.parts[id] ?? EMPTY), ...patch } } });
  const ids = [...new Set([...(loaded ?? []).map((p) => p.id), ...Object.keys(value.parts)])];

  return (
    <div className="ed-brass">
      <div className="ed-actions">
        <button type="button" className="ed-ghost" onClick={read} disabled={disabled || !xmlUrl}>Đọc các bè từ tổng phổ</button>
        {!xmlUrl && <span className="muted small">Chọn file Tổng phổ Học kèn ở trên trước.</span>}
        {msg && <span className="muted small" aria-live="polite">{msg}</span>}
      </div>
      {ids.map((id) => {
        const info = loaded?.find((p) => p.id === id);
        const p = value.parts[id] ?? EMPTY;
        const auto = info ? { preset: BRASS_PRESETS.find((x) => x.key === info.preset)?.label ?? info.preset, profile: info.profile.name } : null;
        return (
          <details key={id} className="ed-brass-part">
            <summary><strong>{info?.name ?? id}</strong> <span className="muted small">{id}{p.visible ? "" : " · đang ẩn"}{info && !info.pitched ? " · bộ gõ" : ""}</span></summary>
            <div className="ed-grid">
              <label className="ed-check ed-wide"><input type="checkbox" checked={p.visible} disabled={disabled} onChange={(e) => setPart(id, { visible: e.target.checked })} /> Hiện bè này cho học viên chọn</label>
              <div className="ed-field">
                <label>Tiếng phát</label>
                <select value={p.preset} disabled={disabled} onChange={(e) => setPart(id, { preset: e.target.value })}>
                  <option value="">Tự động{auto ? ` (${auto.preset})` : ""}</option>
                  {BRASS_PRESETS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                </select>
              </div>
              <div className="ed-field">
                <label>Loại kèn / bảng thế bấm</label>
                <select value={p.instrument} disabled={disabled} onChange={(e) => setPart(id, { instrument: e.target.value })}>
                  <option value="">Tự động{auto ? ` (${auto.profile})` : ""}</option>
                  {Object.values(BRASS_PROFILES).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </div>
              <div className="ed-field">
                <label>Tra bảng theo</label>
                <select value={p.fingering_basis} disabled={disabled} onChange={(e) => setPart(id, { fingering_basis: e.target.value as BrassPartEdit["fingering_basis"] })}>
                  <option value="">Tự động theo loại kèn</option>
                  <option value="written">Nốt viết</option>
                  <option value="sounding">Âm thực</option>
                </select>
              </div>
              <div className="ed-field">
                <label>Số người thổi (độ dày tiếng)</label>
                <select value={p.players || 1} disabled={disabled} onChange={(e) => setPart(id, { players: Number(e.target.value) > 1 ? Number(e.target.value) : 0 })}>
                  {ENSEMBLE.map((n) => <option key={n} value={n}>{n === 1 ? "1 người (tiếng solo)" : `${n} người (cả tốp)`}</option>)}
                </select>
              </div>
              <div className="ed-field">
                <label>Ghi chú thế bấm</label>
                <input value={p.fingering_note} maxLength={200} disabled={disabled} onChange={(e) => setPart(id, { fingering_note: e.target.value })} placeholder="Ví dụ: Si giáng cao dùng van 1" />
              </div>
              {(p.instrument === "trumpet_bb" || (!p.instrument && info?.profile.id === "trumpet_bb")) && (
                <label className="ed-check ed-wide"><input type="checkbox" checked={!!p.alto_octave} disabled={disabled} onChange={(e) => setPart(id, { alto_octave: e.target.checked })} /> Alto E♭ đọc bè này: cho chơi khác quãng tám khi nốt vượt tầm Alto</label>
              )}
              <div className="ed-field ed-wide">
                <label>Bảng thế bấm riêng (mỗi dòng: số MIDI = thế bấm)</label>
                <textarea rows={3} disabled={disabled} value={maps[id] ?? mapText(p.fingerings)} placeholder={"60=0\n62=13"}
                  onChange={(e) => {
                    setMaps({ ...maps, [id]: e.target.value });
                    setPart(id, { fingerings: parseMap(e.target.value) });
                  }} />
                <span className="muted small">Ví dụ 60 = {midiName(60)}, 70 = {midiName(70)}. Trumpet, tuba ghi tổ hợp van (0, 1, 12, 123…), trombone ghi số vị trí. Để trống thì dùng bảng có sẵn.</span>
              </div>
            </div>
          </details>
        );
      })}
      <div className="ed-field">
        <label>Giới thiệu chung cho Học kèn</label>
        <textarea rows={2} maxLength={2000} disabled={disabled} value={value.intro} onChange={(e) => onChange({ ...value, intro: e.target.value })} placeholder="Lời dặn cho học viên trước khi tập bài này" />
      </div>
    </div>
  );
}
