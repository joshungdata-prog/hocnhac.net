"use client";
import { useState } from "react";
import StageFxLayer from "@/components/lesson/StageFx";
import { DEFAULT_FX, STAGE_FX, STAGE_THEMES, type StageFx, type StageTheme } from "@/lib/stage-themes";

/** Admin chọn nền khung nhạc cụ theo mùa cho cả web (ảnh tĩnh) và các hiệu ứng động nhẹ phủ lên. */
export default function StagePicker({ initial, initialFx }: { initial: StageTheme; initialFx: StageFx[] }) {
  const [theme, setTheme] = useState<StageTheme>(initial);
  const [fx, setFx] = useState<StageFx[]>(initialFx);
  const [msg, setMsg] = useState("");
  const save = async (t: StageTheme, f: StageFx[]) => {
    const prev = { theme, fx };
    setTheme(t);
    setFx(f);
    setMsg("Đang lưu…");
    const r = await fetch("/api/giao-dien", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ theme: t, fx: f }) }).catch(() => null);
    if (r?.ok) setMsg("Đã lưu. Học viên thấy nền mới khi mở lại bài.");
    else {
      setTheme(prev.theme);
      setFx(prev.fx);
      setMsg("Không lưu được, thử lại.");
    }
  };
  return (
    <section>
      <h2>Nền khung nhạc cụ theo mùa</h2>
      <p className="muted small">Áp dụng cho khung hình kèn trong mọi bài học. Nền là ảnh tĩnh, có thể thêm hiệu ứng nhẹ.</p>
      <div className="stage-picker" role="radiogroup" aria-label="Nền khung nhạc cụ">
        {STAGE_THEMES.map((t) => (
          <button key={t.key} type="button" role="radio" aria-checked={theme === t.key} className={theme === t.key ? "on" : ""} onClick={() => void save(t.key, DEFAULT_FX[t.key])}>
            <i className={`stage-${t.key}`} aria-hidden>{theme === t.key && <StageFxLayer fx={fx} small />}</i>
            {t.label}
          </button>
        ))}
      </div>
      {theme !== "none" && (
        <div className="stage-fx-pick" role="group" aria-label="Hiệu ứng">
          <span className="muted small">Hiệu ứng:</span>
          {STAGE_FX.map((f) => (
            <label key={f.key} className="sc-check">
              <input type="checkbox" checked={fx.includes(f.key)} onChange={(e) => void save(theme, e.target.checked ? [...fx, f.key] : fx.filter((k) => k !== f.key))} />
              <span>{f.label}</span>
            </label>
          ))}
        </div>
      )}
      <p className="muted small" aria-live="polite">{msg}</p>
    </section>
  );
}
