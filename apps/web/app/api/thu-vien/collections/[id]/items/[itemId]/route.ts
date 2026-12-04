import { removeItem, updateItem } from "@/lib/library/collections";
import { jsonBody, libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string; itemId: string }> };
/** { page?, nodeId?, move?: "up" | "down" } */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id, itemId } = await ctx.params;
  return libRoute(async (u) => updateItem(u, id, itemId, await jsonBody(req)));
}
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id, itemId } = await ctx.params;
  return libRoute((u) => removeItem(u, id, itemId));
}
