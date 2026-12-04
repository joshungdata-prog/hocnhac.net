import { deleteNode, updateNode } from "@/lib/library/collections";
import { jsonBody, libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string; nodeId: string }> };
/** { title?, kind?, move?: "up" | "down" } */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id, nodeId } = await ctx.params;
  return libRoute(async (u) => updateNode(u, id, nodeId, await jsonBody(req)));
}
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id, nodeId } = await ctx.params;
  return libRoute((u) => deleteNode(u, id, nodeId));
}
