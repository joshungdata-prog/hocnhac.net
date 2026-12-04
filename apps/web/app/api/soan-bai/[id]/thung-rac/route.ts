import { restoreLesson, trashLesson } from "@/lib/lesson-editor";
import { libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };

/** Đưa bài vào thùng rác (xóa mềm). */
export async function POST(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => trashLesson(u, id));
}
/** Khôi phục bài từ thùng rác. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => restoreLesson(u, id));
}
