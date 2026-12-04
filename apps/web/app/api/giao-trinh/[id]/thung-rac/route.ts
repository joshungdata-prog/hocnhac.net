import { restoreCourse, trashCourse } from "@/lib/course-editor";
import { libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };

/** Đưa giáo trình vào thùng rác (xóa mềm). */
export async function POST(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => trashCourse(u, id));
}
/** Khôi phục giáo trình. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => restoreCourse(u, id));
}
