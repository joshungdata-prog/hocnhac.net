/** Module của bài học và cấu hình đệm piano tự động (V10.14F api/index.php). Hàm thuần, có test. */

/** MODULE_CATALOG và default_modules() của bản cũ. */
export const MODULE_CATALOG = [
  ["video", "Video mẫu", "🎬"], ["lesson", "Bài học", "🎹"], ["refine", "Hoàn thiện & Củng cố", "🎧"], ["live", "Live", "📹"],
  ["whiteboard", "Bảng trắng", "📝"], ["rhythm", "Kỹ năng tiết tấu", "🥁"], ["brass", "Học Kèn & Hòa tấu", "🎺"], ["drum", "HỌC TRỐNG - Hocnhac.net", "🥁"],
  ["band", "Band Studio · Tổng phổ & Backing track", "🎛"], ["solfege", "Luyện xướng âm – Người que", "🏃"], ["ear", "Kỹ năng thẩm âm", "👂"],
  ["ai", "Học nhạc cùng trợ lý AI", "🤖"], ["review", "Nhận xét & Đánh giá", "📊"],
] as const;
export const defaultModules = () => MODULE_CATALOG.map(([key, name, icon], i) => ({ key, name, icon, enabled: ["video", "lesson", "refine", "review"].includes(key), order: i + 1 }));

type Legacy = Record<string, unknown>;
export interface ModuleRow { key: string; name: string; icon: string; enabled: boolean; order: number }

/** Lựa chọn đệm piano tự động (admin_save_lesson): giá trị đầu là mặc định. */
export const AUTO_PIANO = {
  style: ["mixed", "ballad", "pop", "folk", "rumba", "waltz", "slowrock", "block"],
  level: ["basic", "intermediate", "advanced"],
  melody: ["separate", "right"],
  left: ["root", "octave", "arpeggio"],
  form: ["vocal", "solo", "both"],
} as const;
export type AutoPianoField = keyof typeof AUTO_PIANO;

const CATALOG = new Map(MODULE_CATALOG.map(([key, name, icon]) => [key as string, { name: name as string, icon: icon as string }]));
/** Chuẩn hóa danh sách module cũ (có thể thiếu tên/biểu tượng). */
export function cleanModules(v: unknown): ModuleRow[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: ModuleRow[] = [];
  for (const m of v) {
    if (!m || typeof m !== "object") continue;
    const r = m as Legacy;
    const key = String(r.key ?? "");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const c = CATALOG.get(key);
    out.push({ ...r, key, name: String(r.name ?? c?.name ?? key), icon: String(r.icon ?? c?.icon ?? ""), enabled: r.enabled === true || r.enabled === 1 || r.enabled === "1", order: out.length + 1 });
  }
  return out;
}

/**
 * Danh sách module sau khi lưu.
 * Admin: theo thứ tự gửi lên (chỉ khóa có trong danh mục hoặc đã có ở bài).
 * Giáo viên (teacher_save_lesson): chỉ đổi module được phép; module Admin ẩn giữ nguyên vị trí và trạng thái.
 */
export function mergeModules(oldMods: ModuleRow[], posted: { key: string; enabled: boolean }[], allowed: string[] | null): ModuleRow[] {
  const known = (k: string) => CATALOG.has(k) || oldMods.some((m) => m.key === k);
  const seen = new Set<string>();
  const queue: ModuleRow[] = [];
  for (const p of posted) {
    const key = String(p?.key ?? "");
    if (!key || seen.has(key) || !known(key) || (allowed && !allowed.includes(key))) continue;
    seen.add(key);
    const base = oldMods.find((m) => m.key === key);
    const c = CATALOG.get(key);
    queue.push({ ...(base ?? {}), key, name: base?.name ?? c?.name ?? key, icon: base?.icon ?? c?.icon ?? "", enabled: !!p.enabled, order: 0 });
  }
  let merged: ModuleRow[];
  if (!allowed) merged = queue;
  else {
    merged = [];
    for (const om of oldMods) {
      if (!allowed.includes(om.key)) merged.push(om);
      else if (queue.length) merged.push(queue.shift()!);
    }
    merged.push(...queue);
  }
  return merged.map((m, i) => ({ ...m, order: i + 1 }));
}
