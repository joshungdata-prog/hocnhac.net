import { setAssetTags } from "@/lib/library/taxonomy";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Đặt thẻ cho tài nguyên: { tags: string[] } */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => setAssetTags(u, id, (await jsonBody<{ tags: string[] }>(req)).tags ?? []));
}
