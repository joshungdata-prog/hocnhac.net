"use client";
/**
 * Bộ trống vẽ bằng SVG (nhẹ, sắc nét trên mọi màn hình). Chạm / bấm chuột vào mặt trống để gõ.
 * Phần cha gọi flash(pad) để mặt trống sáng khi vang, và setNext(pads) để gợi ý tiếng sắp phải đánh.
 */
import { forwardRef, useImperativeHandle, useRef } from "react";
import { DRUM_KEYS, DRUM_LABELS, type DrumKey } from "@hocnhac/music-engine";

export type KitColor = "red" | "blue" | "purple" | "pink" | "clear";
export const KIT_COLORS: { key: KitColor; label: string; shell: string; dark: string }[] = [
  { key: "red", label: "Đỏ", shell: "#b3243f", dark: "#7a1229" },
  { key: "blue", label: "Xanh", shell: "#2a90cf", dark: "#17608f" },
  { key: "purple", label: "Tím", shell: "#8546a9", dark: "#5a2c76" },
  { key: "pink", label: "Hồng", shell: "#e28db0", dark: "#b8618a" },
  { key: "clear", label: "Trong suốt", shell: "rgba(190,205,220,.55)", dark: "rgba(120,140,160,.6)" },
];

export interface DrumKitHandle {
  flash: (pad: DrumKey, strong?: boolean) => void;
  setNext: (pads: DrumKey[]) => void;
}

const KEY_OF: Partial<Record<DrumKey, string>> = Object.fromEntries(Object.entries(DRUM_KEYS).map(([code, k]) => [k, code.replace("Key", "")]));

interface Props {
  color: KitColor;
  showNames: boolean;
  onHit: (pad: DrumKey) => void;
}

const DrumKit = forwardRef<DrumKitHandle, Props>(function DrumKit({ color, showNames, onHit }, ref) {
  const pads = useRef(new Map<DrumKey, SVGGElement>());
  useImperativeHandle(ref, () => ({
    flash(pad, strong = true) {
      const el = pads.current.get(pad);
      if (!el || typeof el.animate !== "function") return;
      const cym = pad === "crash" || pad === "crash2" || pad === "ride" || pad === "hh";
      el.animate(
        cym
          ? [{ transform: "rotate(0deg)", filter: "brightness(1.7) drop-shadow(0 0 10px #ffe38a)" }, { transform: `rotate(${strong ? 5 : 3}deg)` }, { transform: "rotate(-2deg)" }, { transform: "rotate(0deg)", filter: "none" }]
          : [{ transform: "scale(1)", filter: "brightness(1.6) drop-shadow(0 0 12px #ffe38a)" }, { transform: `scale(${strong ? 0.94 : 0.97})` }, { transform: "scale(1)", filter: "none" }],
        { duration: cym ? 420 : 220, easing: "ease-out" },
      );
    },
    setNext(next) {
      for (const [k, el] of pads.current) el.classList.toggle("next", next.includes(k));
    },
  }));
  const c = KIT_COLORS.find((x) => x.key === color) ?? KIT_COLORS[0];
  const bind = (k: DrumKey) => ({
    ref: (el: SVGGElement | null) => {
      if (el) pads.current.set(k, el);
      else pads.current.delete(k);
    },
    className: "dk-pad",
    role: "button",
    tabIndex: 0,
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
  const label = (k: DrumKey, x: number, y: number, short: string) => (
    <g className="dk-label" pointerEvents="none">
      <text x={x} y={y} textAnchor="middle">{showNames ? short : ""}</text>
      {KEY_OF[k] && <text x={x} y={y + (showNames ? 15 : 0)} textAnchor="middle" className="dk-key">{KEY_OF[k]}</text>}
    </g>
  );
  const drum = (k: DrumKey, cx: number, cy: number, rx: number, depth: number, short: string) => (
    <g {...bind(k)}>
      <rect x={cx - rx} y={cy} width={rx * 2} height={depth} fill={c.shell} />
      <ellipse cx={cx} cy={cy + depth} rx={rx} ry={rx * 0.28} fill={c.dark} />
      <rect x={cx - rx} y={cy + depth * 0.15} width={rx * 2} height={3} fill="rgba(255,255,255,.35)" />
      <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.28} fill="#f4f1ea" stroke="#c9c2b3" strokeWidth={2} />
      <ellipse cx={cx} cy={cy} rx={rx * 0.86} ry={rx * 0.22} fill="none" stroke="rgba(0,0,0,.06)" />
      {label(k, cx, cy + 5, short)}
    </g>
  );
  const cymbal = (k: DrumKey, cx: number, cy: number, rx: number, tilt: number, short: string, standTo: number) => (
    <>
      <line x1={cx} y1={cy} x2={cx + tilt * 0.4} y2={standTo} stroke="#9aa3ab" strokeWidth={3} />
      <g {...bind(k)}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.2} fill="url(#dk-brass)" stroke="#b8892f" strokeWidth={1.5} transform={`rotate(${tilt} ${cx} ${cy})`} />
        <ellipse cx={cx} cy={cy} rx={rx * 0.14} ry={rx * 0.05} fill="#b8892f" transform={`rotate(${tilt} ${cx} ${cy})`} />
        {label(k, cx, cy - 12, short)}
      </g>
    </>
  );
  return (
    <svg className="drum-kit" viewBox="0 0 680 380" role="group" aria-label="Bộ trống tương tác">
      <defs>
        <radialGradient id="dk-brass" cx="45%" cy="40%" r="70%">
          <stop offset="0" stopColor="#fff2b8" />
          <stop offset=".55" stopColor="#e2b44c" />
          <stop offset="1" stopColor="#b98a2c" />
        </radialGradient>
        <radialGradient id="dk-front" cx="50%" cy="45%" r="60%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e7e2d8" />
        </radialGradient>
      </defs>
      {/* Sàn */}
      <ellipse cx="340" cy="360" rx="320" ry="18" fill="rgba(0,0,0,.08)" />
      {cymbal("crash", 170, 92, 78, -8, "Crash", 330)}
      {cymbal("crash2", 470, 62, 62, 8, "Crash 2", 250)}
      {cymbal("ride", 572, 128, 86, 7, "Ride", 345)}
      {/* Hi-hat: hai lá */}
      <line x1="78" y1="205" x2="78" y2="350" stroke="#9aa3ab" strokeWidth={3} />
      <g {...bind("hh")}>
        <ellipse cx="78" cy="212" rx="58" ry="11" fill="url(#dk-brass)" stroke="#b8892f" strokeWidth={1.5} />
        <ellipse cx="78" cy="203" rx="58" ry="11" fill="url(#dk-brass)" stroke="#b8892f" strokeWidth={1.5} />
        {label("hh", 78, 190, "Hi-hat")}
      </g>
      {/* Trống bass (nhìn mặt trước) */}
      <g {...bind("kick")}>
        <circle cx="338" cy="268" r="92" fill={c.shell} />
        <circle cx="338" cy="268" r="80" fill="url(#dk-front)" stroke="#d6cfc0" strokeWidth={2} />
        <text x="338" y="262" textAnchor="middle" className="dk-logo">hocnhac</text>
        <text x="338" y="282" textAnchor="middle" className="dk-logo-sub">.net</text>
        {label("kick", 338, 318, "Bass")}
      </g>
      {drum("tom1", 278, 150, 46, 40, "Tom 1")}
      {drum("tom2", 398, 150, 50, 44, "Tom 2")}
      {drum("snare", 188, 238, 56, 34, "Snare")}
      {drum("floor", 512, 240, 66, 86, "Tom sàn")}
    </svg>
  );
});

export default DrumKit;
