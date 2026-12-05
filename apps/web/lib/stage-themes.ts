/** Danh sách nền khung nhạc cụ (dùng được cả ở máy chủ và trình duyệt). Hình nền vẽ bằng CSS trong globals.css (.stage-<key>). */
export const STAGE_THEMES = [
  { key: "none", label: "Trong suốt (mặc định)" },
  { key: "christmas", label: "Giáng sinh" },
  { key: "newyear", label: "Năm mới" },
  { key: "tet", label: "Tết Nguyên đán" },
  { key: "night", label: "Sân khấu đêm" },
] as const;
export type StageTheme = (typeof STAGE_THEMES)[number]["key"];
