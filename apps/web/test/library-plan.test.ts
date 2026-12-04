import { describe, expect, it } from "vitest";
import { buildLegacyPlan, COMMON_LIBRARY_ID } from "@/lib/library/legacy-plan";

const base = {
  now: "2026-12-04 00:00:00",
  users: [{ id: "a1", name: "Admin", role: "admin" }, { id: "t1", name: "Cô Lan", role: "teacher" }, { id: "s1", name: "HV", role: "student" }],
  folders: [{ id: "fo1", name: "Piano Thanh Ca", parentId: null, ownerId: null, sortOrder: 1 }],
  media: [
    { id: "m1", name: "115153-a92c46-ave-maria.musicxml", title: "115153-a92c46-ave-maria.musicxml", ext: "musicxml", size: 10, objectKey: "uploads/admin/a.musicxml", folderId: "fo1", ownerId: "a1", createdAt: null },
    { id: "m2", name: "beat.mp3", title: "Beat Ave Maria", ext: "mp3", size: 20, objectKey: "/uploads/admin/b.mp3", folderId: null, ownerId: "a1", createdAt: null },
    { id: "m3", name: "a-copy.musicxml", title: "Bản sao", ext: "musicxml", size: 10, objectKey: "uploads/admin/a.musicxml", folderId: null, ownerId: "t1", createdAt: null },
  ],
  lessons: [{ id: "l1", title: "Bài 1", ownerId: "t1", legacy: { xml: "uploads/admin/a.musicxml", backing: "/uploads/admin/b.mp3", sample: "uploads/admin/missing.mp3", video: "https://youtube.com/x", modules: { drum: { file: "uploads/admin/d.musicxml" } } } }],
  catalogNodes: [{ id: "cat_0", name: "Học Piano" }, { id: "cat_0_1", parent: "cat_0", name: "Piano cơ bản" }],
  catalogLinks: { l1: ["cat_0_1", "khong-co"] },
};

describe("dựng thư viện từ dữ liệu cũ", () => {
  const p = buildLegacyPlan(base);
  it("giữ ID media, chủ sở hữu; file dùng chung chỉ một bản ghi vật lý", () => {
    expect(p.assets.find((a) => a.id === "m1")).toMatchObject({ ownerId: "a1", title: "Ave maria", kind: "score", needsReview: null });
    expect(p.assets.find((a) => a.id === "m3")!.storageObjectId).toBe(p.assets.find((a) => a.id === "m1")!.storageObjectId);
    expect(p.objects.filter((o) => o.objectKey === "uploads/admin/a.musicxml")).toHaveLength(1);
  });
  it("mỗi Admin/giáo viên có thư viện cá nhân, học viên thì không; không tự chuyển sang thư viện chung", () => {
    expect(p.libraries.map((l) => l.kind).sort()).toEqual(["common", "personal", "personal"]);
    expect(p.assets.every((a) => a.libraryId !== COMMON_LIBRARY_ID)).toBe(true);
  });
  it("liên kết bài học theo vai trò; file chưa có bản ghi vào Chờ phân loại; bỏ qua link ngoài", () => {
    const roles = p.lessonAssets.map((l) => `${l.role}:${l.legacyField}`);
    expect(roles).toEqual(["score:xml", "beat:backing", "vocal:sample", "extra:modules.drum.file"]);
    expect(p.report.orphanFiles).toEqual(["uploads/admin/missing.mp3", "uploads/admin/d.musicxml"]);
    expect(p.assets.find((a) => a.needsReview === "no-media-record")!.ownerId).toBe("t1");
  });
  it("thư mục cũ và danh mục cũ được giữ; chạy lại ra đúng ID cũ", () => {
    expect(p.folderItems).toHaveLength(1);
    expect(p.entityCategories).toHaveLength(1);
    expect(p.categories.some((c) => c.name === "01. Giáo trình & phương pháp")).toBe(true);
    expect(buildLegacyPlan(base).categories.map((c) => c.id)).toEqual(p.categories.map((c) => c.id));
  });
});
