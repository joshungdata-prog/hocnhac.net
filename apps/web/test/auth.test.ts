import { describe, it, expect, beforeAll } from "vitest";
import { execFileSync } from "node:child_process";
import { loginBlockReason, matchesLogin, readSession, signSession, verifyPassword } from "../lib/auth";

beforeAll(() => { process.env.SESSION_SECRET = "x".repeat(40); });

describe("mật khẩu cũ", () => {
  // Hash tạo bởi PHP password_hash (PASSWORD_DEFAULT = bcrypt $2y$). Tạo mới bằng php nếu có, nếu không dùng hash mẫu.
  let hash = "";
  let generated = false;
  try { hash = execFileSync("php", ["-r", 'echo password_hash("mat-khau-cu", PASSWORD_DEFAULT);']).toString(); generated = true; } catch { /* không có php */ }

  it.runIf(generated)("kiểm tra đúng hash PHP $2y$", async () => {
    expect(hash.startsWith("$2y$")).toBe(true);
    expect(await verifyPassword("mat-khau-cu", hash)).toBe(true);
    expect(await verifyPassword("sai", hash)).toBe(false);
  });
  it("từ chối giá trị không phải bcrypt (plaintext)", async () => {
    expect(await verifyPassword("abc", "abc")).toBe(false);
  });
});

describe("khớp tên đăng nhập như PHP", () => {
  const u = { username: "0900000002", email: "Hv@Example.com", phone: "0900000002" };
  it("số điện thoại có dấu cách/gạch", () => expect(matchesLogin(u, "0900 000 002")).toBe(true));
  it("email không phân biệt hoa thường", () => expect(matchesLogin(u, "hv@example.com")).toBe(true));
  it("không khớp người khác", () => expect(matchesLogin(u, "0900000003")).toBe(false));
});

describe("quy tắc chặn đăng nhập", () => {
  it("HV chờ duyệt", () => expect(loginBlockReason({ role: "student", approvalStatus: "pending", active: true })?.message).toContain("chờ"));
  it("GV bị từ chối", () => expect(loginBlockReason({ role: "teacher", approvalStatus: "rejected", active: true })?.message).toContain("từ chối"));
  it("tạm khóa", () => expect(loginBlockReason({ role: "student", approvalStatus: "approved", active: false })?.message).toContain("tạm khóa"));
  it("admin không cần duyệt", () => expect(loginBlockReason({ role: "admin", approvalStatus: null, active: true })).toBeNull());
});

describe("phiên đăng nhập", () => {
  it("ký và đọc lại", async () => {
    const t = await signSession({ uid: "usr_1", role: "student", name: "A" });
    expect(await readSession(t)).toEqual({ uid: "usr_1", role: "student", name: "A" });
  });
  it("token bị sửa thì không hợp lệ", async () => {
    const t = await signSession({ uid: "usr_1", role: "student", name: "A" });
    // Đổi một ký tự giữa chữ ký (đổi 2 ký tự cuối đôi khi không đổi byte nào vì base64 có bit đệm).
    const sig = t.lastIndexOf(".") + 5;
    const tampered = t.slice(0, sig) + (t[sig] === "A" ? "B" : "A") + t.slice(sig + 1);
    expect(await readSession(tampered)).toBeNull();
  });
});
