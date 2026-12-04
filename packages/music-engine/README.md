# @hocnhac/music-engine

Engine phát MusicXML dùng chung cho mọi module (piano, trống, kèn, xướng âm...). Không phụ thuộc React.

- `parseMusicXml(xml)`: MusicXML (score-partwise) → `Score` theo tick (960 tick/phách đen).
- `extractMxl(bytes)`: lấy MusicXML từ file nén `.mxl`.
- `unrollMeasures(measures)`: thứ tự ô nhịp khi phát (repeat, volta, D.C., D.S., Segno, Coda, Fine),
  mỗi lần đi qua có `occurrenceId` riêng.
- `buildTimeline(score)`: nốt âm thanh (đã nối dây liên), bước con trỏ, nốt giai điệu cho viên bi, bản đồ tempo.
- `tickToSeconds` / `secondsToTick` / `stepIndexAt`: đổi qua lại giữa tick và giây theo hệ số tempo.

## Tương thích với V10.14F

Thứ tự lặp chép đúng `musicXmlPlaybackMeasureOrder` của `assets/front.js` (beat/vocal của các bài đang
dùng được căn theo nó). Đã đối chiếu trên 22 bản nhạc thật: 20 bài giống hệt. 2 bài khác do một khác biệt có
chủ ý: bản cũ coi ô ghi "D.S. al Coda" / "To Coda" là đích Coda (vì có chữ "coda") nên phát thừa một ô trước
Coda; engine mới bỏ qua các cụm đó. Độ dài file beat của bài "Tâm tình bé nhỏ" khớp với cách mới.

Chạy test: `npm test -w @hocnhac/music-engine`.
