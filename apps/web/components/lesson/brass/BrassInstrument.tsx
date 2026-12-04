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

const Valve = ({ n, x, y, down, cap = 14 }: { n: number; x: number; y: number; down: boolean; cap?: number }) => (
  <g className={`bi-valve${down ? " down" : ""}`} data-valve={n}>
    <g className="bi-piston">
      <rect x={x - 2.5} y={y - 22} width={5} height={22} rx={2} fill="#c9b27a" />
      <rect x={x - cap / 2} y={y - 28} width={cap} height={8} rx={3} className="bi-cap" />
    </g>
    <text x={x} y={y - 34} textAnchor="middle" className="bi-num">{n}</text>
  </g>
);

function Trumpet({ valves }: { valves: Set<string> }) {
  return (
    <svg viewBox="0 0 420 170" className="bi-svg" role="img" aria-label="Trumpet ba van">
      <defs>
        <linearGradient id="bi-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe99a" />
          <stop offset=".5" stopColor="#e3a92d" />
          <stop offset="1" stopColor="#b57d17" />
        </linearGradient>
      </defs>
      <g fill="none" strokeLinecap="round">
        {/* Ống thổi */}
        <path d="M26 96 H160" stroke="#b9821b" strokeWidth={9} />
        <path d="M26 94 H160" stroke="#f3cf6b" strokeWidth={3} />
        {/* Vòng ống điều chỉnh phía dưới */}
        <path d="M160 124 H112 Q88 124 88 108 Q88 92 108 92" stroke="#c48d22" strokeWidth={9} />
        {/* Ống nối giữa các van */}
        <path d="M160 108 H240" stroke="#c48d22" strokeWidth={8} />
        <path d="M240 124 H298 Q322 124 322 104 Q322 84 298 84 H240" stroke="#c48d22" strokeWidth={9} />
        {/* Ống ra loa */}
        <path d="M240 70 H332" stroke="#b9821b" strokeWidth={11} />
        <path d="M240 67 H332" stroke="#f3cf6b" strokeWidth={3} />
      </g>
      <path d="M330 60 Q370 58 402 26 L402 114 Q370 82 330 80 Z" fill="url(#bi-gold)" stroke="#a7731a" strokeWidth={2} />
      <ellipse cx={402} cy={70} rx={8} ry={44} fill="#f6d77a" stroke="#a7731a" strokeWidth={2} />
      <rect x={14} y={89} width={14} height={14} rx={4} fill="#d8d8d8" stroke="#9aa" />
      {/* Ba ống van */}
      {[172, 200, 228].map((x) => <rect key={x} x={x - 10} y={58} width={20} height={78} rx={6} fill="url(#bi-gold)" stroke="#a7731a" strokeWidth={1.5} />)}
      {[1, 2, 3].map((n, i) => <Valve key={n} n={n} x={172 + i * 28} y={58} down={valves.has(String(n))} />)}
    </svg>
  );
}

function LowBrass({ valves, name }: { valves: Set<string>; name: string }) {
  return (
    <svg viewBox="0 0 260 290" className="bi-svg bi-tall" role="img" aria-label={name}>
      <defs>
        <linearGradient id="bi-gold2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b57d17" />
          <stop offset=".45" stopColor="#ffe99a" />
          <stop offset="1" stopColor="#c58b1d" />
        </linearGradient>
      </defs>
      {/* Loa hướng lên */}
      <path d="M150 20 L232 20 Q214 40 206 78 L178 78 Q170 40 150 20 Z" fill="url(#bi-gold2)" stroke="#a7731a" strokeWidth={2} />
      <ellipse cx={191} cy={20} rx={41} ry={8} fill="#f6d77a" stroke="#a7731a" strokeWidth={2} />
      {/* Thân */}
      <rect x={172} y={76} width={40} height={140} rx={18} fill="url(#bi-gold2)" stroke="#a7731a" strokeWidth={2} />
      <path d="M178 214 Q178 262 128 262 Q70 262 70 214 V150" fill="none" stroke="#c48d22" strokeWidth={22} strokeLinecap="round" />
      <path d="M174 214 Q174 256 128 256 Q76 256 76 214 V150" fill="none" stroke="#f3cf6b" strokeWidth={4} strokeLinecap="round" />
      <path d="M70 150 Q70 120 96 120 H150" fill="none" stroke="#c48d22" strokeWidth={10} />
      <path d="M40 84 Q60 96 70 120" fill="none" stroke="#b9821b" strokeWidth={6} />
      <rect x={32} y={76} width={12} height={12} rx={4} fill="#d8d8d8" stroke="#9aa" />
      {/* Ba van ở mặt trước */}
      {[96, 122, 148].map((x) => <rect key={x} x={x - 9} y={128} width={18} height={62} rx={6} fill="url(#bi-gold2)" stroke="#a7731a" strokeWidth={1.5} />)}
      {[1, 2, 3].map((n, i) => <Valve key={n} n={n} x={96 + i * 26} y={128} down={valves.has(String(n))} cap={13} />)}
    </svg>
  );
}

function Trombone({ position }: { position: string }) {
  const pos = position && /\d/.test(position) ? position : "";
  const shift = pos ? slideFraction(pos) * 110 : 0;
  return (
    <svg viewBox="0 0 450 170" className="bi-svg" role="img" aria-label={`Trombone${pos ? `, vị trí ${pos}` : ""}`}>
      <defs>
        <linearGradient id="bi-gold3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe99a" />
          <stop offset=".5" stopColor="#e3a92d" />
          <stop offset="1" stopColor="#b57d17" />
        </linearGradient>
      </defs>
      {/* Phần loa (cố định) */}
      <path d="M16 40 Q56 52 96 58 L96 74 Q56 80 16 92 Z" fill="url(#bi-gold3)" stroke="#a7731a" strokeWidth={2} />
      <ellipse cx={16} cy={66} rx={7} ry={26} fill="#f6d77a" stroke="#a7731a" strokeWidth={2} />
      <path d="M96 66 H150 Q170 66 170 86 Q170 106 150 106 H118" fill="none" stroke="#c48d22" strokeWidth={8} />
      {/* Ống trong (cố định) */}
      <path d="M150 66 H300 M150 106 H300" stroke="#d9b75a" strokeWidth={6} strokeLinecap="round" />
      <rect x={112} y={100} width={12} height={12} rx={4} fill="#d8d8d8" stroke="#9aa" />
      {/* Cần kéo (trượt theo vị trí) */}
      <g className="bi-slide" style={{ transform: `translateX(${shift}px)` }}>
        <path d="M176 66 H300 Q326 66 326 86 Q326 106 300 106 H176" fill="none" stroke="#c48d22" strokeWidth={10} strokeLinecap="round" />
        <path d="M176 64 H300" fill="none" stroke="#f3cf6b" strokeWidth={3} strokeLinecap="round" />
        <rect x={200} y={70} width={10} height={32} rx={3} fill="#a7731a" />
      </g>
      {/* Vạch vị trí 1…7 */}
      {[1, 2, 3, 4, 5, 6, 7].map((p) => {
        const x = 205 + slideFraction(String(p)) * 110;
        const on = pos && Math.round(parseFloat(pos)) === p;
        return (
          <g key={p} className={`bi-pos${on ? " on" : ""}`}>
            <line x1={x} y1={128} x2={x} y2={138} />
            <text x={x} y={154} textAnchor="middle">{p}</text>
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
