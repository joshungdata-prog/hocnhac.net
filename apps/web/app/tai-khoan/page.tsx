import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import LogoutButton from "./logout-button";

const ROLE_LABEL: Record<string, string> = { admin: "Admin quản trị", teacher: "Giáo viên", student: "Học viên" };

export default async function AccountPage() {
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/dang-nhap");
  return (
    <main>
      <div className="card narrow">
        <h1>Xin chào, {session.name}</h1>
        <p className="muted">Vai trò: {ROLE_LABEL[session.role] ?? session.role}</p>
        {session.role === "admin" && <p><a href="/bai-hoc">Thử trình phát mới (danh sách bài)</a></p>}
        <LogoutButton />
      </div>
    </main>
  );
}
