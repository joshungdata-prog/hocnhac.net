import { listCourses, saveCourse, type CourseInput } from "@/lib/course-editor";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Giáo trình người này quản lý (Admin: tất cả). */
export async function GET() {
  return libRoute((u) => listCourses(u));
}
export async function POST(req: Request) {
  return libRoute(async (u) => saveCourse(u, { ...(await jsonBody<CourseInput>(req)), id: null }));
}
