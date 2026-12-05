"use client";
/**
 * Bộ trống vẽ SVG kiểu ảnh thật (thân sơn bóng, vành crôm, cymbal đồng có vân tiện, logo Học Nhạc trên mặt trống bass). Chạm / bấm chuột vào mặt trống để gõ.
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
  /** Chân đế mạ crôm: thân đứng + 3 chân xòe xuống sàn. */
  const stand = (x: number, top: number, floor = 352, spread = 26) => (
    <g pointerEvents="none">
      <line x1={x} y1={top} x2={x} y2={floor - 18} stroke="#5d666e" strokeWidth={5} strokeLinecap="round" />
      <line x1={x - 0.8} y1={top} x2={x - 0.8} y2={floor - 18} stroke="#e8edf1" strokeWidth={2} strokeLinecap="round" />
      <line x1={x} y1={floor - 40} x2={x} y2={floor - 34} stroke="#2b3036" strokeWidth={7} strokeLinecap="round" />
      <path d={`M${x} ${floor - 18}L${x - spread} ${floor}M${x} ${floor - 18}L${x + spread} ${floor}M${x} ${floor - 18}L${x + 4} ${floor + 4}`} stroke="#c9d0d6" strokeWidth={3} strokeLinecap="round" fill="none" />
    </g>
  );
  /** Trống nhìn hơi từ trên: thân sơn bóng, vành crôm, tai trống, mặt trống phủ trắng nhám. */
  const drum = (k: DrumKey, cx: number, cy: number, rx: number, depth: number, short: string) => {
    const ry = rx * 0.3;
    const lugs = [-62, -28, 0, 28, 62].map((deg) => {
      const r = (deg * Math.PI) / 180;
      return { x: cx + rx * Math.sin(r), y: cy + ry * Math.cos(r) };
    });
    return (
      <g {...bind(k)}>
        <ellipse cx={cx} cy={cy + depth} rx={rx} ry={ry} fill={c.dark} stroke="url(#dk-chrome)" strokeWidth={3} />
        <rect x={cx - rx} y={cy} width={rx * 2} height={depth} fill="url(#dk-shell)" />
        <rect x={cx - rx} y={cy} width={rx * 2} height={depth} fill="url(#dk-sheen)" />
        {lugs.map((l, i) => (
          <g key={i}>
            <line x1={l.x} y1={l.y + 2} x2={l.x} y2={cy + depth * 0.42} stroke="#dfe4e8" strokeWidth={1.6} />
            <rect x={l.x - 3.5} y={cy + depth * 0.36} width={7} height={Math.max(10, depth * 0.3)} rx={3} fill="url(#dk-chromeV)" stroke="rgba(0,0,0,.25)" strokeWidth={0.6} />
            {depth > 50 && <line x1={l.x} y1={cy + depth * 0.66} x2={l.x} y2={cy + depth + ry * Math.cos(0) * 0.6} stroke="#dfe4e8" strokeWidth={1.6} />}
          </g>
        ))}
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#dk-head)" stroke="url(#dk-chrome)" strokeWidth={5} />
        <ellipse cx={cx} cy={cy} rx={rx * 0.9} ry={ry * 0.86} fill="none" stroke="rgba(120,110,90,.18)" strokeWidth={1} />
        <ellipse cx={cx - rx * 0.25} cy={cy - ry * 0.2} rx={rx * 0.42} ry={ry * 0.32} fill="rgba(255,255,255,.55)" />
        {label(k, cx, cy + 5, short)}
      </g>
    );
  };
  /** Lá cymbal đồng: vân tiện tròn, chuông giữa, vệt phản chiếu. */
  const cymbal = (k: DrumKey, cx: number, cy: number, rx: number, tilt: number, short: string, standTo: number) => (
    <>
      {stand(cx + tilt * 0.4, cy + 4, standTo + 352 - Math.min(standTo, 352))}
      <g {...bind(k)}>
        <g transform={`rotate(${tilt} ${cx} ${cy})`}>
          <ellipse cx={cx} cy={cy + 2.5} rx={rx} ry={rx * 0.2} fill="#6d4a17" />
          <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.2} fill="url(#dk-lathe)" />
          <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.2} fill="url(#dk-cymshade)" />
          <ellipse cx={cx - rx * 0.22} cy={cy - rx * 0.04} rx={rx * 0.5} ry={rx * 0.06} fill="url(#dk-spec)" />
          <ellipse cx={cx} cy={cy - 2} rx={rx * 0.17} ry={rx * 0.07} fill="url(#dk-bell)" stroke="rgba(90,60,15,.5)" strokeWidth={0.8} />
          <ellipse cx={cx} cy={cy - 4} rx={3} ry={2} fill="#2b3036" />
        </g>
        {label(k, cx, cy - 14, short)}
      </g>
    </>
  );
  return (
    <svg className="drum-kit" viewBox="0 0 680 380" role="group" aria-label="Bộ trống tương tác">
      <defs>
        <linearGradient id="dk-stage" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#20242c" />
          <stop offset=".72" stopColor="#2c313a" />
          <stop offset=".72" stopColor="#3a2a22" />
          <stop offset="1" stopColor="#24180f" />
        </linearGradient>
        <radialGradient id="dk-spot" cx="50%" cy="38%" r="60%">
          <stop offset="0" stopColor="rgba(255,236,200,.32)" />
          <stop offset="1" stopColor="rgba(255,236,200,0)" />
        </radialGradient>
        <linearGradient id="dk-shell" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.dark} />
          <stop offset=".22" stopColor={c.shell} />
          <stop offset=".5" stopColor={c.shell} />
          <stop offset="1" stopColor={c.dark} />
        </linearGradient>
        <linearGradient id="dk-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="rgba(255,255,255,0)" />
          <stop offset=".28" stopColor="rgba(255,255,255,.42)" />
          <stop offset=".34" stopColor="rgba(255,255,255,.05)" />
          <stop offset=".7" stopColor="rgba(255,255,255,0)" />
          <stop offset=".8" stopColor="rgba(255,255,255,.14)" />
          <stop offset="1" stopColor="rgba(0,0,0,.25)" />
        </linearGradient>
        <linearGradient id="dk-chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".45" stopColor="#9aa4ad" />
          <stop offset=".6" stopColor="#eef2f5" />
          <stop offset="1" stopColor="#59626b" />
        </linearGradient>
        <linearGradient id="dk-chromeV" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#59626b" />
          <stop offset=".4" stopColor="#ffffff" />
          <stop offset=".7" stopColor="#a7b0b8" />
          <stop offset="1" stopColor="#4e565e" />
        </linearGradient>
        <radialGradient id="dk-head" cx="42%" cy="38%" r="75%">
          <stop offset="0" stopColor="#fdfcf8" />
          <stop offset=".7" stopColor="#ece7dc" />
          <stop offset="1" stopColor="#cfc8b8" />
        </radialGradient>
        <radialGradient id="dk-front" cx="44%" cy="40%" r="70%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".75" stopColor="#f0ece3" />
          <stop offset="1" stopColor="#d6cfc0" />
        </radialGradient>
        <radialGradient id="dk-lathe" cx="50%" cy="50%" r="3.2%" spreadMethod="repeat">
          <stop offset="0" stopColor="#e9c05f" />
          <stop offset=".5" stopColor="#c99a3b" />
          <stop offset="1" stopColor="#e9c05f" />
        </radialGradient>
        <radialGradient id="dk-cymshade" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="rgba(255,248,215,.55)" />
          <stop offset=".55" stopColor="rgba(255,220,140,0)" />
          <stop offset="1" stopColor="rgba(80,45,5,.55)" />
        </radialGradient>
        <radialGradient id="dk-spec" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="rgba(255,255,255,.75)" />
          <stop offset="1" stopColor="rgba(255,255,255,0)" />
        </radialGradient>
        <radialGradient id="dk-bell" cx="40%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset=".5" stopColor="#d9a947" />
          <stop offset="1" stopColor="#8a5f1c" />
        </radialGradient>
      </defs>
      {/* Phòng tập: tường tối, sàn gỗ, đèn rọi */}
      <rect x="0" y="0" width="680" height="380" fill="url(#dk-stage)" />
      <rect x="0" y="0" width="680" height="380" fill="url(#dk-spot)" />
      <ellipse cx="340" cy="356" rx="300" ry="22" fill="#5a2a22" opacity=".85" />
      <ellipse cx="340" cy="356" rx="300" ry="22" fill="none" stroke="rgba(0,0,0,.35)" strokeWidth={2} />

      {cymbal("crash", 170, 92, 78, -8, "Crash", 352)}
      {cymbal("crash2", 470, 62, 62, 8, "Crash 2", 352)}
      {cymbal("ride", 572, 128, 86, 7, "Ride", 352)}

      {/* Hi-hat: hai lá + chân pedal */}
      {stand(78, 205, 352, 22)}
      <g {...bind("hh")}>
        <ellipse cx="78" cy="214" rx="58" ry="11" fill="url(#dk-lathe)" />
        <ellipse cx="78" cy="214" rx="58" ry="11" fill="url(#dk-cymshade)" />
        <ellipse cx="78" cy="205" rx="58" ry="11" fill="#6d4a17" />
        <ellipse cx="78" cy="203" rx="58" ry="11" fill="url(#dk-lathe)" />
        <ellipse cx="78" cy="203" rx="58" ry="11" fill="url(#dk-cymshade)" />
        <ellipse cx="66" cy="200" rx="26" ry="3.5" fill="url(#dk-spec)" />
        <ellipse cx="78" cy="201" rx="10" ry="4" fill="url(#dk-bell)" />
        <line x1="78" y1="190" x2="78" y2="201" stroke="#d9dfe4" strokeWidth={3} />
        {label("hh", 78, 186, "Hi-hat")}
      </g>

      {/* Chân trống sàn & snare */}
      {stand(188, 272, 352, 30)}
      <path d="M458 318L452 352M566 318L572 352M512 330L512 356" stroke="url(#dk-chromeV)" strokeWidth={4} strokeLinecap="round" />

      {/* Trống bass nhìn mặt trước, mặt da in logo Học Nhạc */}
      <g {...bind("kick")}>
        <path d="M270 318L252 354M406 318L424 354" stroke="url(#dk-chromeV)" strokeWidth={4} strokeLinecap="round" />
        <circle cx="338" cy="268" r="94" fill="url(#dk-shell)" />
        <circle cx="338" cy="268" r="94" fill="url(#dk-sheen)" />
        <circle cx="338" cy="268" r="83" fill="url(#dk-front)" stroke="url(#dk-chrome)" strokeWidth={2} />
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
          const x = 338 + Math.cos(a) * 89, y = 268 + Math.sin(a) * 89;
          return <rect key={i} x={x - 3.5} y={y - 6} width={7} height={12} rx={2.5} fill="url(#dk-chromeV)" transform={`rotate(${(a * 180) / Math.PI + 90} ${x} ${y})`} />;
        })}
        <image href="/images/drum/hocnhac-logo.png" x="283" y="222" width="110" height="88.5" preserveAspectRatio="xMidYMid meet" />
        <ellipse cx="310" cy="236" rx="40" ry="16" fill="rgba(255,255,255,.35)" pointerEvents="none" />
        {label("kick", 338, 330, "Bass")}
      </g>

      {/* Tay giữ tom gắn trên trống bass */}
      <path d="M318 178L300 200M358 178L380 200" stroke="url(#dk-chromeV)" strokeWidth={5} strokeLinecap="round" />
      {drum("tom1", 278, 150, 46, 40, "Tom 1")}
      {drum("tom2", 398, 150, 50, 44, "Tom 2")}
      {drum("snare", 188, 238, 56, 34, "Snare")}
      {drum("floor", 512, 240, 66, 86, "Tom sàn")}
    </svg>
  );
});

export default DrumKit;
