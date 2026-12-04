/**
 * Cảnh trò chơi Xướng âm: trời, đồi, con đường, bóng nốt theo cao độ và nhân vật người que.
 * Chỉ đọc trạng thái SolfegeGame để vẽ; mọi luật nằm ở music-engine.
 */
import { INTRO_MS, solfegeName, type SolfegeGame, type SolfegeNote } from "@hocnhac/music-engine";

export type Level = 1 | 2 | 3;

interface Particle { text: string; x: number; y: number; vx: number; vy: number; g: number; ttl: number; life: number; size: number; color: string; rot: number; vr: number }

export class SceneState {
  camera = 0;
  particles: Particle[] = [];
  private seenHits = new Set<number>();
  private seenBad = new Set<number>();
  reset() {
    this.camera = 0;
    this.particles = [];
    this.seenHits.clear();
    this.seenBad.clear();
  }
  /** Bắn pháo hoa nốt nhạc khi nốt mới được nhận; lắc nhẹ khi sai. */
  sync(game: SolfegeGame, geo: Geometry) {
    for (const i of game.hits) {
      if (this.seenHits.has(i)) continue;
      this.seenHits.add(i);
      const n = game.notes[i];
      if (!n || n.rest) continue;
      const x = geo.x(n.t) - this.camera, y = geo.orbY(n);
      const glyphs = ["♪", "♫", "♬", "♩", "✦", "✧"];
      const colors = ["#f5ac29", "#f37989", "#41bad6", "#8f79d9", "#48bd83"];
      for (let k = 0; k < 18; k++) {
        const a = (Math.PI * 2 * k) / 18 + (Math.random() - 0.5) * 0.3, sp = 2.4 + Math.random() * 3.6;
        this.particles.push({ text: glyphs[k % glyphs.length], x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, g: 0.09, ttl: 1, life: 1050, size: 10 + Math.random() * 9, color: colors[k % colors.length], rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.2 });
      }
      this.particles.push({ text: solfegeName(game.expected(i)), x, y: y - 26, vx: 0.2, vy: -0.9, g: 0, ttl: 1, life: 900, size: 15, color: "#0f66c7", rot: 0, vr: 0 });
    }
    for (const i of game.bad) this.seenBad.add(i);
    if (!game.hits.size) this.seenHits.clear();
  }
}

export interface Geometry {
  w: number;
  h: number;
  stride: number;
  x0: number;
  x: (t: number) => number;
  orbY: (n: SolfegeNote) => number;
  roadY: (t: number) => number;
}

export function geometry(game: SolfegeGame, w: number, h: number, level: Level): Geometry {
  const base = level === 1 ? 98 : level === 2 ? 132 : 154;
  const stride = base * Math.max(0.68, Math.min(1, w / 900));
  const x0 = Math.min(238, w * 0.3);
  const pitched = game.notes.filter((n) => n.midi != null).map((n) => n.midi! + game.transpose);
  const lo = Math.min(48, ...pitched), hi = Math.max(76, ...pitched);
  const span = Math.max(12, hi - lo);
  // Bóng nốt luôn nằm trên đầu nhân vật (nhân vật cao ~95 px đứng trên đường ở 80% chiều cao).
  const bottom = Math.min(h * 0.56, h * 0.8 - 118), top = Math.min(h * 0.12, bottom - 50);
  let last = (top + bottom) / 2;
  const cache = new Map<SolfegeNote, number>();
  for (const n of game.notes) {
    if (n.midi != null) last = bottom - ((n.midi + game.transpose - lo) / span) * (bottom - top);
    cache.set(n, last);
  }
  return {
    w, h, stride, x0,
    x: (t) => x0 + t * stride,
    orbY: (n) => cache.get(n) ?? (top + bottom) / 2,
    // Con đường lượn nhẹ ở dưới.
    roadY: (t) => h * 0.8 + Math.sin(t * 1.3) * h * 0.025 + Math.sin(t * 0.37 + 1) * h * 0.02,
  };
}

const ease = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function paintScene(g: CanvasRenderingContext2D, game: SolfegeGame, scene: SceneState, geo: Geometry, now: number, dt: number, calm: boolean) {
  const { w, h } = geo;
  const notes = game.notes;
  const index = game.currentIndexAt();
  const focus = notes[index];

  // Vị trí nhân vật trong thế giới.
  let worldX = geo.x(0);
  let lift = 0;
  let pose: "idle" | "walk" | "jump" | "fall" | "celebrate" = game.playing ? "walk" : "idle";
  if (game.flight) {
    const f = game.flight, p = Math.max(0, Math.min(1, (now - f.start) / f.duration));
    const a = notes[f.from], b = notes[f.to];
    worldX = lerp(geo.x(a.t), b ? geo.x(b.t) : geo.x(game.endTime), ease(p));
    const leap = Math.abs((a.midi ?? 60) - (b?.midi ?? a.midi ?? 60));
    lift = (leap >= 5 ? 44 + Math.min(24, leap * 2) : 14) * Math.sin(Math.PI * p);
    pose = leap >= 3 ? "jump" : "walk";
  } else if (game.readingMode === "free" || game.q < 0) {
    worldX = geo.x(notes[Math.min(game.freeIndex, notes.length - 1)]?.t ?? 0);
    if (game.finished) worldX = geo.x(game.endTime);
  } else {
    worldX = geo.x(Math.min(Math.max(0, game.q), game.endTime));
  }
  if (game.hitJump) {
    const hj = game.hitJump, p = Math.max(0, Math.min(1, (now - hj.start) / hj.duration));
    const n = notes[hj.index];
    const reach = Math.max(18, geo.roadY(n.t) - geo.orbY(n) - 70);
    lift = reach * Math.sin(Math.PI * p);
    pose = "jump";
  }
  if (now < game.fallUntil) pose = "fall";
  if (game.finished && game.hits.size > 0) pose = "celebrate";

  // Camera theo nhân vật (nhân vật ở khoảng 42% bề ngang).
  const desired = Math.max(0, worldX - w * 0.42);
  scene.camera = lerp(scene.camera, desired, calm ? 1 : Math.min(1, dt / 260));
  const cam = scene.camera;
  scene.sync(game, geo);

  // Trời.
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#d8eeff");
  sky.addColorStop(0.62, "#eef8ff");
  sky.addColorStop(1, "#eaf7ee");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,214,102,.55)";
  g.beginPath();
  g.arc(w - 70, 54, 26, 0, Math.PI * 2);
  g.fill();
  // Mây (trôi chậm theo camera).
  g.fillStyle = "rgba(255,255,255,.92)";
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 260 - cam * 0.2) % (w + 300) + w + 300) % (w + 300) - 150;
    const cy = 40 + ((i * 37) % 70);
    cloud(g, cx, cy, 0.8 + (i % 3) * 0.25);
  }
  // Đồi xa, đồi gần.
  hills(g, w, h, cam * 0.3, h * 0.66, 70, "#b9d4ec", 0.0042);
  hills(g, w, h, cam * 0.55, h * 0.74, 46, "#bfe3c9", 0.0065);
  g.fillStyle = "#cfeccf";
  g.fillRect(0, h * 0.86, w, h * 0.14);

  if (!notes.length) return;

  // Con đường: đoạn đã qua nét liền, đoạn trước mặt nét đứt.
  const t0 = Math.max(0, (cam - geo.x0) / geo.stride - 1), t1 = (cam + w - geo.x0) / geo.stride + 1;
  const tNow = (worldX - geo.x0) / geo.stride;
  g.lineWidth = 4;
  g.lineCap = "round";
  g.strokeStyle = "#1f3a45";
  for (const [from, to, dash] of [[t0, tNow, false], [tNow, t1, true]] as [number, number, boolean][]) {
    if (to <= from) continue;
    g.setLineDash(dash ? [10, 9] : []);
    g.beginPath();
    for (let t = from; t <= to + 0.01; t += 0.08) {
      const x = geo.x(t) - cam, y = geo.roadY(t);
      if (t === from) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.setLineDash([]);

  // Bóng nốt theo cao độ.
  const r = w < 520 ? 14 : 17;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const x = geo.x(n.t) - cam;
    if (x < -40 || x > w + 40) continue;
    const y = geo.orbY(n);
    const isCur = i === index && game.phase === "done" && !game.finished;
    if (n.rest) {
      g.fillStyle = "rgba(82,106,119,.35)";
      g.beginPath();
      g.arc(x, geo.roadY(n.t) - 12, 4, 0, Math.PI * 2);
      g.fill();
      continue;
    }
    const hit = game.hits.has(i), bad = game.bad.has(i) && !hit;
    if (isCur) {
      // Đường dọc nối bóng với đường đi.
      g.strokeStyle = "rgba(240,160,32,.55)";
      g.setLineDash([3, 5]);
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y + r);
      g.lineTo(x, geo.roadY(n.t) - 6);
      g.stroke();
      g.setLineDash([]);
    }
    const pulse = isCur && !calm ? 1 + Math.sin(now / 160) * 0.06 : 1;
    g.save();
    if (isCur && !calm) {
      g.shadowColor = "rgba(240,160,32,.8)";
      g.shadowBlur = 18;
    }
    g.fillStyle = hit ? "#dcf6e9" : bad ? "#ffe1dc" : isCur ? "#ffe8a8" : "#ffffff";
    g.strokeStyle = hit ? "#2e9c77" : bad ? "#d26c57" : isCur ? "#f0a020" : "#9fb9c4";
    g.lineWidth = isCur ? 3 : 1.5;
    g.beginPath();
    g.arc(x, y, r * pulse, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
    g.fillStyle = hit ? "#11553f" : bad ? "#8a3324" : "#23414b";
    g.font = `${isCur ? 800 : 650} ${w < 520 ? 10 : 11}px system-ui, sans-serif`;
    g.fillText(solfegeName(n.midi! + game.transpose), x, y + 0.5);
  }

  // Nhân vật.
  const sx = worldX - cam;
  const baseY = game.flight ? lerp(geo.roadY(notes[game.flight.from].t), geo.roadY(notes[game.flight.to]?.t ?? game.endTime), ease((now - game.flight.start) / game.flight.duration)) : geo.roadY(tNow);
  let alpha = 1;
  let figX = sx;
  if (game.phase === "launch") {
    // Khởi động: chạy vào từ mép trái.
    const p = ease(game.introMs / INTRO_MS);
    figX = lerp(-40, sx, p);
    alpha = Math.min(1, 0.2 + p);
  }
  const head = focus && !focus.rest ? solfegeName(focus.midi! + game.transpose) : "";
  g.globalAlpha = alpha;
  stickFigure(g, figX, baseY - lift, pose, now, head, calm);
  g.globalAlpha = 1;

  // Hạt pháo hoa.
  scene.particles = scene.particles.filter((p) => p.ttl > 0);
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
    g.font = `800 ${p.size}px system-ui, sans-serif`;
    g.fillText(p.text, 0, 0);
    g.restore();
  }

  // Đếm vào (đọc theo tiết tấu).
  if (game.playing && game.readingMode === "rhythm" && game.phase === "count") {
    const beatQ = 1;
    const beats = Math.max(1, Math.round(game.measureQ / beatQ));
    const b = Math.floor((((game.q + game.countInQ) / beatQ) % beats + beats) % beats) + 1;
    g.fillStyle = "rgba(15,40,52,.72)";
    roundRect(g, w / 2 - 78, h * 0.28, 156, 64, 14);
    g.fill();
    g.fillStyle = "#fff";
    g.font = "600 13px system-ui, sans-serif";
    g.fillText("Chuẩn bị", w / 2, h * 0.28 + 18);
    g.font = "800 26px system-ui, sans-serif";
    g.fillText(`${b} / ${beats}`, w / 2, h * 0.28 + 44);
  }
  g.textAlign = "start";
  g.textBaseline = "alphabetic";
}

function stickFigure(g: CanvasRenderingContext2D, x: number, feetY: number, pose: string, now: number, head: string, calm: boolean) {
  const ph = calm ? 0 : now * 0.012;
  const hipY = feetY - 34, neckY = hipY - 30, headY = neckY - 16;
  g.save();
  if (pose === "fall") {
    g.translate(x, feetY);
    g.rotate(1.0);
    g.translate(-x, -feetY);
  }
  g.strokeStyle = "#173545";
  g.lineWidth = 4;
  g.lineCap = "round";
  g.lineJoin = "round";
  const swing = pose === "walk" ? Math.sin(ph) * 0.6 : pose === "idle" ? Math.sin(ph * 0.4) * 0.08 : 0;
  // Chân.
  const leg = (s: number) => {
    let kx = x + Math.sin(s) * 12, ky = hipY + 17, fx = x + Math.sin(s) * 20, fy = feetY;
    if (pose === "jump") {
      kx = x + s * 10;
      ky = hipY + 12;
      fx = x + s * 4;
      fy = hipY + 26;
    }
    if (pose === "celebrate") {
      fx = x + s * 12;
      kx = x + s * 8;
    }
    g.beginPath();
    g.moveTo(x, hipY);
    g.lineTo(kx, ky);
    g.lineTo(fx, fy);
    g.stroke();
  };
  if (pose === "jump" || pose === "celebrate") {
    leg(-1);
    leg(1);
  } else if (pose === "idle") {
    leg(0.32 + swing);
    leg(-0.32 - swing);
  } else {
    leg(swing);
    leg(-swing);
  }
  // Thân.
  g.beginPath();
  g.moveTo(x, hipY);
  g.lineTo(x, neckY);
  g.stroke();
  // Tay.
  const arm = (s: number) => {
    let hx = x + Math.sin(s) * 16, hy = neckY + 26;
    if (pose === "jump") {
      hx = x + (s > 0 ? 14 : -14);
      hy = neckY - 18;
    }
    if (pose === "celebrate") {
      hx = x + (s > 0 ? 18 : -18);
      hy = neckY - 22 + Math.sin(ph * 2 + s) * 4;
    }
    g.beginPath();
    g.moveTo(x, neckY + 4);
    g.lineTo((x + hx) / 2 + (pose === "walk" ? 0 : 0), (neckY + 4 + hy) / 2 + 3);
    g.lineTo(hx, hy);
    g.stroke();
  };
  if (pose === "jump" || pose === "celebrate") {
    arm(1);
    arm(-1);
  } else if (pose === "idle") {
    arm(0.45);
    arm(-0.45);
  } else {
    arm(-swing);
    arm(swing);
  }
  // Đầu mang tên nốt đang hát.
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(x, headY, 14, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  if (head) {
    g.fillStyle = "#0f66c7";
    g.font = "800 10px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(head, x, headY + 0.5);
  }
  g.restore();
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
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
