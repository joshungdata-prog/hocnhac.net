/** Khung chung cho API thư viện: nạp người dùng, chặn người không được vào, đổi LibError thành mã HTTP. */
import { canOpenLibrary, currentLibraryUser } from "./access";
import { LibError } from "./ops";
import type { PermUser } from "./permissions";

export async function libRoute(fn: (u: PermUser) => Promise<unknown>): Promise<Response> {
  try {
    const u = await currentLibraryUser();
    if (!canOpenLibrary(u)) return Response.json({ error: "Không có quyền." }, { status: 403 });
    const out = await fn(u);
    return out instanceof Response ? out : Response.json(out ?? { ok: true });
  } catch (e) {
    if (e instanceof LibError) return Response.json({ error: e.message, ...e.extra }, { status: e.status });
    console.error("[thu-vien]", e instanceof Error ? e.message : e);
    return Response.json({ error: "Lỗi máy chủ, thử lại sau." }, { status: 500 });
  }
}

export async function jsonBody<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new LibError(400, "Dữ liệu gửi lên không hợp lệ.");
  }
}
