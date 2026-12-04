import { saveLessonOffsets } from "@/lib/audio-offsets";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Lưu độ lệch beat/vocal của bài (Căn Beat/Vocal trong Band Studio). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return libRoute(async (u) => saveLessonOffsets(u, id, await jsonBody<{ beat?: unknown; demo?: unknown }>(req)));
}
