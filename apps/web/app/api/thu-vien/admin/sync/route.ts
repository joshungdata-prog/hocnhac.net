import { currentLibraryUser } from "@/lib/library/access";
import { inventoryObjects, syncLegacyLibrary } from "@/lib/library/server";

/** Admin 1: dựng thư viện từ dữ liệu cũ (chạy lại an toàn) và kiểm kê một đợt file. */
export async function POST() {
  const u = await currentLibraryUser();
  if (!u || u.role !== "admin" || !u.active) return Response.json({ error: "Chỉ Admin 1." }, { status: 403 });
  const sync = await syncLegacyLibrary();
  const inventory = await inventoryObjects(300);
  return Response.json({ sync, inventory });
}
