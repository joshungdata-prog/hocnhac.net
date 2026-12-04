import { addShare, listShares, shareCandidates, type ShareTarget } from "@/lib/library/ops";
import { jsonBody, libRoute } from "@/lib/library/http";
import { LibError } from "@/lib/library/ops";

const target = (type: unknown, id: unknown): ShareTarget => {
  if (!["asset", "folder", "library", "collection"].includes(String(type)) || !id) throw new LibError(400, "Thiếu đối tượng chia sẻ.");
  return { type: String(type) as ShareTarget["type"], id: String(id) };
};

/** ?type=asset|folder|library&id=… → các chia sẻ còn hiệu lực + danh sách người nhận có thể chọn. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  return libRoute(async (u) => ({ shares: await listShares(u, target(p.get("type"), p.get("id"))), candidates: await shareCandidates(u) }));
}

/** { type, id, granteeType: user|group|all_teachers, granteeId?, flags, deny? } */
export async function POST(req: Request) {
  return libRoute(async (u) => {
    const b = await jsonBody<{ type: string; id: string; granteeType: string; granteeId?: string; flags: number; deny?: boolean }>(req);
    return addShare(u, target(b.type, b.id), b);
  });
}
