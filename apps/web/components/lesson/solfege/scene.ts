/**
 * Cảnh Xướng âm với 4 kiểu hiển thị người học tự chọn:
 *  - karaoke: dải nốt theo cao độ, vệt sáng giọng hát chạy đè lên (mặc định);
 *  - note:    nốt nhạc có mắt bay theo giọng, đúng thì nhún và sáng, lệch thì nghiêng;
 *  - bird:    chú chim bay theo giọng, đúng nốt thì đậu cành và hót;
 *  - bubble:  mỗi nốt là bong bóng, hát trúng thì nổ thành hạt sáng.
 * Chỉ đọc trạng thái SolfegeGame để vẽ; mọi luật nằm ở music-engine.
 */
import { INTRO_MS, solfegeName, type SolfegeGame, type SolfegeNote } from "@hocnhac/music-engine";

export type Level = 1 | 2 | 3;
export type SceneStyle = "karaoke" | "note" | "bird" | "bubble";
export const SCENE_STYLES: { key: SceneStyle; icon: string; label: string }[] = [
  { key: "karaoke", icon: "🎤", label: "Karaoke" },
  { key: "note", icon: "🎵", label: "Nốt nhạc" },
  { key: "bird", icon: "🐦", label: "Chim hót" },
  { key: "bubble", icon: "🫧", label: "Bong bóng" },
];

/** Giọng đang hát (cao độ đã quy về quãng tám gần nốt cần hát). */
export interface Voice {
  midi: number | null;
  cents: number | null;
}

interface Particle { text?: string; x: number; y: number; vx: number; vy: number; g: number; ttl: number; life: number; size: number; color: string; rot: number; vr: number }

export class SceneState {
  camera = 0;
  particles: Particle[] = [];
  /** Vị trí y mượt của nhân vật / vệt giọng. */
  charY: number | null = null;
  tilt = 0;
  /** Nhân vật đứng chờ ngay trước nốt cần hát, chạm vào nốt khi hát đúng. */
  dx = 0;
  trail: { at: number; y: number }[] = [];
  /** Tầm cao độ đang hiển thị (trượt mượt theo đoạn đang hát, để nốt không bị ép dẹt khi bài có quãng rộng). */
  range: { lo: number; hi: number } | null = null;
  private seenHits = new Set<number>();
  reset() {
    this.camera = 0;
    this.particles = [];
    this.seenHits.clear();
    this.charY = null;
    this.tilt = 0;
    this.trail = [];
    this.range = null;
  }
  /** Cập nhật tầm cao độ theo các nốt quanh nốt đang hát (khoảng 8 nốt trước, 14 nốt sau), tối thiểu một quãng tám. */
  updateRange(game: SolfegeGame, dt: number, calm: boolean) {
    const i = game.currentIndexAt();
    const near = game.notes.slice(Math.max(0, i - 8), i + 15).filter((n) => n.midi != null).map((n) => n.midi! + game.transpose);
    if (!near.length) return;
    let lo = Math.min(...near) - 2, hi = Math.max(...near) + 2;
    if (hi - lo < 13) {
      const mid = (lo + hi) / 2;
      lo = mid - 6.5;
      hi = mid + 6.5;
    }
    if (!this.range || calm) this.range = { lo, hi };
    else {
      const k = Math.min(1, dt / 600);
      this.range = { lo: lerp(this.range.lo, lo, k), hi: lerp(this.range.hi, hi, k) };
    }
  }
  /** Hạt sáng khi một nốt vừa được nhận. */
  sync(game: SolfegeGame, geo: Geometry, style: SceneStyle) {
    for (const i of game.hits) {
      if (this.seenHits.has(i)) continue;
      this.seenHits.add(i);
      const n = game.notes[i];
      if (!n || n.rest) continue;
      const x = geo.x(n.t) - this.camera + (style === "karaoke" ? Math.min(40, (n.d * geo.stride) / 2) : 0), y = geo.noteY(n);
      if (style === "bubble") {
        // Bong bóng nổ: vòng giọt nước và lấp lánh.
        for (let k = 0; k < 26; k++) {
          const a = (Math.PI * 2 * k) / 26, sp = 2 + Math.random() * 4;
          this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.05, ttl: 1, life: 700 + Math.random() * 400, size: 2 + Math.random() * 3.5, color: k % 3 ? "#ffffff" : "#ffe27a", rot: 0, vr: 0 });
        }
        this.particles.push({ text: "✦", x, y, vx: 0, vy: 0, g: 0, ttl: 1, life: 380, size: 46, color: "#fff7c2", rot: 0, vr: 0.05 });
      } else {
        const glyphs = style === "bird" ? ["♪", "♫", "♪", "♬"] : ["♪", "♫", "♬", "♩", "✦", "✧"];
        const colors = style === "karaoke" ? ["#ffd166", "#7af0c8", "#9bb8ff", "#ff9ecf"] : ["#f5ac29", "#f37989", "#41bad6", "#8f79d9", "#48bd83"];
        for (let k = 0; k < 16; k++) {
          const a = (Math.PI * 2 * k) / 16 + (Math.random() - 0.5) * 0.3, sp = 2.2 + Math.random() * 3.4;
          this.particles.push({ text: glyphs[k % glyphs.length], x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, g: 0.09, ttl: 1, life: 1000, size: 10 + Math.random() * 9, color: colors[k % colors.length], rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.2 });
        }
      }
      this.particles.push({ text: solfegeName(game.expected(i)), x, y: y - 28, vx: 0.2, vy: -0.9, g: 0, ttl: 1, life: 900, size: 16, color: style === "karaoke" || style === "bubble" ? "#ffffff" : "#0f66c7", rot: 0, vr: 0 });
    }
    if (!game.hits.size) this.seenHits.clear();
  }
}

export interface Geometry {
  w: number;
  h: number;
  stride: number;
  x0: number;
  lo: number;
  hi: number;
  x: (t: number) => number;
  /** y của một cao độ (đã chuyển giọng). */
  pitchY: (midi: number) => number;
  /** y của nốt (dấu lặng lấy theo nốt trước). */
  noteY: (n: SolfegeNote) => number;
}

export function geometry(game: SolfegeGame, w: number, h: number, level: Level, style: SceneStyle = "karaoke", range?: { lo: number; hi: number } | null): Geometry {
  const base = level === 1 ? 98 : level === 2 ? 132 : 154;
  const stride = base * Math.max(0.68, Math.min(1, w / 900)) * (style === "karaoke" ? 1.15 : 1);
  const x0 = Math.min(238, w * 0.3);
  const pitched = game.notes.filter((n) => n.midi != null).map((n) => n.midi! + game.transpose);
  const lo = range?.lo ?? (pitched.length ? Math.min(...pitched) : 60) - 2, hi = range?.hi ?? (pitched.length ? Math.max(...pitched) : 72) + 2;
  const span = Math.max(10, hi - lo);
  const top = h * 0.14, bottom = h * (style === "bubble" ? 0.8 : 0.78);
  const pitchY = (m: number) => Math.max(h * 0.06, Math.min(h * 0.94, bottom - ((m - lo) / span) * (bottom - top)));
  let last = (top + bottom) / 2;
  const cache = new Map<SolfegeNote, number>();
  for (const n of game.notes) {
    if (n.midi != null) last = pitchY(n.midi + game.transpose);
    cache.set(n, last);
  }
  return { w, h, stride, x0, lo, hi, x: (t) => x0 + t * stride, pitchY, noteY: (n) => cache.get(n) ?? (top + bottom) / 2 };
}

const ease = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function paintScene(g: CanvasRenderingContext2D, game: SolfegeGame, scene: SceneState, geo: Geometry, now: number, dt: number, calm: boolean, style: SceneStyle, voice: Voice) {
  const { w, h } = geo;
  const notes = game.notes;
  const index = game.currentIndexAt();
  const live = game.phase === "done" && game.playing && !game.finished;

  // Vị trí đang luyện trong thế giới (giống luật của trò chơi: bay giữa hai nốt, hoặc chạy theo nhịp).
  let worldX = geo.x(0);
  let pathY = notes.length ? geo.noteY(notes[0]) : h / 2;
  let flying = false;
  if (game.flight) {
    const f = game.flight, p = ease((now - f.start) / f.duration);
    const a = notes[f.from], b = notes[f.to];
    worldX = lerp(geo.x(a.t), b ? geo.x(b.t) : geo.x(game.endTime), p);
    pathY = lerp(geo.noteY(a), b ? geo.noteY(b) : geo.noteY(a), p);
    flying = true;
  } else if (game.readingMode === "free" || game.q < 0) {
    const n = notes[Math.min(game.freeIndex, notes.length - 1)];
    worldX = game.finished ? geo.x(game.endTime) : geo.x(n?.t ?? 0);
    if (n) pathY = geo.noteY(n);
  } else {
    worldX = geo.x(Math.min(Math.max(0, game.q), game.endTime));
    if (notes[index]) pathY = geo.noteY(notes[index]);
  }
  const anchor = style === "karaoke" ? 0.3 : style === "bubble" ? 0.3 : 0.38;
  const desired = Math.max(0, worldX - w * anchor);
  scene.camera = lerp(scene.camera, desired, calm ? 1 : Math.min(1, dt / 260));
  const cam = scene.camera;
  scene.sync(game, geo, style);

  background(g, geo, style, cam, now, calm);
  if (!notes.length) return;
  if (style === "karaoke" || style === "bubble") pitchGrid(g, geo, game, style);

  // Nhân vật / vệt giọng: theo giọng khi đang hát, không thì chờ ngay dưới nốt cần hát.
  const sx = worldX - cam;
  const singing = voice.midi != null && live;
  const ok = singing && voice.cents != null && Math.abs(voice.cents) <= 85;
  let wantY = singing ? geo.pitchY(voice.midi!) : pathY + (style === "bird" ? -2 : 0);
  if (game.hitJump) wantY = geo.noteY(notes[game.hitJump.index]) + (style === "bird" ? -2 : 0);
  wantY = Math.max(14, Math.min(h - 14, wantY));
  scene.charY = scene.charY == null || calm ? wantY : lerp(scene.charY, wantY, Math.min(1, dt / (singing ? 90 : 220)));
  const cy = scene.charY;
  const wantDx = style === "note" || style === "bird" ? (game.hitJump ? 0 : -38) : 0;
  scene.dx = calm ? wantDx : lerp(scene.dx, wantDx, Math.min(1, dt / 140));
  const wantTilt = singing && !ok && voice.cents != null ? Math.max(-0.45, Math.min(0.45, -voice.cents / 400)) : 0;
  scene.tilt = lerp(scene.tilt, wantTilt, Math.min(1, dt / 160));

  // Mục tiêu (nốt).
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const x = geo.x(n.t) - cam;
    const len = n.d * geo.stride;
    if (x + len < -60 || x > w + 60) continue;
    const y = geo.noteY(n);
    const cur = i === index && live && !game.hits.has(i);
    const hit = game.hits.has(i), bad = game.bad.has(i) && !hit;
    if (n.rest) {
      if (style === "karaoke") {
        g.fillStyle = "rgba(255,255,255,.18)";
        g.font = "600 11px system-ui, sans-serif";
        g.textAlign = "center";
        g.fillText("nghỉ", x + Math.min(len, 60) / 2, h - 12);
      }
      continue;
    }
    const name = solfegeName(n.midi! + game.transpose);
    if (style === "karaoke") karaokeBar(g, x, y, Math.max(26, len - 6), name, cur, hit, bad, cur && ok, now, calm, w);
    else if (style === "note") notePad(g, x, y, name, cur, hit, bad, now, calm, w);
    else if (style === "bird") branch(g, x, y, name, cur, hit, bad, w);
    else bubble(g, x, y, name, cur, hit, bad, now, calm, i, w);
  }

  // Giọng hát / nhân vật.
  let alpha = 1, figX = sx + scene.dx;
  if (game.phase === "launch") {
    const p = ease(game.introMs / INTRO_MS);
    figX = lerp(-40, sx, p);
    alpha = Math.min(1, 0.2 + p);
  }
  g.globalAlpha = alpha;
  if (style === "karaoke") {
    // Đường dọc chỉ vị trí đang hát + vệt giọng.
    g.strokeStyle = "rgba(255,255,255,.35)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(figX, 8);
    g.lineTo(figX, h - 8);
    g.stroke();
    if (singing && !calm) scene.trail.push({ at: now, y: cy });
    scene.trail = scene.trail.filter((p) => now - p.at < 2200);
    voiceTrail(g, scene.trail, figX, now, ok);
    if (singing) {
      g.save();
      g.shadowColor = ok ? "#7af0c8" : "#ffd166";
      g.shadowBlur = calm ? 0 : 18;
      g.fillStyle = ok ? "#7af0c8" : "#ffd166";
      g.beginPath();
      g.arc(figX, cy, 8, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  } else if (style === "note") {
    const bounce = game.hitJump ? Math.sin(Math.PI * ease((now - game.hitJump.start) / game.hitJump.duration)) : ok ? Math.abs(Math.sin(now / 130)) * 0.5 : 0;
    const bob = calm || singing ? 0 : Math.sin(now / 420) * 3;
    noteBuddy(g, figX, cy + bob - bounce * 18, ok || !!game.hitJump || (game.finished && game.hits.size > 0), singing && !ok, scene.tilt, bounce, voice.cents, now, calm, flying);
  } else if (style === "bird") {
    const perched = !singing && !flying && !game.hitJump;
    bird(g, figX, cy, perched, ok || !!game.hitJump, scene.tilt, now, calm);
    if (game.hitJump && !calm && Math.random() < dt / 90) {
      scene.particles.push({ text: Math.random() < 0.5 ? "♪" : "♫", x: figX + 16, y: cy - 16, vx: 1 + Math.random(), vy: -1.2 - Math.random(), g: -0.01, ttl: 1, life: 900, size: 14, color: "#ff8a3d", rot: 0, vr: 0.02 });
    }
  } else if (style === "bubble" && singing) {
    // Tia sáng theo giọng, chiếu tới bong bóng.
    const n = notes[index];
    const tx = n ? geo.x(n.t) - cam : figX + 80;
    const grad = g.createLinearGradient(0, 0, tx, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(1, ok ? "rgba(255,233,140,.95)" : "rgba(255,255,255,.7)");
    g.strokeStyle = grad;
    g.lineWidth = ok ? 6 : 3;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, cy);
    g.lineTo(tx - 18, cy);
    g.stroke();
    g.fillStyle = ok ? "#ffe98c" : "#ffffff";
    g.beginPath();
    g.arc(tx - 18, cy, ok ? 6 : 4, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // Hạt sáng.
  scene.particles = scene.particles.filter((p) => p.ttl > 0);
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const p of scene.particles) {
    p.ttl -= dt / p.life;
    p.x += p.vx * (dt / 16);
    p.y += p.vy * (dt / 16);
    p.vy += p.g * (dt / 16);
    p.rot += p.vr * (dt / 16);
    if (calm) continue;
    g.save();
    g.globalAlpha = Math.max(0, p.ttl);
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.fillStyle = p.color;
    if (p.text) {
      g.font = `800 ${p.size}px system-ui, sans-serif`;
      g.fillText(p.text, 0, 0);
    } else {
      g.beginPath();
      g.arc(0, 0, p.size, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Đếm vào (đọc theo tiết tấu).
  if (game.playing && game.readingMode === "rhythm" && game.phase === "count") {
    const beats = Math.max(1, Math.round(game.measureQ));
    const b = Math.floor(((game.q + game.countInQ) % beats + beats) % beats) + 1;
    g.fillStyle = "rgba(15,30,52,.72)";
    roundRect(g, w / 2 - 78, h * 0.3, 156, 64, 14);
    g.fill();
    g.fillStyle = "#fff";
    g.font = "600 13px system-ui, sans-serif";
    g.fillText("Chuẩn bị", w / 2, h * 0.3 + 18);
    g.font = "800 26px system-ui, sans-serif";
    g.fillText(`${b} / ${beats}`, w / 2, h * 0.3 + 44);
  }
  g.textAlign = "start";
  g.textBaseline = "alphabetic";
}

/* ---------- Nền ---------- */

function background(g: CanvasRenderingContext2D, geo: Geometry, style: SceneStyle, cam: number, now: number, calm: boolean) {
  const { w, h } = geo;
  const grad = g.createLinearGradient(0, 0, 0, h);
  if (style === "karaoke") {
    grad.addColorStop(0, "#1b2350");
    grad.addColorStop(1, "#3a2a68");
  } else if (style === "bubble") {
    grad.addColorStop(0, "#b8ecff");
    grad.addColorStop(0.55, "#62bfe6");
    grad.addColorStop(1, "#2f86c2");
  } else if (style === "bird") {
    grad.addColorStop(0, "#ffe7c7");
    grad.addColorStop(0.5, "#ffd9e2");
    grad.addColorStop(1, "#cfe7ff");
  } else {
    grad.addColorStop(0, "#e3f1ff");
    grad.addColorStop(1, "#f6fbff");
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  if (style === "karaoke") {
    // Đèn sân khấu mờ.
    for (let i = 0; i < 3; i++) {
      const x = ((i * 0.37 + 0.15) * w - cam * 0.05) % w;
      const r = g.createRadialGradient(x, 0, 0, x, 0, h * 0.9);
      r.addColorStop(0, "rgba(160,130,255,.18)");
      r.addColorStop(1, "rgba(160,130,255,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, w, h);
    }
  } else if (style === "bubble") {
    // Tia nắng dưới nước và bọt nhỏ trôi lên.
    g.fillStyle = "rgba(255,255,255,.12)";
    for (let i = 0; i < 4; i++) {
      const x = ((i * 260 - cam * 0.15) % (w + 260) + w + 260) % (w + 260) - 130;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 70, 0);
      g.lineTo(x + 170, h);
      g.lineTo(x + 40, h);
      g.closePath();
      g.fill();
    }
    g.fillStyle = "rgba(255,255,255,.35)";
    for (let i = 0; i < 18; i++) {
      const x = ((i * 97 - cam * 0.3) % w + w) % w;
      const y = h - (((calm ? 0 : now / 30) + i * 53) % (h + 20));
      g.beginPath();
      g.arc(x, y, 1.5 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
  } else if (style === "bird") {
    g.fillStyle = "rgba(255,196,120,.6)";
    g.beginPath();
    g.arc(w - 80, h * 0.2, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 280 - cam * 0.2) % (w + 300) + w + 300) % (w + 300) - 150;
      cloud(g, cx, 34 + ((i * 41) % 60), 0.7 + (i % 3) * 0.2);
    }
    hills(g, w, h, cam * 0.3, h * 0.9, 34, "rgba(150,190,150,.55)", 0.005);
  } else {
    // Khuông nhạc mờ làm nền cho nốt nhạc có mắt.
    g.strokeStyle = "rgba(90,130,170,.14)";
    g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = h * 0.22 + i * h * 0.13;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.fillStyle = "rgba(255,255,255,.9)";
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 300 - cam * 0.2) % (w + 300) + w + 300) % (w + 300) - 150;
      cloud(g, cx, 30 + ((i * 37) % 50), 0.6 + (i % 3) * 0.2);
    }
  }
}

/** Đường kẻ ngang theo các nốt tự nhiên trong tầm bài, có tên ở mép trái. */
function pitchGrid(g: CanvasRenderingContext2D, geo: Geometry, game: SolfegeGame, style: SceneStyle) {
  const naturals = new Set([0, 2, 4, 5, 7, 9, 11]);
  g.font = "600 10px system-ui, sans-serif";
  g.textBaseline = "middle";
  g.textAlign = "left";
  let lastLabel = Infinity;
  for (let m = Math.ceil(geo.lo); m <= geo.hi; m++) {
    if (!naturals.has(((m % 12) + 12) % 12)) continue;
    const y = geo.pitchY(m);
    const tonic = ((m % 12) + 12) % 12 === 0;
    g.strokeStyle = style === "karaoke" ? `rgba(255,255,255,${tonic ? 0.16 : 0.07})` : `rgba(255,255,255,${tonic ? 0.35 : 0.18})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(30, y);
    g.lineTo(geo.w, y);
    g.stroke();
    if (Math.abs(lastLabel - y) >= 12) {
      lastLabel = y;
      g.fillStyle = style === "karaoke" ? "rgba(255,255,255,.45)" : "rgba(255,255,255,.8)";
      g.fillText(solfegeName(m), 4, y);
    }
  }
  void game;
}

/* ---------- Mục tiêu ---------- */

function karaokeBar(g: CanvasRenderingContext2D, x: number, y: number, len: number, name: string, cur: boolean, hit: boolean, bad: boolean, matching: boolean, now: number, calm: boolean, w: number) {
  const hgt = w < 520 ? 16 : 20;
  g.save();
  if ((cur || hit) && !calm) {
    g.shadowColor = hit ? "#7af0c8" : "#ffd166";
    g.shadowBlur = cur ? 14 + Math.sin(now / 160) * 4 : 10;
  }
  const grad = g.createLinearGradient(x, 0, x + len, 0);
  if (hit) {
    grad.addColorStop(0, "#43d6a5");
    grad.addColorStop(1, "#7af0c8");
  } else if (bad) {
    grad.addColorStop(0, "#ff7a6b");
    grad.addColorStop(1, "#ffa094");
  } else if (cur) {
    grad.addColorStop(0, matching ? "#9af5d6" : "#ffc94d");
    grad.addColorStop(1, matching ? "#c8fff0" : "#ffe08a");
  } else {
    grad.addColorStop(0, "rgba(255,255,255,.28)");
    grad.addColorStop(1, "rgba(255,255,255,.18)");
  }
  g.fillStyle = grad;
  roundRect(g, x, y - hgt / 2, len, hgt, hgt / 2);
  g.fill();
  g.restore();
  g.fillStyle = hit || cur ? "#1b2350" : bad ? "#5c1a12" : "rgba(255,255,255,.9)";
  g.font = `${cur ? 800 : 650} ${w < 520 ? 10 : 11}px system-ui, sans-serif`;
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText(name, x + 8, y + 0.5);
}

function notePad(g: CanvasRenderingContext2D, x: number, y: number, name: string, cur: boolean, hit: boolean, bad: boolean, now: number, calm: boolean, w: number) {
  const r = w < 520 ? 12 : 14;
  g.save();
  if (cur && !calm) {
    g.shadowColor = "rgba(255,180,40,.85)";
    g.shadowBlur = 16 + Math.sin(now / 170) * 5;
  }
  star(g, x, y, r + 4, r * 0.55);
  g.fillStyle = hit ? "#b8f0d6" : bad ? "#ffd2c9" : cur ? "#ffd766" : "#ffffff";
  g.fill();
  g.lineWidth = cur ? 2.5 : 1.5;
  g.strokeStyle = hit ? "#2e9c77" : bad ? "#d26c57" : cur ? "#e39a10" : "#a9c3d2";
  g.stroke();
  g.restore();
  g.fillStyle = "#24424e";
  g.font = `700 ${w < 520 ? 10 : 11}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "top";
  g.fillText(name, x, y + r + 8);
}

function branch(g: CanvasRenderingContext2D, x: number, y: number, name: string, cur: boolean, hit: boolean, bad: boolean, w: number) {
  const len = w < 520 ? 46 : 58;
  g.strokeStyle = "#8a5a3c";
  g.lineCap = "round";
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(x - len / 2, y + 4);
  g.quadraticCurveTo(x, y + 9, x + len / 2, y + 2);
  g.stroke();
  g.fillStyle = hit ? "#4fc28e" : bad ? "#e98f7a" : cur ? "#7dd36b" : "#93c987";
  for (const [dx, dy, a] of [[-len / 2 + 4, -2, -0.6], [len / 2 - 6, -4, 0.5], [6, 10, 2.6]] as [number, number, number][]) {
    g.save();
    g.translate(x + dx, y + dy);
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // Thẻ tên nốt treo dưới cành.
  const tw = 34, th = 18;
  g.fillStyle = cur ? "#ffcf4a" : hit ? "#d4f5e4" : "#fffaf0";
  roundRect(g, x - tw / 2, y + 16, tw, th, 6);
  g.fill();
  g.strokeStyle = cur ? "#d68a00" : "rgba(120,90,60,.4)";
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = "#5a3a22";
  g.font = `${cur ? 800 : 650} 11px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name, x, y + 16 + th / 2 + 0.5);
}

function bubble(g: CanvasRenderingContext2D, x: number, y0: number, name: string, cur: boolean, hit: boolean, bad: boolean, now: number, calm: boolean, i: number, w: number) {
  if (hit) return; // đã nổ
  const y = y0 + (calm ? 0 : Math.sin(now / 600 + i) * 4);
  const r = (w < 520 ? 16 : 19) * (cur ? 1.25 + (calm ? 0 : Math.sin(now / 200) * 0.04) : 1);
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grad.addColorStop(0, "rgba(255,255,255,.95)");
  grad.addColorStop(0.35, bad ? "rgba(255,190,180,.55)" : cur ? "rgba(255,240,170,.55)" : "rgba(200,240,255,.35)");
  grad.addColorStop(1, bad ? "rgba(255,120,100,.5)" : cur ? "rgba(255,200,60,.6)" : "rgba(120,200,255,.35)");
  g.save();
  if (cur && !calm) {
    g.shadowColor = "rgba(255,230,120,.9)";
    g.shadowBlur = 18;
  }
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.strokeStyle = cur ? "rgba(255,220,90,.95)" : "rgba(255,255,255,.75)";
  g.lineWidth = cur ? 2.5 : 1.4;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = cur ? "#5a3b00" : "#0f4a6b";
  g.font = `${cur ? 800 : 700} ${w < 520 ? 10 : 11}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name, x, y + 1);
}

/* ---------- Nhân vật ---------- */

function voiceTrail(g: CanvasRenderingContext2D, trail: { at: number; y: number }[], x: number, now: number, ok: boolean) {
  if (trail.length < 2) return;
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    if (b.at - a.at > 140) continue; // ngắt khi ngừng hát
    const age = (now - b.at) / 2200;
    g.strokeStyle = ok ? `rgba(122,240,200,${0.9 - age * 0.9})` : `rgba(255,209,102,${0.9 - age * 0.9})`;
    g.lineWidth = 5 - age * 3;
    g.beginPath();
    g.moveTo(x - (now - a.at) * 0.11, a.y);
    g.lineTo(x - (now - b.at) * 0.11, b.y);
    g.stroke();
  }
  g.restore();
}

function noteBuddy(g: CanvasRenderingContext2D, x: number, y: number, happy: boolean, unsure: boolean, tilt: number, bounce: number, cents: number | null, now: number, calm: boolean, flying: boolean) {
  const r = 17;
  g.save();
  g.translate(x, y);
  g.rotate(tilt + (flying && !calm ? Math.sin(now / 90) * 0.06 : 0));
  // Nhún: dẹt khi chạm, dài khi bật lên.
  const sq = 1 + bounce * 0.12;
  g.scale(1 / sq, sq);
  if (happy && !calm) {
    g.shadowColor = "rgba(255,200,60,.9)";
    g.shadowBlur = 22;
  }
  // Thân nốt móc đơn: đầu nốt + đuôi + cờ.
  g.fillStyle = happy ? "#ffb627" : "#4e7cf6";
  g.beginPath();
  g.ellipse(0, 0, r * 1.15, r * 0.92, -0.35, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = happy ? "#e08f00" : "#3557c4";
  g.lineWidth = 4;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(r * 1.0, -r * 0.3);
  g.lineTo(r * 1.0, -r * 2.6);
  g.quadraticCurveTo(r * 1.9, -r * 2.0, r * 1.75, -r * 1.2);
  g.stroke();
  // Mắt nhìn về phía cần chỉnh (cao lên hay thấp xuống).
  const look = unsure && cents != null ? Math.max(-2.5, Math.min(2.5, -cents / 60)) : 0;
  for (const ex of [-6, 6]) {
    g.fillStyle = "#fff";
    g.beginPath();
    g.ellipse(ex - 2, -3, 5, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#1b2433";
    g.beginPath();
    g.arc(ex - 1.5, -3 - look, 2.6, 0, Math.PI * 2);
    g.fill();
  }
  // Miệng.
  g.strokeStyle = "#1b2433";
  g.lineWidth = 2;
  g.beginPath();
  if (happy) g.arc(-2, 4, 5.5, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (unsure) {
    g.moveTo(-6, 8);
    g.quadraticCurveTo(-2, 5, 3, 8);
  } else g.arc(-2, 5, 3.5, 0.2 * Math.PI, 0.8 * Math.PI);
  g.stroke();
  if (happy) {
    g.fillStyle = "rgba(255,120,120,.45)";
    g.beginPath();
    g.arc(-12, 3, 3, 0, Math.PI * 2);
    g.arc(8, 3, 3, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function bird(g: CanvasRenderingContext2D, x: number, y: number, perched: boolean, happy: boolean, tilt: number, now: number, calm: boolean) {
  const flap = perched || calm ? 0.15 : Math.sin(now / 70);
  g.save();
  g.translate(x, y - (perched ? 12 : 0));
  g.rotate(tilt * 0.8);
  // Đuôi.
  g.fillStyle = "#e0662c";
  g.beginPath();
  g.moveTo(-14, 2);
  g.lineTo(-28, -6);
  g.lineTo(-26, 8);
  g.closePath();
  g.fill();
  // Thân.
  g.fillStyle = happy ? "#ff9d3b" : "#ff8a3d";
  g.beginPath();
  g.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffe0b8";
  g.beginPath();
  g.ellipse(4, 5, 10, 7, 0, 0, Math.PI * 2);
  g.fill();
  // Cánh vỗ.
  g.fillStyle = "#d9572a";
  g.beginPath();
  g.moveTo(-6, -2);
  g.quadraticCurveTo(-2, -2 - 18 * flap, 10, -4);
  g.quadraticCurveTo(2, 4, -6, -2);
  g.fill();
  // Mắt và mỏ (há khi hót).
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(8, -5, 4.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#1b2433";
  g.beginPath();
  g.arc(9, -5, 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f5c518";
  g.beginPath();
  g.moveTo(15, -3);
  g.lineTo(24, happy ? -6 : -1);
  g.lineTo(15, 0);
  g.closePath();
  g.fill();
  if (happy) {
    g.beginPath();
    g.moveTo(15, 1);
    g.lineTo(22, 4);
    g.lineTo(15, 3);
    g.closePath();
    g.fill();
  }
  if (perched) {
    g.strokeStyle = "#8a5a3c";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-2, 12);
    g.lineTo(-3, 17);
    g.moveTo(5, 12);
    g.lineTo(5, 17);
    g.stroke();
  }
  g.restore();
}

/* ---------- Tiện ích vẽ ---------- */

function star(g: CanvasRenderingContext2D, x: number, y: number, R: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r : R;
    if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

function cloud(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.beginPath();
  g.arc(x, y, 16 * s, 0, Math.PI * 2);
  g.arc(x + 20 * s, y - 8 * s, 20 * s, 0, Math.PI * 2);
  g.arc(x + 44 * s, y, 15 * s, 0, Math.PI * 2);
  g.rect(x, y, 44 * s, 14 * s);
  g.fill();
}

function hills(g: CanvasRenderingContext2D, w: number, h: number, offset: number, base: number, amp: number, color: string, freq: number) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w + 10; x += 10) {
    const t = (x + offset) * freq;
    g.lineTo(x, base - Math.sin(t) * amp * 0.6 - Math.sin(t * 2.3 + 1) * amp * 0.25);
  }
  g.lineTo(w, h);
  g.closePath();
  g.fill();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h / 2, w / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}
