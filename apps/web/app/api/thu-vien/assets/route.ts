import { canOpenLibrary, currentLibraryUser } from "@/lib/library/access";
import { listAssets } from "@/lib/library/list";

export async function GET(req: Request) {
  const u = await currentLibraryUser();
  if (!canOpenLibrary(u)) return Response.json({ error: "Không có quyền." }, { status: 403 });
  const p = new URL(req.url).searchParams;
  const res = await listAssets(u, {
    scope: p.get("scope") || (u.role === "admin" ? "all" : "mine"), q: p.get("q") ?? undefined, kind: p.get("kind") || undefined,
    sort: p.get("sort") ?? undefined, page: Number(p.get("page")) || 1, size: Number(p.get("size")) || 50,
  });
  return Response.json(res);
}
