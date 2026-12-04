"use client";

import { useEffect, useRef, useState } from "react";

/** Plugin module của V10.14F: render() trả HTML, mount() gắn sự kiện và trả hàm dọn dẹp. */
interface LegacyPlugin {
  render: (d: Record<string, unknown>, numLabel: string, helpers: Record<string, unknown>) => string;
  mount?: (box: HTMLElement, d: Record<string, unknown>) => (() => void) | void;
}
type Win = Window & {
  TNMLessonPlugins?: Record<string, LegacyPlugin>;
  opensheetmusicdisplay?: unknown;
  TNM_SOLFEGE_SCAN_ENDPOINT?: string;
  __hnLegacyModules?: Record<string, Promise<void>>;
};

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]!);

async function loadPlugin(key: string): Promise<LegacyPlugin> {
  const w = window as Win;
  // Module cũ tự tải OpenSheetMusicDisplay từ assets/osmd của web cũ; web mới đưa sẵn bản có trong gói.
  if (key === "solfege" && !w.opensheetmusicdisplay) w.opensheetmusicdisplay = await import("opensheetmusicdisplay");
  if (key === "solfege") w.TNM_SOLFEGE_SCAN_ENDPOINT = "/api/xuong-am/quet";
  w.__hnLegacyModules ??= {};
  w.__hnLegacyModules[key] ??= (async () => {
    const res = await fetch("/lesson-modules/manifest.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("Không tải được danh sách module.");
    const info = (await res.json())[key] as { entry: string; hash: string } | undefined;
    if (!info) throw new Error("Module chưa có trên web mới.");
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `/lesson-modules/${key}/${info.entry}?v=${info.hash}`;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Không tải được module."));
      document.head.appendChild(s);
    });
  })().catch((e) => {
    delete w.__hnLegacyModules![key];
    throw e;
  });
  await w.__hnLegacyModules[key];
  const plugin = w.TNMLessonPlugins?.[key];
  if (!plugin || typeof plugin.render !== "function") throw new Error("Module không đúng định dạng.");
  return plugin;
}

/**
 * Chạy nguyên module của web cũ (Xướng âm…) trong trang bài học mới: giữ đúng cách chạy học viên đang quen.
 * File trong cấu hình đã được đổi sang route có kiểm quyền ở máy chủ.
 */
export default function LegacyModule({ moduleKey, lesson }: { moduleKey: string; lesson: Record<string, unknown> }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const lessonJson = JSON.stringify(lesson);

  useEffect(() => {
    let cleanup: (() => void) | void;
    let alive = true;
    const d = JSON.parse(lessonJson) as Record<string, unknown>;
    loadPlugin(moduleKey).then((plugin) => {
      const box = boxRef.current;
      if (!alive || !box) return;
      box.innerHTML = plugin.render(d, "", { esc });
      try {
        cleanup = plugin.mount?.(box, d);
      } catch (e) {
        console.error("Module mount error:", moduleKey, e);
        setErr("Module gặp lỗi khi khởi động. Vui lòng tải lại trang.");
      }
      setLoading(false);
    }, (e: Error) => {
      if (!alive) return;
      setErr(`${e.message} Vui lòng tải lại trang hoặc báo quản trị viên.`);
      setLoading(false);
    });
    return () => {
      alive = false;
      try {
        if (typeof cleanup === "function") cleanup();
      } catch (e) {
        console.warn("Module cleanup:", e);
      }
      if (boxRef.current) boxRef.current.innerHTML = "";
    };
  }, [moduleKey, lessonJson]);

  return (
    <div className="legacy-mod">
      {loading && !err && <p className="muted">Đang tải…</p>}
      {err && <p className="err">{err}</p>}
      <div ref={boxRef} />
    </div>
  );
}
