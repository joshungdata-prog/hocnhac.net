"use client";
/**
 * Hình nhạc cụ của bè đang học, chỉ thế bấm của nốt hiện tại:
 * van bấm (trumpet, tuba, baritone, helicon) nhấn xuống và sáng tím, cần kéo trombone trượt tới vị trí,
 * kèn gỗ hiện hình thế bấm theo nốt viết kèm sáu phím chính đóng/mở.
 */
import { slideFraction, WOODWIND_KEYS, type BrassProfile } from "@hocnhac/music-engine";

interface Props {
  profile: BrassProfile;
  /** Thế bấm: tổ hợp van ("0", "13"…), vị trí cần kéo ("1"…"7") hoặc ký hiệu riêng. */
  value: string;
  /** Nốt dùng để tra bảng (nốt viết hoặc âm thực theo bảng), null khi đang nghỉ. */
  midi: number | null;
  label: string;
}

/*
 * Bộ hình kèn thương hiệu Học Nhạc: cùng một kiểu dáng (nhìn ngang, ống tròn có khâu nối, nền trong suốt)
 * và một bảng màu bạc ánh xanh lam theo logo. Nút van đang bấm sáng màu cam.
 */
const C = { edge: "#2c2f6e", base: "#8e97d0", mid: "#bcc3ec", hi: "#ffffff", shade: "#5b62a6" };

/** Ống kim loại tròn: viền tối, thân, mặt sáng, dải phản chiếu, bóng dưới. */
const Tube = ({ d, w }: { d: string; w: number }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
    <path d={d} stroke={C.edge} strokeWidth={w + 2.2} />
    <path d={d} stroke={C.shade} strokeWidth={w} />
    <path d={d} stroke={C.base} strokeWidth={w * 0.78} transform={`translate(0 ${-w * 0.08})`} />
    <path d={d} stroke={C.mid} strokeWidth={w * 0.42} transform={`translate(0 ${-w * 0.18})`} />
    <path d={d} stroke={C.hi} strokeWidth={Math.max(0.8, w * 0.14)} transform={`translate(0 ${-w * 0.27})`} opacity={0.95} />
  </g>
);

/** Khâu nối (vòng bọc) trên đoạn ống thẳng: ngang (h) hoặc dọc (v). */
const Ferrule = ({ id, x, y, w, v = false, len = 9 }: { id: string; x: number; y: number; w: number; v?: boolean; len?: number }) =>
  v ? <rect x={x - w / 2 - 1.6} y={y - len / 2} width={w + 3.2} height={len} rx={1.5} fill={`url(#${id}-band)`} stroke={C.edge} strokeWidth={0.8} />
    : <rect x={x - len / 2} y={y - w / 2 - 1.6} width={len} height={w + 3.2} rx={1.5} fill={`url(#${id}-bandv)`} stroke={C.edge} strokeWidth={0.8} />;

/** Gradient dùng chung (mỗi hình một tiền tố id để không đụng nhau). */
const Defs = ({ id }: { id: string }) => (
  <defs>
    <linearGradient id={`${id}-cyl`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor={C.edge} />
      <stop offset=".18" stopColor={C.shade} />
      <stop offset=".36" stopColor={C.mid} />
      <stop offset=".46" stopColor={C.hi} />
      <stop offset=".6" stopColor={C.base} />
      <stop offset="1" stopColor={C.edge} />
    </linearGradient>
    <linearGradient id={`${id}-band`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor={C.shade} />
      <stop offset=".4" stopColor={C.hi} />
      <stop offset="1" stopColor={C.shade} />
    </linearGradient>
    <linearGradient id={`${id}-bandv`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={C.hi} />
      <stop offset=".45" stopColor={C.mid} />
      <stop offset="1" stopColor={C.shade} />
    </linearGradient>
    <linearGradient id={`${id}-bell`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={C.hi} />
      <stop offset=".2" stopColor={C.mid} />
      <stop offset=".55" stopColor={C.base} />
      <stop offset=".85" stopColor={C.shade} />
      <stop offset="1" stopColor={C.edge} />
    </linearGradient>
    <linearGradient id={`${id}-bellh`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor={C.edge} />
      <stop offset=".25" stopColor={C.base} />
      <stop offset=".45" stopColor={C.hi} />
      <stop offset=".7" stopColor={C.mid} />
      <stop offset="1" stopColor={C.shade} />
    </linearGradient>
    <radialGradient id={`${id}-throat`} cx="50%" cy="50%" r="50%">
      <stop offset="0" stopColor="#1a1c4a" />
      <stop offset=".55" stopColor="#4a519a" />
      <stop offset=".88" stopColor={C.mid} />
      <stop offset="1" stopColor={C.hi} />
    </radialGradient>
  </defs>
);

/** Miệng thổi bạc, hướng sang phải (ống nối vào bên phải). */
const Mouthpiece = ({ id, x, y, s = 1, rot = 0 }: { id: string; x: number; y: number; s?: number; rot?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <path d="M0 -9 Q8 -8 12 -3 H36 V3 H12 Q8 8 0 9 Z" fill={`url(#${id}-bandv)`} stroke={C.edge} strokeWidth={0.9} />
    <ellipse cx="0" cy="0" rx="2.6" ry="9" fill={`url(#${id}-throat)`} stroke={C.edge} strokeWidth={0.8} />
  </g>
);

/** Loa kèn mở về bên phải: từ (x0, y) bán kính r0 tới (x1, y) bán kính r1. */
const BellRight = ({ id, x0, x1, y, r0, r1 }: { id: string; x0: number; x1: number; y: number; r0: number; r1: number }) => {
  const k = x0 + (x1 - x0) * 0.62;
  return (
    <g>
      <path d={`M${x0} ${y - r0} Q${k} ${y - r0 - 2} ${x1} ${y - r1} L${x1} ${y + r1} Q${k} ${y + r0 + 2} ${x0} ${y + r0} Z`} fill={`url(#${id}-bell)`} stroke={C.edge} strokeWidth={1.2} />
      <path d={`M${x0 + 4} ${y - r0 + 1.5} Q${k} ${y - r0} ${x1 - 6} ${y - r1 + 6}`} fill="none" stroke={C.hi} strokeWidth={1.8} opacity={0.9} />
      <ellipse cx={x1} cy={y} rx={r1 * 0.2} ry={r1} fill={`url(#${id}-throat)`} stroke={C.edge} strokeWidth={1.2} />
      <ellipse cx={x1} cy={y} rx={r1 * 0.2} ry={r1} fill="none" stroke={C.hi} strokeWidth={1.2} opacity={0.8} />
    </g>
  );
};

/** Một van piston: ống van, thân piston, nút bấm; nhấn xuống khi thế bấm có van này. */
const Valve = ({ id, n, x, top, h, down, w = 20 }: { id: string; n: number; x: number; top: number; h: number; down: boolean; w?: number }) => (
  <g className={`bi-valve${down ? " down" : ""}`} data-valve={n}>
    <rect x={x - w / 2} y={top} width={w} height={h} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.9} />
    <rect x={x - w / 2 - 2} y={top - 6} width={w + 4} height={9} rx={2} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.8} />
    <rect x={x - w / 2 - 1.5} y={top + h * 0.42} width={w + 3} height={4} rx={1} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.6} />
    <rect x={x - w / 2 - 2} y={top + h - 3} width={w + 4} height={8} rx={2} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.8} />
    <g className="bi-piston">
      <rect x={x - 2.2} y={top - 22} width={4.4} height={17} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.6} />
      <rect x={x - w * 0.42} y={top - 28} width={w * 0.84} height={6} rx={2.5} className="bi-cap" style={{ fill: down ? undefined : `url(#${id}-cyl)` }} />
    </g>
    <text x={x} y={top - 35} textAnchor="middle" className="bi-num">{n}</text>
  </g>
);

function Trumpet({ valves }: { valves: Set<string> }) {
  const id = "bt";
  const vx = [196, 224, 252];
  return (
    <svg viewBox="0 0 440 185" className="bi-svg" role="img" aria-label="Trumpet ba van">
      <Defs id={id} />
      {/* Vòng lớn bên trái nối ống dẫn hơi */}
      <Tube d="M190 142 H122 Q98 142 98 120 Q98 98 122 98" w={9} />
      {/* Ống chỉnh âm chính bên phải */}
      <Tube d="M258 114 H318 Q340 114 340 130 Q340 146 318 146 H258" w={8.5} />
      {/* Ống van 2–3 dưới cụm van */}
      <Tube d="M224 150 V162 Q224 170 232 170 H244 Q252 170 252 162 V150" w={6} />
      {/* Ống ra loa */}
      <Tube d="M258 80 H326" w={9} />
      <BellRight id={id} x0={322} x1={432} y={80} r0={5.5} r1={46} />
      {/* Ống dẫn hơi từ miệng thổi */}
      <Tube d="M44 98 H190" w={7.5} />
      <Mouthpiece id={id} x={10} y={98} />
      <Ferrule id={id} x={62} y={98} w={7.5} len={12} />
      <Ferrule id={id} x={150} y={98} w={7.5} />
      <Ferrule id={id} x={140} y={142} w={9} />
      <Ferrule id={id} x={300} y={80} w={9} />
      <Ferrule id={id} x={292} y={114} w={8.5} />
      <Ferrule id={id} x={292} y={146} w={8.5} />
      {/* Móc ngón út và vòng ngón áp út */}
      <path d="M276 76 V62 Q276 55 283 55 Q290 55 290 60" fill="none" stroke={C.base} strokeWidth={2.6} strokeLinecap="round" />
      <circle cx="306" cy="130" r="6" fill="none" stroke={C.base} strokeWidth={2.4} />
      {vx.map((x, i) => <Valve key={x} id={id} n={i + 1} x={x} top={70} h={78} down={valves.has(String(i + 1))} />)}
    </svg>
  );
}

/** Kèn đồng trầm đứng (tuba, baritone): loa hướng lên, ba van phía trước. */
function UprightBrass({ valves, name, small }: { valves: Set<string>; name: string; small?: boolean }) {
  const id = small ? "bu2" : "bu";
  const bw = small ? 34 : 46;
  return (
    <svg viewBox="0 0 260 300" className="bi-svg bi-tall" role="img" aria-label={name}>
      <Defs id={id} />
      <Tube d="M196 214 Q196 274 132 274 Q72 274 72 214 V160" w={small ? 20 : 24} />
      <Tube d="M72 160 Q72 128 100 128 H150" w={10} />
      <Tube d="M150 202 H112 Q92 202 92 222 Q92 242 112 242 H176" w={8} />
      <Tube d="M48 96 Q64 106 72 128" w={6.5} />
      <Mouthpiece id={id} x={30} y={86} rot={28} s={0.75} />
      <Ferrule id={id} x={72} y={176} w={small ? 20 : 24} v />
      <Ferrule id={id} x={128} y={242} w={8} />
      <rect x={194 - bw * 0.45} y="84" width={bw * 0.9} height="136" rx={bw * 0.4} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={1.2} />
      <path d={`M${194 - bw} 22 L${194 + bw} 22 Q${194 + bw * 0.5} 46 ${194 + bw * 0.38} 88 L${194 - bw * 0.38} 88 Q${194 - bw * 0.5} 46 ${194 - bw} 22 Z`} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={1.2} />
      <ellipse cx="194" cy="22" rx={bw} ry="8.5" fill={`url(#${id}-throat)`} stroke={C.edge} strokeWidth={1.2} />
      <ellipse cx="194" cy="22" rx={bw} ry="8.5" fill="none" stroke={C.hi} strokeWidth={1.1} opacity={0.8} />
      <rect x={194 - bw * 0.5} y="150" width={bw} height="7" rx="2" fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.8} />
      {[98, 124, 150].map((x, i) => <Valve key={x} id={id} n={i + 1} x={x} top={140} h={62} w={19} down={valves.has(String(i + 1))} />)}
    </svg>
  );
}

/** Helicon: thân ống cuộn tròn quanh vai, loa mở sang phải, cụm van ở giữa vòng. */
function Helicon({ valves, name }: { valves: Set<string>; name: string }) {
  const id = "bh";
  return (
    <svg viewBox="0 0 320 290" className="bi-svg bi-tall bi-wide" role="img" aria-label={name}>
      <Defs id={id} />
      {/* Vòng ống lớn: từ chân loa phía trên đi vòng trái, xuống dưới, lên bên phải */}
      <Tube d="M196 70 Q156 52 118 62 Q46 84 44 160 Q46 246 140 256 Q226 258 246 184 Q252 160 240 140" w={24} />
      <Ferrule id={id} x={45} y={160} w={24} v len={11} />
      <Ferrule id={id} x={140} y={256} w={24} len={11} />
      {/* Ống trong nối cụm van */}
      <Tube d="M240 140 Q232 136 214 136 H186" w={10} />
      <Tube d="M118 208 H96 Q84 208 84 194 Q84 180 96 180 H112" w={8} />
      <Tube d="M178 208 H212 Q226 208 226 194 Q226 180 212 180 H190" w={8} />
      {/* Ống dẫn hơi + miệng thổi (trong vòng, hướng sang trái) */}
      <Tube d="M122 100 H182 Q196 100 196 114 V136" w={6} />
      <Mouthpiece id={id} x={92} y={100} s={0.8} />
      {/* Loa */}
      <BellRight id={id} x0={190} x1={304} y={74} r0={14} r1={58} />
      <Ferrule id={id} x={200} y={74} w={28} len={12} />
      {[126, 150, 174].map((x, i) => <Valve key={x} id={id} n={i + 1} x={x} top={152} h={60} w={18} down={valves.has(String(i + 1))} />)}
    </svg>
  );
}

function Trombone({ position }: { position: string }) {
  const id = "bb";
  const pos = position && /\d/.test(position) ? position : "";
  const shift = pos ? slideFraction(pos) * 100 : 0;
  return (
    <svg viewBox="0 0 450 180" className="bi-svg" role="img" aria-label={`Trombone${pos ? `, vị trí ${pos}` : ""}`}>
      <Defs id={id} />
      {/* Phần loa: ống chỉnh âm cong bên trái, ống loa phía trên */}
      <Tube d="M128 56 H34 Q16 56 16 74 Q16 92 34 92 H132" w={8} />
      <Tube d="M128 56 H232" w={8} />
      <BellRight id={id} x0={226} x1={300} y={56} r0={5} r1={42} />
      <Ferrule id={id} x={46} y={56} w={8} />
      <Ferrule id={id} x={46} y={92} w={8} />
      <Ferrule id={id} x={112} y={56} w={8} />
      <rect x="60" y="58" width="4" height="32" fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.6} />
      <rect x="140" y="58" width="4" height="48" fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.6} />
      {/* Ống trong cố định của cần kéo */}
      <Tube d="M132 108 H300" w={5} />
      <Tube d="M132 128 H300" w={5} />
      <Mouthpiece id={id} x={98} y={128} s={0.9} />
      <circle cx="138" cy="100" r="7" fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.8} />
      {/* Cần kéo (trượt theo vị trí) */}
      <g className="bi-slide" style={{ transform: `translateX(${shift}px)` }}>
        <Tube d="M190 108 H316 Q332 108 332 118 Q332 128 316 128 H190" w={8} />
        <Ferrule id={id} x={194} y={108} w={8} />
        <Ferrule id={id} x={194} y={128} w={8} />
        <Ferrule id={id} x={308} y={108} w={8} />
        <Ferrule id={id} x={308} y={128} w={8} />
        <rect x="206" y="110" width="5" height="16" fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.6} />
        <circle cx="336" cy="118" r="2.6" fill="#1a1c4a" />
      </g>
      {/* Vạch vị trí 1…7 (theo tay cầm) */}
      {[1, 2, 3, 4, 5, 6, 7].map((p) => {
        const x = 208.5 + slideFraction(String(p)) * 100;
        const on = pos && Math.round(parseFloat(pos)) === p;
        return (
          <g key={p} className={`bi-pos${on ? " on" : ""}`}>
            <line x1={x} y1={146} x2={x} y2={156} />
            <text x={x} y={172} textAnchor="middle">{p}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Hình kèn gỗ nhỏ đặt cạnh bảng thế bấm, cùng bảng màu. */
function WoodwindArt({ sax }: { sax: boolean }) {
  const id = sax ? "bws" : "bwc";
  if (sax) {
    return (
      <svg viewBox="0 0 110 230" className="bi-ww" role="img" aria-label="Saxophone">
        <Defs id={id} />
        <Tube d="M20 18 Q38 10 48 30" w={6} />
        <path d="M44 24 L58 30 L60 160 Q60 206 38 206 Q16 206 18 176" fill="none" stroke={C.edge} strokeWidth={24} strokeLinecap="round" />
        <path d="M44 24 L58 30 L60 160 Q60 206 38 206 Q16 206 18 176" fill="none" stroke={`url(#${id}-cyl)`} strokeWidth={21} strokeLinecap="round" />
        <path d="M6 150 L30 150 L28 178 L8 178 Z" fill={`url(#${id}-bellh)`} stroke={C.edge} strokeWidth={1} transform="rotate(-8 18 164)" />
        <ellipse cx="17" cy="148" rx="15" ry="5" fill={`url(#${id}-throat)`} stroke={C.edge} strokeWidth={1} transform="rotate(-8 18 164)" />
        {[56, 74, 92, 116, 134, 152].map((y, i) => <circle key={y} cx={i < 3 ? 70 : 72} cy={y} r={5} fill={`url(#${id}-bandv)`} stroke={C.edge} strokeWidth={0.8} />)}
        <path d="M14 14 L24 20" stroke="#1a1c4a" strokeWidth={4} strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 70 230" className="bi-ww" role="img" aria-label="Clarinet">
      <Defs id={id} />
      <rect x="27" y="8" width="14" height="20" rx="4" fill="#20234a" />
      <rect x="28" y="26" width="12" height="166" fill="#262a55" stroke="#121433" strokeWidth={1} />
      <rect x="30" y="26" width="3" height="166" fill="rgba(255,255,255,.18)" />
      {[30, 72, 112, 150, 188].map((y) => <rect key={y} x="26" y={y} width="16" height="5" rx="1.5" fill={`url(#${id}-band)`} stroke={C.edge} strokeWidth={0.6} />)}
      <path d="M28 192 L40 192 Q46 214 54 222 L14 222 Q22 214 28 192 Z" fill="#262a55" stroke="#121433" strokeWidth={1} />
      <rect x="13" y="220" width="42" height="5" rx="2" fill={`url(#${id}-band)`} stroke={C.edge} strokeWidth={0.6} />
      {[50, 62, 86, 124, 136, 160].map((y) => <circle key={y} cx="34" cy={y} r="3.6" fill={`url(#${id}-bandv)`} stroke={C.edge} strokeWidth={0.6} />)}
    </svg>
  );
}

function Woodwind({ profile, midi }: { profile: BrassProfile; midi: number | null }) {
  const prefix = profile.prefix ?? "";
  const ok = midi !== null && midi >= (profile.min ?? 0) && midi <= (profile.max ?? 0);
  const src = `/images/brass/fingering/${prefix}-${ok ? midi : profile.min}.png`;
  const pattern = ok ? WOODWIND_KEYS[prefix]?.[midi!] ?? "0" : "";
  const ys = prefix.startsWith("clarinet") ? [32, 40, 51, 70, 79, 88].map((y) => (y / 112) * 100) : [24, 35, 46, 92, 104, 114].map((y) => (y / 145) * 100);
  return (
    <div className="bi-wwrow">
    <WoodwindArt sax={prefix.includes("saxophone")} />
    <div className={`bi-chart${ok || midi === null ? "" : " out"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={ok ? "Hình thế bấm" : "Ngoài bảng thế bấm"} />
      <div className="bi-keys" aria-hidden>
        {ys.map((y, i) => <b key={i} style={{ top: `${y}%` }} className={pattern.includes(String(i + 1)) ? "closed" : ""}>{i + 1}</b>)}
      </div>
      {midi !== null && !ok && <small>Ngoài phạm vi bảng tham chiếu</small>}
    </div>
    </div>
  );
}

export default function BrassInstrument({ profile, value, midi, label }: Props) {
  const valves = new Set(value.replace(/[^1-9]/g, "").split(""));
  return (
    <div className={`brass-instrument kind-${profile.kind}`} aria-label={label}>
      {profile.kind === "valves" && <Trumpet valves={valves} />}
      {profile.kind === "tall" && (profile.id.startsWith("helicon") ? <Helicon valves={valves} name={profile.name} />
        : <UprightBrass valves={valves} name={profile.name} small={profile.id.startsWith("baritone")} />)}
      {profile.kind === "slide" && <Trombone position={value} />}
      {profile.kind === "chart" && <Woodwind profile={profile} midi={midi} />}
      {profile.kind === "custom" && <div className="bi-custom">{value || "—"}</div>}
    </div>
  );
}

/** Chữ mô tả thế bấm cho người học. */
export function fingeringText(profile: BrassProfile, value: string, resting: boolean): string {
  if (resting) return "Nghỉ";
  if (!value) return profile.kind === "chart" ? "Xem hình" : "Ngoài bảng thế bấm";
  if (profile.kind === "slide") return `Vị trí ${value}`;
  if (profile.kind === "valves" || profile.kind === "tall") return value === "0" ? "Không bấm van (0)" : `Van ${value.split("").join(" + ")}`;
  if (profile.kind === "chart") return value === "0" ? "Mở phím" : `Phím ${value.split("").join(" ")}`;
  return value;
}
