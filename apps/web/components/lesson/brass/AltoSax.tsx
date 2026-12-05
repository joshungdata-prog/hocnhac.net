"use client";
/**
 * Hình Saxophone vẽ nét theo bộ màu thương hiệu Học Nhạc (nền trong suốt), từng phím có vị trí riêng:
 * phím octave, ba phím lòng bàn tay, Fa trước, sáu phím chính, Si♭ bis, cụm út trái, phím cạnh và út phải.
 * Phím trong thế bấm sáng cam phát quang. Khi luyện, học viên bấm trực tiếp lên phím (bật/tắt từng phím).
 */
import { SAX_KEY_LABEL, type SaxKey } from "@hocnhac/music-engine";

const C = { edge: "#2c2f6e", line: "#4a4f9a", soft: "#bcc3ec", hi: "#ffffff", glow: "#ff8a1f", bad: "#e5484d" };

/** Toạ độ phím trên khung 180×420: tâm, bán kính ngang/dọc (phím tròn khi rx = ry). */
type KeyShape = { k: SaxKey; x: number; y: number; rx: number; ry: number; rot?: number };
const KEYS: KeyShape[] = [
  { k: "palmEb", x: 56, y: 70, rx: 7, ry: 4.5, rot: -20 },
  { k: "palmD", x: 52, y: 86, rx: 7, ry: 4.5, rot: -10 },
  { k: "palmF", x: 69, y: 64, rx: 6.5, ry: 4.2, rot: 25 },
  { k: "frontF", x: 96, y: 94, rx: 6, ry: 4.2, rot: 20 },
  { k: "oct", x: 44, y: 116, rx: 7.5, ry: 5 },
  { k: "L1", x: 77, y: 108, rx: 10, ry: 10 },
  { k: "bis", x: 79, y: 124, rx: 4.6, ry: 4.6 },
  { k: "L2", x: 79, y: 140, rx: 10, ry: 10 },
  { k: "L3", x: 81, y: 166, rx: 10, ry: 10 },
  { k: "Gs", x: 56, y: 182, rx: 8, ry: 5, rot: -12 },
  { k: "lowCs", x: 50, y: 198, rx: 6.5, ry: 4.6 },
  { k: "lowB", x: 63, y: 205, rx: 6.5, ry: 4.6 },
  { k: "lowBb", x: 51, y: 213, rx: 6.5, ry: 4.6 },
  { k: "highFs", x: 106, y: 208, rx: 6, ry: 4.2, rot: 12 },
  { k: "sideE", x: 108, y: 222, rx: 6, ry: 4.2, rot: 12 },
  { k: "sideC", x: 110, y: 237, rx: 6, ry: 4.2, rot: 12 },
  { k: "sideBb", x: 112, y: 252, rx: 6, ry: 4.2, rot: 12 },
  { k: "R1", x: 87, y: 240, rx: 10, ry: 10 },
  { k: "R2", x: 89, y: 266, rx: 10, ry: 10 },
  { k: "R3", x: 91, y: 292, rx: 10, ry: 10 },
  { k: "lowEb", x: 108, y: 316, rx: 7.5, ry: 4.8, rot: 18 },
  { k: "lowC", x: 116, y: 330, rx: 8, ry: 5, rot: 18 },
];
const SHORT: Partial<Record<SaxKey, string>> = { L1: "1", L2: "2", L3: "3", R1: "4", R2: "5", R3: "6", oct: "8va" };

export interface AltoSaxProps {
  /** Phím của thế bấm cần chỉ (sáng cam). null: không chỉ phím nào. */
  lit: readonly SaxKey[] | null;
  /** Khi luyện: phím học viên đang bấm (sáng cam) và chỉ để gợi ý thế bấm đúng bằng vòng nét đứt. */
  pressed?: ReadonlySet<SaxKey>;
  hint?: boolean;
  /** Phím bấm sai vừa kiểm tra (bấm thừa) và phím còn thiếu. */
  wrong?: { extra: ReadonlySet<SaxKey>; missing: ReadonlySet<SaxKey> } | null;
  onToggle?: (k: SaxKey) => void;
  label: string;
  /** Nốt vượt tầm: làm mờ thân kèn. */
  dim?: boolean;
}

export default function AltoSax({ lit, pressed, hint, wrong, onToggle, label, dim }: AltoSaxProps) {
  const interactive = !!onToggle;
  const target = new Set(lit ?? []);
  return (
    <svg viewBox="0 0 180 420" className={`bi-svg bi-sax${interactive ? " is-play" : ""}${dim ? " is-dim" : ""}`} role={interactive ? "group" : "img"} aria-label={label}>
      <defs>
        <linearGradient id="sx-body" x1="0" x2="1">
          <stop offset="0" stopColor={C.soft} stopOpacity=".55" />
          <stop offset=".45" stopColor={C.hi} stopOpacity=".7" />
          <stop offset="1" stopColor={C.soft} stopOpacity=".35" />
        </linearGradient>
        <radialGradient id="sx-bell" cx=".5" cy=".4" r=".7">
          <stop offset="0" stopColor={C.edge} stopOpacity=".55" />
          <stop offset="1" stopColor={C.soft} stopOpacity=".3" />
        </radialGradient>
        <filter id="sx-glow" x="-120%" y="-120%" width="340%" height="340%">
          <feGaussianBlur stdDeviation="3.2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      <g className="sx-body" fill="none" stroke={C.edge} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round">
        {/* Miệng thổi, dăm và cổ kèn */}
        <path d="M42 26 Q60 10 72 28 Q79 40 78 57" stroke={C.edge} strokeWidth={12} />
        <path d="M42 26 Q60 10 72 28 Q79 40 78 57" stroke="#e4e7fa" strokeWidth={9} />
        <path d="M44 22 Q60 9 70 24" stroke={C.hi} strokeWidth={1.6} />
        <path d="M45 21 L20 27 Q16 29 19 32 L46 31 Z" fill="#23264f" strokeWidth={1.2} />
        <path d="M44 20 L48 33" strokeWidth={2.4} />
        {/* Thân côn đi xuống, vòng đáy, loa hướng lên bên phải */}
        <path d="M70 56 L58 330 Q58 396 116 396 Q160 396 160 330 L160 276 Q160 256 172 240" fill="none" />
        <path d="M86 56 L100 318 Q102 370 120 370 Q138 370 138 330 L138 276 Q138 256 126 240" fill="none" />
        <path d="M70 56 L58 330 Q58 396 116 396 Q160 396 160 330 L160 276 Q160 256 172 240 L126 240 Q138 256 138 276 L138 330 Q138 370 120 370 Q102 370 100 318 L86 56 Z" fill="url(#sx-body)" stroke="none" />
        <ellipse cx="149" cy="240" rx="23" ry="6" fill="url(#sx-bell)" />
        <path d="M76 66 L66 320 Q66 384 112 388" stroke={C.hi} strokeWidth={1.4} opacity={0.85} />
        {/* Khâu nối thân với cổ loa, vòng đỡ */}
        <path d="M58 332 Q66 342 100 330" strokeWidth={1.2} />
        <path d="M138 282 L160 282 M138 290 L160 290" strokeWidth={1.1} />
        <path d="M70 58 L86 58" strokeWidth={3} />
        {/* Thanh nối phím (trục) */}
        <path d="M96 100 L104 300" stroke={C.line} strokeWidth={1.1} opacity={0.7} />
        <path d="M62 180 L70 214" stroke={C.line} strokeWidth={1.1} opacity={0.7} />
        <path d="M100 312 L120 340" stroke={C.line} strokeWidth={1.1} opacity={0.7} />
        <path d="M44 116 Q58 112 66 108" stroke={C.line} strokeWidth={1.1} opacity={0.7} strokeDasharray="2 2" />
      </g>

      {KEYS.map((s) => {
        const on = interactive ? !!pressed?.has(s.k) : target.has(s.k);
        const isExtra = !!wrong?.extra.has(s.k);
        const isMissing = !!wrong?.missing.has(s.k);
        const showHint = interactive && hint && target.has(s.k) && !on;
        const tf = s.rot ? `rotate(${s.rot} ${s.x} ${s.y})` : undefined;
        const name = SAX_KEY_LABEL[s.k];
        const toggle = () => onToggle?.(s.k);
        return (
          <g
            key={s.k}
            className={`sx-key${on ? " on" : ""}${isExtra ? " bad" : ""}`}
            {...(interactive ? {
              role: "button", tabIndex: 0, "aria-pressed": on, "aria-label": name,
              onPointerDown: (ev: React.PointerEvent) => { ev.preventDefault(); toggle(); },
              onKeyDown: (ev: React.KeyboardEvent) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggle(); } },
            } : {})}
          >
            <title>{name}</title>
            {on && <ellipse cx={s.x} cy={s.y} rx={s.rx + 2} ry={s.ry + 2} transform={tf} fill={isExtra ? C.bad : C.glow} opacity={0.7} filter="url(#sx-glow)" />}
            <ellipse cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} transform={tf}
              fill={on ? (isExtra ? C.bad : C.glow) : C.hi} stroke={on ? (isExtra ? "#8f1d22" : "#b4530a") : C.edge} strokeWidth={1.4} />
            {!on && s.rx >= 9 && <ellipse cx={s.x - 2.5} cy={s.y - 3} rx={3.2} ry={2} fill={C.soft} opacity={0.8} />}
            {(showHint || isMissing) && (
              <ellipse cx={s.x} cy={s.y} rx={s.rx + 3.5} ry={s.ry + 3.5} transform={tf} fill="none"
                stroke={isMissing ? C.bad : C.glow} strokeWidth={isMissing ? 2.8 : 2.4} strokeDasharray="3.5 2.5" className={isMissing ? "sx-miss" : "sx-hint"} />
            )}
            {SHORT[s.k] && <text x={s.x} y={s.y + (s.k === "oct" ? 1.8 : 3.4)} textAnchor="middle" className="sx-num" fill={on ? "#fff" : C.edge}>{SHORT[s.k]}</text>}
            {interactive && <ellipse cx={s.x} cy={s.y} rx={Math.max(s.rx + 3, 9)} ry={Math.max(s.ry + 3, 7.5)} transform={tf} fill="transparent" className="sx-hit" />}
          </g>
        );
      })}
    </svg>
  );
}

const NUM: Partial<Record<SaxKey, string>> = { L1: "1", L2: "2", L3: "3", R1: "4", R2: "5", R3: "6" };
/** Mô tả thế bấm bằng chữ: "Octave · 1 2 3 · Sol♯"; mảng rỗng là mở hết phím. */
export function saxKeyText(keys: readonly SaxKey[] | null): string {
  if (!keys) return "Ngoài tầm";
  if (!keys.length) return "Mở hết phím";
  const nums = keys.filter((k) => NUM[k]).map((k) => NUM[k]).join(" ");
  const other = keys.filter((k) => !NUM[k] && k !== "oct").map((k) => SAX_KEY_LABEL[k]);
  return [keys.includes("oct") ? "Octave" : "", nums ? `Ngón ${nums}` : "", ...other].filter(Boolean).join(" · ");
}
