import { saveCourse, type CourseInput } from "@/lib/course-editor";
import { jsonBody, libRoute } from "@/lib/library/http";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => saveCourse(u, { ...(await jsonBody<CourseInput>(req)), id }));
}
