/** Bỏ dấu tiếng Việt, viết thường, gộp khoảng trắng: dùng cho cột search_text và câu tìm kiếm. */
export function normalizeSearch(s: string | null | undefined): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9#]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Tên hiển thị từ tên file cũ: bỏ tiền tố "115153-a92c46-", đuôi file, gạch nối. */
export function titleFromFileName(name: string): string {
  const base = name.split("/").pop() ?? name;
  return base
    .replace(/\.[a-z0-9]{1,8}$/i, "")
    .replace(/^\d{6}-[0-9a-f]{6}-/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase()) || base;
}

export type AssetKind = "score" | "pdf" | "audio" | "video" | "image" | "midi" | "document" | "other";

export function kindForExt(ext: string): AssetKind {
  const e = ext.toLowerCase().replace(/^\./, "");
  if (["musicxml", "xml", "mxl", "mscz"].includes(e)) return "score";
  if (e === "pdf") return "pdf";
  if (["mp3", "wav", "m4a", "ogg", "flac", "aac"].includes(e)) return "audio";
  if (["mp4", "webm", "mov", "m4v"].includes(e)) return "video";
  if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(e)) return "image";
  if (["mid", "midi"].includes(e)) return "midi";
  if (["doc", "docx", "txt", "rtf", "odt", "sf2", "sty"].includes(e)) return "document";
  return "other";
}
