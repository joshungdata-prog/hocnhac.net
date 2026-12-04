import { initUpload } from "@/lib/library/upload";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Mở phiên tải lên: { fileName, size, folderId? } → { id, chunkSize }. */
export async function POST(req: Request) {
  return libRoute(async (u) => initUpload(u, await jsonBody(req)));
}
