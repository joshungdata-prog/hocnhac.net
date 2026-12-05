import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import LogoutButton from "./logout-button";
import StagePicker from "./stage-picker";
import { getStageSettings } from "@/lib/stage-theme";

const ROLE_LABEL: Record<string, string> = { admin: "Admin quản trị", teacher: "Giáo viên", student: "Học viên" };

export default async function AccountPage() {
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/dang-nhap");
  return (
    <main>
      <div className="card narrow">
        <h1>Xin chào, {session.name}</h1>
        <p className="muted">Vai trò: {ROLE_LABEL[session.role] ?? session.role}</p>
        <p><a href="/bai-hoc">Bài học có bản nhạc (trình phát mới)</a></p>
        {(session.role === "admin" || session.role === "teacher") && <><p><a href="/soan-bai">Soạn bài (bản thử)</a></p><p><a href="/thu-vien">Thư viện tài nguyên (bản thử)</a></p></>}
        <p><a href="/cong-cu">Công cụ âm nhạc miễn phí</a></p>
        {session.role === "admin" && await (async () => { const st = await getStageSettings(); return <StagePicker initial={st.theme} initialFx={st.fx} />; })()}
        <LogoutButton />
      </div>
    </main>
  );
}
