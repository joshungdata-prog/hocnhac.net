"use client";
/**
 * Hình nhạc cụ của bè đang học, chỉ thế bấm của nốt hiện tại:
 * van bấm (trumpet, tuba, baritone, helicon) nhấn xuống và sáng tím, cần kéo trombone trượt tới vị trí,
 * kèn gỗ hiện hình thế bấm theo nốt viết kèm sáu phím chính đóng/mở.
 */
import { altoKeys, slideFraction, WOODWIND_KEYS, type BrassProfile } from "@hocnhac/music-engine";
import AltoSax from "./AltoSax";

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
    {/* Cần piston vẽ trước thân van: bấm xuống thì cần tụt vào trong nắp, chỉ còn núm bấm sát nắp van. */}
    <g className="bi-piston">
      <rect x={x - 2.2} y={top - 22} width={4.4} height={24} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.6} />
      <rect x={x - w * 0.42} y={top - 28} width={w * 0.84} height={6} rx={2.5} className="bi-cap" style={{ fill: down ? undefined : `url(#${id}-cyl)` }} />
    </g>
    <rect x={x - w / 2} y={top} width={w} height={h} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.9} />
    <rect x={x - w / 2 - 2} y={top - 6} width={w + 4} height={9} rx={2} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.8} />
    <rect x={x - w / 2 - 1.5} y={top + h * 0.42} width={w + 3} height={4} rx={1} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.6} />
    <rect x={x - w / 2 - 2} y={top + h - 3} width={w + 4} height={8} rx={2} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.8} />
    <text x={x} y={top - 35} textAnchor="middle" className="bi-num">{n}</text>
  </g>
);

function Trumpet({ valves }: { valves: Set<string> }) {
  const id = "bt";
  const vx = [181, 203, 225];
  return (
    <svg viewBox="0 0 440 185" className="bi-svg" role="img" aria-label="Trumpet ba van">
      <Defs id={id} />
      {/* Vòng lớn bên trái (nối van 1 về ống dẫn hơi) */}
      <Tube d="M176 92 H96 Q76 92 76 114 Q76 137 98 137 H120" w={8.5} />
      {/* Ống van 1 (chữ U dưới bên trái) */}
      <Tube d="M182 123 H124 Q114 123 114 130.5 Q114 138 124 138 H182" w={6.5} />
      {/* Ống van 3 (chữ U bên phải) và vòng chỉnh âm chính lớn bên phải */}
      <Tube d="M226 121 H312 Q320 121 320 129.5 Q320 138 312 138 H226" w={6.5} />
      <Tube d="M300 82 H318 Q340 82 340 109 Q340 137 318 137 H300" w={8.5} />
      {/* Loa và ống loa (nằm sau, phía trên ống dẫn hơi) */}
      <Tube d="M226 79 H262" w={8} />
      <BellRight id={id} x0={252} x1={426} y={84} r0={5.5} r1={55} />
      {/* Ống dẫn hơi: từ miệng thổi chạy dài phía trên, ngang qua cụm van tới vòng bên phải */}
      <Tube d="M44 81 H302" w={7.5} />
      <Mouthpiece id={id} x={12} y={81} />
      <Ferrule id={id} x={48} y={81} w={7.5} len={7} />
      <Ferrule id={id} x={72} y={81} w={7.5} len={10} />
      <Ferrule id={id} x={156} y={81} w={7.5} />
      <Ferrule id={id} x={286} y={82} w={8.5} />
      <Ferrule id={id} x={126} y={137} w={8.5} len={7} />
      <Ferrule id={id} x={130} y={123} w={6.5} />
      <Ferrule id={id} x={130} y={138} w={6.5} />
      <Ferrule id={id} x={280} y={121} w={6.5} />
      <Ferrule id={id} x={286} y={138} w={6.5} />
      {/* Thanh giằng */}
      <rect x="153.5" y="86" width="3" height="32" fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.5} />
      <rect x="307.5" y="87" width="3" height="31" fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.5} />
      {/* Móc ngón út và vòng ngón áp út */}
      <path d="M245 78 V64 Q245 58 251 58 Q257 58 257 63" fill="none" stroke={C.base} strokeWidth={2.6} strokeLinecap="round" />
      <path d="M245 78 V64 Q245 58 251 58" fill="none" stroke={C.hi} strokeWidth={0.8} strokeLinecap="round" />
      <circle cx="255" cy="105" r="7.5" fill="none" stroke={C.edge} strokeWidth={3.2} />
      <circle cx="255" cy="105" r="7.5" fill="none" stroke={C.mid} strokeWidth={1.8} />
      {vx.map((x, i) => <Valve key={x} id={id} n={i + 1} x={x} top={70} h={92} w={17} down={valves.has(String(i + 1))} />)}
    </svg>
  );
}

/** Tuba / bass (và baritone, bản nhỏ hơn): loa lớn hướng lên, thân ống xuống vòng đáy tròn, cụm van giữa, ống dẫn hơi ra bên phải. */
function UprightBrass({ valves, name, small }: { valves: Set<string>; name: string; small?: boolean }) {
  const id = small ? "bu2" : "bu";
  const br = small ? 44 : 60; // bán kính miệng loa
  const tw = small ? 22 : 28;
  return (
    <svg viewBox="0 0 270 320" className="bi-svg bi-tall" role="img" aria-label={name}>
      <Defs id={id} />
      {/* Vòng đáy lớn: thân ống bên phải đi xuống, vòng qua đáy, lên bên trái vào cụm van */}
      <Tube d="M172 150 V232 Q172 292 116 292 Q60 292 60 232 V178 Q60 158 80 158 H88" w={tw} />
      <Ferrule id={id} x={60} y={200} w={tw} v len={10} />
      <Ferrule id={id} x={116} y={292} w={tw} len={10} />
      {/* Ống van dưới cụm van */}
      <Tube d="M92 222 V246 Q92 258 104 258 H124 Q136 258 136 246 V222" w={8} />
      <Tube d="M114 222 V236 Q114 244 122 244 H150 Q158 244 158 236 V200 H142" w={6.5} />
      {/* Ống nối cụm van lên thân loa */}
      <Tube d="M138 164 H160" w={10} />
      {/* Thân côn và loa hướng lên */}
      <path d={`M156 152 L152 112 C150 76 ${172 - br * 0.35} 46 ${172 - br} 26 L${172 + br} 26 C${172 + br * 0.35} 46 194 76 192 112 L188 152 Z`} fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={1.2} />
      <path d={`M155 140 L153 112 C152 80 ${172 - br * 0.4} 50 ${172 - br + 8} 30`} fill="none" stroke={C.hi} strokeWidth={1.6} opacity={0.75} />
      <ellipse cx="172" cy="26" rx={br} ry={br * 0.17} fill={`url(#${id}-throat)`} stroke={C.edge} strokeWidth={1.2} />
      <ellipse cx="172" cy="26" rx={br} ry={br * 0.17} fill="none" stroke={C.hi} strokeWidth={1.1} opacity={0.8} />
      <rect x="151" y="112" width="42" height="7" rx="2" fill={`url(#${id}-cyl)`} stroke={C.edge} strokeWidth={0.8} />
      {/* Ống dẫn hơi ra bên phải, miệng thổi hướng sang phải */}
      <Tube d="M136 180 Q190 182 206 168 Q214 160 226 158" w={6} />
      <Mouthpiece id={id} x={256} y={158} rot={180} s={0.85} />
      <Ferrule id={id} x={190} y={176} w={6} len={7} />
      {[92, 114, 136].map((x, i) => <Valve key={x} id={id} n={i + 1} x={x} top={150} h={74} w={18} down={valves.has(String(i + 1))} />)}
    </svg>
  );
}

/** Sousaphone / Helicon: thân ống cuộn quanh người, loa lớn hướng ra trước ở trên cao, cụm van bên phải. */
function Sousaphone({ valves, name }: { valves: Set<string>; name: string }) {
  const id = "bs";
  return (
    <svg viewBox="0 0 300 330" className="bi-svg bi-tall bi-wide" role="img" aria-label={name}>
      <Defs id={id} />
      {/* Vòng ống lớn quanh người */}
      <Tube d="M96 168 Q36 186 38 236 Q42 302 140 308 Q236 310 250 250 Q258 212 222 192" w={26} />
      <Ferrule id={id} x={140} y={308} w={26} len={11} />
      <Ferrule id={id} x={40} y={240} w={26} v len={11} />
      {/* Cổ ngỗng đi lên loa */}
      <Tube d="M96 168 Q120 160 122 136 Q124 112 140 102" w={20} />
      <Ferrule id={id} x={122} y={136} w={20} v len={10} />
      {/* Loa hướng ra trước: thân côn + miệng loa tròn */}
      <path d="M128 112 L150 92 Q170 40 206 18 Q256 4 270 52 Q278 96 236 124 Q196 136 170 120 Z" fill={`url(#${id}-bell)`} stroke={C.edge} strokeWidth={1.2} />
      <ellipse cx="216" cy="70" rx="50" ry="56" fill={`url(#${id}-throat)`} stroke={C.edge} strokeWidth={1.4} transform="rotate(-18 216 70)" />
      <ellipse cx="216" cy="70" rx="50" ry="56" fill="none" stroke={C.hi} strokeWidth={2} opacity={0.85} transform="rotate(-18 216 70)" />
      <ellipse cx="216" cy="70" rx="40" ry="45" fill="none" stroke={C.mid} strokeWidth={1} opacity={0.6} transform="rotate(-18 216 70)" />
      {/* Ống trong nối cụm van */}
      <Tube d="M222 192 Q206 184 196 194" w={10} />
      <Tube d="M178 252 V266 Q178 274 186 274 H210 Q218 274 218 266 V252" w={7} />
      <Tube d="M198 252 V260 Q198 266 204 266 H232 Q240 266 240 258 V226 H222" w={6} />
      {/* Ống dẫn hơi và miệng thổi (hướng vào người chơi, bên trái) */}
      <Tube d="M176 214 H150 Q132 214 128 200" w={6} />
      <Mouthpiece id={id} x={106} y={196} s={0.8} rot={18} />
      {[178, 198, 218].map((x, i) => <Valve key={x} id={id} n={i + 1} x={x} top={196} h={58} w={16} down={valves.has(String(i + 1))} />)}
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

/** Saxophone: hình vẽ có từng phím, phím trong thế bấm sáng cam (thế bấm theo nốt viết, chung cho các loại sax). */
function SaxArt({ profile, midi }: { profile: BrassProfile; midi: number | null }) {
  const keys = altoKeys(midi);
  return (
    <div className="bi-saxrow">
      <AltoSax lit={keys} label={profile.name} dim={midi !== null && !keys} />
      {midi !== null && !keys && <small className="bi-out">Ngoài tầm {profile.name}</small>}
    </div>
  );
}

export default function BrassInstrument({ profile, value, midi, label }: Props) {
  const valves = new Set(value.replace(/[^1-9]/g, "").split(""));
  return (
    <div className={`brass-instrument kind-${profile.kind}`} aria-label={label}>
      {profile.kind === "valves" && <Trumpet valves={valves} />}
      {profile.kind === "tall" && (/helicon|sousa/.test(profile.id) ? <Sousaphone valves={valves} name={profile.name} />
        : <UprightBrass valves={valves} name={profile.name} small={profile.id.startsWith("baritone")} />)}
      {profile.kind === "slide" && <Trombone position={value} />}
      {profile.kind === "chart" && (profile.prefix ?? "").includes("saxophone")
        ? <SaxArt profile={profile} midi={midi} />
        : profile.kind === "chart" && <Woodwind profile={profile} midi={midi} />}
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
