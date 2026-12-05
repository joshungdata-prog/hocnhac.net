"use client";
/**
 * Đôi tay đeo găng trắng cầm dùi (ảnh do chủ web cung cấp, public/images/drum/hand-left.png, hand-right.png).
 * Chuyển động theo cổ tay như người chơi thật: chờ ở thế nhấc dùi phía trên tiếng sắp đánh, quất xuống
 * nhanh dần, chạm mặt trống, nảy lên chậm dần rồi về thế chờ. Dùi nhấc lên phía người xem nên trông ngắn lại.
 * Vẽ bằng requestAnimationFrame, chỉ chạy khi tay đang chuyển động.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export interface HandsHandle {
  /** Gõ vào điểm (x, y) của ảnh; tự chọn tay. */
  strike: (x: number, y: number, strong: boolean) => void;
  /** Đưa tay chờ sẵn phía trên các điểm sắp đánh (null = về tư thế nghỉ). */
  hover: (left: { x: number; y: number } | null, right: { x: number; y: number } | null) => void;
}

/** Trạng thái một tay: đầu dùi (tx, ty) và độ dài nhìn thấy của dùi (1 = chạm mặt trống). */
type St = { tx: number; ty: number; len: number };
/** ez: "in" quất xuống nhanh dần, "out" nảy lên / di chuyển chậm dần. */
type Key = St & { t: number; ez: "in" | "out" };

/** Ảnh tay: kích thước, điểm nắm dùi (giữa bàn tay, trên trục dùi), góc nghiêng sẵn của dùi trong ảnh. */
const SPRITE = [
  { src: "/images/drum/hand-left.png", w: 224, h: 359, gx: 62.1, gy: 294, base: 28 },
  { src: "/images/drum/hand-right.png", w: 224, h: 361, gx: 162.9, gy: 295.2, base: -28 },
];
// Dùi dài cỡ 1,4 lần đường kính trống snare (vùng snare rộng 176 đơn vị) để cân đối với bộ trống.
const L = 250; // từ chỗ nắm tới đầu dùi
const S = L / 321; // tỉ lệ ảnh tay
const SPLIT = 590; // bên trái dùng tay trái, bên phải dùng tay phải
const REST: St[] = [{ tx: 486, ty: 330, len: 0.8 }, { tx: 694, ty: 334, len: 0.8 }];
/** Người chơi ngồi cố định ngay giữa trống bass (kick), thân ở phía dưới ngoài khung. */
const SEAT = { x: 580, y: 900 };

/**
 * Góc nghiêng dùi (độ, dương = đầu dùi lệch phải): theo hướng từ chỗ ngồi tới điểm gõ, nên gõ càng xa về bên trái
 * thì đầu dùi càng chĩa sang trái, bên phải cũng vậy; cộng chút chụm vào giữa của thế cầm dùi.
 */
const leanOf = (h: number, tx: number, ty: number) => {
  const deg = (Math.atan2(tx - SEAT.x, SEAT.y - ty) * 180) / Math.PI * 1.1 + (h ? -5 : 5);
  return Math.max(-50, Math.min(50, deg));
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const EASE = { in: (k: number) => k * k * (1.4 - 0.4 * k), out: (k: number) => 1 - (1 - k) ** 3 };

const Hands = forwardRef<HandsHandle, object>(function Hands(_, ref) {
  const g = useRef<(SVGGElement | null)[]>([null, null]);
  const st = useRef<St[]>(REST.map((r) => ({ ...r })));
  const track = useRef<Key[][]>([[], []]);
  const rest = useRef<St[]>(REST.map((r) => ({ ...r })));
  const last = useRef([0, 0]);
  const raf = useRef(0);
  const pending = useRef<{ x: number; y: number; strong: boolean }[]>([]);

  /** Một tay gõ vào (x, y). */
  const hit = (h: number, x: number, y: number, strong: boolean, now: number) => {
    const gap = now - last.current[h];
    last.current[h] = now;
    const r = rest.current[h];
    const lift = strong ? 0.62 : 0.74;
    // Gõ dồn (khoảng cách ngắn) thì nhịp tay ngắn lại, nảy thấp hơn.
    const q = Math.max(0.55, Math.min(1, gap / 320));
    go(h, [
      { tx: x, ty: y, len: 1, dt: 42, ez: "in" },
      { tx: x, ty: y - (strong ? 40 : 26) * q, len: lerp(1, lift, q), dt: 110 * q },
      { ...r, dt: 210 * q },
    ]);
  };

  /**
   * Chia tay như người chơi ngồi giữa:
   * - hai tiếng cùng lúc: tiếng bên trái cho tay trái, tiếng bên phải cho tay phải (không bắt chéo);
   * - một tiếng: tay cùng phía; nếu tay đó vừa gõ mà tay kia rảnh và tiếng ở gần giữa thì tay kia đỡ,
   *   còn tiếng ở xa phía bên kia thì vẫn tay cùng phía gõ dồn (không với chéo qua người).
   */
  const flush = () => {
    const list = pending.current.splice(0).sort((a, b) => a.x - b.x);
    if (!list.length) return;
    const now = performance.now();
    if (list.length >= 2) {
      hit(0, list[0].x, list[0].y, list[0].strong, now);
      const r = list[list.length - 1];
      hit(1, r.x, r.y, r.strong, now);
      return;
    }
    const { x, y, strong } = list[0];
    let h = x < SPLIT ? 0 : 1;
    const busy = now - last.current[h] < 110, otherFree = now - last.current[1 - h] >= 110;
    if (busy && otherFree && Math.abs(x - SPLIT) < 190) h = 1 - h;
    // Giữ thăng bằng: tay này với xa sang một bên thì tay kia (đang rảnh) hơi dịch ngược lại rồi về chỗ.
    const o = 1 - h, ro = rest.current[o];
    const reach = x - REST[h].tx;
    if (now - last.current[o] > 260 && Math.abs(reach) > 60) {
      const dx = Math.max(-34, Math.min(34, -reach * 0.14));
      go(o, [{ ...ro, tx: ro.tx + dx, ty: ro.ty + 6, dt: 170 }, { ...ro, dt: 320 }]);
    }
    hit(h, x, y, strong, now);
  };

  const draw = (h: number) => {
    const s = st.current[h];
    const sp = SPRITE[h];
    const lean = leanOf(h, s.tx, s.ty);
    const a = (lean * Math.PI) / 180;
    // Chỗ nắm dùi cách đầu dùi một đoạn bằng phần dùi nhìn thấy.
    const gx = s.tx - Math.sin(a) * L * s.len, gy = s.ty + Math.cos(a) * L * s.len;
    // Nhấc dùi thì cổ tay ngửa nhẹ ra ngoài.
    const wrist = (1 - s.len) * (h ? 14 : -14);
    g.current[h]?.setAttribute(
      "transform",
      `translate(${gx.toFixed(1)} ${gy.toFixed(1)}) rotate(${(lean + wrist).toFixed(2)}) scale(${S.toFixed(3)} ${(S * (0.45 + 0.55 * s.len)).toFixed(3)}) rotate(${-sp.base}) translate(${-sp.gx} ${-sp.gy})`,
    );
  };

  const tick = () => {
    const now = performance.now();
    let busy = false;
    for (const h of [0, 1]) {
      const tr = track.current[h];
      while (tr.length > 1 && tr[1].t <= now) tr.shift();
      if (tr.length > 1) {
        const [a, b] = tr;
        const k = EASE[b.ez](Math.min(1, (now - a.t) / (b.t - a.t)));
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
  const go = (h: number, keys: (St & { dt: number; ez?: "in" | "out" })[]) => {
    let t = performance.now();
    const tr: Key[] = [{ ...st.current[h], t, ez: "out" }];
    for (const k of keys) {
      t += k.dt;
      tr.push({ tx: k.tx, ty: k.ty, len: k.len, t, ez: k.ez ?? "out" });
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
      // Gom các tiếng cùng lúc (cùng một nhịp gọi) rồi chia tay một lượt, để hai tay không bắt chéo vô lý.
      pending.current.push({ x, y, strong });
      if (pending.current.length === 1) queueMicrotask(flush);
    },
    hover(left, right) {
      const pts = [left, right];
      for (const h of [0, 1]) {
        const p = pts[h];
        rest.current[h] = p ? { tx: p.x, ty: p.y - 46, len: 0.7 } : { ...REST[h] };
        if (performance.now() - last.current[h] > 380) go(h, [{ ...rest.current[h], dt: 240 }]);
      }
    },
  }));

  return (
    <g className="dk-hands" pointerEvents="none" aria-hidden>
      {[0, 1].map((h) => (
        <g key={h} ref={(el) => { g.current[h] = el; }}>
          <image href={SPRITE[h].src} x={0} y={0} width={SPRITE[h].w} height={SPRITE[h].h} />
        </g>
      ))}
    </g>
  );
});

export default Hands;
