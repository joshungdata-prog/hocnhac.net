"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { secondsToTick, tickToSeconds, type Score, type Timeline } from "@hocnhac/music-engine";
import Icon from "@/components/lesson/Icon";
import { paintStaffTimeline, staffBand, staffGutter, staffTrackCount } from "./staffTimeline";

export type TimelineKind = "staff" | "roll";

/** Màu từng làn (bè trên khuông): làn đầu cam như viên bi, sau đó xanh dương, xanh lá, tím… */
export const LANE_COLORS = ["#ff8c1a", "#3b9cff", "#22c55e", "#c084fc", "#f43f5e", "#eab308"];

const KEYBOARD_W = 64;
const BLACK = new Set([1, 3, 6, 8, 10]);

export interface TimelineSource {
  score: Score;
  tl: Timeline;
  /** Tick hiện tại trên trục phát. */
  tick: () => number;
}

/**
 * Chế độ Timeline: nốt chạy ngang về phía vạch phát cố định. Hai kiểu xem:
 * - "staff": mỗi khuông một dải, nốt nhạc thật trên khuông nhạc, nốt đang vang sáng lên;
 * - "roll": piano roll, cao độ theo trục dọc, bàn phím bên trái sáng phím đang vang.
 * Chỉ đọc đồng hồ phát, không điều khiển thời gian.
 * Thu phóng: "Phóng to/Thu nhỏ" đổi cỡ cả khuông lẫn nốt; "Giãn/Nén" đổi khoảng cách thời gian giữa các nốt.
 * Ctrl + cuộn chuột (hoặc chụm hai ngón trên bàn di chuột) cũng thu phóng. Mức thu phóng nhớ theo trình duyệt.
 */
export default function TimelineView({
  source, pxPerSecond, calm, onSeek, kind = "staff", extra, playing, onPlay, onRestart,
}: {
  source: () => TimelineSource | null;
  pxPerSecond: number;
  calm: boolean;
  onSeek: (tick: number) => void;
  kind?: TimelineKind;
  /** Nút thêm trên thanh thu phóng (ví dụ "Tổng phổ"). */
  extra?: ReactNode;
  /** Nút phát gọn khi xem timeline toàn màn hình (thứ tự như bộ nút chung: Từ đầu · Phát/Dừng). */
  playing?: boolean;
  onPlay?: () => void;
  onRestart?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [stretch, setStretch] = useState(1);
  const loaded = useRef(false);
  // Thanh thu phóng mờ, gọn khi không dùng; chạm vào mới sáng lên và mở hết nút, tự thu lại sau vài giây.
  const [open, setOpen] = useState(false);
  const [max, setMax] = useState(false);
  const idle = useRef(0);
  const poke = () => {
    setOpen(true);
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => setOpen(false), 4500);
  };
  useEffect(() => () => window.clearTimeout(idle.current), []);
  // Toàn màn hình: phủ kín cửa sổ (chạy được cả trên iPad), Esc để thoát, khoá cuộn trang phía sau.
  useEffect(() => {
    if (!max) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMax(false); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [max]);
  useEffect(() => {
    setZoom(readPref("tl-zoom", 1));
    setStretch(readPref("tl-stretch", 1));
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    writePref("tl-zoom", zoom);
    writePref("tl-stretch", stretch);
  }, [zoom, stretch]);
  const pps = pxPerSecond * stretch;
  const opts = useRef({ pxPerSecond: pps, calm, kind, zoom });
  opts.current = { pxPerSecond: pps, calm, kind, zoom };

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const cv = canvasRef.current;
      const src = source();
      if (!cv || !src) return;
      // Khuông nhạc: cao theo số khuông (mỗi dải một chiều cao cố định), nhiều khuông thì trang cuộn dọc.
      // Thu phóng z: vẽ trên khung logic rộng w/z rồi phóng z lần, nên khuông và nốt cùng to/nhỏ.
      const z = opts.current.zoom;
      const want = opts.current.kind === "staff" ? `${Math.round(staffTrackCount(src.score, src.tl) * staffBand(cv.clientWidth / z) * z)}px` : "";
      if (cv.style.height !== want) cv.style.height = want;
      const dpr = window.devicePixelRatio || 1;
      const cw = cv.clientWidth;
      const ch = cv.clientHeight;
      if (!cw || !ch) return;
      if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
        cv.width = Math.round(cw * dpr);
        cv.height = Math.round(ch * dpr);
      }
      const g = cv.getContext("2d");
      if (!g) return;
      const w = cw / z, h = ch / z;
      g.setTransform(dpr * z, 0, 0, dpr * z, 0, 0);
      if (opts.current.kind === "staff") paintStaffTimeline(g, w, h, src, opts.current.pxPerSecond, opts.current.calm, geometry(w, "staff").x0);
      else paintTimeline(g, w, h, src, opts.current.pxPerSecond, opts.current.calm);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [source]);

  const onClick = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const src = source();
    const cv = canvasRef.current;
    if (!src || !cv) return;
    const r = cv.getBoundingClientRect();
    const z = opts.current.zoom;
    const x = (ev.clientX - r.left) / z;
    const { x0, left } = geometry(r.width / z, opts.current.kind);
    if (x < left) return;
    const now = tickToSeconds(src.tl, src.tick(), 1);
    const sec = now + (x - x0) / opts.current.pxPerSecond;
    onSeek(Math.max(0, Math.min(src.tl.durationTicks, secondsToTick(src.tl, sec, 1))));
  };

  // Ctrl + cuộn / chụm hai ngón: thu phóng (không cuộn trang).
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setZoom((v) => clampZoom(v * Math.exp(-e.deltaY * 0.004)));
    };
    cv.addEventListener("wheel", onWheel, { passive: false });
    return () => cv.removeEventListener("wheel", onWheel);
  }, []);

  const step = (set: (f: (v: number) => number) => void, k: number) => set((v) => clampZoom(Math.round(v * k * 100) / 100));
  return (
    <div className={`tl-wrap${max ? " tl-max" : ""}`}>
      <div className={`tl-zoom${open ? " open" : ""}`} role="toolbar" aria-label="Thu phóng timeline" onPointerDown={poke} onFocus={poke}>
        {extra}
        {open ? (
          <>
            <span className="tl-zg">
              <button type="button" onClick={() => step(setZoom, 1 / 1.2)} disabled={zoom <= ZMIN} aria-label="Thu nhỏ" title="Thu nhỏ">−</button>
              <button type="button" className="tl-zv" onClick={() => setZoom(1)} title="Về cỡ chuẩn">{Math.round(zoom * 100)}%</button>
              <button type="button" onClick={() => step(setZoom, 1.2)} disabled={zoom >= ZMAX} aria-label="Phóng to" title="Phóng to">+</button>
            </span>
            <span className="tl-zg">
              <button type="button" onClick={() => step(setStretch, 1 / 1.25)} disabled={stretch <= ZMIN} aria-label="Nén nốt lại gần nhau" title="Nén (thấy nhiều ô nhịp hơn)">⇥⇤</button>
              <button type="button" onClick={() => step(setStretch, 1.25)} disabled={stretch >= ZMAX} aria-label="Giãn nốt ra" title="Giãn (nốt thưa hơn)">⇤⇥</button>
            </span>
          </>
        ) : (
          <button type="button" className="tl-pill" aria-label="Thu phóng" title="Thu phóng">🔍 {Math.round(zoom * 100)}%</button>
        )}
        <button type="button" className={`tl-pill${max ? " on" : ""}`} onClick={() => setMax((v) => !v)} aria-pressed={max}
          aria-label={max ? "Thoát toàn màn hình" : "Xem toàn màn hình"} title={max ? "Thoát toàn màn hình (Esc)" : "Xem toàn màn hình"}>{max ? "✕" : "⛶"}</button>
      </div>
      {max && (onPlay || onRestart) && (
        <div className="tl-transport" role="toolbar" aria-label="Điều khiển phát">
          {onRestart && <button type="button" onClick={onRestart} aria-label="Từ đầu" title="Từ đầu"><Icon name="restart" size={18} /></button>}
          {onPlay && <button type="button" className="tl-play" onClick={onPlay} aria-label={playing ? "Dừng" : "Phát"}><Icon name={playing ? "pause" : "play"} size={20} /></button>}
        </div>
      )}
      <canvas className="timeline" ref={canvasRef} onClick={onClick} aria-label={kind === "staff" ? "Timeline khuông nhạc: các nốt chạy về vạch phát và sáng lên khi vang" : "Timeline: các nốt chạy về vạch phát"} />
    </div>
  );
}

const ZMIN = 0.5, ZMAX = 2.5;
const clampZoom = (v: number) => Math.max(ZMIN, Math.min(ZMAX, v));
function readPref(k: string, d: number) {
  try {
    const v = Number(window.localStorage.getItem(k));
    return v ? clampZoom(v) : d;
  } catch {
    return d;
  }
}
function writePref(k: string, v: number) {
  try {
    window.localStorage.setItem(k, String(v));
  } catch {
    /* trình duyệt chặn lưu: bỏ qua */
  }
}

function geometry(w: number, kind: TimelineKind = "roll") {
  const left = kind === "staff" ? staffGutter(w) : KEYBOARD_W;
  return { left, x0: left + Math.round((w - left) * 0.22) };
}

function laneIndex(tl: Timeline) {
  const map = new Map<string, number>();
  tl.lanes.forEach((l, i) => map.set(`${l.part}:${l.staff}:${l.voice}`, i));
  return map;
}
const laneCache = new WeakMap<Timeline, Map<string, number>>();
const rangeCache = new WeakMap<Timeline, { lo: number; hi: number }>();

function pitchRange(tl: Timeline) {
  let r = rangeCache.get(tl);
  if (!r) {
    let lo = 127;
    let hi = 0;
    for (const n of tl.notes) {
      lo = Math.min(lo, n.midi);
      hi = Math.max(hi, n.midi);
    }
    if (lo > hi) [lo, hi] = [60, 72];
    // Ít nhất hai quãng tám cho dễ nhìn, thêm lề trên dưới.
    const pad = Math.max(2, Math.ceil((24 - (hi - lo)) / 2));
    r = { lo: Math.max(21, lo - pad), hi: Math.min(108, hi + pad) };
    rangeCache.set(tl, r);
  }
  return r;
}

function paintTimeline(g: CanvasRenderingContext2D, w: number, h: number, src: TimelineSource, pps: number, calm: boolean) {
  const { tl, score } = src;
  const tick = src.tick();
  const now = tickToSeconds(tl, tick, 1);
  const { x0 } = geometry(w, "roll");
  const { lo, hi } = pitchRange(tl);
  const rows = hi - lo + 1;
  const rowH = h / rows;
  const yOf = (midi: number) => h - (midi - lo + 1) * rowH;
  let lanes = laneCache.get(tl);
  if (!lanes) {
    lanes = laneIndex(tl);
    laneCache.set(tl, lanes);
  }

  // Nền và các hàng phím đen.
  g.fillStyle = "#0f172a";
  g.fillRect(0, 0, w, h);
  for (let m = lo; m <= hi; m++) {
    if (BLACK.has(m % 12)) {
      g.fillStyle = "#111c33";
      g.fillRect(KEYBOARD_W, yOf(m), w - KEYBOARD_W, rowH);
    }
    if (m % 12 === 0) {
      g.fillStyle = "rgba(148,163,184,.18)";
      g.fillRect(KEYBOARD_W, yOf(m) + rowH - 1, w - KEYBOARD_W, 1);
    }
  }

  // Vạch ô nhịp và số ô.
  const tFrom = now - (x0 - KEYBOARD_W) / pps;
  const tTo = now + (w - x0) / pps;
  g.font = "11px system-ui, sans-serif";
  for (const occ of tl.occurrences) {
    const s = tickToSeconds(tl, occ.playTick, 1);
    if (s < tFrom - 1 || s > tTo) continue;
    const x = x0 + (s - now) * pps;
    if (x < KEYBOARD_W) continue;
    g.fillStyle = "rgba(148,163,184,.28)";
    g.fillRect(Math.round(x), 0, 1, h);
    g.fillStyle = "rgba(203,213,225,.7)";
    g.fillText(String(score.measures[occ.measure]?.number ?? ""), x + 3, 12);
  }

  // Các nốt.
  const sounding = new Map<number, string>();
  for (const n of tl.notes) {
    const s = tickToSeconds(tl, n.playTick, 1);
    if (s > tTo) break;
    const e = tickToSeconds(tl, n.playTick + n.durationTicks, 1);
    if (e < tFrom) continue;
    const lane = lanes.get(`${n.part}:${n.staff}:${n.voice}`) ?? 0;
    const color = LANE_COLORS[lane % LANE_COLORS.length];
    const x1 = Math.max(KEYBOARD_W, x0 + (s - now) * pps);
    const x2 = x0 + (e - now) * pps;
    if (x2 <= KEYBOARD_W) continue;
    const y = yOf(n.midi);
    const on = s <= now && e > now;
    if (on) sounding.set(n.midi, color);
    const past = e <= now;
    g.globalAlpha = past ? 0.35 : 1;
    g.fillStyle = color;
    if (on && !calm) {
      g.shadowColor = color;
      g.shadowBlur = 14;
    }
    roundRect(g, x1, y + 1, Math.max(3, x2 - x1 - 1), Math.max(3, rowH - 2), Math.min(4, rowH / 2));
    g.fill();
    g.shadowBlur = 0;
    if (on) {
      g.fillStyle = "rgba(255,255,255,.35)";
      roundRect(g, x1, y + 1, Math.max(3, x2 - x1 - 1), Math.max(2, (rowH - 2) / 2.5), Math.min(4, rowH / 2));
      g.fill();
    }
    g.globalAlpha = 1;
  }

  // Vạch phát.
  g.fillStyle = "#2dd4bf";
  g.fillRect(x0 - 1, 0, 2, h);
  if (!calm) {
    g.fillStyle = "rgba(45,212,191,.18)";
    g.fillRect(x0 - 6, 0, 12, h);
  }

  // Bàn phím dọc bên trái; phím đang vang sáng theo màu làn.
  for (let m = lo; m <= hi; m++) {
    const y = yOf(m);
    const black = BLACK.has(m % 12);
    const lit = sounding.get(m);
    g.fillStyle = lit ?? (black ? "#1e293b" : "#e2e8f0");
    g.fillRect(0, y, black ? KEYBOARD_W * 0.62 : KEYBOARD_W, rowH);
    g.fillStyle = "rgba(15,23,42,.35)";
    g.fillRect(0, y + rowH - 0.5, KEYBOARD_W, 0.5);
    if (m % 12 === 0 && rowH >= 9) {
      g.fillStyle = lit ? "#fff" : "#334155";
      g.font = `${Math.min(11, rowH - 1)}px system-ui, sans-serif`;
      g.fillText(`C${Math.floor(m / 12) - 1}`, KEYBOARD_W - 22, y + rowH - 2);
    }
  }
  g.fillStyle = "rgba(148,163,184,.4)";
  g.fillRect(KEYBOARD_W - 1, 0, 1, h);
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
