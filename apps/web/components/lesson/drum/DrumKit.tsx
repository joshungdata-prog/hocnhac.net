"use client";
/**
 * Bộ trống bằng ảnh thật (bộ trống đỏ có logo Học Nhạc, public/images/drum/kit.jpg) với vùng chạm phủ lên
 * từng trống / cymbal, và đôi tay đeo găng cầm dùi gõ theo nhạc hoặc theo cú chạm của học viên.
 * Phần cha gọi flash(tiếng) để mặt trống sáng và tay gõ, setNext(tiếng) để gợi ý tiếng sắp phải đánh.
 */
import { forwardRef, useImperativeHandle, useRef } from "react";
import { DRUM_KEYS, DRUM_LABELS, PAD_OF, type DrumKey } from "@hocnhac/music-engine";

export type KitColor = "red" | "blue" | "purple" | "pink" | "clear";
/** filter: phủ lên lớp thân trống (kit-shell.png) để đổi màu sơn; màu đỏ là ảnh gốc. */
export const KIT_COLORS: { key: KitColor; label: string; shell: string; dark: string; filter: string }[] = [
  { key: "red", label: "Đỏ", shell: "#8e1730", dark: "#5a0c1d", filter: "" },
  { key: "blue", label: "Xanh", shell: "#1f5fae", dark: "#123d73", filter: "hue-rotate(215deg) saturate(1.25) brightness(1.15)" },
  { key: "purple", label: "Tím", shell: "#6a2c96", dark: "#431a61", filter: "hue-rotate(-62deg) saturate(1.1) brightness(1.1)" },
  { key: "pink", label: "Hồng", shell: "#d4789f", dark: "#a8547a", filter: "hue-rotate(-14deg) saturate(.6) brightness(1.9)" },
  { key: "clear", label: "Trong suốt", shell: "rgba(190,205,220,.75)", dark: "rgba(120,140,160,.8)", filter: "grayscale(1) brightness(2.1) contrast(.8)" },
];

export interface DrumKitHandle {
  flash: (pad: DrumKey, strong?: boolean) => void;
  setNext: (pads: DrumKey[]) => void;
}

const KEY_OF: Partial<Record<DrumKey, string>> = Object.fromEntries(Object.entries(DRUM_KEYS).map(([code, k]) => [k, code.replace("Key", "")]));

/** Toạ độ theo ảnh 1149×750: tâm, bán kính ngang/dọc vùng chạm, nhãn ngắn. */
type Pad = { k: DrumKey; x: number; y: number; rx: number; ry: number; short: string; cym?: boolean };
const PADS: Pad[] = [
  { k: "kick", x: 580, y: 455, rx: 108, ry: 108, short: "Bass" },
  { k: "crash", x: 355, y: 152, rx: 124, ry: 44, short: "Crash", cym: true },
  { k: "splash", x: 582, y: 168, rx: 70, ry: 22, short: "Splash", cym: true },
  { k: "crash2", x: 803, y: 152, rx: 122, ry: 44, short: "Crash 2", cym: true },
  { k: "ride", x: 945, y: 292, rx: 126, ry: 48, short: "Ride", cym: true },
  { k: "hh", x: 218, y: 292, rx: 90, ry: 30, short: "Hi-hat", cym: true },
  { k: "tom1", x: 490, y: 240, rx: 68, ry: 30, short: "Tom 1" },
  { k: "tom2", x: 677, y: 240, rx: 68, ry: 30, short: "Tom 2" },
  { k: "snare", x: 376, y: 366, rx: 88, ry: 32, short: "Snare" },
  { k: "floor", x: 780, y: 368, rx: 80, ry: 30, short: "Tom sàn" },
  { k: "tomlowfloor", x: 900, y: 428, rx: 92, ry: 32, short: "Tom sàn 2" },
];
const PAD_BY = new Map(PADS.map((p) => [p.k, p]));
const padFor = (k: DrumKey): Pad | undefined => PAD_BY.get(k) ?? PAD_BY.get(PAD_OF[k]);

/** Tay ở tư thế nghỉ: đầu dùi đặt trên snare (trái) và tom sàn (phải). */
const STICK = 250;
const REST = [{ x: 410, y: 330 }, { x: 770, y: 330 }];
const SHELL_BOX = { x: 294, y: 256, w: 698, h: 348 };

/** Đặt tay sao cho đầu dùi chạm điểm (tx, ty); dùi nghiêng theo vị trí ngang. */
function pose(hand: 0 | 1, tx: number, ty: number) {
  const lean = Math.max(-38, Math.min(38, (tx - (hand ? 700 : 450)) / 9 + (hand ? 10 : -10)));
  const r = (lean * Math.PI) / 180;
  const hx = tx - Math.sin(r) * STICK, hy = ty + Math.cos(r) * STICK;
  return `translate(${hx.toFixed(1)}px, ${hy.toFixed(1)}px) rotate(${lean.toFixed(1)}deg)`;
}

const DrumKit = forwardRef<DrumKitHandle, Props>(function DrumKit({ color, showNames, onHit }, ref) {
  const pads = useRef(new Map<DrumKey, SVGGElement>());
  const nextEls = useRef(new Map<DrumKey, SVGEllipseElement>());
  const hands = useRef<(SVGGElement | null)[]>([null, null]);
  const lastHit = useRef([0, 0]);
  const hover = useRef<(Pad | null)[]>([null, null]);

  const restOf = (h: 0 | 1) => {
    const p = hover.current[h];
    return p ? pose(h, p.x, p.y - 70) : pose(h, REST[h].x, REST[h].y);
  };
  const strike = (p: Pad, strong: boolean) => {
    if (p.k === "kick") return;
    const now = performance.now();
    let h: 0 | 1 = p.x < 590 ? 0 : 1;
    if (now - lastHit.current[h] < 70 && now - lastHit.current[h ? 0 : 1] >= 70) h = h ? 0 : 1;
    lastHit.current[h] = now;
    const el = hands.current[h];
    if (!el || typeof el.animate !== "function") return;
    const lift = strong ? 90 : 55;
    el.animate(
      [{ transform: pose(h, p.x, p.y - lift) }, { transform: pose(h, p.x, p.y), offset: 0.28 }, { transform: pose(h, p.x, p.y - lift * 0.7), offset: 0.6 }, { transform: restOf(h) }],
      { duration: 360, easing: "ease-out" },
    );
  };

  useImperativeHandle(ref, () => ({
    flash(k, strong = true) {
      const p = padFor(k);
      if (!p) return;
      strike(p, strong);
      const el = pads.current.get(p.k);
      if (!el || typeof el.animate !== "function") return;
      el.animate(
        p.cym
          ? [{ opacity: 0.95, transform: "rotate(0deg)" }, { opacity: 0.6, transform: `rotate(${strong ? 2.2 : 1.2}deg)`, offset: 0.3 }, { opacity: 0, transform: "rotate(0deg)" }]
          : [{ opacity: 0.95, transform: "scale(1)" }, { opacity: 0.5, transform: "scale(1.06)", offset: 0.35 }, { opacity: 0, transform: "scale(1.12)" }],
        { duration: p.cym ? 520 : 300, easing: "ease-out" },
      );
    },
    setNext(next) {
      const want = new Set(next.map((k) => padFor(k)?.k).filter(Boolean) as DrumKey[]);
      for (const [k, el] of nextEls.current) el.classList.toggle("on", want.has(k));
      // Tay đưa sẵn lên phía trên tiếng sắp đánh.
      const list = PADS.filter((p) => want.has(p.k) && p.k !== "kick");
      const left = list.filter((p) => p.x < 590).sort((a, b) => a.x - b.x)[0] ?? null;
      const right = list.filter((p) => p.x >= 590).sort((a, b) => b.x - a.x)[0] ?? null;
      hover.current = [left, right];
      for (const h of [0, 1] as const) {
        const el = hands.current[h];
        if (el && performance.now() - lastHit.current[h] > 360) el.style.transform = restOf(h);
      }
    },
  }));

  const c = KIT_COLORS.find((x) => x.key === color) ?? KIT_COLORS[0];
  const bind = (k: DrumKey) => ({
    role: "button",
    tabIndex: 0,
    className: "dk-hit",
    "aria-label": `${DRUM_LABELS[k]}${KEY_OF[k] ? ` (phím ${KEY_OF[k]})` : ""}`,
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onHit(k);
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onHit(k);
      }
    },
  });

  return (
    <svg className="drum-kit" viewBox="0 0 1149 750" role="group" aria-label="Bộ trống tương tác">
      <defs>
        <radialGradient id="dk-glow">
          <stop offset="0" stopColor="rgba(255,236,160,.95)" />
          <stop offset=".6" stopColor="rgba(255,205,90,.55)" />
          <stop offset="1" stopColor="rgba(255,190,60,0)" />
        </radialGradient>
        <linearGradient id="dk-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8a5a2b" />
          <stop offset=".35" stopColor="#f0cf98" />
          <stop offset=".6" stopColor="#d7a565" />
          <stop offset="1" stopColor="#7b4d22" />
        </linearGradient>
        <radialGradient id="dk-glove" cx="35%" cy="25%" r="85%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".55" stopColor="#eef1f5" />
          <stop offset="1" stopColor="#aab3c0" />
        </radialGradient>
        <linearGradient id="dk-sleeve" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0b1220" />
          <stop offset=".45" stopColor="#25324a" />
          <stop offset="1" stopColor="#070c16" />
        </linearGradient>
        <radialGradient id="dk-fade" cx="50%" cy="50%" r="72%">
          <stop offset=".78" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <mask id="dk-edge" maskContentUnits="userSpaceOnUse">
          <rect x="0" y="0" width="1149" height="750" fill="url(#dk-fade)" />
        </mask>
      </defs>
      <image href="/images/drum/kit.jpg" x="0" y="0" width="1149" height="750" mask="url(#dk-edge)" />
      {c.filter && (
        <image href="/images/drum/kit-shell.png" x={SHELL_BOX.x} y={SHELL_BOX.y} width={SHELL_BOX.w} height={SHELL_BOX.h} style={{ filter: c.filter }} pointerEvents="none" />
      )}

      {PADS.map((p) => (
        <g key={p.k}>
          <ellipse ref={(el) => { if (el) nextEls.current.set(p.k, el); else nextEls.current.delete(p.k); }} className="dk-next" cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} pointerEvents="none" />
          <g
            ref={(el) => {
              if (el) pads.current.set(p.k, el);
              else pads.current.delete(p.k);
            }}
            className="dk-flash"
            style={{ transformOrigin: `${p.x}px ${p.y}px` }}
            pointerEvents="none"
          >
            <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill="url(#dk-glow)" />
          </g>
          <ellipse {...bind(p.k)} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} />
          {(showNames || KEY_OF[p.k]) && (
            <g className="dk-label" pointerEvents="none">
              {showNames && <text x={p.x} y={p.y + (p.k === "kick" ? 92 : 5)} textAnchor="middle">{p.short}</text>}
              {KEY_OF[p.k] && <text x={p.x} y={p.y + (p.k === "kick" ? 92 : 5) + (showNames ? 22 : 0)} textAnchor="middle" className="dk-key">{KEY_OF[p.k]}</text>}
            </g>
          )}
        </g>
      ))}

      {/* Đôi tay đeo găng cầm dùi */}
      {([0, 1] as const).map((h) => (
        <g key={h} className="dk-hand" ref={(el) => { hands.current[h] = el; }} style={{ transform: pose(h, REST[h].x, REST[h].y) }} pointerEvents="none" aria-hidden>
          {/* Dùi: gỗ, thon dần, đầu tròn */}
          <path d={`M-6 18 L-2.4 ${-STICK + 12} Q0 ${-STICK + 6} 2.4 ${-STICK + 12} L6 18 Z`} fill="url(#dk-wood)" stroke="#5a3a17" strokeWidth={1} />
          <ellipse cx="0" cy={-STICK + 6} rx="4.6" ry="6.5" fill="#f3dcb2" stroke="#7b4d22" strokeWidth={1} />
          <path d={`M-1.2 0 L-0.6 ${-STICK + 20}`} stroke="rgba(255,255,255,.55)" strokeWidth={1.4} />
          {/* Găng tay trắng nắm dùi, nhìn từ sau lưng người chơi: mu bàn tay, khớp ngón, ngón cái ôm dùi, cổ tay áo */}
          <g transform={`${h ? "scale(-1.3 1.3)" : "scale(1.3)"}`}>
            <path d="M-26 34 Q-30 52 -24 70 L26 70 Q32 52 26 30 Z" fill="url(#dk-sleeve)" />
            <path d="M-26 46 Q0 54 27 44" fill="none" stroke="#2f7cf6" strokeWidth={3.2} />
            <path d="M-27 52 Q0 60 28 50" fill="none" stroke="#9cc7ff" strokeWidth={1.1} opacity={0.8} />
            <path d="M-25 30 Q0 40 26 28 L27 38 Q0 50 -26 40 Z" fill="url(#dk-glove)" stroke="#9aa4b2" strokeWidth={0.9} />
            <path d="M-24 28 Q-34 8 -26 -10 Q-18 -24 -2 -24 Q16 -25 26 -14 Q34 -2 30 14 Q27 28 12 32 Q-8 36 -24 28 Z" fill="url(#dk-glove)" stroke="#97a1af" strokeWidth={1} />
            <path d="M-20 -14 Q-15 -21 -9 -16 M-8 -18 Q-2 -25 4 -19 M5 -18 Q11 -24 16 -17 M17 -14 Q22 -19 26 -11" fill="none" stroke="#a9b2bf" strokeWidth={1.3} strokeLinecap="round" />
            <path d="M-17 -6 Q-6 -2 6 -6 Q16 -9 24 -4" fill="none" stroke="#c4cbd5" strokeWidth={1} />
            <path d="M-24 -6 Q-36 -14 -30 -26 Q-24 -36 -10 -32 Q-4 -30 -4 -24 Q-6 -16 -16 -12" fill="url(#dk-glove)" stroke="#97a1af" strokeWidth={1} />
            <path d="M-26 -24 Q-22 -31 -13 -30" fill="none" stroke="#ffffff" strokeWidth={1.6} strokeLinecap="round" opacity={0.9} />
            <ellipse cx="-6" cy="2" rx="13" ry="9" fill="rgba(255,255,255,.75)" />
            <path d="M14 6 Q22 12 22 22" fill="none" stroke="#b6bfca" strokeWidth={1.1} />
          </g>
        </g>
      ))}
    </svg>
  );
});

interface Props {
  color: KitColor;
  showNames: boolean;
  onHit: (pad: DrumKey) => void;
}

export default DrumKit;
