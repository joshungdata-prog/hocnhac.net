"use client";

import { useEffect, useRef, useState } from "react";

/** Bảng trắng (module whiteboard của bản cũ): bút, tẩy, xóa bảng. Chỉ vẽ trên máy này, không lưu. */
export default function Whiteboard() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<"pen" | "erase">("pen");
  const toolRef = useRef(tool);
  toolRef.current = tool;

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const fit = () => {
      const r = cv.getBoundingClientRect();
      const keep = document.createElement("canvas");
      keep.width = cv.width;
      keep.height = cv.height;
      keep.getContext("2d")!.drawImage(cv, 0, 0);
      cv.width = Math.round(r.width * dpr);
      cv.height = Math.round(r.height * dpr);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(keep, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    let down = false;
    const pos = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr] as const;
    };
    const start = (e: PointerEvent) => {
      down = true;
      cv.setPointerCapture(e.pointerId);
      const [x, y] = pos(e);
      ctx.beginPath();
      ctx.moveTo(x, y);
    };
    const move = (e: PointerEvent) => {
      if (!down) return;
      const [x, y] = pos(e);
      const erase = toolRef.current === "erase";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = (erase ? 22 : 3) * dpr;
      ctx.strokeStyle = erase ? "#fff" : "#20252b";
      ctx.lineTo(x, y);
      ctx.stroke();
    };
    const end = () => { down = false; };
    cv.addEventListener("pointerdown", start);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", end);
    cv.addEventListener("pointercancel", end);
    return () => {
      ro.disconnect();
      cv.removeEventListener("pointerdown", start);
      cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", end);
      cv.removeEventListener("pointercancel", end);
    };
  }, []);

  const clear = () => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, cv.width, cv.height);
  };

  return (
    <div className="wb">
      <div className="wb-tools" role="toolbar" aria-label="Công cụ bảng trắng">
        <button type="button" className={tool === "pen" ? "on" : ""} onClick={() => setTool("pen")}>✏️ Bút</button>
        <button type="button" className={tool === "erase" ? "on" : ""} onClick={() => setTool("erase")}>⌫ Tẩy</button>
        <button type="button" onClick={clear}>Xóa bảng</button>
      </div>
      <canvas ref={ref} className="wb-canvas" aria-label="Bảng trắng" />
    </div>
  );
}
