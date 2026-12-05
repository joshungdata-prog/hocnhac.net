"use client";
/**
 * Bộ nút điều khiển chung cho mọi phần của bài học (Trống, Kèn, Band, Xướng âm…).
 * Thứ tự luôn giống nhau:
 *   Hàng 1: Phát · Từ đầu · Ô trước · Ô sau · A · B · [nút riêng của môn] · Toàn màn hình
 *   Hàng 2: Tempo · Metronome · Đếm vào · Nhạc beat · [tùy chọn riêng] · Âm lượng
 * Phần nào không có chức năng nào thì bỏ nút đó, các nút còn lại giữ nguyên vị trí tương đối.
 */
import type { ReactNode } from "react";
import Icon, { type IconName } from "./Icon";

export interface Toggle {
  on: boolean;
  set: (v: boolean) => void;
}

export interface StudioControlsProps {
  ready: boolean;
  playing: boolean;
  onPlay: () => void;
  /** Chữ trên nút phát khi đang dừng / đang phát (mặc định "Phát" / "Tạm dừng"). */
  playLabel?: string;
  pauseLabel?: string;
  /** Nút phát khi đang chạy là "dừng hẳn" (hình vuông) thay vì tạm dừng. */
  stopStyle?: boolean;
  onRestart?: () => void;
  restartLabel?: string;
  onPrev?: () => void;
  onNext?: () => void;
  loop?: { a: boolean; b: boolean; onA: () => void; onB: () => void };
  /** Nút riêng của môn học, dùng <StudioButton>. */
  tools?: ReactNode;
  onFullscreen?: () => void;
  tempo?: { value: number; min: number; max: number; base?: number; onChange: (v: number) => void };
  metronome?: Toggle;
  countIn?: Toggle & { label?: string };
  beat?: Toggle | null;
  /** Tùy chọn riêng của môn (ô tick), dùng <StudioCheck>. */
  options?: ReactNode;
  mixer?: { open: boolean; toggle: () => void; label?: string };
}

export function StudioButton({ icon, label, onClick, on, disabled, busy, title, short }: {
  icon: IconName | ReactNode; label: string; onClick: () => void; on?: boolean; disabled?: boolean; busy?: boolean; title?: string;
  /** Ẩn chữ trên màn hình hẹp (chỉ còn biểu tượng). */
  short?: boolean;
}) {
  return (
    <button type="button" className={`sc-btn${on ? " on" : ""}${short ? " short" : ""}`} onClick={onClick} disabled={disabled}
      aria-pressed={on === undefined ? undefined : on} aria-busy={busy || undefined} title={title ?? label} aria-label={label}>
      {typeof icon === "string" ? <Icon name={icon as IconName} /> : icon}
      <span>{label}</span>
    </button>
  );
}

export function StudioCheck({ label, on, set, disabled }: Toggle & { label: string; disabled?: boolean }) {
  return <label className="sc-check"><input type="checkbox" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} /> {label}</label>;
}

export default function StudioControls(p: StudioControlsProps) {
  const playIcon: IconName = p.playing ? (p.stopStyle ? "stop" : "pause") : "play";
  return (
    <div className="sc-wrap">
      <div className="sc-row" role="toolbar" aria-label="Điều khiển phát">
        <button type="button" className="sc-btn sc-play" onClick={p.onPlay} disabled={!p.ready} aria-label={p.playing ? (p.pauseLabel ?? "Tạm dừng") : (p.playLabel ?? "Phát")}>
          <Icon name={playIcon} size={20} />
          <span>{p.playing ? (p.pauseLabel ?? "Tạm dừng") : (p.playLabel ?? "Phát")}</span>
        </button>
        {p.onRestart && <StudioButton icon="restart" label={p.restartLabel ?? "Từ đầu"} onClick={p.onRestart} disabled={!p.ready} short />}
        {p.onPrev && <StudioButton icon="prev" label="Ô trước" title="Lùi một ô nhịp" onClick={p.onPrev} disabled={!p.ready} short />}
        {p.onNext && <StudioButton icon="next" label="Ô sau" title="Tiến một ô nhịp" onClick={p.onNext} disabled={!p.ready} short />}
        {p.loop && (
          <span className="sc-ab" role="group" aria-label="Lặp đoạn A–B">
            <button type="button" className={`sc-btn${p.loop.a ? " on" : ""}`} onClick={p.loop.onA} disabled={!p.ready} aria-pressed={p.loop.a} title="Đặt điểm A (bấm lại để bỏ lặp)">A</button>
            <button type="button" className={`sc-btn${p.loop.b ? " on" : ""}`} onClick={p.loop.onB} disabled={!p.ready} aria-pressed={p.loop.b} title="Đặt điểm B để lặp A–B">B</button>
          </span>
        )}
        {p.tools && <span className="sc-tools">{p.tools}</span>}
        {p.onFullscreen && <StudioButton icon="fullscreen" label="Toàn màn hình" onClick={p.onFullscreen} short />}
      </div>
      {(p.tempo || p.metronome || p.countIn || p.beat || p.options || p.mixer) && (
        <div className="sc-row sc-options">
          {p.tempo && (
            <label className="sc-tempo">
              <span>Tempo</span>
              <input type="range" min={p.tempo.min} max={p.tempo.max} value={p.tempo.value} onChange={(e) => p.tempo!.onChange(Number(e.target.value))} aria-label="Tempo" />
              <b>{p.tempo.value} BPM</b>
              {p.tempo.base !== undefined && p.tempo.value !== p.tempo.base && (
                <button type="button" className="sc-link" onClick={() => p.tempo!.onChange(p.tempo!.base!)}>Gốc {p.tempo.base}</button>
              )}
            </label>
          )}
          {p.metronome && <StudioCheck label="Metronome" {...p.metronome} />}
          {p.countIn && <StudioCheck label={p.countIn.label ?? "Đếm vào"} on={p.countIn.on} set={p.countIn.set} />}
          {p.beat && <StudioCheck label="Nhạc beat" {...p.beat} />}
          {p.options}
          {p.mixer && (
            <button type="button" className={`sc-link sc-mixer${p.mixer.open ? " on" : ""}`} onClick={p.mixer.toggle} aria-expanded={p.mixer.open}>
              <Icon name="mixer" size={16} /> {p.mixer.label ?? "Âm lượng"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
