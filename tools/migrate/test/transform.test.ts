import { describe, it, expect } from "vitest";
import { join } from "node:path";
import bcrypt from "bcryptjs";
import { buildPlan, loadSource, reconcile, legacyActive, toDatetime } from "../src/transform";

const src = loadSource(join(__dirname, "fixture-data"));
const plan = buildPlan(src);

describe("đọc nguồn", () => {
  it("tính checksum mọi file và báo file chưa xử lý", () => {
    expect(src.checksums["users.json"]).toMatch(/^[a-f0-9]{64}$/);
    expect(src.unknown).toEqual([]); // otp_codes.json được bỏ qua có chủ đích
  });
});

describe("tài khoản", () => {
  it("giữ nguyên ID và hash bcrypt của PHP", () => {
    const ids = plan.rows.users.map((u) => u.id);
    expect(ids).toEqual(["usr_admin", "usr_gv000001", "usr_hv000001", "usr_hv000002"]);
    expect(plan.rows.users[0].passwordHash).toMatch(/^\$2y\$/);
  });
  it("mật khẩu cũ (hash $2y$ do PHP tạo) kiểm tra được bằng Node", async () => {
    const hv = plan.rows.users.find((u) => u.id === "usr_hv000001")!;
    expect(await bcrypt.compare("hocvien-456", hv.passwordHash)).toBe(true);
    expect(await bcrypt.compare("sai", hv.passwordHash)).toBe(false);
  });
  it("không chuyển mật khẩu plaintext, không tự gộp trùng số điện thoại", () => {
    const reasons = plan.quarantine.filter((x) => x.sourceFile === "users.json").map((x) => [x.sourceKey, x.reason]);
    expect(reasons).toEqual([
      ["usr_plain", expect.stringContaining("không phải bcrypt")],
      ["usr_dup", expect.stringContaining("Trùng số điện thoại")],
    ]);
    expect(JSON.stringify(plan.quarantine)).not.toContain("khongbam");
  });
  it("không mang theo token phiên cũ", () => {
    expect(JSON.stringify(plan.rows.users)).not.toContain("active_session_token");
  });
  it("active giống PHP user_is_active", () => {
    expect(legacyActive(undefined)).toBe(true);
    expect(legacyActive("đang học")).toBe(true);
    expect(legacyActive("tạm nghỉ")).toBe(false);
    expect(plan.rows.users.find((u) => u.id === "usr_hv000002")!.active).toBe(false);
  });
});

describe("giáo trình và quyền", () => {
  it("bài thuộc nhiều khóa giữ thứ tự riêng từng khóa", () => {
    expect(plan.rows.courseLessons).toContainEqual({ courseId: "course_b", lessonId: "lesson_1", sortOrder: 5, isPrimary: false });
    expect(plan.rows.courseLessons).toContainEqual({ courseId: "course_a", lessonId: "lesson_2", sortOrder: 2, isPrimary: true });
  });
  it("liên kết tới khóa không tồn tại vào cách ly, bài vẫn được chuyển", () => {
    expect(plan.rows.lessons.map((l) => l.id)).toContain("lesson_2");
    expect(plan.quarantine.some((x) => x.sourceKey === "lesson_2→course_x")).toBe(true);
  });
  it("khóa thiếu access_type mặc định private", () => {
    expect(plan.rows.courses.find((c) => c.id === "course_b")!.accessType).toBe("private");
  });
});

describe("dữ liệu mồ côi", () => {
  it("chữ ký cam kết của tài khoản đã xóa vẫn được giữ", () => {
    const a = plan.rows.agreements.find((x) => x.id === "agr_2")!;
    expect(a.userExists).toBe(false);
  });
  it("ghi danh, tiến độ, yêu cầu của tài khoản đã xóa vào cách ly", () => {
    expect(plan.rows.enrollments.map((e) => e.id)).toEqual(["enr_1"]);
    expect(plan.rows.progress).toHaveLength(1);
    expect(plan.quarantine.filter((x) => x.sourceFile === "progress.json")).toHaveLength(2);
  });
});

describe("media", () => {
  it("chuẩn hóa object key, giữ URL cũ", () => {
    const m2 = plan.rows.media.find((m) => m.id === "media_2")!;
    expect(m2.objectKey).toBe("uploads/omr/x.pdf");
    expect(m2.legacyUrl).toBe("/uploads/omr/x.pdf");
    expect(m2.size).toBe(500);
  });
});

describe("đối soát", () => {
  it("100% bản ghi nguồn được chuyển hoặc cách ly có lý do", () => {
    const r = reconcile(plan);
    expect(r.filter((x) => !x.explained)).toEqual([]);
    expect(r.find((x) => x.file === "users.json")).toMatchObject({ source: 6, migrated: 4, quarantined: 2 });
  });
  it("chuyển giờ Việt Nam sang UTC", () => {
    expect(toDatetime("2025-01-01T08:00:00+07:00")).toBe("2025-01-01 01:00:00");
    expect(toDatetime("không phải ngày")).toBeNull();
  });
});
