import { describe, expect, it } from "vitest";
import { brassEditOf, cleanBrassEdit, setBrassEdit, cleanModules, clientModuleConfig, defaultModules, mergeModules, moduleClientConfig, moduleConfig, moduleContent, moduleFileValue, setModuleFile } from "@/lib/lesson-modules";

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

import { drivePreview, htmlToText, lessonModuleOrder, videoSource } from "@/lib/lesson-modules";

describe("trang bài học", () => {
  it("thứ tự module như front.js: chỉ module bật, bỏ refine; bài chưa có danh sách dùng mặc định", () => {
    expect(lessonModuleOrder([{ key: "lesson", enabled: true }, { key: "refine", enabled: true }, { key: "video", enabled: false }, { key: "note", enabled: true }]).map((m) => m.key)).toEqual(["lesson", "note"]);
    expect(lessonModuleOrder(undefined).map((m) => m.key)).toEqual(["video", "lesson", "review"]);
  });
  it("video: YouTube nhúng qua nocookie, file trực tiếp, còn lại là liên kết; chặn javascript:", () => {
    expect(videoSource("https://www.youtube.com/watch?v=ScsJ8GOlM7Y")).toEqual({ kind: "youtube", src: "https://www.youtube-nocookie.com/embed/ScsJ8GOlM7Y" });
    expect(videoSource("https://youtu.be/r_5bYNqpEFU?t=3")?.src).toBe("https://www.youtube-nocookie.com/embed/r_5bYNqpEFU");
    expect(videoSource("https://youtube.com/shorts/abcDEF12345")?.kind).toBe("youtube");
    expect(videoSource("https://cdn.example.com/a.mp4")?.kind).toBe("file");
    expect(videoSource("https://example.com/page")?.kind).toBe("link");
    expect(videoSource("javascript:alert(1)")).toBeNull();
    expect(videoSource("")).toBeNull();
  });
  it("Google Drive → /preview; HTML → chữ, bỏ script", () => {
    expect(drivePreview("https://drive.google.com/file/d/1AbC_d-9/view?usp=sharing")).toBe("https://drive.google.com/file/d/1AbC_d-9/preview");
    expect(drivePreview("https://example.com/x.pdf")).toBeNull();
    expect(htmlToText("<p>Dòng 1</p><script>alert(1)</script><ul><li>A &amp; B</li></ul>")).toBe("Dòng 1\n• A & B");
  });
});

describe("cấu hình file của module (Xướng âm…)", () => {
  const mods = [
    { key: "solfege", enabled: true, content: '{"xml":"uploads/admin/admin1/content/bai-viet/XA-Alphabet.musicxml","level":2}' },
    { key: "drum", enabled: false, content: '{"xml":"uploads/a.musicxml"}' },
  ];
  it("đọc cấu hình module đang bật; module tắt hoặc không có thì null; JSON hỏng thì {}", () => {
    expect(moduleContent(mods, "solfege")).toEqual({ xml: "uploads/admin/admin1/content/bai-viet/XA-Alphabet.musicxml", level: 2 });
    expect(moduleContent(mods, "drum")).toBeNull();
    expect(moduleContent(mods, "band")).toBeNull();
    expect(moduleContent([{ key: "solfege", enabled: true, content: "{hỏng" }], "solfege")).toEqual({});
    expect(moduleContent([{ key: "solfege", enabled: true, content: "" }], "solfege")).toEqual({});
  });
  it("chỉ nhận file trong uploads/, đúng đuôi, không có .. hay tham số", () => {
    const c = (xml: string) => ({ xml });
    expect(moduleFileValue(c("uploads/a/b.musicxml"), "solfege", "xml")).toBe("uploads/a/b.musicxml");
    expect(moduleFileValue(c("/uploads/a/b.xml"), "solfege", "xml")).toBe("uploads/a/b.xml");
    expect(moduleFileValue(c("uploads/../data/users.json"), "solfege", "xml")).toBeNull();
    expect(moduleFileValue(c("data/users.musicxml"), "solfege", "xml")).toBeNull();
    expect(moduleFileValue(c("https://x.com/a.musicxml"), "solfege", "xml")).toBeNull();
    expect(moduleFileValue(c("uploads/a.php"), "solfege", "xml")).toBeNull();
    expect(moduleFileValue(c("uploads/a.musicxml?x=1"), "solfege", "xml")).toBeNull();
    expect(moduleFileValue(c("uploads/a.musicxml"), "solfege", "beat")).toBeNull();
  });
  it("cấu hình cho trình duyệt thay đường dẫn cũ bằng route có kiểm quyền, giữ các khóa khác", () => {
    expect(JSON.parse(clientModuleConfig("lesson_1", "solfege", moduleContent(mods, "solfege")))).toEqual({ xml: "/api/bai-hoc/lesson_1/mo-dun/solfege/xml/XA-Alphabet.musicxml", level: 2 });
    expect(JSON.parse(clientModuleConfig("lesson_1", "solfege", { xml: "data/x.json" }))).toEqual({ xml: "" });
    expect(clientModuleConfig("lesson_1", "solfege", {})).toBe("{}");
  });
});

describe("soạn bài: file riêng của Xướng âm", () => {
  it("ghi, đổi và bỏ file trong cấu hình module, giữ các trường khác", () => {
    const mods = cleanModules([{ key: "lesson", enabled: true }, { key: "solfege", enabled: true, content: '{"xml":"uploads/a.musicxml","tempo":80}' }]);
    let out = setModuleFile(mods, "solfege", "xml", "library:asset_1");
    expect(moduleConfig(out, "solfege")).toEqual({ xml: "library:asset_1", tempo: 80 });
    expect(out.find((m) => m.key === "lesson")).toEqual(mods[0]);
    out = setModuleFile(out, "solfege", "xml", "");
    expect(moduleConfig(out, "solfege")).toEqual({ tempo: 80 });
    expect(moduleContent(out, "solfege")).toEqual({ tempo: 80 });
  });
  it("bài chưa có module Xướng âm: thêm vào, đang tắt; cấu hình hỏng thì ghi lại mới", () => {
    const out = setModuleFile(cleanModules([{ key: "lesson", enabled: true }]), "solfege", "xml", "uploads/x.mxl");
    const sf = out.find((m) => m.key === "solfege")!;
    expect(sf.enabled).toBe(false);
    expect(moduleContent(out, "solfege")).toBeNull();
    expect(moduleConfig(out, "solfege")).toEqual({ xml: "uploads/x.mxl" });
    expect(moduleFileValue(moduleConfig(out, "solfege"), "solfege", "xml")).toBe("uploads/x.mxl");
    const broken = setModuleFile(cleanModules([{ key: "solfege", enabled: true, content: "{hỏng" }]), "solfege", "xml", "library:a");
    expect(moduleConfig(broken, "solfege")).toEqual({ xml: "library:a" });
  });
});

describe("cấu hình Học trống đưa xuống trình duyệt", () => {
  const mods = [{ key: "drum", enabled: true, content: '{"xml":"uploads/admin/a/Drum.musicxml","beat":"uploads/admin/a/beat.mp3","bpm":104,"beat_offset":0.2}' }];
  it("đường dẫn cũ đổi thành route kiểm quyền, giữ tempo và độ lệch beat", () => {
    const cfg = moduleClientConfig("lesson_1", "drum", mods, new Set<string>());
    expect(cfg.xml).toBe("/api/bai-hoc/lesson_1/mo-dun/drum/xml/Drum.musicxml");
    expect(cfg.beat).toBe("/api/bai-hoc/lesson_1/mo-dun/drum/beat/beat.mp3");
    expect(cfg.bpm).toBe(104);
    expect(cfg.beat_offset).toBe(0.2);
  });
  it("file chọn từ thư viện được ưu tiên; module tắt thì không có file", () => {
    const cfg = moduleClientConfig("lesson_1", "drum", mods, new Set(["drum-beat"]));
    expect(cfg.beat).toBe("/api/bai-hoc/lesson_1/mo-dun/drum/beat/thu-vien");
    const off = moduleClientConfig("lesson_1", "drum", [{ ...mods[0], enabled: false }], new Set<string>());
    expect(off.xml).toBeUndefined();
    expect(moduleFileValue({ beat: "uploads/a/x.exe" }, "drum", "beat")).toBeNull();
  });
});

describe("cấu hình Học kèn", () => {
  const mods = [{ key: "brass", enabled: true, content: '{"xml":"uploads/admin/a/tong-pho.musicxml","beat":"uploads/admin/a/beat.mp3","bpm":81,"beat_offset":0,"parts":{"P1":{"instrument":"tuba_bb"}}}' }];
  it("file đi qua route có kiểm quyền, cấu hình bè giữ nguyên", () => {
    const cfg = moduleClientConfig("lesson_1", "brass", mods, new Set<string>());
    expect(cfg.xml).toBe("/api/bai-hoc/lesson_1/mo-dun/brass/xml/tong-pho.musicxml");
    expect(cfg.beat).toBe("/api/bai-hoc/lesson_1/mo-dun/brass/beat/beat.mp3");
    expect(cfg.parts).toEqual({ P1: { instrument: "tuba_bb" } });
    expect(moduleClientConfig("lesson_1", "brass", mods, new Set(["brass-score"])).xml).toBe("/api/bai-hoc/lesson_1/mo-dun/brass/xml/thu-vien");
  });
});

describe("cấu hình bè Học kèn trong trang soạn bài", () => {
  const old = [{ key: "brass", name: "Kèn", icon: "🎺", enabled: true, order: 1, content: JSON.stringify({ xml: "uploads/a/x.musicxml", bpm: 81, parts: { P1: { image: "uploads/a/tpt.png", preset: "trumpet" }, P9: { visible: false } } }) }];
  it("làm sạch dữ liệu gửi lên", () => {
    const e = cleanBrassEdit({ intro: "x".repeat(3000), parts: { P1: { visible: true, preset: "kazoo", instrument: "tuba_bb", fingering_basis: "sideways", fingerings: { "60": "0", "300": "1", abc: "2", "62": "" } }, "bad id!": { visible: true } } });
    expect(e.intro.length).toBe(2000);
    expect(Object.keys(e.parts)).toEqual(["P1"]);
    expect(e.parts.P1).toEqual({ visible: true, preset: "", instrument: "tuba_bb", fingering_basis: "", fingering_note: "", fingerings: { "60": "0" }, alto_octave: false, players: 0 });
  });
  it("ghi vào cấu hình module, giữ file và trường cũ", () => {
    const mods = setBrassEdit(old, cleanBrassEdit({ intro: "Chào", parts: { P1: { visible: false, preset: "", instrument: "baritone_tc", fingerings: { "72": "13" } } } }));
    const c = JSON.parse((mods[0] as { content?: string }).content as string);
    expect(c.xml).toBe("uploads/a/x.musicxml");
    expect(c.bpm).toBe(81);
    expect(c.intro).toBe("Chào");
    expect(c.parts.P1).toEqual({ image: "uploads/a/tpt.png", visible: false, instrument: "baritone_tc", fingerings: { "72": "13" } });
    expect(c.parts.P9).toEqual({ visible: false });
    expect(brassEditOf(mods).parts.P1.instrument).toBe("baritone_tc");
  });
  it("số người thổi: chỉ nhận 2–12, lưu khi khác mặc định", () => {
    expect(cleanBrassEdit({ parts: { P1: { players: 99 } } }).parts.P1.players).toBe(0);
    expect(cleanBrassEdit({ parts: { P1: { players: "4" } } }).parts.P1.players).toBe(4);
    const on = setBrassEdit(old, cleanBrassEdit({ parts: { P1: { visible: true, players: 6 } } }));
    expect(JSON.parse((on[0] as { content?: string }).content as string).parts.P1.players).toBe(6);
    const off = setBrassEdit(on, cleanBrassEdit({ parts: { P1: { visible: true, players: 1 } } }));
    expect(JSON.parse((off[0] as { content?: string }).content as string).parts.P1.players).toBeUndefined();
  });
  it("Alto đọc bè Trumpet: chỉ lưu alto_octave khi bật", () => {
    expect(cleanBrassEdit({ parts: { P1: { alto_octave: "yes" } } }).parts.P1.alto_octave).toBe(false);
    const on = setBrassEdit(old, cleanBrassEdit({ parts: { P1: { visible: true, alto_octave: true } } }));
    expect(JSON.parse((on[0] as { content?: string }).content as string).parts.P1.alto_octave).toBe(true);
    const off = setBrassEdit(on, cleanBrassEdit({ parts: { P1: { visible: true, alto_octave: false } } }));
    expect(JSON.parse((off[0] as { content?: string }).content as string).parts.P1.alto_octave).toBeUndefined();
  });
});

describe("Band Studio: file beat/vocal riêng", () => {
  it("chỉ nhận file âm thanh trong uploads/, đưa xuống qua đường dẫn được bảo vệ", () => {
    const content = { beat: "uploads/a/beat.mp3", vocal: "uploads/a/v.wav", beat_offset: 1.5 };
    expect(moduleFileValue(content, "band", "vocal")).toBe("uploads/a/v.wav");
    expect(moduleFileValue({ vocal: "uploads/a/x.php" }, "band", "vocal")).toBeNull();
    expect(moduleFileValue({ vocal: "../etc/passwd.mp3" }, "band", "vocal")).toBeNull();
    const out = JSON.parse(clientModuleConfig("lesson_1", "band", content));
    expect(out.beat).toBe("/api/bai-hoc/lesson_1/mo-dun/band/beat/beat.mp3");
    expect(out.vocal).toBe("/api/bai-hoc/lesson_1/mo-dun/band/vocal/v.wav");
    expect(out.beat_offset).toBe(1.5);
  });
});
