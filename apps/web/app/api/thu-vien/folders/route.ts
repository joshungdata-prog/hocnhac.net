import { createFolder } from "@/lib/library/ops";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Tạo thư mục: { name, parentId? , libraryId? } (mặc định trong thư viện của tôi). */
export async function POST(req: Request) {
  return libRoute(async (u) => {
    const b = await jsonBody<{ name: string; parentId?: string; libraryId?: string }>(req);
    return createFolder(u, b);
  });
}
