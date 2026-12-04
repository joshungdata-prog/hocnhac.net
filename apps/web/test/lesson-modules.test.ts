import { describe, expect, it } from "vitest";
import { cleanModules, defaultModules, mergeModules } from "@/lib/lesson-modules";

const mods = cleanModules([
  { key: "video", name: "Video mẫu", icon: "🎬", enabled: true },
  { key: "lesson", name: "Bài học", icon: "🎹", enabled: true },
  { key: "drum", name: "Trống", icon: "🥁", enabled: 1 },
  { key: "review", name: "Nhận xét", icon: "📊", enabled: false },
]);

describe("module bài học", () => {
  it("chuẩn hóa dữ liệu cũ: bỏ trùng, bật bằng 1, đánh lại thứ tự", () => {
    const c = cleanModules([{ key: "video", enabled: "1" }, { key: "video" }, { key: "lesson", enabled: 0 }, null]);
    expect(c.map((m) => [m.key, m.enabled, m.order])).toEqual([["video", true, 1], ["lesson", false, 2]]);
    expect(c[0].name).toBe("Video mẫu");
  });

  it("Admin: theo thứ tự gửi lên, bỏ khóa lạ", () => {
    const r = mergeModules(mods, [{ key: "review", enabled: true }, { key: "video", enabled: false }, { key: "hack", enabled: true }], null);
    expect(r.map((m) => [m.key, m.enabled, m.order])).toEqual([["review", true, 1], ["video", false, 2]]);
  });

  it("Giáo viên: module bị ẩn giữ nguyên vị trí và trạng thái (như teacher_save_lesson)", () => {
    // Giáo viên chỉ thấy video, lesson; đổi chỗ hai module này và gửi thêm drum (không được phép).
    const r = mergeModules(mods, [{ key: "lesson", enabled: false }, { key: "video", enabled: true }, { key: "drum", enabled: false }], ["video", "lesson"]);
    expect(r.map((m) => [m.key, m.enabled])).toEqual([["lesson", false], ["video", true], ["drum", true], ["review", false]]);
    expect(r.map((m) => m.order)).toEqual([1, 2, 3, 4]);
  });

  it("mặc định như default_modules(): bật video, lesson, refine, review", () => {
    expect(defaultModules().filter((m) => m.enabled).map((m) => m.key)).toEqual(["video", "lesson", "refine", "review"]);
  });
});
