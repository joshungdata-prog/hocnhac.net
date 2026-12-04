/** Vẽ ký hiệu nhạc trên canvas bằng glyph Gonville (dùng chung cho Timeline khuông nhạc và Xướng âm). */
import { GLYPHS } from "./glyphs";

/** Tỉ lệ phông: đầu nốt cao khoảng một khoảng khuông. */
export const SCALE_PER_SPACE = 0.002808;

const paths = new Map<string, Path2D>();
export function glyphPath(code: string): Path2D | null {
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

export function drawGlyph(g: CanvasRenderingContext2D, code: string, x: number, y: number, scale: number) {
  const p = glyphPath(code);
  if (!p) return;
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.fill(p);
  g.restore();
}

export const glyphWidth = (code: string, scale: number) => ((GLYPHS[code]?.x1 ?? 0) - (GLYPHS[code]?.x0 ?? 0)) * scale;

export function headCode(type: string) {
  if (type === "whole" || type === "breve") return "v1d";
  if (type === "half") return "v81";
  return "vb";
}
export function restCode(type: string) {
  switch (type) {
    case "whole": case "breve": return "v5c";
    case "half": return "vc";
    case "quarter": return "v7c";
    case "eighth": return "va5";
    case "16th": return "v3c";
    default: return "v55";
  }
}
export const FLAG_UP = ["", "v54", "v3f", "v47", "v47", "v47"];
export const FLAG_DOWN = ["", "v9a", "v8f", "v2a", "v2a", "v2a"];
export const ACC: Record<string, string> = { sharp: "v18", flat: "v44", natural: "v4e", "double-sharp": "v7f", "sharp-sharp": "v7f", "flat-flat": "v26", "double-flat": "v26" };
