/**
 * Bộ biểu tượng dùng chung cho mọi phần của bài học (cùng nét, cùng cỡ), để học viên gặp nút nào
 * cũng nhận ra ngay. Vẽ bằng SVG nên giống nhau trên mọi máy (emoji mỗi máy một kiểu).
 */
const P: Record<string, string> = {
  play: "M7 4.5v15l12.5-7.5z",
  pause: "M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z",
  stop: "M6 6h12v12H6z",
  restart: "M4 4v6h6M4.6 15a8 8 0 1 0 1.9-8.3L4 10",
  prev: "M18 6l-8 6 8 6zM6 6v12",
  next: "M6 6l8 6-8 6zM18 6v12",
  fullscreen: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  mixer: "M6 4v16M12 4v16M18 4v16M3.5 14h5M9.5 8h5M15.5 16h5",
  metronome: "M9 3h6l4 18H5zM12 17l5-11M8 17h8",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6",
  target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 11.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6z",
  speech: "M4 5h16v11H9l-5 4zM8 9.5h8M8 12.5h5",
  keyboard: "M3 6h18v12H3zM7.5 6v7M12 6v7M16.5 6v7M7.5 13v5M12 13v5M16.5 13v5",
  speaker: "M4 9.5h4l5-4.5v14l-5-4.5H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11",
  settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2.5v3M12 18.5v3M4.2 6.2l2.1 2.1M17.7 15.7l2.1 2.1M2.5 12h3M18.5 12h3M4.2 17.8l2.1-2.1M17.7 8.3l2.1-2.1",
  score: "M3 7h18M3 10.5h18M3 14h18M3 17.5h18M9 17.5V6.5l8-1.5v11",
  download: "M12 4v11M7 10.5l5 5 5-5M5 20h14",
};

export type IconName = keyof typeof P;

export default function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const solid = name === "play" || name === "pause" || name === "stop";
  return (
    <svg className="hn-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      fill={solid ? "currentColor" : "none"} stroke={solid ? "none" : "currentColor"} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={P[name]} />
    </svg>
  );
}
