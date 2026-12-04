import { describe, expect, it } from "vitest";
import { canOpenLessonOnStaging, toPlayerLesson } from "../lib/lesson";
import { normalizeUploadPath } from "../lib/media";

describe("đường dẫn học liệu", () => {
  it("chỉ nhận file trong uploads/", () => {
    expect(normalizeUploadPath("uploads/admin/admin1/score/a.musicxml")).toBe("uploads/admin/admin1/score/a.musicxml");
    expect(normalizeUploadPath("/uploads/a%20b.mp3")).toBe("uploads/a b.mp3");
    expect(normalizeUploadPath("./uploads/x.mp3")).toBe("uploads/x.mp3");
  });
  it("chặn thoát thư mục, URL ngoài và file khác", () => {
    for (const bad of ["uploads/../data/users.json", "uploads/%2e%2e/data/users.json", "data/users.json", "https://evil.example/uploads/a.mp3", "//evil/uploads/a", "uploads/a\0.mp3", "", "uploads\\..\\data\\users.json"]) {
      expect(normalizeUploadPath(bad)).toBeNull();
    }
  });
});

describe("quyền mở bài trên bản thử", () => {
  it("admin mở mọi bài, giáo viên chỉ bài thuộc giáo trình của mình, học viên chưa mở", () => {
    expect(canOpenLessonOnStaging({ uid: "a", role: "admin" }, [])).toBe(true);
    expect(canOpenLessonOnStaging({ uid: "t1", role: "teacher" }, ["t2", "t1"])).toBe(true);
    expect(canOpenLessonOnStaging({ uid: "t1", role: "teacher" }, ["t2", null])).toBe(false);
    expect(canOpenLessonOnStaging({ uid: "s", role: "student" }, ["s"])).toBe(false);
  });
});

describe("thông tin bài cho trình phát", () => {
  it("tempo mặc định 60 và giới hạn như bản cũ", () => {
    expect(toPlayerLesson({ id: "l", title: "T", legacy: {} }).tempo).toBe(60);
    expect(toPlayerLesson({ id: "l", title: "T", legacy: { tempo: 999 } }).tempo).toBe(300);
    const l = toPlayerLesson({ id: "l", title: "T", legacy: { tempo: "84", xml: "uploads/a.musicxml", backing: "uploads/b.mp3" } });
    expect(l).toMatchObject({ tempo: 84, hasXml: true, hasBeat: true, hasVocal: false });
  });
});

import { localMediaRoot } from "../lib/media";
describe("thư mục uploads trên cùng hosting", () => {
  it("ưu tiên MEDIA_ROOT, rồi đường dẫn mặc định của Hostinger theo tên miền", () => {
    expect(localMediaRoot({ MEDIA_ROOT: "/x" }, "/home/u", () => false)).toBe("/x");
    const seen: string[] = [];
    const exists = (p: string) => (seen.push(p), p === "/home/u/domains/hocnhac.net/public_html/uploads");
    expect(localMediaRoot({ MEDIA_BASE_URL: "https://www.hocnhac.net" }, "/home/u", exists)).toBe("/home/u/domains/hocnhac.net/public_html");
    expect(localMediaRoot({ MEDIA_BASE_URL: "https://hocnhac.net" }, "/home/u", () => false)).toBeNull();
    expect(localMediaRoot({}, "/home/u", () => true)).toBeNull();
    // Nhà lấy từ thư mục app khi os.homedir() khác.
    const viaCwd = (p: string) => p === "/home/u7/domains/hocnhac.net/public_html/uploads";
    expect(localMediaRoot({ MEDIA_BASE_URL: "https://hocnhac.net" }, "/root", viaCwd, "/home/u7/domains/app.site/nodejs")).toBe("/home/u7/domains/hocnhac.net/public_html");
  });
});
