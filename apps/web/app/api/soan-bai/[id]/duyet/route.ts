import { reviewLesson } from "@/lib/lesson-editor";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Admin 1 duyệt hoặc trả lại bài: { decision: "approved" | "rejected", note? } */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => {
    const b = await jsonBody<{ decision: string; note?: string }>(req);
    return reviewLesson(u, id, b.decision === "rejected" ? "rejected" : "approved", b.note);
  });
}
