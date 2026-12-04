import { runInventory, storageStats } from "@/lib/library/taxonomy";
import { libRoute } from "@/lib/library/http";

export const maxDuration = 120;

/** Admin 1: dung lượng theo nơi lưu, chủ sở hữu, loại file; nội dung trùng; file chưa kiểm kê. */
export async function GET() {
  return libRoute((u) => storageStats(u));
}
/** Kiểm kê thêm một đợt (tính SHA-256, đánh dấu file thiếu). */
export async function POST() {
  return libRoute((u) => runInventory(u));
}
