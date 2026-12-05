"use client";
import { useState } from "react";
import { STAGE_THEMES, type StageTheme } from "@/lib/stage-themes";

/** Admin chọn nền khung nhạc cụ theo mùa cho cả web (khung hình kèn trong bài học). */
export default function StagePicker({ initial }: { initial: StageTheme }) {
  const [theme, setTheme] = useState<StageTheme>(initial);
  const [msg, setMsg] = useState("");
  const pick = async (t: StageTheme) => {
    const prev = theme;
    setTheme(t);
    setMsg("Đang lưu…");
    const r = await fetch("/api/giao-dien", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ theme: t }) }).catch(() => null);
    if (r?.ok) setMsg("Đã lưu. Học viên thấy nền mới khi mở lại bài.");
    else {
      setTheme(prev);
      setMsg("Không lưu được, thử lại.");
    }
  };
  return (
    <section>
      <h2>Nền khung nhạc cụ theo mùa</h2>
      <p className="muted small">Áp dụng cho khung hình kèn trong mọi bài học.</p>
      <div className="stage-picker" role="radiogroup" aria-label="Nền khung nhạc cụ">
        {STAGE_THEMES.map((t) => (
          <button key={t.key} type="button" role="radio" aria-checked={theme === t.key} className={theme === t.key ? "on" : ""} onClick={() => void pick(t.key)}>
            <i className={`stage-${t.key}`} aria-hidden />
            {t.label}
          </button>
        ))}
      </div>
      <p className="muted small" aria-live="polite">{msg}</p>
    </section>
  );
}
