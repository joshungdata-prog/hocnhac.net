/**
 * Quét ảnh bản nhạc thành MusicXML (solfege_omr.php bản cũ cần máy OMR riêng ngoài Hostinger).
 * Web mới chưa nối máy quét: trả lời rõ ràng để module Xướng âm báo cho người học, vẫn mở được file .musicxml/.xml.
 */
export async function POST() {
  return Response.json({ success: false, message: "Quét ảnh bản nhạc chưa có trên web mới. Hãy chọn file .musicxml hoặc .xml." }, { status: 200 });
}
