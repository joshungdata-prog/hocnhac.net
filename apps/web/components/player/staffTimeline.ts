/**
 * Vẽ chế độ Timeline "Khuông nhạc": mỗi khuông một dải nền tối, nốt nhạc thật (khóa, hóa biểu, đầu nốt,
 * đuôi, cờ, dấu nối đuôi, dấu hóa, chấm dôi, dây nối, dấu lặng) chạy ngang về vạch phát cố định.
 * Nốt đang vang sáng theo màu của khuông. Chỉ đọc đồng hồ phát.
 */
import { buildStaffModel, flagCount, keySignaturePositions, tickToSeconds, type Score, type StaffEvent, type StaffModel, type Timeline } from "@hocnhac/music-engine";
import { GLYPHS } from "./glyphs";

export const STAFF_COLORS = ["#ff8c1a", "#3b9cff", "#22c55e", "#c084fc", "#f43f5e", "#eab308"];
/** Chiều cao một dải khuông (px) theo bề rộng màn hình. */
export function staffBand(w: number) {
  return w < 560 ? 132 : w < 1000 ? 170 : 196;
}

const SCALE_PER_SPACE = 0.002808; // tỉ lệ phông Gonville: đầu nốt cao khoảng một khoảng khuông
const NOTE_INK = "#e2e8f0";
const PAST_INK = "rgba(226,232,240,.38)";
const LINE_INK = "rgba(203,213,225,.42)";
const BG = "#0b1222";

interface Chord {
  track: number;
  voice: string;
  start: number;
  end: number;
  events: StaffEvent[];
  rest: boolean;
  grace: boolean;
  type: string;
  minPos: number;
  maxPos: number;
  /** Hướng đuôi đã chốt (theo file, theo nhóm nối đuôi, hoặc theo vị trí). */
  up: boolean;
  group: number;
  flags: number;
  measureEnd?: boolean;
}

interface Prepared {
  model: StaffModel;
  chords: Chord[];
  groups: Chord[][];
  bars: { t: number; label: string }[];
  /** Nốt nối dây: chỉ số chord trước (cùng cao độ) cho mỗi nốt có tieStop. */
  ties: { from: Chord; to: Chord; pos: number }[];
  maxDur: number;
}

const cache = new WeakMap<Timeline, Prepared>();

export function staffTrackCount(score: Score, tl: Timeline): number {
  return prepare(score, tl).model.tracks.length;
}

function prepare(score: Score, tl: Timeline): Prepared {
  const hit = cache.get(tl);
  if (hit) return hit;
  const model = buildStaffModel(score, tl);
  const sec = (t: number) => tickToSeconds(tl, t, 1);
  const byKey = new Map<string, Chord>();
  const chords: Chord[] = [];
  for (const e of model.events) {
    let c = byKey.get(e.chord);
    if (!c) {
      c = { track: e.track, voice: e.voice, start: sec(e.playTick), end: sec(e.playTick + e.durationTicks), events: [], rest: e.rest, grace: e.grace, type: e.type, minPos: e.pos, maxPos: e.pos, up: true, group: -1, flags: flagCount(e.type) };
      byKey.set(e.chord, c);
      chords.push(c);
    }
    // Dấu lặng chen giữa nốt cùng thời điểm: bỏ dấu lặng, giữ nốt.
    if (!e.rest && c.rest) {
      c.rest = false;
      c.events = [];
      c.type = e.type;
      c.flags = flagCount(e.type);
      c.minPos = c.maxPos = e.pos;
    }
    if (e.rest && !c.rest) continue;
    c.events.push(e);
    c.minPos = Math.min(c.minPos, e.pos);
    c.maxPos = Math.max(c.maxPos, e.pos);
    c.end = Math.max(c.end, sec(e.playTick + e.durationTicks));
  }
  chords.sort((a, b) => a.start - b.start || a.track - b.track);

  // Hướng đuôi mặc định: theo file, nếu không thì nốt xa giữa khuông nhất quyết định.
  for (const c of chords) {
    const fileStem = c.events.find((e) => e.stem)?.stem;
    c.up = fileStem ? fileStem === "up" : c.grace || 4 - c.minPos >= c.maxPos - 4;
  }

  // Nhóm nối đuôi theo <beam> cấp 1 trong từng khuông + bè.
  const groups: Chord[][] = [];
  const open = new Map<string, Chord[]>();
  for (const c of chords) {
    if (c.rest || c.flags === 0) continue;
    const beam = c.events.find((e) => e.beam)?.beam ?? null;
    const key = `${c.track}:${c.voice}`;
    if (beam === "begin") open.set(key, [c]);
    else if ((beam === "continue" || beam === "end") && open.has(key)) {
      const g = open.get(key)!;
      g.push(c);
      if (beam === "end") {
        open.delete(key);
        if (g.length > 1) {
          const id = groups.length;
          groups.push(g);
          // Cả nhóm chung một hướng: theo file ở nốt đầu, nếu không theo nốt xa giữa khuông nhất.
          const fileStem = g[0].events.find((e) => e.stem)?.stem;
          const lo = Math.min(...g.map((x) => x.minPos));
          const hi = Math.max(...g.map((x) => x.maxPos));
          const up = fileStem ? fileStem === "up" : 4 - lo >= hi - 4;
          for (const x of g) {
            x.group = id;
            x.up = up;
          }
        }
      }
    }
  }

  // Dây nối: nốt tieStop nối về nốt cùng vị trí ngay trước nó trong cùng khuông + bè.
  const ties: Prepared["ties"] = [];
  const last = new Map<string, Chord>();
  for (const c of chords) {
    if (c.rest) continue;
    for (const e of c.events) {
      const key = `${c.track}:${c.voice}:${e.pos}`;
      const prev = last.get(key);
      if (e.tieStop && prev && prev !== c) ties.push({ from: prev, to: c, pos: e.pos });
    }
    for (const e of c.events) last.set(`${c.track}:${c.voice}:${e.pos}`, c);
  }

  const bars = tl.occurrences.map((o) => ({ t: sec(o.playTick), label: String(score.measures[o.measure]?.number ?? "") }));
  bars.push({ t: sec(tl.durationTicks), label: "" });
  const maxDur = chords.reduce((m, c) => Math.max(m, c.end - c.start), 0);
  const p = { model, chords, groups, bars, ties, maxDur };
  cache.set(tl, p);
  return p;
}

const paths = new Map<string, Path2D>();
function glyphPath(code: string): Path2D | null {
  let p = paths.get(code);
  if (p) return p;
  const gl = GLYPHS[code];
  if (!gl || typeof Path2D === "undefined") return null;
  p = new Path2D();
  const o = gl.o.split(" ");
  let i = 0;
  const n = () => Number(o[i++]);
  while (i < o.length) {
    const cmd = o[i++];
    if (cmd === "m") p.moveTo(n(), -n());
    else if (cmd === "l") p.lineTo(n(), -n());
    else if (cmd === "q") {
      const x = n(), y = -n();
      p.quadraticCurveTo(n(), -n(), x, y);
    } else if (cmd === "b") {
      const x = n(), y = -n();
      const c1x = n(), c1y = -n();
      p.bezierCurveTo(c1x, c1y, n(), -n(), x, y);
    }
  }
  paths.set(code, p);
  return p;
}

function drawGlyph(g: CanvasRenderingContext2D, code: string, x: number, y: number, scale: number) {
  const p = glyphPath(code);
  if (!p) return;
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.fill(p);
  g.restore();
}

const glyphWidth = (code: string, scale: number) => ((GLYPHS[code]?.x1 ?? 0) - (GLYPHS[code]?.x0 ?? 0)) * scale;

function headCode(type: string) {
  if (type === "whole" || type === "breve") return "v1d";
  if (type === "half") return "v81";
  return "vb";
}
function restCode(type: string) {
  switch (type) {
    case "whole": case "breve": return "v5c";
    case "half": return "vc";
    case "quarter": return "v7c";
    case "eighth": return "va5";
    case "16th": return "v3c";
    default: return "v55";
  }
}
const FLAG_UP = ["", "v54", "v3f", "v47", "v47", "v47"];
const FLAG_DOWN = ["", "v9a", "v8f", "v2a", "v2a", "v2a"];
const ACC: Record<string, string> = { sharp: "v18", flat: "v44", natural: "v4e", "double-sharp": "v7f", "sharp-sharp": "v7f", "flat-flat": "v26", "double-flat": "v26" };

/** Cửa sổ bên trái: khóa nhạc + hóa biểu, tên khuông. */
export function staffGutter(w: number) {
  return w < 560 ? 70 : 104;
}

export function paintStaffTimeline(
  g: CanvasRenderingContext2D, w: number, h: number,
  src: { score: Score; tl: Timeline; tick: () => number },
  pps: number, calm: boolean, x0: number,
) {
  const P = prepare(src.score, src.tl);
  const tracks = P.model.tracks;
  const gutter = staffGutter(w);
  const now = tickToSeconds(src.tl, src.tick(), 1);
  const tFrom = now - (x0 - gutter) / pps - 0.5;
  const tTo = now + (w - x0) / pps + 0.5;
  const xOf = (t: number) => x0 + (t - now) * pps;

  g.fillStyle = BG;
  g.fillRect(0, 0, w, h);
  if (!tracks.length) return;

  const bandH = h / tracks.length;
  // Màn hình hẹp: khuông nhỏ lại để thấy được vài phách phía trước.
  const sp = Math.max(4.5, Math.min(15, bandH / 9.5, Math.max(7, w / 45)));
  const scale = sp * SCALE_PER_SPACE;
  const headW = glyphWidth("vb", scale);
  // Đường kẻ dưới cùng của mỗi khuông; khuông nằm hơi dưới giữa dải để chừa chỗ tên và số ô.
  const bottomOf = (ti: number) => ti * bandH + bandH / 2 + 2 * sp + Math.min(8, bandH * 0.06);
  const yOf = (ti: number, pos: number) => bottomOf(ti) - (pos * sp) / 2;

  // Nền dải, viền màu, dòng kẻ.
  tracks.forEach((_, ti) => {
    const col = STAFF_COLORS[ti % STAFF_COLORS.length];
    const top = ti * bandH;
    g.fillStyle = hexA(col, 0.06);
    g.fillRect(0, top, w, bandH);
    g.fillStyle = hexA(col, 0.85);
    g.fillRect(0, top, w, 2);
    g.fillStyle = LINE_INK;
    for (let l = 0; l < 5; l++) g.fillRect(gutter, Math.round(yOf(ti, l * 2)) - 0.5, w - gutter, 1);
  });

  // Vạch ô nhịp và số ô (trên khuông đầu).
  g.font = "600 11px system-ui, sans-serif";
  for (const b of P.bars) {
    if (b.t < tFrom || b.t > tTo) continue;
    const x = Math.round(xOf(b.t + 0)) - 0.5;
    if (x < gutter) continue;
    // Vạch ô đặt ngay trước nốt đầu ô cho dễ nhìn.
    const bx = x - headW * 0.9;
    if (bx < gutter) continue;
    g.fillStyle = "rgba(203,213,225,.5)";
    tracks.forEach((_, ti) => g.fillRect(bx, yOf(ti, 8), 1, 4 * sp));
    if (b.label) {
      g.fillStyle = "rgba(203,213,225,.75)";
      g.fillText(b.label, bx + 3, 15);
    }
  }

  // Tìm chord đầu tiên có thể thấy (theo start), lùi thêm theo trường độ dài nhất.
  const chords = P.chords;
  let lo = 0, hi = chords.length;
  const tStart = tFrom - P.maxDur;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (chords[mid].start < tStart) lo = mid + 1;
    else hi = mid;
  }
  const visible: Chord[] = [];
  for (let i = lo; i < chords.length && chords[i].start <= tTo; i++) if (chords[i].end >= tFrom) visible.push(chords[i]);

  // Dấu lặng không phát sáng; chỉ nốt đang vang mới sáng.
  const lit = (c: Chord) => !c.rest && c.start <= now && c.end > now;
  // Nốt hoa mỹ đứng sát trước nốt chính: lùi thêm một chút để không đè lên nốt chính.
  const xc = (c: Chord) => xOf(c.start) - (c.grace ? headW * 0.9 : 0);
  const inkOf = (c: Chord) => (lit(c) ? STAFF_COLORS[c.track % STAFF_COLORS.length] : c.end <= now ? PAST_INK : NOTE_INK);

  // Dây nối (vẽ trước để đầu nốt phủ lên).
  for (const t of P.ties) {
    if (t.to.start < tFrom || t.from.start > tTo) continue;
    const xa = xc(t.from) + headW * 0.6;
    const xb = xc(t.to) - headW * 0.6;
    if (xb - xa < 2) continue;
    const y = yOf(t.from.track, t.pos);
    const dir = t.from.up ? 1 : -1;
    g.strokeStyle = t.to.end <= now ? PAST_INK : t.from.start <= now && t.to.end > now ? STAFF_COLORS[t.from.track % STAFF_COLORS.length] : NOTE_INK;
    g.lineWidth = Math.max(1, sp * 0.18);
    g.beginPath();
    g.moveTo(xa, y + dir * sp * 0.5);
    g.quadraticCurveTo((xa + xb) / 2, y + dir * sp * 1.4, xb, y + dir * sp * 0.5);
    g.stroke();
  }

  const stemEnds = new Map<Chord, { x: number; y: number }>();
  // Đầu nốt, dấu hóa, chấm dôi, dòng kẻ phụ, đuôi (chưa vẽ cờ/dấu nối).
  for (const c of visible) {
    const x = xc(c);
    if (x < gutter - headW) continue;
    const on = lit(c);
    const ink = inkOf(c);
    const col = STAFF_COLORS[c.track % STAFF_COLORS.length];
    const s = c.grace ? scale * 0.62 : scale;
    const hw = glyphWidth("vb", s);
    g.fillStyle = ink;
    if (on && !calm) {
      g.shadowColor = col;
      g.shadowBlur = 16;
    }

    if (c.rest) {
      const e = c.events[0];
      const code = restCode(c.type);
      const yy = yOf(c.track, c.type === "whole" || c.type === "breve" ? e.pos + 2 : e.pos);
      drawGlyph(g, code, x - glyphWidth(code, s) / 2, yy, s);
      g.shadowBlur = 0;
      continue;
    }

    // Đầu nốt; quãng hai trong hợp âm thì đẩy một nốt sang bên.
    const sorted = [...c.events].sort((a, b) => a.pos - b.pos);
    const shift = new Map<StaffEvent, number>();
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].pos - sorted[i - 1].pos === 1 && !shift.get(sorted[i - 1])) shift.set(c.up ? sorted[i] : sorted[i - 1], c.up ? hw : -hw);
    }
    const code = headCode(c.type);
    for (const e of sorted) {
      const ex = x - hw / 2 + (shift.get(e) ?? 0);
      const y = yOf(c.track, e.pos);
      // Dòng kẻ phụ.
      g.save();
      g.shadowBlur = 0;
      g.fillStyle = c.end <= now ? PAST_INK : LINE_INK.replace(".42", ".7");
      for (let p = -2; p >= e.pos; p -= 2) g.fillRect(ex - hw * 0.3, Math.round(yOf(c.track, p)) - 0.5, hw * 1.6, 1);
      for (let p = 10; p <= e.pos; p += 2) g.fillRect(ex - hw * 0.3, Math.round(yOf(c.track, p)) - 0.5, hw * 1.6, 1);
      g.restore();
      drawGlyph(g, code, ex, y, s);
      if (e.accidental && ACC[e.accidental]) {
        const ac = ACC[e.accidental];
        drawGlyph(g, ac, ex - glyphWidth(ac, s) - sp * 0.35, y, s);
      }
      for (let d = 0; d < e.dots; d++) {
        const dy = e.pos % 2 === 0 ? y - sp / 2 : y;
        g.beginPath();
        g.arc(ex + hw + sp * 0.45 + d * sp * 0.6, dy, Math.max(1.2, sp * 0.18), 0, Math.PI * 2);
        g.fill();
      }
    }

    // Đuôi.
    if (c.type !== "whole" && c.type !== "breve") {
      const yLo = yOf(c.track, c.minPos);
      const yHi = yOf(c.track, c.maxPos);
      const len = sp * (c.grace ? 2.5 : 3.5);
      const sx = c.up ? x + hw / 2 - 0.6 : x - hw / 2 + 0.6;
      const y1 = c.up ? yLo : yHi;
      let y2 = c.up ? yHi - len : yLo + len;
      // Nốt xa khuông: đuôi chạm tới dòng giữa.
      const mid = yOf(c.track, 4);
      if (c.up && y2 > mid) y2 = mid;
      if (!c.up && y2 < mid) y2 = mid;
      stemEnds.set(c, { x: sx, y: y2 });
      if (c.group < 0) {
        g.fillRect(sx - 0.6, Math.min(y1, y2), 1.3, Math.abs(y2 - y1));
        if (c.flags > 0) {
          const fc = (c.up ? FLAG_UP : FLAG_DOWN)[Math.min(5, c.flags)];
          drawGlyph(g, fc, sx - 0.6, y2, s);
        }
        if (c.grace) {
          // Nốt hoa mỹ: gạch chéo qua đuôi.
          g.save();
          g.strokeStyle = ink;
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(sx - sp * 0.7, y2 + (c.up ? sp * 1.4 : -sp * 1.4));
          g.lineTo(sx + sp * 0.8, y2 + (c.up ? sp * 0.3 : -sp * 0.3));
          g.stroke();
          g.restore();
        }
      }
    }
    g.shadowBlur = 0;

    // Vòng sáng lan ra lúc nốt bắt đầu vang.
    const age = now - c.start;
    if (!calm && age >= 0 && age < 0.32) {
      const k = age / 0.32;
      g.save();
      g.strokeStyle = hexA(col, 0.7 * (1 - k));
      g.lineWidth = 2;
      for (const e of c.events) {
        g.beginPath();
        g.arc(x, yOf(c.track, e.pos), hw * (0.7 + k * 1.3), 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }
  }

  // Nhóm nối đuôi: đuôi cùng chạm một đường dấu nối.
  const drawn = new Set<number>();
  for (const c of visible) {
    if (c.group < 0 || drawn.has(c.group)) continue;
    drawn.add(c.group);
    const grp = P.groups[c.group];
    const xs = grp.map(xc);
    const up = grp[0].up;
    const hw = headW;
    const sxs = xs.map((x) => (up ? x + hw / 2 - 0.6 : x - hw / 2 + 0.6));
    const ti = grp[0].track;
    const ends = grp.map((m) => (up ? yOf(ti, m.maxPos) - sp * 3.5 : yOf(ti, m.minPos) + sp * 3.5));
    const span = sxs[sxs.length - 1] - sxs[0] || 1;
    let slope = (ends[ends.length - 1] - ends[0]) / span;
    slope = Math.max(-0.22, Math.min(0.22, slope)) * 0.6;
    // Dời cả đường để đuôi nào cũng đủ dài.
    let y0 = up ? Infinity : -Infinity;
    grp.forEach((m, i) => {
      const need = up ? yOf(ti, m.maxPos) - sp * 3 : yOf(ti, m.minPos) + sp * 3;
      const at = need - slope * (sxs[i] - sxs[0]);
      y0 = up ? Math.min(y0, at, ends[0]) : Math.max(y0, at, ends[0]);
    });
    const beamY = (x: number) => y0 + slope * (x - sxs[0]);
    const anyLit = grp.some(lit);
    grp.forEach((m, i) => {
      g.fillStyle = inkOf(m);
      const yHead = up ? yOf(ti, m.minPos) : yOf(ti, m.maxPos);
      const yb = beamY(sxs[i]);
      g.fillRect(sxs[i] - 0.6, Math.min(yHead, yb), 1.3, Math.abs(yb - yHead));
    });
    const thick = sp * 0.5;
    const gap = sp * 0.28;
    const allPast = grp.every((m) => m.end <= now);
    g.fillStyle = anyLit ? STAFF_COLORS[ti % STAFF_COLORS.length] : allPast ? PAST_INK : NOTE_INK;
    const maxLevel = Math.max(...grp.map((m) => m.flags));
    for (let lv = 1; lv <= maxLevel; lv++) {
      const off = (lv - 1) * (thick + gap) * (up ? 1 : -1);
      for (let i = 0; i < grp.length; i++) {
        if (grp[i].flags < lv) continue;
        const nextOk = i + 1 < grp.length && grp[i + 1].flags >= lv;
        const prevOk = i > 0 && grp[i - 1].flags >= lv;
        let xa = sxs[i];
        let xb: number;
        if (nextOk) xb = sxs[i + 1];
        else if (!prevOk) {
          // Móc ngắn: hướng về nốt bên cạnh.
          const toLeft = i === grp.length - 1;
          xb = xa + (toLeft ? -1 : 1) * Math.min(hw * 1.1, span / 2);
          if (toLeft) [xa, xb] = [xb, xa];
        } else continue;
        beamQuad(g, xa, xb, (x) => beamY(x) + off, thick, up);
      }
    }
  }

  // Cửa sổ trái: che nốt đã qua, vẽ khóa + hóa biểu theo trạng thái hiện tại của từng khuông.
  g.fillStyle = BG;
  g.fillRect(0, 0, gutter, h);
  const current = tracks.map(() => null as StaffEvent | null);
  for (let i = Math.max(0, lo - 1); i >= 0 && current.some((c) => !c); i--) {
    // Lùi từ vị trí hiện tại để lấy khóa đang dùng.
    const c = chords[i];
    if (c.start <= now && !current[c.track]) current[c.track] = c.events[0];
  }
  for (const c of visible) if (c.start <= now) current[c.track] = c.events[0];
  tracks.forEach((t, ti) => {
    const col = STAFF_COLORS[ti % STAFF_COLORS.length];
    g.fillStyle = hexA(col, 0.06);
    g.fillRect(0, ti * bandH, gutter, bandH);
    g.fillStyle = hexA(col, 0.85);
    g.fillRect(0, ti * bandH, gutter, 2);
    g.fillStyle = LINE_INK;
    for (let l = 0; l < 5; l++) g.fillRect(6, Math.round(yOf(ti, l * 2)) - 0.5, gutter - 6, 1);
    const ev = current[ti] ?? chords.find((c) => c.track === ti)?.events[0] ?? null;
    const clef = ev?.clef ?? { sign: ti === 1 ? "F" : "G", line: ti === 1 ? 4 : 2, octaveChange: 0 };
    g.fillStyle = NOTE_INK;
    let cx = 10;
    if (clef.sign === "percussion") {
      g.fillRect(cx + 2, yOf(ti, 6), sp * 0.5, sp * 2);
      g.fillRect(cx + 2 + sp, yOf(ti, 6), sp * 0.5, sp * 2);
      cx += sp * 2.5;
    } else {
      const code = clef.sign === "F" ? "v79" : clef.sign === "C" ? "vad" : "v83";
      drawGlyph(g, code, cx, yOf(ti, (clef.line - 1) * 2), scale);
      cx += glyphWidth(code, scale) + sp * 0.6;
    }
    const fifths = ev?.keyFifths ?? 0;
    const ac = fifths > 0 ? "v18" : "v44";
    for (const p of keySignaturePositions(fifths, clef)) {
      if (cx > gutter - sp) break;
      drawGlyph(g, ac, cx, yOf(ti, p), scale * 0.9);
      cx += glyphWidth(ac, scale * 0.9) + 1;
    }
    g.fillStyle = hexA(col, 1);
    g.font = `600 ${w < 560 ? 10 : 11}px system-ui, sans-serif`;
    // Màn hình hẹp: chỉ ghi "tay phải/tay trái" cho gọn.
    const label = w < 560 && t.label.includes(" · ") ? t.label.split(" · ").pop()! : t.label;
    g.fillText(fit(g, label.charAt(0).toUpperCase() + label.slice(1), gutter - 10), 6, ti * bandH + 14);
  });
  g.fillStyle = "rgba(148,163,184,.4)";
  g.fillRect(gutter - 1, 0, 1, h);

  // Vạch phát.
  g.fillStyle = "#2dd4bf";
  g.fillRect(x0 - 1, 0, 2, h);
  if (!calm) {
    const grad = g.createLinearGradient(x0 - 14, 0, x0 + 14, 0);
    grad.addColorStop(0, "rgba(45,212,191,0)");
    grad.addColorStop(0.5, "rgba(45,212,191,.22)");
    grad.addColorStop(1, "rgba(45,212,191,0)");
    g.fillStyle = grad;
    g.fillRect(x0 - 14, 0, 28, h);
  }
}

function beamQuad(g: CanvasRenderingContext2D, xa: number, xb: number, y: (x: number) => number, thick: number, up: boolean) {
  const d = up ? thick : -thick;
  g.beginPath();
  g.moveTo(xa - 0.6, y(xa));
  g.lineTo(xb + 0.7, y(xb));
  g.lineTo(xb + 0.7, y(xb) + d);
  g.lineTo(xa - 0.6, y(xa) + d);
  g.closePath();
  g.fill();
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function fit(g: CanvasRenderingContext2D, s: string, max: number) {
  if (g.measureText(s).width <= max) return s;
  let t = s;
  while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}
