import { setStageTheme } from "@/lib/stage-theme";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Admin đổi nền khung nhạc cụ theo mùa. */
export async function POST(req: Request) {
  return libRoute(async (u) => setStageTheme(u, (await jsonBody<{ theme?: unknown }>(req)).theme));
}
