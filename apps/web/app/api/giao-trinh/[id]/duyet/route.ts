import { reviewCourse } from "@/lib/course-editor";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Admin 1 duyệt hoặc trả lại giáo trình: { decision, note? } */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => {
    const b = await jsonBody<{ decision: string; note?: string }>(req);
    return reviewCourse(u, id, b.decision === "rejected" ? "rejected" : "approved", b.note);
  });
}
