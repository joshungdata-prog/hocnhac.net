import { NextResponse } from "next/server";
import { or, eq, sql } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { loginBlockReason, matchesLogin, phoneDigits, signSession, verifyPassword, SESSION_COOKIE } from "@/lib/auth";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const login = String(body.login ?? "").trim();
  const password = String(body.password ?? "");
  if (!login || !password) return NextResponse.json({ ok: false, message: "Nhập số điện thoại/tên đăng nhập và mật khẩu." }, { status: 400 });

  const digits = phoneDigits(login);
  const u = schema.users;
  let candidates;
  try {
    candidates = await getDb().select().from(u).where(or(
      eq(sql`LOWER(${u.username})`, login.toLowerCase()),
      eq(sql`LOWER(${u.email})`, login.toLowerCase()),
      digits ? eq(u.phone, digits) : sql`FALSE`,
    )).limit(5);
  } catch (err) {
    console.error("[login] Lỗi CSDL:", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, message: "Hệ thống đang bận, vui lòng thử lại sau." }, { status: 503 });
  }

  for (const user of candidates) {
    if (!matchesLogin(user, login)) continue;
    if (!(await verifyPassword(password, user.passwordHash))) continue;
    const block = loginBlockReason(user);
    if (block) return NextResponse.json({ ok: false, message: block.message }, { status: block.status });
    const token = await signSession({ uid: user.id, role: user.role, name: user.nickname || user.name || user.username });
    const res = NextResponse.json({ ok: true, role: user.role });
    res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 14 });
    return res;
  }
  return NextResponse.json({ ok: false, message: "Sai thông tin đăng nhập." }, { status: 401 });
}
