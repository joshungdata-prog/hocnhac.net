import { strFromU8, unzipSync } from "fflate";

/** Lấy nội dung MusicXML chính từ file nén .mxl (theo META-INF/container.xml). */
export function extractMxl(data: Uint8Array): string {
  const files = unzipSync(data);
  const container = files["META-INF/container.xml"];
  let rootPath: string | null = null;
  if (container) {
    const m = strFromU8(container).match(/full-path\s*=\s*"([^"]+)"/);
    if (m) rootPath = m[1];
  }
  if (!rootPath || !files[rootPath]) {
    rootPath = Object.keys(files).find((k) => !k.startsWith("META-INF/") && /\.(xml|musicxml)$/i.test(k)) ?? null;
  }
  if (!rootPath) throw new Error("File .mxl không chứa MusicXML.");
  return strFromU8(files[rootPath]);
}

/** Nhận diện file nén zip (.mxl) qua chữ ký "PK". */
export function isZip(data: Uint8Array): boolean {
  return data.length > 3 && data[0] === 0x50 && data[1] === 0x4b && data[2] === 0x03 && data[3] === 0x04;
}
