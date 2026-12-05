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
/**
 * Đổi màu sơn: lọc màu lớp thân trống (kit-shell.png) bằng bộ lọc SVG (feColorMatrix), chạy được cả Safari/iPad
 * (CSS filter trên <image> trong SVG bị Safari bỏ qua). Các bước áp lần lượt như CSS filter; màu đỏ là ảnh gốc.
 */
type ColorOp = ["hue", number] | ["sat", number] | ["bri", number] | ["con", number];
export const KIT_COLORS: { key: KitColor; label: string; shell: string; dark: string; ops: ColorOp[] }[] = [
  { key: "red", label: "Đỏ", shell: "#8e1730", dark: "#5a0c1d", ops: [] },
  { key: "blue", label: "Xanh", shell: "#1f5fae", dark: "#123d73", ops: [["hue", 215], ["sat", 1.25], ["bri", 1.15]] },
  { key: "purple", label: "Tím", shell: "#6a2c96", dark: "#431a61", ops: [["hue", -62], ["sat", 1.1], ["bri", 1.1]] },
  { key: "pink", label: "Hồng", shell: "#d4789f", dark: "#a8547a", ops: [["hue", -14], ["sat", 0.6], ["bri", 1.9]] },
  { key: "clear", label: "Trong suốt", shell: "rgba(190,205,220,.75)", dark: "rgba(120,140,160,.8)", ops: [["sat", 0], ["bri", 2.1], ["con", 0.8]] },
];

/** Một bước lọc màu thành feColorMatrix. */
function ColorStep({ op }: { op: ColorOp }) {
  const [t, v] = op;
  if (t === "hue") return <feColorMatrix type="hueRotate" values={String(v)} />;
  if (t === "sat") return <feColorMatrix type="saturate" values={String(v)} />;
  const k = v, o = t === "con" ? 0.5 - 0.5 * v : 0;
  return <feColorMatrix type="matrix" values={`${k} 0 0 0 ${o} 0 ${k} 0 0 ${o} 0 0 ${k} 0 ${o} 0 0 0 1 0`} />;
}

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
/** Quả đập trống bass (dùi nỉ + cán) trong ảnh, trục quay ở thanh ngang dưới; nền mặt trống đã xoá quả đập (kick-head.png). */
const BEATER = { x: 571, y: 499, w: 25, h: 40, ox: 583, oy: 539, hx: 583, hy: 503 };
const KICK_HEAD = { x: 566, y: 494, w: 36, h: 47 };
/** Bàn đạp trống bass và bàn đạp hi-hat (đa giác theo ảnh). */
const KICK_FOOT = "562,566 604,566 601,658 568,658";
const HH_FOOT = "218,570 255,570 278,652 240,660";
const KIT_IMG = "/images/drum/kit.jpg";
/** Hi-hat: nền không có lá trên (hh-base.png, lá dưới còn nguyên) và lá trên tách riêng (hh-top.png) để khép / mở. */
const HH_BOX = { x: 122, y: 258, w: 194, h: 100 };

const DrumKit = forwardRef<DrumKitHandle, Props>(function DrumKit({ color, showNames, onHit }, ref) {
  const pads = useRef(new Map<DrumKey, SVGGElement>());
  const sparks = useRef(new Map<DrumKey, SVGGElement>());
  const nextEls = useRef(new Map<DrumKey, SVGEllipseElement>());
  const hands = useRef<HandsHandle>(null);
  const beater = useRef<SVGGElement>(null);
  const kickFoot = useRef<SVGGElement>(null);
  const hhFoot = useRef<SVGGElement>(null);
  const hhTop = useRef<SVGGElement>(null);
  const hhUp = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * Hi-hat đóng: dậm pedal xuống và giữ, lá trên khép sát lá dưới. Hi-hat mở: nhả pedal, lá trên nâng lên tách ra.
   * Lâu không đánh hi-hat thì tự nhả về thế nghỉ (hai lá hơi hở như ảnh gốc).
   */
  const hhPedal = (down: boolean) => {
    const set = (d: boolean, o: boolean) => {
      hhFoot.current?.classList.toggle("down", d);
      hhTop.current?.classList.toggle("closed", d);
      hhTop.current?.classList.toggle("open", o);
    };
    set(down, !down);
    if (hhUp.current) clearTimeout(hhUp.current);
    hhUp.current = setTimeout(() => set(false, false), 1600);
  };

  const strike = (p: Pad, strong: boolean) => {
    if (p.k !== "kick") hands.current?.strike(p.x, p.y, strong);
  };

  useImperativeHandle(ref, () => ({
    flash(k, strong = true) {
      const p = padFor(k);
      if (!p) return;
      if (k === "hh" || k === "hhpedal") hhPedal(true);
      else if (k === "hhopen") hhPedal(false);
      if (p.k === "kick") {
        // Bàn đạp nhấn xuống, quả đập vung về phía mặt trống (lên trên và nhỏ lại vì đi xa người xem) rồi bật về.
        const opt = { duration: 260, easing: "cubic-bezier(.3,.7,.4,1)" };
        beater.current?.animate?.([{ transform: "none" }, { transform: `translateY(${strong ? -15 : -11}px) scale(.8, .7)`, offset: 0.28 }, { transform: "none" }], opt);
        kickFoot.current?.animate?.([{ transform: "none" }, { transform: "translateY(4px) scale(1, .95)", offset: 0.25 }, { transform: "none" }], opt);
      }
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
        <clipPath id="dk-beater"><rect x={BEATER.x} y={BEATER.y} width={BEATER.w} height={BEATER.h} /></clipPath>
        <clipPath id="dk-kfoot"><polygon points={KICK_FOOT} /></clipPath>
        <clipPath id="dk-hfoot"><polygon points={HH_FOOT} /></clipPath>
        <linearGradient id="dk-press" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgba(0,0,0,.55)" />
          <stop offset=".6" stopColor="rgba(0,0,0,.15)" />
          <stop offset="1" stopColor="rgba(0,0,0,0)" />
        </linearGradient>
        <mask id="dk-edge" maskContentUnits="userSpaceOnUse">
          <rect x="0" y="0" width="1149" height="750" fill="url(#dk-fade)" />
        </mask>
        {c.ops.length > 0 && (
          <filter id={`dk-col-${c.key}`} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
            {c.ops.map((op, i) => <ColorStep key={i} op={op} />)}
          </filter>
        )}
      </defs>
      <image href={KIT_IMG} x="0" y="0" width="1149" height="750" mask="url(#dk-edge)" />
      {c.ops.length > 0 && (
        <image key={c.key} href="/images/drum/kit-shell.png" x={SHELL_BOX.x} y={SHELL_BOX.y} width={SHELL_BOX.w} height={SHELL_BOX.h} filter={`url(#dk-col-${c.key})`} pointerEvents="none" />
      )}

      {/* Quả đập trống bass: nền mặt trống không có quả đập, quả đập (cắt từ ảnh) đè lên đúng chỗ cũ. */}
      <image href="/images/drum/kick-head.png" x={KICK_HEAD.x} y={KICK_HEAD.y} width={KICK_HEAD.w} height={KICK_HEAD.h} pointerEvents="none" />
      <g ref={beater} className="dk-beater" style={{ transformOrigin: `${BEATER.ox}px ${BEATER.oy}px` }} pointerEvents="none">
        <image href={KIT_IMG} x="0" y="0" width="1149" height="750" clipPath="url(#dk-beater)" />
      </g>
      {/* Bàn đạp: phần ảnh trong khung bàn đạp trượt xuống, mũi bàn đạp tối lại như bị nhấn. */}
      <g clipPath="url(#dk-kfoot)" pointerEvents="none">
        <g ref={kickFoot} className="dk-foot" style={{ transformOrigin: "585px 658px" }}>
          <image href={KIT_IMG} x="0" y="0" width="1149" height="750" mask="url(#dk-edge)" />
        </g>
      </g>
      <g clipPath="url(#dk-hfoot)" pointerEvents="none">
        <g ref={hhFoot} className="dk-foot dk-hhfoot" style={{ transformOrigin: "259px 656px" }}>
          <image href={KIT_IMG} x="0" y="0" width="1149" height="750" mask="url(#dk-edge)" />
          <polygon points={HH_FOOT} fill="url(#dk-press)" className="dk-shade" />
        </g>
      </g>
      {/* Hai lá hi-hat: lá trên trượt xuống khép (đóng) hoặc nâng lên (mở). */}
      <image href="/images/drum/hh-base.png" x={HH_BOX.x} y={HH_BOX.y} width={HH_BOX.w} height={HH_BOX.h} pointerEvents="none" />
      <g ref={hhTop} className="dk-hhtop" pointerEvents="none">
        <image href="/images/drum/hh-top.png" x={HH_BOX.x} y={HH_BOX.y} width={HH_BOX.w} height={HH_BOX.h} />
      </g>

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
          <g ref={(el) => { if (el) sparks.current.set(p.k, el); else sparks.current.delete(p.k); }} className="dk-spark" style={{ transformOrigin: p.k === "kick" ? `${BEATER.hx}px ${BEATER.hy}px` : `${p.x}px ${p.y}px` }} pointerEvents="none">
            {p.k === "kick"
              ? <ellipse cx={BEATER.hx} cy={BEATER.hy} rx={30} ry={30} fill="url(#dk-spark)" />
              : <ellipse cx={p.x} cy={p.y} rx={42} ry={p.cym ? 17 : 21} fill="url(#dk-spark)" />}
            {p.k !== "kick" && [0, 40, 80, 100, 140, 180].map((d) => {
              const a = (d * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a) * (p.cym ? 0.4 : 0.5);
              return <line key={d} x1={p.x + c * 14} y1={p.y - sn * 14} x2={p.x + c * 44} y2={p.y - sn * 44} stroke="#ffb53d" strokeWidth={3} strokeLinecap="round" />;
            })}
          </g>
          <ellipse {...bind(p.k)} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} />
          {(showNames || KEY_OF[p.k]) && (
            <g className="dk-label" pointerEvents="none">
              {showNames && <text x={p.x} y={p.y + (p.k === "kick" ? 228 : 5)} textAnchor="middle">{p.short}</text>}
              {KEY_OF[p.k] && <text x={p.x} y={p.y + (p.k === "kick" ? 228 : 5) + (showNames ? 22 : 0)} textAnchor="middle" className="dk-key">{KEY_OF[p.k]}</text>}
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
