import { describe, expect, it } from "vitest";
import { canGrant, decide, FLAGS, PRESET_USE, type PermResource, type PermShare, type PermUser } from "@/lib/library/permissions";
import { kindForExt, normalizeSearch, titleFromFileName } from "@/lib/library/text";

const admin: PermUser = { id: "a1", role: "admin", active: true };
const t1: PermUser = { id: "t1", role: "teacher", active: true, groups: ["g1"], modules: ["piano"] };
const t2: PermUser = { id: "t2", role: "teacher", active: true };
const st: PermUser = { id: "s1", role: "student", active: true };
const asset = (o: Partial<PermResource> = {}): PermResource => ({
  id: "m1", ownerId: "t2", libraryId: "lib-t2", folderChains: [["f2", "f1"]], visibility: "private", status: "approved", deleted: false, ...o,
});
const share = (o: Partial<PermShare>): PermShare => ({ resourceType: "asset", resourceId: "m1", granteeType: "user", granteeId: "t1", flags: PRESET_USE, deny: false, ...o });

describe("quyền thư viện", () => {
  it("Admin 1 thấy mọi thứ; chủ sở hữu quản lý tài nguyên của mình", () => {
    expect(decide(admin, "download", asset(), []).allowed).toBe(true);
    expect(decide(t2, "replaceFile", asset(), []).allowed).toBe(true);
  });
  it("hai giáo viên không vào được thư viện riêng của nhau (mặc định từ chối)", () => {
    expect(decide(t1, "view", asset(), []).allowed).toBe(false);
  });
  it("được chia sẻ thì dùng được, nhưng không tải gốc nếu không bật cờ", () => {
    const s = [share({})];
    expect(decide(t1, "useInLesson", asset(), s).allowed).toBe(true);
    expect(decide(t1, "download", asset(), s).allowed).toBe(false);
    expect(decide(t1, "delete", asset(), s).allowed).toBe(false);
  });
  it("kế thừa từ thư mục cha, ngoại lệ chặn ở cấp gần thắng", () => {
    const s = [share({ resourceType: "folder", resourceId: "f1", granteeType: "group", granteeId: "g1" })];
    expect(decide(t1, "view", asset(), s).allowed).toBe(true);
    const blocked = [...s, share({ resourceType: "folder", resourceId: "f2", granteeType: "user", granteeId: "t1", flags: FLAGS.view, deny: true })];
    expect(decide(t1, "view", asset(), blocked).allowed).toBe(false);
    const reopened = [...blocked, share({ flags: FLAGS.view })];
    expect(decide(t1, "view", asset(), reopened).allowed).toBe(true);
  });
  it("chia sẻ theo thư viện, cho toàn bộ giáo viên và theo module", () => {
    expect(decide(t1, "view", asset(), [share({ resourceType: "library", resourceId: "lib-t2", granteeType: "all_teachers", granteeId: null })]).allowed).toBe(true);
    expect(decide(t1, "view", asset(), [share({ granteeType: "module", granteeId: "piano" })]).allowed).toBe(true);
    expect(decide(t1, "view", asset(), [share({ granteeType: "module", granteeId: "drum" })]).allowed).toBe(false);
  });
  it("quyền module không tự mở tài nguyên", () => {
    expect(decide(t1, "view", asset(), []).allowed).toBe(false);
  });
  it("học viên và khách không vào thư viện, trừ tài nguyên công khai đã duyệt", () => {
    expect(decide(st, "view", asset(), [share({ granteeType: "public", granteeId: null })]).allowed).toBe(false);
    expect(decide(null, "view", asset({ visibility: "public" }), []).allowed).toBe(true);
    expect(decide(null, "download", asset({ visibility: "public" }), []).allowed).toBe(false);
    expect(decide(null, "view", asset({ visibility: "public", status: "pending" }), []).allowed).toBe(false);
  });
  it("thùng rác: chỉ chủ và Admin 1 khôi phục; chỉ Admin 1 xóa vĩnh viễn", () => {
    const r = asset({ deleted: true });
    expect(decide(t2, "restore", r, []).allowed).toBe(true);
    expect(decide(t1, "restore", r, [share({})]).allowed).toBe(false);
    expect(decide(t2, "purge", r, []).allowed).toBe(false);
    expect(decide(admin, "purge", r, []).allowed).toBe(true);
  });
  it("không chia sẻ vượt quyền mình có", () => {
    const s = [share({ flags: PRESET_USE | FLAGS.reshare })];
    expect(canGrant(t1, asset(), s, FLAGS.view | FLAGS.useInLesson)).toBe(true);
    expect(canGrant(t1, asset(), s, FLAGS.download)).toBe(false);
    expect(canGrant(t1, asset(), [share({})], FLAGS.view)).toBe(false);
    expect(canGrant(t2, asset(), [], FLAGS.download)).toBe(true);
  });
  it("tài khoản bị khóa bị từ chối", () => {
    expect(decide({ ...t2, active: false }, "view", asset(), []).allowed).toBe(false);
  });
});

describe("tìm kiếm và tên file", () => {
  it("bỏ dấu tiếng Việt", () => {
    expect(normalizeSearch("Cao Cung Lên – Đáp ca")).toBe("cao cung len dap ca");
  });
  it("tên hiển thị và loại file", () => {
    expect(titleFromFileName("uploads/admin/admin1/score/interactive/115153-a92c46-ave-maria-schubert.musicxml")).toBe("Ave maria schubert");
    expect(kindForExt("MXL")).toBe("score");
    expect(kindForExt("mp3")).toBe("audio");
  });
});
