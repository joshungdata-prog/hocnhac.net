import { createWork, listWorks, type WorkInput } from "@/lib/library/works";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Danh sách tác phẩm người dùng được thấy (?q= tìm có dấu/không dấu). */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return libRoute(async (u) => ({ items: await listWorks(u, q) }));
}

/** Tạo tác phẩm: { title, composer?, lyricist?, code?, altTitles? } hoặc { fromAssetId } (lấy thông tin từ MusicXML, tạo "Bản gốc" và gắn file). */
export async function POST(req: Request) {
  return libRoute(async (u) => createWork(u, await jsonBody<WorkInput & { fromAssetId?: string }>(req)));
}
