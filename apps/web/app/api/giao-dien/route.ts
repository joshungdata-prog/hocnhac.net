import { setStageTheme } from "@/lib/stage-theme";
import { jsonBody, libRoute } from "@/lib/library/http";

/** Admin đổi nền khung nhạc cụ theo mùa. */
export async function POST(req: Request) {
  return libRoute(async (u) => {
    const b = await jsonBody<{ theme?: unknown; fx?: unknown }>(req);
    return setStageTheme(u, b.theme, b.fx);
  });
}
