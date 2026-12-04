import { adminCategories, createCategory } from "@/lib/library/taxonomy";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Admin 1: cả cây danh mục (kể cả mục ẩn) kèm số lần dùng. */
export async function GET() {
  return libRoute(async (u) => ({ items: await adminCategories(u) }));
}
export async function POST(req: Request) {
  return libRoute(async (u) => createCategory(u, await jsonBody<{ name: string; parentId?: string | null }>(req)));
}
