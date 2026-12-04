import { cookies } from "next/headers";
import { readSession, SESSION_COOKIE } from "@/lib/auth";
import { loadLessonWithAccess, type LegacyLesson } from "@/lib/lesson";
import { moduleContent, moduleFileValue } from "@/lib/lesson-modules";
import { fetchUpload } from "@/lib/media";

/**
 * File trong cấu hình module cũ (ví dụ MusicXML riêng của Xướng âm).
 * Chỉ trả khi người xem vào được bài, module đang bật và file nằm trong uploads/ (như lesson_media.php bản cũ).
 * Đoạn tên file cuối đường dẫn chỉ để module cũ nhận ra đuôi .musicxml; file thật lấy từ cấu hình bài.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string; key: string; field: string; name: string }> }) {
  const { id, key, field } = await ctx.params;
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return new Response("Cần đăng nhập.", { status: 401 });
  let res;
  try {
    res = await loadLessonWithAccess(id, session);
  } catch (err) {
    console.error("[mo-dun] Lỗi CSDL:", err instanceof Error ? err.message : err);
    return new Response("Hệ thống đang bận.", { status: 503 });
  }
  if (res.status !== "ok") return new Response("Không có quyền.", { status: res.status === "not_found" ? 404 : 403 });
  const rel = moduleFileValue(moduleContent((res.row.legacy as LegacyLesson).modules, key), key, field);
  if (!rel) return new Response("Bài không có file này.", { status: 404 });
  return fetchUpload(rel, req.headers.get("range"));
}
