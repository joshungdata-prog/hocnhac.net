HỌC NHẠC V10.3 — BẢN FULL (nền V10 đang chạy tốt của bạn + PWA/app shell + Band Studio)
=====================================================================================
Gói KHÔNG chứa data/, uploads/ và các file .htaccess (giữ nguyên cái đang chạy trên hosting).
Mẫu .htaccess ở htaccess-mau/ (chỉ dùng khi cài mới: goc→/.htaccess, admin→/admin/.htaccess, api, auth, data, uploads tương tự).

TRƯỚC KHI LÀM
 1. hPanel → PHP Configuration: PHP 8.1 hoặc 8.2; bật mbstring, curl, zip, fileinfo.
 2. SAO LƯU toàn bộ public_html (nhất là data/ và uploads/).

TRIỂN KHAI
 3. Tải gói lên public_html, giải nén ghi đè file code. KHÔNG xóa/ghi đè data/, uploads/, .htaccess.
 4. Mở https://hocnhac.net/hn-check.php — mọi dòng phải OK (kể cả toàn vẹn file và cú pháp). Nếu LỖI: chụp màn hình gửi tôi.
 5. Mở trang chủ, login.php, một bài học. Xong thì XÓA hn-check.php.
 6. (Tùy chọn) xóa manifest.json cũ — nay dùng manifest.php.

TÍNH NĂNG MỚI TRONG V10.3
 - TỐC ĐỘ: ảnh PNG/JPG lớn tự đổi sang WebP thu nhỏ (cache ở thư mục imgcache/, tạo tự động ở lần truy cập đầu; trang chủ từ ~23 MB còn ~1 MB).
   File gốc không bị sửa. Muốn tắt: tạo file data/perf_off.flag. Lần đầu mở trang chủ sau khi up sẽ chậm hơn vài giây (đang tạo cache); các lần sau rất nhanh.
   Thư mục imgcache/ phải ghi được (quyền 755). CSS/JS có mã phiên bản được lưu cache bởi service worker nên mở lại trang nhanh hơn.
 - Thanh menu dưới hiện cả trên máy tính: Trang chủ | Thư viện | Học Nhạc | Đăng nhập (hoặc Quản trị / Lớp dạy / Luyện tập). Nút Đăng nhập/Đăng ký/Vào tài khoản ở góc trên bên phải tự ẩn khi thanh này hiện.
 - "Học Nhạc": rê chuột (hoặc chạm trên điện thoại) hiện Kèn, Trống, Piano, Keyboard, Band Studio, Xướng Âm. Mỗi mục mở thư viện đã lọc theo bộ môn (thu-vien.php?mon=ken|trong|piano|keyboard|band|xuongam). Band Studio mở thẳng band-studio.php với admin/giáo viên.
   Bộ môn của bài được xác định theo module đã BẬT trong bài (brass, drum, solfege, band) hoặc theo tên/nhạc cụ của giáo trình (Piano, Keyboard/Đệm hát, Kèn, Trống, Xướng âm).
 - Cài app: lần đầu vào trên điện thoại có hộp "Thêm Học Nhạc vào màn hình". Android/Chrome: bấm 1 lần là cài. iPhone: Apple KHÔNG cho web tự thêm icon; nút sẽ mở bảng Chia sẻ của Safari, người dùng chọn "Thêm vào Màn hình chính" (1 bước, có hướng dẫn kèm theo).
 - Trang bộ môn (thu-vien.php?mon=...): giữ đầu trang + menu của trang chủ, có banner riêng từng môn (ảnh trong assets/mon/ken|trong|piano|keyboard|band|xuongam.svg — thay bằng .webp/.jpg/.png cùng tên là tự dùng ảnh của bạn), màu và thẻ bài học riêng, chỉ liệt kê bài của môn đó.
 - Trang chủ: slide có hiệu ứng, mũi tên, vuốt, thanh tiến trình; dải 6 bộ môn nhỏ gọn trượt tự động bên dưới banner (thay cho hàng icon bộ môn cũ, đã ẩn) (assets/home-fx.css/js; xóa 2 file này là về giao diện cũ).
 - Giọng đếm phách NỮ DÙNG CHUNG (assets/hn-count.js + assets/count-voice-piper/): Piano, Trống, Kèn, Band cùng một giọng, one…sixteen và "and", tự chọn bản nói nhanh/chậm khớp tempo. Mỗi module vẫn giữ giọng cũ làm dự phòng nếu file chung không tải được.

TÍNH NĂNG BỔ SUNG (V10.3 bản cuối)
 - ĐẾM NHỊP: 2 ô nhịp tiếng Anh giọng nữ: ô 1 đếm phách (one, two...), ô 2 đếm nửa phách (one and two and...) theo số phách của bản nhạc. Thứ tự phát: đếm nhịp -> metronome (nếu bật) -> Vocal/Beat (nếu bật và có). File giọng tải nền; nếu chưa tải xong, nút Phát chờ tối đa 2,5 giây.
 - ĐỒNG BỘ IPHONE: nút ⏱ trong thanh công cụ bài học = chỉnh độ trễ riêng của từng thiết bị (lưu trên máy đó). Nếu iPhone còn lệch beat/vocal, bấm ⏱ kéo thanh trượt đến khi khớp, chỉ cần làm 1 lần.
 - MUSICXML: nhận dynamics (pp..ff, sfz), crescendo/diminuendo, staccato, tenuto, accent, marcato, fermata, nốt hoa mỹ (grace), arpeggio, trill, mordent, turn; lặp, volta 1/2, segno/coda, D.C./D.S./Fine. CHƯA hỗ trợ: đổi tempo giữa bài (rit./accel.), pedal, swing.
 - ĐĂNG KÝ HỌC VIÊN ĐƠN GIẢN (register.php): sdt + mật khẩu + Tên gọi (bắt buộc), Địa chỉ (bắt buộc), Năm sinh và Môn học (tùy chọn); không còn cam kết Học Viện (student_terms_required=0 trong data/settings.json; đặt 1 để bật lại); đăng ký xong tự đăng nhập. Giáo viên dùng register-teacher.php (form đầy đủ cũ).
 - QUÊN MẬT KHẨU: cần webhook SMS thật. Mã thử nghiệm không còn lộ ra màn hình (an toàn); chỉ khi đặt allow_test_otp_forgot=1 mới hiện mã (KHÔNG nên dùng khi chạy thật). Nếu chưa có SMS, admin đặt lại mật khẩu cho học viên.
 - LƯU Ý BẢO MẬT: đăng ký không qua OTP nên ai cũng có thể dùng sdt của người khác. Khi có SMS hãy bật lại OTP.
 - ADMIN: ẩn/hiện thanh Menu chỉ ảnh hưởng thanh Menu, cột nội dung giãn rộng, không bị thu hẹp.
 - ĐIỆN THOẠI: thanh công cụ bài học là lưới 4 cột gọn: Phát | A/B/Metronome/Khỉ | Piano/Transpose/Tay | Lyric/Tên nốt/Beat | Hòa âm | Tempo (full ngang) | Toàn màn hình, ⏱.

V10.14 (30/11)
 - PIANO · TAY ĐÁNH dùng NGUYÊN MẪU BÀN TAY line-art bạn gửi (tay trái + tay phải, màu da): bàn tay được cắt thành lòng bàn tay + 3 đốt cho mỗi ngón (assets/hands/hands-rh.png, hands-lh.png) và cử động theo mô hình khớp ngón: ngón duỗi/co (rút ngắn đúng phối cảnh), ngón cái xoay quanh cổ tay, cả bàn tay lướt theo nốt, ngón ấn phím có độ nhún, ngón sắp đánh nhấc lên chuẩn bị.
 - Số ngón: chỗ có số ngón trong bản nhạc thì tuân thủ tuyệt đối (hintBad = 0); chỗ không có thì tự phân tích (tầm tay, chuyển vị, thang âm, phím đen/trắng) và vẫn hiện số ngón gợi ý (vòng rỗng).
 - Nếu ảnh mẫu không tải được, tự quay về bàn tay vẽ nét phẳng của V10.13.
 - Thay đổi file: assets/piano-hands.js, assets/hands/hands-rh.png, assets/hands/hands-lh.png (file MỚI), service-worker.js, hn-check.php.

V10.13 (30/11)
 - PIANO · TAY ĐÁNH vẽ lại thành nét bút phẳng đúng mẫu bàn tay (hình 2): viền mảnh, màu da phẳng (không còn bóng đổ gây cảm giác "tay nhựa"), móng ở đầu ngón, nếp khớp nhỏ, ngón cái to nằm cạnh bàn tay, cẳng tay loe và mờ dần. Số ngón vẫn theo bản nhạc (hintBad = 0).
 - Giao diện học: bỏ icon Mixer thừa ở chế độ thường (chỉ còn trong chế độ toàn màn hình).
 - Trang chủ: video intro đổi sang khung ngang full bề rộng trang web, cao thấp hơn (tỉ lệ 5:2 trên PC, thấp hơn trên iPad/điện thoại). Bỏ chữ "Giới thiệu" phía trên; tiêu đề + dòng mô tả 1 dòng trên PC/laptop, tự xuống dòng đúng cuối dòng trên iPad/điện thoại. Hết video chỉ còn nút Xem lại, không còn nút Phát to đè lên logo.
 - Thay đổi file: assets/piano-hands.js, assets/front.js, assets/hn-ui.css, index.php.

V10.12 (30/11)
 - PIANO · TAY ĐÁNH vẽ lại theo mẫu bàn tay line-art (hình bạn gửi) + màu da:
   . Nét viền bút đậm, đầu ngón tròn có móng nhỏ, nếp gấp ở các khớp, lòng bàn tay thon dần về cổ tay, cổ tay + cẳng tay mờ dần.
   . Ngón cái nằm cạnh lòng bàn tay (không còn "que" rời), các ngón xòe nhẹ như mẫu; đã sửa vệt tối ở đầu ngón.
   . Số ngón vẫn theo đúng bản nhạc (138/138 lần nhấn có ghi số đều đúng; đầu ngón lệch tối đa 0,38 phím).
 - TRANG CHỦ:
   . Bài "HỌC NHẠC ĐANG TRONG GIAI ĐOẠN VẬN HÀNH THỬ NGHIỆM (BETA)" được ẩn khỏi trang chủ (kể cả trong menu Giới thiệu).
   . ADMIN > Blog nội dung > Giới thiệu/Tin tức...: mỗi bài có ô "Ẩn khỏi trang chủ" và nút Ẩn/Hiện ngay ở danh sách. Muốn hiện lại bài BETA: bấm "Hiện".
   . Khối mới "Video giới thiệu" (video logo Học Nhạc) nằm ngay dưới hàng icon bộ môn: tự phát khi cuộn tới (tắt tiếng, không lặp), có nút Bật/Tắt tiếng, Xem lại, nút Phát khi trình duyệt chặn tự phát. Video đã nén từ 8K xuống 1280x720 (khoảng 0,7 MB).
   . ADMIN > Trang chủ > khối "Video giới thiệu": sửa tiêu đề/mô tả, chọn Bật/Ẩn; cũng có thể ẩn/hiện, kéo đổi vị trí khối như các khối khác.
 - Thay đổi file: assets/piano-hands.js, assets/front.css, index.php, home_layout.php, admin/index.php, api/index.php, assets/admin-home-v60.js, assets/intro/hocnhac-intro.mp4, assets/intro/hocnhac-intro-poster.jpg.

V10.11 (30/11)
 - PIANO · TAY ĐÁNH vẽ lại theo ảnh tay chơi đàn thật (nhìn từ trên xuống):
   . Thấy đủ bàn tay + cổ tay + cẳng tay mờ dần (dock đàn cao thêm khi bật Tay đánh để không bị cắt ở mép phím).
   . Ngón dày vừa bằng một phím trắng, xòe nhẹ, đầu ngón đặt ở nửa trước phím trắng; ngón cái đặt gần người đàn hơn và luồn dưới lòng bàn tay khi cần.
   . Có móng, nếp khớp, gân mu bàn tay, bóng nổi khối; không còn viền đen/đầu ngón nâu như bản trước.
   . Số ngón vẫn theo đúng bản nhạc (138/138 lần nhấn có ghi số đều đúng), chỗ không ghi tự phân tích.
 - Thay đổi file: assets/piano-hands.js, assets/front.css (cuối file).

V10.10 (30/11)
 - PIANO · TAY ĐÁNH: bàn tay vẽ lại cho giống tay người thật hơn (ngón thon, có khớp, nếp gấp, móng, gân mu bàn tay, bóng nổi khối), bớt "robot".
   . Kích thước tay cân đối với bàn phím: lấy chiều rộng phím làm chuẩn nhưng không bao giờ lớn hơn độ sâu phím, nên 25/37/49/61/88 phím đều vừa mắt.
   . Số ngón: chỗ có số ngón trong bản nhạc thì theo đúng số đó (đã kiểm: 138/138 lần nhấn có số ngón ghi đều đúng, đầu ngón luôn rơi đúng phím); chỗ không có thì app tự phân tích (vòng viền trắng).
 - Thông báo "Thêm vào màn hình chính" (iPhone/iPad/Android) nhỏ còn khoảng 2/3 và tự co theo chiều rộng màn hình (assets/hn-ui.css).

V10.9 (30/11)
 - PIANO · TAY ĐÁNH (bàn tay ảo trên bàn phím, module Nội dung bài học) VẼ LẠI HOÀN TOÀN trong assets/piano-hands.js:
   . Bàn tay vẽ bằng code (không còn ảnh PNG cứng): ngón thon, có khớp, móng, bóng đổ; ngón cong/duỗi mềm khi nhấn, các ngón còn lại thả lỏng hơi nhấc lên, cổ tay trượt mượt, ngón cái luồn qua tự nhiên.
   . Số ngón hiện ngay trên đầu ngón đang đánh: nền đặc = số ngón GHI TRONG BẢN NHẠC; viền trắng = số ngón do app ĐOÁN (khi bản nhạc không ghi).
   . Ngón theo bản nhạc: khớp số ngón MusicXML chắc hơn (bỏ qua sai lệch voice/thời gian nhỏ). Nốt không ghi ngón được đoán lại theo quy tắc ngón tay piano (khoảng với tay thoải mái, nốt lặp giữ nguyên ngón, luồn ngón cái, tay không đổi vị trí vô cớ) nên các hình đàn lặp lại cho cùng một cách bấm.
   . Không còn tải 2 ảnh bàn tay lớn (piano-hand-natural-v54/v55.png) nên mở nhanh hơn. Hai file đó có thể xóa khỏi hosting.
   . Vùng mờ dần cuối bàn tay (front.css) dài hơn một chút để thấy cả lòng bàn tay.
 - Cách quay về cũ nếu cần: tải lại assets/piano-hands.js + assets/front.css của V10.8 (và 2 ảnh piano-hand-natural-v55.png nếu đã xóa).

V10.8 (29/11)
 - ĐỒNG NHẤT GIAO DIỆN Piano / Trống / Kèn (file mới assets/hn-ui.css, nạp từ app-head.php):
   . Chế độ học thường: 3 thanh Mixer nằm ngang, song song, bằng nhau, ngay phía trên thanh menu icon (Piano: Metronome | Melody | Nhạc Beat; Trống: Metronome | Tiếng trống | Nhạc Beat; Kèn: Melody | Metronome | Beat). Chữ và số % màu đen. Nhãn "Tempo" của mixer Piano đổi thành "Metronome" cho khỏi nhầm với thanh Tempo (BPM).
   . Toàn màn hình / Tổng phổ: cả 3 module dùng cùng một bảng Mixer và cùng nút ẩn/hiện: đang mở bấm × để ẩn, đang ẩn hiện icon 🎚 ở mép trái. Trống mở sẵn bảng Mixer khi vào Tổng phổ (giống Piano).
   . "Thu gọn": khi thanh menu icon đang mở, nút Thu gọn là icon tròn nhỏ (mũi tên ▲) ở góc phải dưới thanh menu. "Tùy chọn" vẫn là icon + chữ trong hàng nút (chỉ iPhone/iPad).
   . Kèn: mixer có thêm số % như Piano/Trống.
 - Cách quay về giao diện cũ nếu cần: xóa assets/hn-ui.css (hn-check sẽ báo thiếu file, bỏ qua được).

V10.7 (29/11)
 - GIỌNG ĐẾM MỚI (rõ, tự nhiên hơn): thay giọng cũ bằng Piper + mô hình LibriTTS-high 22 kHz (giọng nữ, nói gọn, dứt khoát). 17 từ one…sixteen, and, mỗi từ 4 bản tốc độ.
   Giấy phép CC BY 4.0: giữ ghi nguồn trong assets/count-voice-piper/LICENSE.txt (nên đưa vào trang Giới thiệu/Điều khoản của app).
   Muốn đúng giọng bạn chọn: thu 17 file one.wav…sixteen.wav, and.wav rồi chạy tools/make_count_voice.py --from-recordings <thư mục> (tự cắt lặng, cân âm lượng, tạo các bản nhanh).
 - iPhone/iPad, nút "Thêm vào màn hình chính": KHÔNG còn mở bảng Chia sẻ từ trang web (bảng đó của Apple không có mục "Thêm vào Màn hình chính").
   Thay bằng hướng dẫn hiện sẵn: dòng mẫu giống hệt trong bảng Chia sẻ của Safari, 3 bước (Chia sẻ → Thêm vào Màn hình chính → Thêm) và mũi tên chỉ đúng thanh Safari (dưới trên iPhone, góc trên phải trên iPad).
   Apple không cho web tự mở hộp "Thêm vào Màn hình chính"; đây là cách gần nhất cho phép.

V10.6 (29/11) — SỬA LỖI KHÔNG CÓ TIẾNG ĐẾM (count-in)
 - NGUYÊN NHÂN: 36 file giọng đếm trong assets/count-voice-piper/ (and, one…eight và các bản -fast/-veryfast/-ultrafast) trong V10.3–V10.5 bị im lặng hoàn toàn
   (lỗi bộ lọc fade-out khi tạo file). Lịch đếm vẫn chạy đúng nhưng không phát ra tiếng. Chỉ nine…sixteen có tiếng.
 - ĐÃ SỬA: tạo lại 36 file; quét toàn bộ 242 file .wav trong gói, không còn file im lặng.
 - Đổi mã phiên bản (?v=105) khi tải file giọng + đổi tên cache service worker (v10-5) để trình duyệt bỏ bản im lặng đã lưu.
 - Sau khi cài: bấm Ctrl+F5 một lần. Trên iPhone/iPad: đóng hẳn app/tab rồi mở lại.

V10.5 (29/11)
 - BÁO NHỊP chuẩn tiếng Anh dùng chung Piano/Trống/Kèn (assets/hn-count.js, hàm HNCount.plan):
   2/4, 3/4, 4/4...: ô 1 "one two three four", ô 2 "one and two and three and four"; nhấn phách 1.
   6/8 chậm: cả 2 ô "one two three four five six" (nhấn one và four). 6/8 nhanh (nốt móc < 0,25 giây): ô 1 "one, two", ô 2 đếm 1-6.
   Nhịp lẻ x/8 (5/8, 7/8): đếm nốt móc, không chèn "and". CHƯA có kiểu Funk/Swing (nhấn phách 2 và 4).
 - Menu chân trang trong suốt (mờ 50%); chạm hoặc rê chuột vào thì rõ hẳn.
 - iPhone/iPad: bảng Tùy chọn gọn (chỉ icon, nhiều cột, "Thu gọn" ở trên cùng) để chừa chỗ chọn A/B trên khuông nhạc.
 - Nút cài app trên iPhone/iPad ghi "Thêm vào màn hình chính" và mở sẵn bảng Chia sẻ; Apple không cho web tự bấm "Thêm" thay người dùng.

V10.4 (29/11)
 - SỬA LỖI PIANO: bản V10.3 có lỗi khiến mẫu piano không nạp được nên Piano/Keyboard nghe như tiếng đàn điện tử giả. Đã sửa, và thay bằng bộ mẫu piano thật Salamander Grand (30 file mp3 trong assets/piano-salamander/, giấy phép CC-BY 3.0, xem LICENSE.txt trong thư mục đó). Dung lượng ~2 MB, chỉ tải khi bấm phát/chạm đàn.
 - ĐẾM NHỊP: nếu file giọng nữ (assets/count-voice-piper/) thiếu hoặc không tải được, hệ thống tự đọc "one, two... and" bằng giọng tiếng Anh của điện thoại/trình duyệt thay vì im lặng (độ chính xác về thời điểm kém hơn giọng Piper). Kèn (brass.php) nay cũng nạp giọng chung.
 - Bỏ hẳn nút ⏱ (căn Beat/Vocal theo thiết bị). Căn Beat/Vocal chỉ còn trong Admin/Giáo viên khi tạo/sửa bài.
 - iPhone/iPad (màn cảm ứng): Piano, Trống, Kèn có nút "Tùy chọn" ngay sau nút Tiến; cạnh đó là Toàn màn hình (Piano, Kèn) hoặc Tổng phổ (Trống). PC/laptop không có nút Tùy chọn.
 - Sau khi upload nên mở hn-check.php: nếu "Thiếu file" thì giải nén chưa đủ.

CẬP NHẬT 29/11 (iPhone/iPad)
 - Bài học trên iPhone/iPad: chỉ hiện 4 nút chính (Phát lại | Phát/Dừng | Lùi | Tiến) + nút "Tùy chọn"; bấm Tùy chọn để mở/thu gọn các nút còn lại (A, B, Metronome, Tay, Lyric, Beat, Tempo, Toàn màn hình...).
 - Nút căn Beat/Vocal (⏱) và tab "Căn Beat/Vocal" của Band chỉ hiện cho Admin/Giáo viên, học viên không thấy.
 - Hộp "Thêm Học Nhạc vào màn hình": không hiện khi đã mở từ icon màn hình chính; trên iPhone/iPad có nút "Tôi đã thêm xong" để không hiện lại. Apple không cho web tự thêm icon: nút chỉ mở bảng Chia sẻ của Safari, mục "Thêm vào Màn hình chính" do iOS hiển thị.

TÍNH NĂNG TỪ V10.2
 - Module Band Studio (trang /band-studio.php, bật trong bài học): trống/bass/đệm tự tạo, ô nhịp intro/verse/interlude/outro, xuất WAV.
 - Tab "Căn Beat-Vocal" → "Lưu độ lệch cho bài học": Piano dùng cùng độ lệch.
 - OSMD chạy từ máy chủ; sửa lỗi JS bảng quản trị.

NẾU VẪN LỖI 500
 - Xem public_html/error_log (hPanel → Advanced → Error logs), gửi 5-10 dòng cuối.
 - Đổi tên .htaccess thành .htaccess-tam: nếu chạy thì lỗi ở .htaccess.

GIỚI HẠN TRUNG THỰC
 - Chưa thử trên iPhone thật: độ lệch iPhone chỉ có công cụ ⏱ để chỉnh tay, tôi chưa kiểm chứng được.
 - Thanh công cụ điện thoại đã sửa ở bài Piano; Trống/Kèn/Band chưa soát từng màn hình.
 - Chưa nghe thử chất lượng giọng đếm và độ hay của trống/bass; hãy nghe và cho tôi phản hồi.
 - Giọng Piper "Amy": kiểm tra giấy phép trước khi thương mại hóa.
 - Chưa thử trên Hostinger/LiteSpeed và iPhone thật; chỉ test PHP 8.3 + Apache.
 - File beat/vocal chỉ khớp ở tempo gốc (đổi tempo/tông thì Band dùng backing tự tạo).
 - Chưa có IAP, video call; capacitor/ chỉ là cấu hình khởi đầu chưa build.
