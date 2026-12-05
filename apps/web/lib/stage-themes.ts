/** Danh sách nền khung nhạc cụ (dùng được cả ở máy chủ và trình duyệt). Hình nền tĩnh ở public/images/stage, gắn qua CSS (.stage-<key>). */
export const STAGE_THEMES = [
  { key: "none", label: "Trong suốt (mặc định)" },
  { key: "christmas", label: "Giáng sinh" },
  { key: "newyear", label: "Năm mới" },
  { key: "tet", label: "Tết Nguyên đán" },
  { key: "night", label: "Sân khấu đêm" },
] as const;
export type StageTheme = (typeof STAGE_THEMES)[number]["key"];

/** Hiệu ứng động nhẹ phủ lên nền tĩnh (admin bật/tắt từng loại). */
export const STAGE_FX = [
  { key: "snow", label: "Tuyết rơi" },
  { key: "stars", label: "Sao lấp lánh" },
  { key: "clouds", label: "Mây trôi" },
  { key: "light", label: "Ánh đèn" },
] as const;
export type StageFx = (typeof STAGE_FX)[number]["key"];

/** Hiệu ứng gợi ý khi chọn một nền (admin vẫn đổi được). */
export const DEFAULT_FX: Record<StageTheme, StageFx[]> = {
  none: [],
  christmas: ["snow", "light"],
  newyear: ["stars", "light"],
  tet: ["clouds", "light"],
  night: ["stars", "light"],
};

export const isStageTheme = (v: unknown): v is StageTheme => STAGE_THEMES.some((t) => t.key === v);
/** Giữ các hiệu ứng hợp lệ, không trùng, theo thứ tự danh sách. */
export const cleanFx = (v: unknown): StageFx[] | null =>
  Array.isArray(v) ? STAGE_FX.map((f) => f.key).filter((k) => v.includes(k)) : null;
