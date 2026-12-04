import { deleteCollection, getCollection, updateCollection, type ColMeta } from "@/lib/library/collections";
import { jsonBody, libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => getCollection(u, id));
}
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute(async (u) => updateCollection(u, id, await jsonBody<{ title?: string; code?: string | null; meta?: ColMeta }>(req)));
}
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => deleteCollection(u, id));
}
