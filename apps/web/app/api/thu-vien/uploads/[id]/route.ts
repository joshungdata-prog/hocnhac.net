import { cancelUpload, putChunk } from "@/lib/library/upload";
import { libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };

/** Gửi một phần file: thân request là dữ liệu nhị phân, ?offset= số byte đã gửi trước đó. */
export async function PUT(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const offset = Number(new URL(req.url).searchParams.get("offset") ?? "0");
  return libRoute((u) => putChunk(u, id, offset, req.body));
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => cancelUpload(u, id));
}
