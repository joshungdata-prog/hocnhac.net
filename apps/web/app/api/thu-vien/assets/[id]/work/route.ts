import { linkAsset } from "@/lib/library/works";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Gắn tài nguyên vào phiên bản của tác phẩm: { arrangementId } (null để bỏ gắn). */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => linkAsset(u, id, (await jsonBody<{ arrangementId: string | null }>(req)).arrangementId ?? null));
}
