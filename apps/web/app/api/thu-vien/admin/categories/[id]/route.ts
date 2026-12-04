import { deleteCategory, updateCategory } from "@/lib/library/taxonomy";
import { jsonBody, libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };
/** { name?, hidden?, parentId?, move?: "up" | "down" } */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute(async (u) => updateCategory(u, id, await jsonBody(req)));
}
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => deleteCategory(u, id));
}
