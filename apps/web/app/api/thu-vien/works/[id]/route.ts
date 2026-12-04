import { deleteWork, getWork, updateWork, type WorkInput } from "@/lib/library/works";
import { jsonBody, libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => getWork(u, id));
}
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute(async (u) => updateWork(u, id, await jsonBody<WorkInput>(req)));
}
/** Xóa mềm; tài nguyên chỉ bỏ liên kết, không bị xóa. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => deleteWork(u, id));
}
