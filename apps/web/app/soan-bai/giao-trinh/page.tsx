import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import { canOpenLibrary, currentLibraryUser } from "@/lib/library/access";
import CoursesView from "@/components/lesson-editor/CoursesView";

export const metadata = { title: "Giáo trình · Học Nhạc" };

export default async function GiaoTrinhPage() {
  const s = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) redirect("/dang-nhap");
  // Vai trò đọc lại từ CSDL, không tin vai trò ghi trong phiên.
  const u = await currentLibraryUser();
  if (!canOpenLibrary(u)) redirect("/tai-khoan");
  return (
    <main className="wide">
      <CoursesView role={u.role} />
    </main>
  );
}
