"use client";

import { useEffect, useRef, useState } from "react";
import { click, metronomeTick, tapTempo, tempoMarking, woodClick } from "@hocnhac/music-engine";
import { audioCtx, readPref, writePref } from "./audio";

const SUBDIVISIONS = [
  { v: 1, label: "♩ Đen" },
  { v: 2, label: "♫ Móc đơn" },
  { v: 3, label: "Chùm ba" },
  { v: 4, label: "Móc kép" },
];

type Sound = "click" | "wood";

/** Metronome chạy theo đồng hồ âm thanh (hẹn trước 0,12 s), nên không lệch khi tab bận. */
export default function Metronome({ compact = false }: { compact?: boolean }) {
  const [bpm, setBpm] = useState(100);
  const [beats, setBeats] = useState(4);
  const [subdivision, setSubdivision] = useState(1);
  const [accents, setAccents] = useState<number[]>([0]);
  const [sound, setSound] = useState<Sound>("click");
  const [volume, setVolume] = useState(0.8);
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState<{ beat: number; sub: number } | null>(null);
  const taps = useRef<number[]>([]);
  const cfg = useRef({ bpm, beats, subdivision, accents, sound, volume });
  cfg.current = { bpm, beats, subdivision, accents, sound, volume };

  useEffect(() => {
    setBpm(readPref("metro.bpm", 100));
    setBeats(readPref("metro.beats", 4));
    setSubdivision(readPref("metro.sub", 1));
    setSound(readPref("metro.sound", "click"));
  }, []);
  useEffect(() => {
    writePref("metro.bpm", bpm);
    writePref("metro.beats", beats);
    writePref("metro.sub", subdivision);
    writePref("metro.sound", sound);
  }, [bpm, beats, subdivision, sound]);
  useEffect(() => setAccents((a) => a.filter((x) => x < beats)), [beats]);

  useEffect(() => {
    if (!running) return;
    const ctx = audioCtx();
    const out = ctx.createGain();
    out.connect(ctx.destination);
    let index = 0;
    let next = ctx.currentTime + 0.08;
    const queue: { time: number; beat: number; sub: number }[] = [];
    const timer = window.setInterval(() => {
      const c = cfg.current;
      out.gain.value = c.volume;
      while (next < ctx.currentTime + 0.12) {
        const t = metronomeTick(c, index);
        if (t.kind === "sub") click(ctx, next, false, subGain(ctx, out));
        else if (c.sound === "wood") woodClick(ctx, next, t.kind === "accent" ? 0.95 : 0.6, out);
        else click(ctx, next, t.kind === "accent", out);
        queue.push({ time: next, beat: t.beat, sub: t.sub });
        index++;
        next += 60 / Math.max(20, Math.min(400, c.bpm)) / Math.max(1, c.subdivision);
      }
    }, 25);
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      let cur: (typeof queue)[number] | null = null;
      while (queue.length && queue[0].time <= ctx.currentTime) cur = queue.shift()!;
      if (cur) setActive({ beat: cur.beat, sub: cur.sub });
    };
    raf = requestAnimationFrame(draw);
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(raf);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
      setTimeout(() => out.disconnect(), 200);
      setActive(null);
    };
  }, [running]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.code === "Space") {
        e.preventDefault();
        setRunning((r) => !r);
      } else if (e.key === "ArrowUp" || e.key === "+") setBpm((b) => clamp(b + 1));
      else if (e.key === "ArrowDown" || e.key === "-") setBpm((b) => clamp(b - 1));
      else if (e.key.toLowerCase() === "t") tap();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const tap = () => {
    taps.current.push(performance.now());
    const r = tapTempo(taps.current);
    taps.current = r.taps;
    if (r.bpm) setBpm(clamp(Math.round(r.bpm)));
  };
  const toggleAccent = (i: number) => setAccents((a) => (a.includes(i) ? a.filter((x) => x !== i) : [...a, i]));

  return (
    <div className={`tool metronome${compact ? " compact" : ""}`}>
      <div className="beats" aria-label="Các phách trong ô">
        {Array.from({ length: beats }, (_, i) => (
          <button
            key={i}
            type="button"
            className={`beat${accents.includes(i) ? " accent" : ""}${active?.beat === i ? (active.sub ? " sub-on" : " on") : ""}`}
            onClick={() => toggleAccent(i)}
            title="Bấm để bật/tắt nhấn mạnh phách này"
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="bpm-row">
        <button type="button" className="round" onClick={() => setBpm((b) => clamp(b - 1))} aria-label="Giảm 1">−</button>
        <div className="bpm-big">
          <input type="number" min={20} max={400} value={bpm} onChange={(e) => setBpm(clamp(Number(e.target.value) || 20))} aria-label="BPM" />
          <span className="muted small">BPM · {tempoMarking(bpm)}</span>
        </div>
        <button type="button" className="round" onClick={() => setBpm((b) => clamp(b + 1))} aria-label="Tăng 1">+</button>
      </div>
      <input className="bpm-slider" type="range" min={20} max={300} value={Math.min(bpm, 300)} onChange={(e) => setBpm(Number(e.target.value))} aria-label="Kéo chỉnh BPM" />
      <div className="tool-actions">
        <button type="button" className={`primary big${running ? " stop" : ""}`} onClick={() => setRunning((r) => !r)}>
          {running ? "■ Dừng" : "▶ Chạy"}
        </button>
        <button type="button" className="ghost big" onClick={tap}>Gõ nhịp (T)</button>
      </div>
      <div className="tool-grid">
        <label>
          Số phách mỗi ô
          <select value={beats} onChange={(e) => setBeats(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label>
          Chia phách
          <select value={subdivision} onChange={(e) => setSubdivision(Number(e.target.value))}>
            {SUBDIVISIONS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
          </select>
        </label>
        <label>
          Tiếng gõ
          <select value={sound} onChange={(e) => setSound(e.target.value as Sound)}>
            <option value="click">Điện tử</option>
            <option value="wood">Gỗ (claves)</option>
          </select>
        </label>
        <label>
          Âm lượng
          <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
        </label>
      </div>
      {!compact && <p className="muted small">Phím tắt: Space chạy/dừng, ↑ ↓ chỉnh BPM, T gõ nhịp. Bấm số phách để bật/tắt nhấn mạnh.</p>}
    </div>
  );
}

const clamp = (b: number) => Math.max(20, Math.min(400, Math.round(b)));

function subGain(ctx: AudioContext, out: AudioNode) {
  const g = ctx.createGain();
  g.gain.value = 0.45;
  g.connect(out);
  setTimeout(() => g.disconnect(), 1000);
  return g;
}
