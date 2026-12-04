import { deleteArrangement, updateArrangement, type ArrInput } from "@/lib/library/works";
import { jsonBody, libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute(async (u) => updateArrangement(u, id, await jsonBody<ArrInput>(req)));
}
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => deleteArrangement(u, id));
}
