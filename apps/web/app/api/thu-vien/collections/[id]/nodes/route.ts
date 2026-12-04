import { addNode } from "@/lib/library/collections";
import { jsonBody, libRoute } from "@/lib/library/http";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => addNode(u, id, await jsonBody<{ title: string; kind?: string; parentId?: string | null }>(req)));
}
