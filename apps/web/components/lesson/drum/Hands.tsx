"use client";
/**
 * Đôi tay người chơi trống (nhìn từ sau lưng): cẳng tay, bàn tay thon có ngón nắm dùi kiểu matched grip.
 * Chuyển động theo cổ tay như người chơi thật: nhấc dùi (đầu dùi ngửa lên nên trông ngắn lại), quất xuống
 * chạm mặt trống, nảy lên rồi về tư thế chờ. Vẽ bằng requestAnimationFrame để cẳng tay luôn bám theo bàn tay.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export interface HandsHandle {
  /** Gõ vào điểm (x, y) của ảnh; tự chọn tay. */
  strike: (x: number, y: number, strong: boolean) => void;
  /** Đưa tay chờ sẵn phía trên các điểm sắp đánh (null = về tư thế nghỉ). */
  hover: (left: { x: number; y: number } | null, right: { x: number; y: number } | null) => void;
}

/** Trạng thái một tay: đầu dùi (tx, ty) và độ dài nhìn thấy của dùi (1 = đặt phẳng chạm mặt trống). */
type St = { tx: number; ty: number; len: number };
type Key = St & { t: number };

const L = 235; // chiều dài dùi
const HS = 1.18; // tỉ lệ bàn tay
const SPLIT = 590; // bên trái dùng tay trái, bên phải dùng tay phải
const REST: St[] = [{ tx: 400, ty: 330, len: 0.78 }, { tx: 780, ty: 335, len: 0.78 }];
const ELBOW = [{ x: 250, y: 930 }, { x: 930, y: 930 }];

/** Góc nghiêng của dùi theo vị trí đầu dùi (độ). */
const leanOf = (h: number, tx: number) => Math.max(-42, Math.min(42, (tx - (h ? 690 : 470)) / 8 + (h ? 12 : -12)));

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => 1 - (1 - k) * (1 - k);

const Hands = forwardRef<HandsHandle, object>(function Hands(_, ref) {
  const g = useRef<(SVGGElement | null)[]>([null, null]);
  const stick = useRef<(SVGGElement | null)[]>([null, null]);
  const arm = useRef<(SVGPathElement | null)[]>([null, null]);
  const armHi = useRef<(SVGPathElement | null)[]>([null, null]);
  const sleeve = useRef<(SVGPathElement | null)[]>([null, null]);
  const st = useRef<St[]>(REST.map((r) => ({ ...r })));
  const track = useRef<Key[][]>([[], []]);
  const rest = useRef<St[]>(REST.map((r) => ({ ...r })));
  const last = useRef([0, 0]);
  const raf = useRef(0);

  const draw = (h: number) => {
    const s = st.current[h];
    const a = (leanOf(h, s.tx) * Math.PI) / 180;
    const sl = L * s.len;
    // Điểm tựa (giữa ngón cái và ngón trỏ) cách đầu dùi một đoạn bằng phần dùi nhìn thấy.
    const fx = s.tx - Math.sin(a) * sl, fy = s.ty + Math.cos(a) * sl;
    // Nhấc dùi thì cổ tay gập: bàn tay xoay thêm một chút.
    const wrist = (1 - s.len) * (h ? -14 : 14);
    g.current[h]?.setAttribute("transform", `translate(${fx.toFixed(1)} ${fy.toFixed(1)}) rotate(${(leanOf(h, s.tx) + wrist).toFixed(1)}) scale(${h ? -HS : HS} ${HS})`);
    stick.current[h]?.setAttribute("transform", `rotate(${(h ? 1 : -1) * wrist}) scale(1 ${s.len.toFixed(3)})`);
    // Cẳng tay: từ cổ tay (giấu dưới mu bàn tay) về khuỷu tay ngoài khung hình; tay áo thun ở gần khuỷu.
    const ar = a + ((wrist * Math.PI) / 180) * 0.5;
    const wx = fx - Math.sin(ar) * 44, wy = fy + Math.cos(ar) * 44;
    const e = ELBOW[h];
    const dx = e.x - wx, dy = e.y - wy, n = Math.hypot(dx, dy) || 1;
    const px = -dy / n, py = dx / n;
    const at = (k: number, side: number, w: number) => `${(wx + dx * k + px * w * side).toFixed(1)} ${(wy + dy * k + py * w * side).toFixed(1)}`;
    // Bắp tay trong phình nhẹ ở 1/3 gần khuỷu.
    const W = (k: number) => 13 + 17 * k + Math.sin(k * Math.PI) * 5;
    const side = (sgn: number) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => at(k, sgn, W(k)));
    const r1 = side(1), r2 = side(-1).reverse();
    arm.current[h]?.setAttribute("d", `M${r1[0]} C${r1[1]} ${r1[2]} ${r1[3]} S${r1[4]} ${r1[5]} L${r2[0]} C${r2[1]} ${r2[2]} ${r2[3]} S${r2[4]} ${r2[5]} Z`);
    armHi.current[h]?.setAttribute("d", `M${at(0.06, h ? 1 : -1, 5)} L${at(0.9, h ? 1 : -1, 12)}`);
    const s1 = side(1).slice(3), s2 = side(-1).slice(3).reverse();
    sleeve.current[h]?.setAttribute("d", `M${at(0.62, 1, W(0.62) + 3)} L${s1[2]} L${s2[0]} L${at(0.62, -1, W(0.62) + 3)} Z`);
    void s2;
  };

  const tick = () => {
    const now = performance.now();
    let busy = false;
    for (const h of [0, 1]) {
      const tr = track.current[h];
      while (tr.length > 1 && tr[1].t <= now) tr.shift();
      if (tr.length > 1) {
        const [a, b] = tr;
        const k = ease((now - a.t) / (b.t - a.t));
        st.current[h] = { tx: lerp(a.tx, b.tx, k), ty: lerp(a.ty, b.ty, k), len: lerp(a.len, b.len, k) };
        busy = true;
      } else if (tr.length === 1) {
        st.current[h] = { tx: tr[0].tx, ty: tr[0].ty, len: tr[0].len };
        tr.length = 0;
      }
      draw(h);
    }
    raf.current = busy ? requestAnimationFrame(tick) : 0;
  };
  const run = () => {
    if (!raf.current) raf.current = requestAnimationFrame(tick);
  };
  const go = (h: number, keys: (St & { dt: number })[]) => {
    let t = performance.now();
    const tr: Key[] = [{ ...st.current[h], t }];
    for (const k of keys) {
      t += k.dt;
      tr.push({ tx: k.tx, ty: k.ty, len: k.len, t });
    }
    track.current[h] = tr;
    run();
  };

  useEffect(() => {
    draw(0);
    draw(1);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  useImperativeHandle(ref, () => ({
    strike(x, y, strong) {
      const now = performance.now();
      let h = x < SPLIT ? 0 : 1;
      // Hai tiếng cùng lúc cùng một bên: tay kia đỡ.
      if (now - last.current[h] < 70 && now - last.current[1 - h] >= 70) h = 1 - h;
      last.current[h] = now;
      const r = rest.current[h];
      const up = strong ? 0.5 : 0.62;
      go(h, [
        { tx: x, ty: y, len: 1, dt: 45 },
        { tx: x, ty: y - (strong ? 46 : 30), len: up + 0.12, dt: 130 },
        { tx: lerp(x, r.tx, 0.5), ty: lerp(y, r.ty, 0.5) - 10, len: lerp(up, r.len, 0.5), dt: 120 },
        { ...r, dt: 160 },
      ]);
    },
    hover(left, right) {
      const pts = [left, right];
      for (const h of [0, 1]) {
        const p = pts[h];
        rest.current[h] = p ? { tx: p.x, ty: p.y - 60, len: 0.6 } : { ...REST[h] };
        if (performance.now() - last.current[h] > 420) go(h, [{ ...rest.current[h], dt: 160 }]);
      }
    },
  }));

  return (
    <g className="dk-hands" pointerEvents="none" aria-hidden>
      <defs>
        <linearGradient id="dkh-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8a5a2b" />
          <stop offset=".35" stopColor="#f0cf98" />
          <stop offset=".6" stopColor="#d7a565" />
          <stop offset="1" stopColor="#7b4d22" />
        </linearGradient>
        <radialGradient id="dkh-skin" cx="38%" cy="30%" r="80%">
          <stop offset="0" stopColor="#f6d3b8" />
          <stop offset=".55" stopColor="#e2ad8a" />
          <stop offset="1" stopColor="#b97a58" />
        </radialGradient>
        <linearGradient id="dkh-finger" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3caa9" />
          <stop offset="1" stopColor="#c98a66" />
        </linearGradient>
        <linearGradient id="dkh-arm" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b97a58" />
          <stop offset=".45" stopColor="#ecbf9f" />
          <stop offset="1" stopColor="#a96b4b" />
        </linearGradient>
      </defs>
      {[0, 1].map((h) => (
        <g key={h}>
          <path ref={(el) => { arm.current[h] = el; }} fill="#d99c78" stroke="#9a5f42" strokeWidth={1} />
          <path ref={(el) => { armHi.current[h] = el; }} fill="none" stroke="#f3caa9" strokeWidth={9} strokeLinecap="round" opacity={0.55} />
          <path ref={(el) => { sleeve.current[h] = el; }} fill="#1b2433" stroke="#0b111b" strokeWidth={1} />
          <g ref={(el) => { g.current[h] = el; }}>
            {/* Dùi: đầu dùi ở phía trên (âm y), đuôi dùi lòi ra dưới cổ tay */}
            <g ref={(el) => { stick.current[h] = el; }}>
              <path d={`M-4.6 46 L-2 ${-L / HS + 12} Q0 ${-L / HS + 5} 2 ${-L / HS + 12} L4.6 46 Z`} fill="url(#dkh-wood)" stroke="#5a3a17" strokeWidth={0.8} />
              <ellipse cx="0" cy={-L / HS + 5} rx="3.8" ry="5.4" fill="#f3dcb2" stroke="#7b4d22" strokeWidth={0.8} />
              <path d={`M-1 30 L-0.5 ${-L / HS + 18}`} stroke="rgba(255,255,255,.5)" strokeWidth={1.1} />
            </g>
            {/* Tay trái, úp bàn tay (matched grip), nhìn từ sau lưng: ngón út ở ngoài (-x), ngón cái ở trong (+x) ôm dùi */}
            <path d="M-12 48 C-18 34 -24 16 -24 2 C-24 -4 -20 -7 -15 -7 L6 -9 C11 -9 13 -5 13 0 C13 14 10 32 10 48 Z" fill="url(#dkh-skin)" stroke="#a8694c" strokeWidth={0.9} />
            <path d="M-6 44 Q-12 22 -20 -2 M-2 44 Q-6 20 -13 -5 M2 44 Q0 20 -5 -6 M6 44 Q6 20 3 -7" fill="none" stroke="rgba(150,90,60,.22)" strokeWidth={1} strokeLinecap="round" />
            {/* Bốn ngón (đốt gần) cong ra trước ôm lấy dùi, ngón út nhỏ nhất */}
            {[[-24, -16, 7, 13], [-17, -21, 7.5, 17], [-9.5, -24, 8, 19], [-1.5, -25, 8, 19]].map(([x, y, w, hh], i) => (
              <g key={i}>
                <rect x={x} y={y} width={w} height={hh} rx={w / 2} fill="url(#dkh-finger)" stroke="#a8694c" strokeWidth={0.8} />
                <path d={`M${x + 1.2} ${y + hh * 0.42} q${w / 2 - 1.2} 2 ${w - 2.4} 0`} fill="none" stroke="rgba(140,80,52,.45)" strokeWidth={0.7} />
                <ellipse cx={x + w * 0.4} cy={y + 3.4} rx={w * 0.22} ry={1.6} fill="rgba(255,236,222,.7)" />
                <ellipse cx={x + w / 2} cy={y + hh - 1} rx={w * 0.32} ry={1.6} fill="rgba(255,236,222,.55)" />
              </g>
            ))}
            {/* Ngón cái nằm dọc thân dùi, đầu ngón hướng về đầu dùi, có móng */}
            <path d="M12 16 C17 4 15 -10 9.5 -22 C8 -26.5 3.5 -26 3.6 -22 C4.6 -12 6 -2 4 9 Z" fill="url(#dkh-skin)" stroke="#a8694c" strokeWidth={0.9} />
            <ellipse cx="6.6" cy="-21.5" rx="2.1" ry="3.2" fill="#f9e3d6" stroke="rgba(168,105,76,.5)" strokeWidth={0.5} transform="rotate(-12 6.6 -21.5)" />
            <path d="M11 6 C12 -2 11 -10 8 -17" fill="none" stroke="rgba(255,240,228,.6)" strokeWidth={1.2} strokeLinecap="round" />
          </g>
        </g>
      ))}
    </g>
  );
});

export default Hands;
