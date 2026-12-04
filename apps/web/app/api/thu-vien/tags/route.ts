import { searchTags } from "@/lib/library/taxonomy";
import { libRoute } from "@/lib/library/http";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return libRoute(async () => ({ items: await searchTags(q) }));
}
