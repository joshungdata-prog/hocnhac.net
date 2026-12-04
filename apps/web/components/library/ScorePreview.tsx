"use client";

import { useEffect, useRef, useState } from "react";

/** Xem trước MusicXML bằng OSMD, chỉ đọc (không sửa file gốc). */
export default function ScorePreview({ src }: { src: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ok" | "err">("loading");
  useEffect(() => {
    let live = true;
    setState("loading");
    (async () => {
      try {
        const r = await fetch(src);
        if (!r.ok) throw new Error(String(r.status));
        const buf = new Uint8Array(await r.arrayBuffer());
        let text: string;
        if (buf[0] === 0x50 && buf[1] === 0x4b) {
          const { extractMxl } = await import("@hocnhac/music-engine");
          text = extractMxl(buf);
        } else text = new TextDecoder().decode(buf);
        const { OpenSheetMusicDisplay } = await import("opensheetmusicdisplay");
        if (!live || !ref.current) return;
        ref.current.innerHTML = "";
        const osmd = new OpenSheetMusicDisplay(ref.current, { autoResize: false, drawTitle: true, backend: "svg", drawingParameters: "compacttight" });
        await osmd.load(text);
        osmd.zoom = 0.55;
        osmd.render();
        if (live) setState("ok");
      } catch {
        if (live) setState("err");
      }
    })();
    return () => {
      live = false;
    };
  }, [src]);
  return (
    <div className="score-preview">
      {state === "loading" && <p className="muted small">Đang vẽ bản nhạc…</p>}
      {state === "err" && <p className="muted small">Không vẽ được bản nhạc này.</p>}
      <div ref={ref} />
    </div>
  );
}
