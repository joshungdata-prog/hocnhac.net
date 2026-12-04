import { cookies } from "next/headers";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import { loadLessonWithAccess, MEDIA_KINDS, type LegacyLesson, type MediaKind } from "@/lib/lesson";
import { fetchUpload, normalizeUploadPath } from "@/lib/media";

// Học liệu chỉ phát qua route này, sau khi kiểm tra quyền vào bài (như lesson_media.php bản cũ).
export async function GET(req: Request, ctx: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await ctx.params;
  if (!(kind in MEDIA_KINDS)) return new Response("Không hỗ trợ.", { status: 404 });
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return new Response("Cần đăng nhập.", { status: 401 });
  let res;
  try {
    res = await loadLessonWithAccess(id, session);
  } catch (err) {
    console.error("[media] Lỗi CSDL:", err instanceof Error ? err.message : err);
    return new Response("Hệ thống đang bận.", { status: 503 });
  }
  if (res.status !== "ok") return new Response("Không có quyền.", { status: res.status === "not_found" ? 404 : 403 });
  const legacy = res.row.legacy as LegacyLesson;
  const rel = normalizeUploadPath(String(legacy[MEDIA_KINDS[kind as MediaKind]] ?? ""));
  if (!rel) return new Response("Bài không có file này.", { status: 404 });
  return fetchUpload(rel, req.headers.get("range"));
}
