import { createCollection, listCollections, type ColMeta } from "@/lib/library/collections";
import { jsonBody, libRoute } from "@/lib/library/http";

export async function GET() {
  return libRoute(async (u) => ({ items: await listCollections(u) }));
}
/** { title, code?, meta?, template?: "ken-thanh-ca" } */
export async function POST(req: Request) {
  return libRoute(async (u) => createCollection(u, await jsonBody<{ title: string; code?: string; meta?: ColMeta; template?: string }>(req)));
}
