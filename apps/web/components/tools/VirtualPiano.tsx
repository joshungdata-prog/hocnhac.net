"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { midiName, PianoSampler } from "@hocnhac/music-engine";
import { audioCtx, readPref, writePref } from "./audio";

const BLACK = new Set([1, 3, 6, 8, 10]);
/** Hàng phím máy tính như đàn: A S D F G H J K L = phím trắng, W E T Y U O P = phím đen. */
const KEYMAP: Record<string, number> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ";": 16, "'": 17,
};

type Labels = "solfege" | "letter" | "none";

/** Piano ảo dùng bộ mẫu Salamander như trình phát bài học; chơi bằng chuột, cảm ứng nhiều ngón hoặc bàn phím. */
export default function VirtualPiano() {
  const [base, setBase] = useState(48);
  const [octaves, setOctaves] = useState(3);
  const [labels, setLabels] = useState<Labels>("solfege");
  const [sustain, setSustain] = useState(false);
  const [down, setDown] = useState<Set<number>>(new Set());
  const [ready, setReady] = useState(false);
  const piano = useRef<PianoSampler | null>(null);
  const voices = useRef(new Map<number, { release(at?: number): void }>());
  const pointers = useRef(new Map<number, number>());
  const sustained = useRef<{ release(at?: number): void }[]>([]);
  const opts = useRef({ sustain, base });
  opts.current = { sustain, base };

  useEffect(() => {
    setLabels(readPref("piano.labels", "solfege"));
    const fit = () => setOctaves(window.innerWidth < 560 ? 2 : window.innerWidth < 980 ? 3 : 4);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(() => writePref("piano.labels", labels), [labels]);

  const ensure = () => {
    if (!piano.current) {
      const ctx = audioCtx();
      piano.current = new PianoSampler(ctx, "/audio/piano-salamander/");
      void piano.current.preload().then(() => setReady(true));
    }
    return piano.current;
  };

  const press = (midi: number, velocity = 0.75) => {
    const p = ensure();
    voices.current.get(midi)?.release();
    voices.current.set(midi, p.noteAt(midi, 0, 8, velocity));
    setDown((s) => new Set(s).add(midi));
  };
  const release = (midi: number) => {
    const v = voices.current.get(midi);
    if (v && opts.current.sustain) sustained.current.push(v);
    else v?.release();
    voices.current.delete(midi);
    setDown((s) => {
      const n = new Set(s);
      n.delete(midi);
      return n;
    });
  };

  useEffect(() => {
    if (sustain) return;
    // Nhả ngân: tắt các nốt đã buông phím, giữ nốt còn đang bấm.
    sustained.current.forEach((v) => v.release());
    sustained.current = [];
  }, [sustain]);

  useEffect(() => {
    const held = new Set<string>();
    const kd = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || (e.target as HTMLElement)?.tagName === "SELECT") return;
      const k = e.key.toLowerCase();
      if (k === "z") return setBase((b) => Math.max(21, b - 12));
      if (k === "x") return setBase((b) => Math.min(96, b + 12));
      if (e.code === "Space") {
        e.preventDefault();
        return setSustain(true);
      }
      if (!(k in KEYMAP) || held.has(k)) return;
      held.add(k);
      press(opts.current.base + 12 + KEYMAP[k]);
    };
    const ku = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.code === "Space") return setSustain(false);
      if (!held.has(k)) return;
      held.delete(k);
      release(opts.current.base + 12 + KEYMAP[k]);
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    };
  }, []);

  const keys = useMemo(() => {
    const out: { midi: number; black: boolean; whiteIndex: number }[] = [];
    let w = 0;
    for (let m = base; m <= base + octaves * 12; m++) {
      const black = BLACK.has(m % 12);
      out.push({ midi: m, black, whiteIndex: black ? w - 1 : w });
      if (!black) w++;
    }
    return { list: out, whites: w };
  }, [base, octaves]);

  const keyAt = (el: Element | null) => {
    const m = el?.closest<HTMLElement>("[data-midi]")?.dataset.midi;
    return m ? Number(m) : null;
  };
  const onDown = (e: React.PointerEvent) => {
    const m = keyAt(e.target as Element);
    if (m === null) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, m);
    press(m, e.pointerType === "mouse" ? 0.75 : Math.max(0.45, Math.min(1, (e.pressure || 0.5) + 0.3)));
  };
  const onMove = (e: React.PointerEvent) => {
    const cur = pointers.current.get(e.pointerId);
    if (cur === undefined) return;
    const m = keyAt(document.elementFromPoint(e.clientX, e.clientY));
    if (m === null || m === cur) return;
    release(cur);
    pointers.current.set(e.pointerId, m);
    press(m);
  };
  const onUp = (e: React.PointerEvent) => {
    const cur = pointers.current.get(e.pointerId);
    if (cur === undefined) return;
    pointers.current.delete(e.pointerId);
    release(cur);
  };

  const labelOf = (m: number) => {
    if (labels === "none") return "";
    const n = midiName(m);
    if (labels === "letter") return n.name;
    return BLACK.has(m % 12) ? "" : n.solfege + (m % 12 === 0 ? String(n.octave) : "");
  };

  const ww = 100 / keys.whites;
  return (
    <div className="tool vpiano">
      <div className="player-bar">
        <div className="group">
          <button type="button" onClick={() => setBase((b) => Math.max(21, b - 12))}>◀ Quãng tám (Z)</button>
          <span className="small">{midiName(base).name} – {midiName(base + octaves * 12).name}</span>
          <button type="button" onClick={() => setBase((b) => Math.min(96, b + 12))}>(X) Quãng tám ▶</button>
        </div>
        <div className="group">
          <button type="button" className={sustain ? "on" : ""} onClick={() => setSustain((s) => !s)}>Ngân (Space)</button>
          <select value={labels} onChange={(e) => setLabels(e.target.value as Labels)} aria-label="Tên phím">
            <option value="solfege">Đô Rê Mi</option>
            <option value="letter">C D E</option>
            <option value="none">Ẩn tên</option>
          </select>
        </div>
        <span className="pos">{ready ? "Đã tải âm thanh piano" : "Bấm phím đầu tiên để tải âm thanh"}</span>
      </div>
      <div className="keys" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onContextMenu={(e) => e.preventDefault()}>
        {keys.list.map((k) => (
          <div
            key={k.midi}
            data-midi={k.midi}
            className={`key ${k.black ? "black" : "white"}${down.has(k.midi) ? " down" : ""}`}
            style={k.black ? { left: `${(k.whiteIndex + 1) * ww - ww * 0.31}%`, width: `${ww * 0.62}%` } : { left: `${k.whiteIndex * ww}%`, width: `${ww}%` }}
          >
            <span>{labelOf(k.midi)}</span>
          </div>
        ))}
      </div>
      <p className="muted small">
        Bàn phím máy tính: hàng A S D F G H J K L là phím trắng, W E T Y U O P là phím đen (bắt đầu từ Đô{midiName(base + 12).octave}). Z / X đổi quãng tám, giữ Space để ngân.
      </p>
    </div>
  );
}
