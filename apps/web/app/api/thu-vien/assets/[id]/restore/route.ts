import { restoreAsset } from "@/lib/library/ops";
import { libRoute } from "@/lib/library/http";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute((u) => restoreAsset(u, id));
}
