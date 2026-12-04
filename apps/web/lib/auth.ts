/**
 * Đăng nhập bằng tài khoản cũ của bản PHP.
 * - Hash do PHP password_hash tạo ($2y$, bcrypt) được bcryptjs kiểm tra trực tiếp: không ai phải đặt lại mật khẩu.
 * - Quy tắc chặn giống api/index.php (action login) của V10.14F: HV/GV chưa duyệt hoặc bị từ chối, tài khoản tạm khóa.
 */
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";

export interface LoginUser {
  id: string;
  username: string;
  email: string | null;
  phone: string | null;
  passwordHash: string;
  role: string;
  approvalStatus: string | null;
  active: boolean;
  name: string | null;
  nickname: string | null;
}

export const phoneDigits = (v: string) => v.replace(/\D+/g, "");

/** Khớp như PHP: username hoặc email (không phân biệt hoa thường) hoặc số điện thoại (chỉ so chữ số). */
export function matchesLogin(u: Pick<LoginUser, "username" | "email" | "phone">, login: string) {
  const lower = login.trim().toLowerCase();
  const digits = phoneDigits(login);
  return (
    u.username.toLowerCase() === lower ||
    (!!u.email && u.email.toLowerCase() === lower) ||
    (digits !== "" && !!u.phone && phoneDigits(u.phone) === digits)
  );
}

export async function verifyPassword(password: string, hash: string) {
  if (!/^\$2[aby]\$\d{2}\$/.test(hash)) return false;
  return bcrypt.compare(password, hash);
}

export type LoginBlock = { status: 403; message: string } | null;

export function loginBlockReason(u: Pick<LoginUser, "role" | "approvalStatus" | "active">): LoginBlock {
  const approval = (u.approvalStatus ?? "").trim().toLowerCase();
  if ((u.role === "student" || u.role === "teacher") && approval !== "approved") {
    return approval === "rejected"
      ? { status: 403, message: "Tài khoản đã bị từ chối. Vui lòng liên hệ Admin quản trị." }
      : { status: 403, message: "Tài khoản đang chờ Admin quản trị duyệt. Bạn chưa thể đăng nhập." };
  }
  if (!u.active) return { status: 403, message: "Tài khoản đang tạm khóa hoặc tạm nghỉ." };
  return null;
}

export const SESSION_COOKIE = "hn_session";
export interface SessionData { uid: string; role: string; name: string }

function secret() {
  const s = process.env.SESSION_SECRET ?? "";
  if (s.length < 32) throw new Error("SESSION_SECRET phải dài ít nhất 32 ký tự");
  return new TextEncoder().encode(s);
}

export async function signSession(data: SessionData, maxAgeSeconds = 60 * 60 * 24 * 14) {
  return new SignJWT({ role: data.role, name: data.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(data.uid)
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .sign(secret());
}

export async function readSession(token: string | undefined): Promise<SessionData | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return { uid: String(payload.sub), role: String(payload.role), name: String(payload.name ?? "") };
  } catch {
    return null;
  }
}
