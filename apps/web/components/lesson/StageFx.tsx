/**
 * Hiệu ứng động nhẹ phủ lên nền khung nhạc cụ: tuyết rơi, sao lấp lánh, mây trôi, ánh đèn sân khấu.
 * Chỉ dùng CSS animation (không tốn JS mỗi khung hình); người dùng bật "giảm chuyển động" thì đứng yên.
 * Vị trí hạt sinh theo hạt giống cố định để máy chủ và trình duyệt vẽ giống nhau.
 */
import type { CSSProperties } from "react";
import type { StageFx } from "@/lib/stage-themes";

/** Dãy số giả ngẫu nhiên cố định (0..1). */
function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
const v = (o: Record<string, string | number>) => o as CSSProperties;

export default function StageFxLayer({ fx, small }: { fx: readonly StageFx[]; small?: boolean }) {
  if (!fx.length) return null;
  const r = rand(7);
  const n = small ? 0.5 : 1;
  return (
    <div className={`stage-fx${small ? " small" : ""}`} aria-hidden>
      {fx.includes("light") && (<>
        <span className="fx-beam" style={v({ "--x": "18%", "--d": "11s" })} />
        <span className="fx-beam b2" style={v({ "--x": "78%", "--d": "13s" })} />
        <span className="fx-glow" />
      </>)}
      {fx.includes("clouds") && [0, 1, 2].map((i) => (
        <span key={`c${i}`} className="fx-cloud" style={v({ "--y": `${8 + i * 14}%`, "--s": `${0.8 + i * 0.25}`, "--d": `${70 + i * 25}s`, "--o": `${-i * 23}s` })} />
      ))}
      {fx.includes("stars") && Array.from({ length: Math.round(22 * n) }, (_, i) => (
        <span key={`s${i}`} className="fx-star" style={v({ left: `${r() * 100}%`, top: `${r() * 62}%`, "--z": `${1.5 + r() * 2.2}px`, "--d": `${2.2 + r() * 3}s`, "--o": `${-r() * 4}s` })} />
      ))}
      {fx.includes("snow") && Array.from({ length: Math.round(34 * n) }, (_, i) => (
        <span key={`f${i}`} className="fx-snow" style={v({ left: `${r() * 100}%`, "--t": `${r() * 95}%`, "--z": `${2 + r() * 3.5}px`, "--d": `${7 + r() * 8}s`, "--o": `${-r() * 14}s`, "--w": `${(r() - 0.5) * 60}px`, opacity: 0.55 + r() * 0.4 })} />
      ))}
    </div>
  );
}
