"use client";

import { useEffect, useRef, useState } from "react";
import { tapTempo, tempoMarking } from "@hocnhac/music-engine";

/** Đo BPM: gõ theo nhạc bằng nút, phím Space hoặc chạm màn hình. */
export default function TapTempo() {
  const taps = useRef<number[]>([]);
  const [bpm, setBpm] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [flash, setFlash] = useState(false);

  const tap = () => {
    taps.current.push(performance.now());
    const r = tapTempo(taps.current);
    taps.current = r.taps;
    setBpm(r.bpm);
    setCount(r.taps.length);
    setFlash(true);
    setTimeout(() => setFlash(false), 90);
  };
  const reset = () => {
    taps.current = [];
    setBpm(null);
    setCount(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key.toLowerCase() === "t") {
        e.preventDefault();
        tap();
      } else if (e.key === "Escape") reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="tool tap">
      <button type="button" className={`tap-pad${flash ? " flash" : ""}`} onPointerDown={tap}>
        <span className="tap-bpm">{bpm ? Math.round(bpm) : "—"}</span>
        <span className="small">{bpm ? `BPM · ${tempoMarking(bpm)}` : "Gõ theo nhạc tại đây"}</span>
      </button>
      <p className="muted small">
        Đã gõ {count} lần{bpm ? ` · chính xác hơn: ${bpm.toFixed(1)} BPM` : ""}. Nghỉ quá 2 giây thì tự đếm lại. Phím Space hoặc T để gõ, Esc để xóa.
      </p>
      <button type="button" className="ghost" onClick={reset}>Đếm lại</button>
    </div>
  );
}
