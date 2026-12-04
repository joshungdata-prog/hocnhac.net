import { editableLessons, saveLesson, type LessonInput } from "@/lib/lesson-editor";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Danh sách bài người này sửa được, kèm giáo trình được gắn bài. */
export async function GET() {
  return libRoute((u) => editableLessons(u));
}
/** Tạo bài mới. */
export async function POST(req: Request) {
  return libRoute(async (u) => saveLesson(u, { ...(await jsonBody<LessonInput>(req)), id: null }));
}
