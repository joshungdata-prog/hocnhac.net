import { addItem } from "@/lib/library/collections";
import { jsonBody, libRoute } from "@/lib/library/http";

/** { nodeId?, workId? | assetId?, page? } */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => addItem(u, id, await jsonBody(req)));
}
