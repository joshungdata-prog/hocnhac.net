import { completeUpload } from "@/lib/library/upload";
import { jsonBody, libRoute } from "@/lib/library/http";

export const maxDuration = 120;

/** Hoàn tất: { title?, folderId?, categoryIds? } → tài nguyên mới (kèm cảnh báo trùng nếu có). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => completeUpload(u, id, await jsonBody(req)));
}
