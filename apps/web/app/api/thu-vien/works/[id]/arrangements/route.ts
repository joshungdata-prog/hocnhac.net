import { createArrangement, type ArrInput } from "@/lib/library/works";
import { jsonBody, libRoute } from "@/lib/library/http";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => createArrangement(u, id, await jsonBody<ArrInput>(req)));
}
