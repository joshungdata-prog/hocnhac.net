"use client";
/**
 * Bộ trống bằng ảnh thật (bộ trống đỏ có logo Học Nhạc, public/images/drum/kit.jpg) với vùng chạm phủ lên
 * từng trống / cymbal, và đôi tay đeo găng cầm dùi gõ theo nhạc hoặc theo cú chạm của học viên.
 * Phần cha gọi flash(tiếng) để mặt trống sáng và tay gõ, setNext(tiếng) để gợi ý tiếng sắp phải đánh.
 */
import { forwardRef, useImperativeHandle, useRef } from "react";
import Hands, { type HandsHandle } from "./Hands";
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

const SHELL_BOX = { x: 294, y: 256, w: 698, h: 348 };

const DrumKit = forwardRef<DrumKitHandle, Props>(function DrumKit({ color, showNames, onHit }, ref) {
  const pads = useRef(new Map<DrumKey, SVGGElement>());
  const sparks = useRef(new Map<DrumKey, SVGGElement>());
  const nextEls = useRef(new Map<DrumKey, SVGEllipseElement>());
  const hands = useRef<HandsHandle>(null);

  const strike = (p: Pad, strong: boolean) => {
    if (p.k !== "kick") hands.current?.strike(p.x, p.y, strong);
  };

  useImperativeHandle(ref, () => ({
    flash(k, strong = true) {
      const p = padFor(k);
      if (!p) return;
      strike(p, strong);
      // Điểm chạm: chớp sáng nhỏ ngay chỗ đầu dùi chạm mặt trống / cymbal (chờ dùi xuống tới nơi).
      const sp = sparks.current.get(p.k);
      if (sp && typeof sp.animate === "function") {
        sp.animate(
          [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: `scale(${strong ? 1.1 : 0.85})`, offset: 0.18 }, { opacity: 0.85, transform: `scale(${strong ? 1.25 : 0.95})`, offset: 0.45 }, { opacity: 0, transform: `scale(${strong ? 1.6 : 1.2})` }],
          { duration: p.cym ? 520 : 380, delay: p.k === "kick" ? 0 : 40, easing: "ease-out" },
        );
      }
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
      hands.current?.hover(left, right);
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
        <radialGradient id="dk-fade" cx="50%" cy="50%" r="72%">
          <stop offset=".78" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <radialGradient id="dk-spark">
          <stop offset="0" stopColor="#fffdf2" />
          <stop offset=".22" stopColor="rgba(255,214,110,.95)" />
          <stop offset=".55" stopColor="rgba(255,160,40,.55)" />
          <stop offset="1" stopColor="rgba(255,130,20,0)" />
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
          <g ref={(el) => { if (el) sparks.current.set(p.k, el); else sparks.current.delete(p.k); }} className="dk-spark" style={{ transformOrigin: `${p.x}px ${p.y}px` }} pointerEvents="none">
            <ellipse cx={p.x} cy={p.y} rx={p.k === "kick" ? 52 : 42} ry={p.k === "kick" ? 52 : p.cym ? 17 : 21} fill="url(#dk-spark)" />
            {p.k !== "kick" && [0, 40, 80, 100, 140, 180].map((d) => {
              const a = (d * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a) * (p.cym ? 0.4 : 0.5);
              return <line key={d} x1={p.x + c * 14} y1={p.y - sn * 14} x2={p.x + c * 44} y2={p.y - sn * 44} stroke="#ffb53d" strokeWidth={3} strokeLinecap="round" />;
            })}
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

      <Hands ref={hands} />
    </svg>
  );
});

interface Props {
  color: KitColor;
  showNames: boolean;
  onHit: (pad: DrumKey) => void;
}

export default DrumKit;
