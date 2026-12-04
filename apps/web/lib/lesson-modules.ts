/** Module của bài học và cấu hình đệm piano tự động (V10.14F api/index.php). Hàm thuần, có test. */

/** MODULE_CATALOG và default_modules() của bản cũ. */
export const MODULE_CATALOG = [
  ["video", "Video mẫu", "🎬"], ["lesson", "Bài học", "🎹"], ["refine", "Hoàn thiện & Củng cố", "🎧"], ["live", "Live", "📹"],
  ["whiteboard", "Bảng trắng", "📝"], ["rhythm", "Kỹ năng tiết tấu", "🥁"], ["brass", "Học Kèn & Hòa tấu", "🎺"], ["drum", "Học trống", "🥁"],
  ["band", "Band Studio · Tổng phổ & Backing track", "🎛"], ["solfege", "Luyện xướng âm", "🎤"], ["ear", "Kỹ năng thẩm âm", "👂"],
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

/** moduleOrder() của front.js: module đang bật theo thứ tự, bỏ "refine"; bài chưa có danh sách dùng video, lesson, review. */
export function lessonModuleOrder(v: unknown): { key: string; name: string; icon: string }[] {
  const mods = cleanModules(v);
  const list = mods.length ? mods.filter((m) => m.enabled) : cleanModules([{ key: "video", enabled: true }, { key: "lesson", enabled: true }, { key: "review", enabled: true }]);
  return list.filter((m) => m.key !== "refine").map(({ key, name, icon }) => ({ key, name, icon }));
}

/**
 * Video mẫu: chỉ nhúng YouTube (youtu.be, youtube.com/watch, /embed, /shorts) qua youtube-nocookie;
 * file video trực tiếp (https, .mp4/.webm/.mov) phát bằng thẻ video; còn lại chỉ hiện liên kết.
 */
export function videoSource(url: string): { kind: "youtube" | "file" | "link"; src: string } | null {
  const raw = String(url ?? "").trim();
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let id = "";
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = u.searchParams.get("v") ?? "";
    const m = u.pathname.match(/^\/(embed|shorts|live)\/([^/?#]+)/);
    if (!id && m) id = m[2];
  }
  if (id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}` };
  if (u.protocol === "https:" && /\.(mp4|webm|mov|m4v)$/i.test(u.pathname)) return { kind: "file", src: u.href };
  return { kind: "link", src: u.href };
}

/** Google Drive: link xem file → link nhúng /preview (googleDrivePreview của front.js). */
export function drivePreview(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname !== "drive.google.com") return null;
    const m = u.pathname.match(/\/file\/d\/([^/]+)/);
    const id = m?.[1] ?? u.searchParams.get("id");
    return id && /^[A-Za-z0-9_-]+$/.test(id) ? `https://drive.google.com/file/d/${id}/preview` : null;
  } catch {
    return null;
  }
}

/** Nội dung/ghi chú cũ có thể là HTML: chỉ lấy chữ (giữ xuống dòng), không chạy mã. */
export function htmlToText(html: string): string {
  return String(html ?? "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Module có cấu hình riêng (modules[].content) chứa đường dẫn file; file chỉ phát qua route có kiểm quyền. */
export const MODULE_FILES: Record<string, readonly string[]> = { solfege: ["xml"], drum: ["xml", "beat"], brass: ["xml", "beat"] };
/** File module chọn từ thư viện (soạn bài mới) lưu ở lesson_assets với vai trò này; ưu tiên hơn đường dẫn cũ. */
export const MODULE_FILE_ROLES: Record<string, string> = { "solfege:xml": "solfege-score", "drum:xml": "drum-score", "drum:beat": "drum-beat", "brass:xml": "brass-score", "brass:beat": "brass-beat" };
/** Trường file của trang soạn bài ứng với [module, trường trong cấu hình module]. */
export const MODULE_FILE_FIELDS = { solfegeXml: ["solfege", "xml"], drumXml: ["drum", "xml"], drumBeat: ["drum", "beat"], brassXml: ["brass", "xml"], brassBeat: ["brass", "beat"] } as const;
export type ModuleFileField = keyof typeof MODULE_FILE_FIELDS;

/** Cấu hình module đưa xuống trình duyệt, file chọn từ thư viện (lesson_assets) được ưu tiên. */
export function moduleClientConfig(lessonId: string, key: string, modules: unknown, roles: { has: (role: string) => boolean }): Legacy {
  const cfg = JSON.parse(clientModuleConfig(lessonId, key, moduleContent(modules, key))) as Legacy;
  for (const f of MODULE_FILES[key] ?? []) {
    if (roles.has(MODULE_FILE_ROLES[`${key}:${f}`] ?? "")) cfg[f] = `/api/bai-hoc/${encodeURIComponent(lessonId)}/mo-dun/${key}/${f}/thu-vien`;
  }
  return cfg;
}

/** Ghi giá trị file vào cấu hình module (modules[].content, JSON như bản cũ); "" thì bỏ trường. Thêm module (đang tắt) nếu bài chưa có. */
export function setModuleFile(modules: ModuleRow[], key: string, field: string, value: string): ModuleRow[] {
  const list = modules.some((m) => m.key === key) ? modules : [...modules, { key, name: CATALOG.get(key)?.name ?? key, icon: CATALOG.get(key)?.icon ?? "", enabled: false, order: modules.length + 1 }];
  return list.map((m) => {
    if (m.key !== key) return m;
    const c: Legacy = { ...(moduleConfig([m], key) ?? {}) };
    if (value) c[field] = value;
    else delete c[field];
    return { ...m, content: Object.keys(c).length ? JSON.stringify(c) : "" };
  });
}
const FILE_EXT: Record<string, RegExp> = { xml: /\.(musicxml|xml|mxl)$/i, beat: /\.(mp3|m4a|wav|ogg)$/i };

/** Cấu hình JSON (modules[].content) của một module, kể cả đang tắt; {} nếu trống hoặc hỏng, null nếu bài không có module. */
export function moduleConfig(v: unknown, key: string): Legacy | null {
  const m = cleanModules(v).find((x) => x.key === key) as (ModuleRow & { content?: unknown }) | undefined;
  if (!m) return null;
  try {
    const c = typeof m.content === "string" ? (m.content.trim() ? JSON.parse(m.content) : {}) : m.content ?? {};
    return c && typeof c === "object" && !Array.isArray(c) ? (c as Legacy) : {};
  } catch {
    return {};
  }
}

/** Cấu hình JSON của một module đang bật; null nếu không có hoặc đang tắt. */
export function moduleContent(v: unknown, key: string): Legacy | null {
  return cleanModules(v).some((x) => x.key === key && x.enabled) ? moduleConfig(v, key) : null;
}

/** Đường dẫn file cũ trong cấu hình module (chỉ file trong uploads/, đúng đuôi), null nếu không hợp lệ. */
export function moduleFileValue(content: Legacy | null, key: string, field: string): string | null {
  if (!content || !MODULE_FILES[key]?.includes(field)) return null;
  const v = String(content[field] ?? "").trim().replace(/^\/+/, "");
  if (!v || !/^uploads\//.test(v) || v.includes("..") || /[?#\\]/.test(v) || !FILE_EXT[field]?.test(v)) return null;
  return v;
}

/**
 * Cấu hình đưa xuống trình duyệt: đường dẫn file cũ đổi thành route /api/bai-hoc/<id>/mo-dun/<key>/<field>/<tên file>
 * (route kiểm quyền vào bài trước khi trả file). Trường file không hợp lệ thành "" để module dùng bản mẫu (như bản cũ).
 */
export function clientModuleConfig(lessonId: string, key: string, content: Legacy | null): string {
  const out: Legacy = { ...(content ?? {}) };
  for (const f of MODULE_FILES[key] ?? []) {
    if (!(f in out)) continue;
    const v = moduleFileValue(content, key, f);
    out[f] = v ? `/api/bai-hoc/${encodeURIComponent(lessonId)}/mo-dun/${key}/${f}/${encodeURIComponent(v.split("/").pop()!)}` : "";
  }
  return JSON.stringify(out);
}
