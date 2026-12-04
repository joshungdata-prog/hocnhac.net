/**
 * Dải bản nhạc của Xướng âm: các nốt của bè đang luyện trên một khuông, cuộn theo nốt cần hát.
 * Nốt đang cần hát sáng vàng, nốt đúng xanh, nốt sai đỏ. Chạm một nốt để trả lời như phím ảo.
 */
import { keySignaturePositions, midiToStep, solfegeName, staffPosition, typeFromTicks, type Clef, type Note, type SolfegeGame } from "@hocnhac/music-engine";
import { ACC, drawGlyph, FLAG_DOWN, FLAG_UP, glyphWidth, headCode, restCode, SCALE_PER_SPACE } from "@/components/player/notation";

export const STRIP_HEIGHT = 132;

export interface StripLayout {
  xs: number[];
  scroll: number;
}

const flagsOf = (type: string) => ({ eighth: 1, "16th": 2, "32nd": 3, "64th": 4 } as Record<string, number>)[type] ?? 0;

/** Vị trí x (chưa cuộn) của từng nốt: khoảng cách theo trường độ, có tối thiểu để không chồng. */
export function stripXs(game: SolfegeGame, w: number): number[] {
  const k = w < 520 ? 34 : 44;
  const xs: number[] = [];
  let x = 0;
  for (const n of game.notes) {
    xs.push(x);
    x += Math.max(w < 520 ? 30 : 36, Math.min(110, n.d * k));
  }
  return xs;
}

export function paintStrip(
  g: CanvasRenderingContext2D,
  game: SolfegeGame,
  byId: Map<number, Note>,
  clef: Clef,
  keyFifths: number,
  w: number,
  layout: StripLayout,
  dt: number,
  now: number,
  calm: boolean,
) {
  const h = STRIP_HEIGHT;
  const sp = w < 520 ? 8 : 9;
  const scale = sp * SCALE_PER_SPACE;
  const bottom = 78; // dòng kẻ dưới cùng
  const yOf = (pos: number) => bottom - (pos * sp) / 2;
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, w, h);

  // Khóa nhạc và hóa biểu (gutter cố định bên trái).
  const keyCount = Math.min(7, Math.abs(keyFifths));
  const gutter = 18 + sp * 3.2 + keyCount * sp * 1.05 + 8;
  const notes = game.notes;
  const xs = layout.xs;
  const index = game.currentIndexAt();
  const target = (xs[index] ?? 0) - (w - gutter) * 0.32;
  const want = Math.max(0, target);
  layout.scroll = calm ? want : layout.scroll + (want - layout.scroll) * Math.min(1, dt / 180);
  const off = gutter + 14 - layout.scroll;

  g.strokeStyle = "#9fb0b8";
  g.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const y = Math.round(yOf(i * 2)) + 0.5;
    g.beginPath();
    g.moveTo(8, y);
    g.lineTo(w - 8, y);
    g.stroke();
  }

  // Nốt.
  g.save();
  g.beginPath();
  g.rect(gutter, 0, w - gutter, h);
  g.clip();
  let lastMeasure = "";
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const x = xs[i] + off;
    if (n.measure !== lastMeasure) {
      if (i > 0 && x - 12 > gutter) {
        g.strokeStyle = "#7d9099";
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x - 12, yOf(8));
        g.lineTo(x - 12, yOf(0));
        g.stroke();
      }
      g.fillStyle = "#8aa0a9";
      g.font = "600 10px system-ui, sans-serif";
      g.fillText(n.measure, x - 9, yOf(8) - 16);
      lastMeasure = n.measure;
    }
    if (x < gutter - 30 || x > w + 30) continue;
    const src = byId.get(n.noteId);
    const type = src?.noteType || typeFromTicks(Math.round(n.d * 960));
    const hit = game.hits.has(i), bad = game.bad.has(i) && !hit;
    const cur = i === index && game.phase !== "idle" && !game.finished;
    const color = hit ? "#1f9a6f" : bad ? "#d14b37" : cur ? "#e08a00" : "#1d2f36";
    if (n.rest) {
      const code = restCode(type);
      g.fillStyle = hit ? "#9bbfb1" : "#6c7f87";
      drawGlyph(g, code, x - glyphWidth(code, scale) / 2, yOf(4), scale);
      continue;
    }
    const midi = n.midi! + game.transpose;
    // Khi chuyển giọng, vị trí viết lấy theo cao độ mới.
    const pos = src?.step != null && src.octave != null && game.transpose === 0
      ? staffPosition(src.step, src.octave, clef)
      : (() => {
        const s = midiToStep(midi);
        return staffPosition(s.step, s.octave, clef);
      })();
    const y = yOf(pos);
    const headW = glyphWidth("vb", scale);
    if (cur) {
      g.save();
      if (!calm) {
        g.shadowColor = "rgba(240,160,32,.9)";
        g.shadowBlur = 16 + Math.sin(now / 170) * 4;
      }
      g.fillStyle = "rgba(255,206,84,.35)";
      g.beginPath();
      g.arc(x, y, sp * 1.55, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // Dòng kẻ phụ.
    g.strokeStyle = "#7f939b";
    g.lineWidth = 1;
    for (let p = -2; p >= pos - 1; p -= 2) {
      g.beginPath();
      g.moveTo(x - headW, yOf(p));
      g.lineTo(x + headW, yOf(p));
      g.stroke();
    }
    for (let p = 10; p <= pos + 1; p += 2) {
      g.beginPath();
      g.moveTo(x - headW, yOf(p));
      g.lineTo(x + headW, yOf(p));
      g.stroke();
    }
    g.fillStyle = color;
    const head = headCode(type);
    const hw = glyphWidth(head, scale);
    drawGlyph(g, head, x - hw / 2, y, scale);
    const acc = game.transpose === 0 ? src?.accidental : null;
    if (acc && ACC[acc]) drawGlyph(g, ACC[acc], x - hw / 2 - glyphWidth(ACC[acc], scale) - sp * 0.3, y, scale);
    for (let d = 0; d < (src?.dots ?? 0); d++) {
      g.beginPath();
      g.arc(x + hw / 2 + sp * 0.5 + d * sp * 0.5, y - (pos % 2 === 0 ? sp / 2 : 0), 1.6, 0, Math.PI * 2);
      g.fill();
    }
    if (type !== "whole" && type !== "breve") {
      const up = pos < 4;
      const sx = up ? x + hw / 2 - 0.7 : x - hw / 2 + 0.7;
      const y2 = up ? y - sp * 3.4 : y + sp * 3.4;
      g.strokeStyle = color;
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(sx, y);
      g.lineTo(sx, y2);
      g.stroke();
      const f = flagsOf(type);
      if (f) drawGlyph(g, (up ? FLAG_UP : FLAG_DOWN)[Math.min(5, f)], sx - 0.6, y2, scale);
    }
    // Tên nốt dưới khuông.
    g.font = `${cur ? 800 : 600} 11px system-ui, sans-serif`;
    g.textAlign = "center";
    g.fillStyle = hit ? "#1f9a6f" : bad ? "#d14b37" : cur ? "#b86c00" : "#5c7079";
    g.fillText(solfegeName(midi), x, h - 12);
    g.textAlign = "start";
  }
  g.restore();

  // Gutter: nền trắng che nốt cuộn qua, khóa và hóa biểu.
  g.fillStyle = "#1d2f36";
  const clefCode = clef.sign === "F" ? "v79" : clef.sign === "C" ? "vad" : "v83";
  let cx = 14;
  drawGlyph(g, clefCode, cx, yOf((clef.line - 1) * 2), scale);
  cx += glyphWidth(clefCode, scale) + sp * 0.5;
  const kp = keySignaturePositions(keyFifths, clef);
  const ac = keyFifths > 0 ? "v18" : "v44";
  for (const p of kp) {
    drawGlyph(g, ac, cx, yOf(p), scale * 0.9);
    cx += glyphWidth(ac, scale * 0.9) + 1;
  }
  const fade = g.createLinearGradient(gutter, 0, gutter + 16, 0);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = fade;
  g.fillRect(gutter, 0, 16, h - 26);
}

/** Nốt dưới điểm chạm (để trả lời bằng cách chạm bản nhạc). */
export function stripHit(game: SolfegeGame, layout: StripLayout, w: number, x: number, keyFifths: number): number {
  const sp = w < 520 ? 8 : 9;
  const gutter = 18 + sp * 3.2 + Math.min(7, Math.abs(keyFifths)) * sp * 1.05 + 8;
  const off = gutter + 14 - layout.scroll;
  let best = -1, bestD = 18;
  layout.xs.forEach((nx, i) => {
    const d = Math.abs(nx + off - x);
    if (d < bestD && !game.notes[i].rest) {
      best = i;
      bestD = d;
    }
  });
  return best;
}
