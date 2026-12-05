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

/** Ống đồng tròn: viền tối, thân vàng, dải sáng, vệt phản chiếu (giả khối trụ như ảnh chụp). */
const Tube = ({ d, w }: { d: string; w: number }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
    <path d={d} stroke="#5e3f08" strokeWidth={w + 2.4} />
    <path d={d} stroke="#b47e17" strokeWidth={w} />
    <path d={d} stroke="#e2b245" strokeWidth={w * 0.62} transform={`translate(0 ${-w * 0.12})`} />
    <path d={d} stroke="#fff4c4" strokeWidth={Math.max(1, w * 0.16)} transform={`translate(0 ${-w * 0.26})`} opacity={0.9} />
  </g>
);

/** Gradient dùng chung cho kèn: đồng sơn mài, crôm, khảm trai. */
const Defs = ({ id }: { id: string }) => (
  <defs>
    <linearGradient id={`${id}-cyl`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#7a5410" />
      <stop offset=".22" stopColor="#d9a43a" />
      <stop offset=".38" stopColor="#fff1bd" />
      <stop offset=".55" stopColor="#d8a239" />
      <stop offset="1" stopColor="#6e4a0c" />
    </linearGradient>
    <linearGradient id={`${id}-bell`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#fff0b8" />
      <stop offset=".18" stopColor="#f0c55a" />
      <stop offset=".55" stopColor="#c48a1f" />
      <stop offset=".8" stopColor="#e8b84a" />
      <stop offset="1" stopColor="#7a5410" />
    </linearGradient>
    <radialGradient id={`${id}-throat`} cx="50%" cy="50%" r="50%">
      <stop offset="0" stopColor="#3b2603" />
      <stop offset=".55" stopColor="#8a5f12" />
      <stop offset=".85" stopColor="#e6b64a" />
      <stop offset="1" stopColor="#fff1bd" />
    </radialGradient>
    <linearGradient id={`${id}-silver`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset=".45" stopColor="#a9b2ba" />
      <stop offset=".6" stopColor="#eef2f5" />
      <stop offset="1" stopColor="#5f6870" />
    </linearGradient>
    <radialGradient id={`${id}-pearl`} cx="40%" cy="30%" r="80%">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset=".6" stopColor="#efe9dc" />
      <stop offset="1" stopColor="#bfb5a2" />
    </radialGradient>
  </defs>
);

/** Một van piston: ống van đồng, thân piston, nút bấm khảm trai; nhấn xuống khi thế bấm có van này. */
const Valve = ({ id, n, x, top, h, down, w = 22 }: { id: string; n: number; x: number; top: number; h: number; down: boolean; w?: number }) => (
  <g className={`bi-valve${down ? " down" : ""}`} data-valve={n}>
    <rect x={x - w / 2} y={top} width={w} height={h} rx={3} fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={1} />
    <rect x={x - w / 2 - 1.5} y={top + 4} width={w + 3} height={5} rx={2} fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={0.8} />
    <rect x={x - w / 2 - 1.5} y={top + h - 9} width={w + 3} height={9} rx={2} fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={0.8} />
    <rect x={x - w / 2 - 2} y={top - 5} width={w + 4} height={7} rx={2.5} fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={0.8} />
    <g className="bi-piston">
      <rect x={x - 2.2} y={top - 22} width={4.4} height={18} fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={0.6} />
      <ellipse cx={x} cy={top - 24} rx={w * 0.42} ry={4.2} fill="#8a6418" />
      <ellipse cx={x} cy={top - 26} rx={w * 0.42} ry={4.2} className="bi-cap" style={{ fill: down ? undefined : `url(#${id}-pearl)` }} />
    </g>
    <text x={x} y={top - 36} textAnchor="middle" className="bi-num">{n}</text>
  </g>
);

function Trumpet({ valves }: { valves: Set<string> }) {
  const id = "bt";
  const vx = [190, 218, 246];
  return (
    <svg viewBox="0 0 420 175" className="bi-svg" role="img" aria-label="Trumpet ba van">
      <Defs id={id} />
      {/* Ống ra loa: từ cụm van vòng ra sau rồi chạy dọc phía trên tới loa */}
      <Tube d="M180 104 H86 Q60 104 60 82 Q60 60 86 60 H312" w={9} />
      {/* Ống chỉnh âm chính phía trước cụm van */}
      <Tube d="M256 92 H312 Q334 92 334 110 Q334 128 312 128 H256" w={8.5} />
      {/* Ống van 3 và van 1 */}
      <Tube d="M246 132 V150 Q246 160 236 160 H210 Q200 160 200 150" w={6.5} />
      <Tube d="M190 132 V146 Q190 152 182 152 H172 Q166 152 166 146 V132" w={6} />
      <circle cx="232" cy="164" r="4" fill="none" stroke="#b47e17" strokeWidth={2.2} />
      {/* Loa kèn */}
      <path d="M306 54 Q356 52 398 18 L398 106 Q356 70 306 68 Z" fill={`url(#${id}-bell)`} stroke="#5e3f08" strokeWidth={1.4} />
      <path d="M312 56 Q356 54 392 26" fill="none" stroke="#fff4c4" strokeWidth={2} opacity={0.8} />
      <ellipse cx="398" cy="62" rx="9" ry="44" fill={`url(#${id}-throat)`} stroke="#6e4a0c" strokeWidth={1.6} />
      <ellipse cx="398" cy="62" rx="9" ry="44" fill="none" stroke="#fff1bd" strokeWidth={1} opacity={0.7} />
      {/* Ống dẫn hơi từ miệng thổi */}
      <Tube d="M44 84 H120 Q150 84 168 90" w={7} />
      {/* Miệng thổi bạc */}
      <path d="M8 76 Q18 78 22 81 H46 V87 H22 Q18 90 8 92 Z" fill={`url(#${id}-silver)`} stroke="#4e565e" strokeWidth={0.8} />
      <ellipse cx="8" cy="84" rx="3" ry="8" fill="#d9dee2" stroke="#4e565e" strokeWidth={0.8} />
      {/* Móc ngón út */}
      <path d="M150 84 Q150 74 160 74" fill="none" stroke="#b47e17" strokeWidth={2.4} strokeLinecap="round" />
      {vx.map((x, i) => <Valve key={x} id={id} n={i + 1} x={x} top={64} h={70} down={valves.has(String(i + 1))} />)}
    </svg>
  );
}

function LowBrass({ valves, name }: { valves: Set<string>; name: string }) {
  const id = "bl";
  return (
    <svg viewBox="0 0 260 300" className="bi-svg bi-tall" role="img" aria-label={name}>
      <Defs id={id} />
      {/* Ống thân lớn: vòng đáy */}
      <Tube d="M196 212 Q196 272 132 272 Q72 272 72 214 V160" w={24} />
      {/* Ống chỉnh âm và ống phụ phía sau */}
      <Tube d="M72 160 Q72 128 100 128 H150" w={11} />
      <Tube d="M150 196 H112 Q92 196 92 216 Q92 236 112 236 H176" w={8} />
      {/* Ống dẫn hơi và miệng thổi */}
      <Tube d="M44 92 Q62 102 72 128" w={6.5} />
      <path d="M26 82 Q34 84 38 87 L50 94 L47 99 L35 92 Q30 94 23 92 Z" fill={`url(#${id}-silver)`} stroke="#4e565e" strokeWidth={0.8} />
      {/* Thân trụ và loa hướng lên */}
      <rect x="172" y="80" width="44" height="140" rx="20" fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={1.4} />
      <path d="M146 22 L238 22 Q216 46 210 84 L178 84 Q172 46 146 22 Z" fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={1.4} />
      <ellipse cx="192" cy="22" rx="46" ry="9" fill={`url(#${id}-throat)`} stroke="#6e4a0c" strokeWidth={1.6} />
      <rect x="170" y="150" width="48" height="8" rx="3" fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={0.8} />
      {[98, 124, 150].map((x, i) => <Valve key={x} id={id} n={i + 1} x={x} top={136} h={60} w={20} down={valves.has(String(i + 1))} />)}
    </svg>
  );
}

function Trombone({ position }: { position: string }) {
  const id = "bb";
  const pos = position && /\d/.test(position) ? position : "";
  const shift = pos ? slideFraction(pos) * 110 : 0;
  return (
    <svg viewBox="0 0 450 175" className="bi-svg" role="img" aria-label={`Trombone${pos ? `, vị trí ${pos}` : ""}`}>
      <Defs id={id} />
      {/* Phần loa (cố định) và ống cong phía sau */}
      <Tube d="M96 66 H150 Q172 66 172 86 Q172 106 150 106 H112" w={8.5} />
      <path d="M14 34 Q56 50 98 60 L98 72 Q56 82 14 98 Z" fill={`url(#${id}-bell)`} stroke="#5e3f08" strokeWidth={1.4} />
      <ellipse cx="14" cy="66" rx="7" ry="32" fill={`url(#${id}-throat)`} stroke="#6e4a0c" strokeWidth={1.6} />
      {/* Ống trong (cố định), mạ niken */}
      <path d="M150 66 H302 M150 106 H302" stroke={`url(#${id}-silver)`} strokeWidth={5} strokeLinecap="round" />
      <path d="M150 65 H302 M150 105 H302" stroke="#f4f7f9" strokeWidth={1.4} strokeLinecap="round" />
      <path d="M120 100 L104 108 L106 116 L122 108 Z" fill={`url(#${id}-silver)`} stroke="#4e565e" strokeWidth={0.8} />
      {/* Thanh nối tay cầm */}
      <rect x="160" y="70" width="6" height="32" rx="2" fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={0.6} />
      {/* Cần kéo (trượt theo vị trí) */}
      <g className="bi-slide" style={{ transform: `translateX(${shift}px)` }}>
        <Tube d="M178 66 H302 Q328 66 328 86 Q328 106 302 106 H178" w={9.5} />
        <rect x="198" y="70" width="10" height="32" rx="3" fill={`url(#${id}-cyl)`} stroke="#5e3f08" strokeWidth={0.8} />
        <circle cx="336" cy="86" r="3.5" fill="#d9dee2" stroke="#4e565e" strokeWidth={0.8} />
      </g>
      {/* Vạch vị trí 1…7 */}
      {[1, 2, 3, 4, 5, 6, 7].map((p) => {
        const x = 203 + slideFraction(String(p)) * 110;
        const on = pos && Math.round(parseFloat(pos)) === p;
        return (
          <g key={p} className={`bi-pos${on ? " on" : ""}`}>
            <line x1={x} y1={130} x2={x} y2={140} />
            <text x={x} y={157} textAnchor="middle">{p}</text>
          </g>
        );
      })}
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
    <div className={`bi-chart${ok || midi === null ? "" : " out"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={ok ? "Hình thế bấm" : "Ngoài bảng thế bấm"} />
      <div className="bi-keys" aria-hidden>
        {ys.map((y, i) => <b key={i} style={{ top: `${y}%` }} className={pattern.includes(String(i + 1)) ? "closed" : ""}>{i + 1}</b>)}
      </div>
      {midi !== null && !ok && <small>Ngoài phạm vi bảng tham chiếu</small>}
    </div>
  );
}

export default function BrassInstrument({ profile, value, midi, label }: Props) {
  const valves = new Set(value.replace(/[^1-9]/g, "").split(""));
  return (
    <div className={`brass-instrument kind-${profile.kind}`} aria-label={label}>
      {profile.kind === "valves" && <Trumpet valves={valves} />}
      {profile.kind === "tall" && <LowBrass valves={valves} name={profile.name} />}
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
