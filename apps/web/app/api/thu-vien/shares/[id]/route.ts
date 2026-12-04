import { revokeShare } from "@/lib/library/ops";
import { libRoute } from "@/lib/library/http";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute((u) => revokeShare(u, id));
}
