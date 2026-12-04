import { listVersions, pinLesson, restoreVersion } from "@/lib/library/versions";
import { jsonBody, libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };

/** Các phiên bản file của tài nguyên và bài học nào đang ghim phiên bản nào. */
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => listVersions(u, id));
}

/** { restore: versionId } quay về phiên bản cũ; { pin: { lessonId, versionId|null } } ghim bài học. Tải phiên bản mới đi qua /uploads (replaceAssetId). */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute(async (u) => {
    const b = await jsonBody<{ restore?: string; pin?: { lessonId: string; versionId: string | null } }>(req);
    if (b.restore) return restoreVersion(u, id, b.restore);
    if (b.pin) return pinLesson(u, id, b.pin.lessonId, b.pin.versionId ?? null);
    return Response.json({ error: "Thiếu thao tác." }, { status: 400 });
  });
}
