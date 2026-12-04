import { editorCourses, lessonForEdit, saveLesson, type LessonInput } from "@/lib/lesson-editor";
import { jsonBody, libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute(async (u) => ({ lesson: await lessonForEdit(u, id), courses: await editorCourses(u) }));
}
/** Lưu bài. Giáo viên lưu xong bài về chờ duyệt (như bản cũ). */
export async function PUT(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute(async (u) => saveLesson(u, { ...(await jsonBody<LessonInput>(req)), id }));
}
