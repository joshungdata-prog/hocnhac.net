import { setFavorite } from "@/lib/library/ops";
import { libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };
export async function PUT(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => setFavorite(u, id, true));
}
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => setFavorite(u, id, false));
}
