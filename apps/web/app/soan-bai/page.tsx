import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import { canOpenLibrary, currentLibraryUser } from "@/lib/library/access";
import LessonListView from "@/components/lesson-editor/LessonListView";

export const metadata = { title: "Soạn bài · Học Nhạc" };

export default async function SoanBaiPage() {
  const s = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) redirect("/dang-nhap");
  // Vai trò đọc lại từ CSDL, không tin vai trò ghi trong phiên.
  const u = await currentLibraryUser();
  if (!canOpenLibrary(u)) redirect("/tai-khoan");
  return (
    <main className="wide">
      <LessonListView role={u.role} />
    </main>
  );
}
