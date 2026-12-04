import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import { canOpenLibrary, currentLibraryUser } from "@/lib/library/access";
import LessonEditor from "@/components/lesson-editor/LessonEditor";

export const metadata = { title: "Soạn bài · Học Nhạc" };

export default async function EditLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) redirect("/dang-nhap");
  // Vai trò đọc lại từ CSDL, không tin vai trò ghi trong phiên.
  const u = await currentLibraryUser();
  if (!canOpenLibrary(u)) redirect("/tai-khoan");
  // Quyền thật (vai trò, giáo trình sở hữu) được kiểm tra lại ở API mỗi lần đọc/lưu.
  return (
    <main className="wide">
      <LessonEditor key={id} id={id === "moi" ? null : id} role={u.role} />
    </main>
  );
}
