import { restoreFolder, trashFolder, updateFolder } from "@/lib/library/ops";
import { jsonBody, libRoute } from "@/lib/library/http";

type Ctx = { params: Promise<{ id: string }> };

/** Đổi tên / chuyển thư mục: { name?, parentId? }, hoặc { restore: true }. */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute(async (u) => {
    const b = await jsonBody<{ name?: string; parentId?: string | null; restore?: boolean }>(req);
    return b.restore ? restoreFolder(u, id) : updateFolder(u, id, b);
  });
}

/** Bỏ thư mục vào thùng rác; tài nguyên bên trong vẫn giữ nguyên. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return libRoute((u) => trashFolder(u, id));
}
