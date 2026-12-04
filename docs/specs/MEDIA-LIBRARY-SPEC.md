<!-- Đặc tả do chủ dự án bàn giao ngày 04/12/2026, lưu nguyên văn. Là nguồn chuẩn cho Music Media Library. -->

# HỌC NHẠC – HOCNHAC.NET
# ĐẶC TẢ HỆ THỐNG THƯ VIỆN TÀI NGUYÊN ÂM NHẠC
## MUSIC MEDIA LIBRARY

---

## I. MỤC TIÊU XÂY DỰNG

Xây dựng một hệ thống thư viện tài nguyên âm nhạc tập trung, khoa học, chuyên nghiệp, hiện đại, dễ sử dụng và có khả năng mở rộng lâu dài cho toàn bộ nền tảng Học Nhạc – hocnhac.net.

Hệ thống không chỉ là nơi lưu trữ file upload mà phải trở thành một kho dữ liệu âm nhạc có tổ chức, phục vụ:

- Đào tạo âm nhạc.
- Quản lý giáo trình.
- Quản lý bộ sách âm nhạc.
- Quản lý tác phẩm và bản phối.
- Quản lý nhạc đời, nhạc đạo.
- Học và luyện tập nhạc cụ.
- Đệm hát và hòa âm.
- Hòa tấu, Band nhạc, dàn kèn.
- Biểu diễn âm nhạc.
- Khai thác tài nguyên giảng dạy.
- Phát triển website và ứng dụng iOS, iPadOS, Android trong tương lai.

### Nguyên tắc nền tảng

- Một hệ thống thư viện tập trung.
- Một kho lưu trữ file vật lý thống nhất.
- Nhiều thư viện logic theo đối tượng sử dụng.
- Một tác phẩm có thể có nhiều phiên bản bản nhạc và bản phối.
- Một tài nguyên có thể được sử dụng trong nhiều module, nhiều giáo trình và nhiều bộ sách.
- Không upload hoặc sao chép file vật lý nhiều lần khi không cần thiết.
- Phân quyền độc lập đến từng giáo viên, thư mục, bộ sách và tài nguyên.
- Không làm mất hoặc ảnh hưởng đến dữ liệu hiện có của hocnhac.net.

---

## II. KIẾN TRÚC QUẢN LÝ THƯ VIỆN

Phân biệt rõ các đối tượng:

1. **Tác phẩm – Works:** Hồ sơ gốc của một tác phẩm âm nhạc.
2. **Phiên bản – Arrangements:** Các phiên bản phối khí, chuyển soạn, chuyển giọng hoặc giản lược.
3. **Tài nguyên – Media Assets:** Các file MusicXML, PDF, MIDI, MP3, WAV, video, hình ảnh...
4. **Danh mục – Categories:** Cây phân loại tài nguyên.
5. **Thuộc tính và Tag:** Phân loại đa chiều.
6. **Bộ sách – Collections:** Các bộ sách, tuyển tập và album âm nhạc.
7. **Giáo trình – Courses:** Hệ thống giáo trình đào tạo.
8. **Bài học – Lessons:** Nội dung bài học cụ thể.
9. **Module:** Các chức năng học tập và luyện tập.
10. **Phân quyền – Permissions:** Quyền sở hữu, truy cập và khai thác tài nguyên.

Một tác phẩm có thể xuất hiện ở nhiều danh mục, nhiều bộ sách và nhiều module mà không cần nhân bản file vật lý.

Ví dụ tác phẩm “Cao Cung Lên” có thể có:

- Phiên bản giai điệu gốc.
- Piano Solo.
- Piano đệm hát.
- Organ đệm hát.
- Guitar đệm hát.
- Dàn kèn thánh ca.
- Hợp xướng SATB.
- Band nhạc.
- Hòa tấu.
- Xướng âm.
- Phiên bản dành cho người mới học.

Mỗi phiên bản có thể chứa MusicXML, PDF, MIDI, Beat, Vocal, Audio mẫu, Video mẫu và các tài nguyên khác.

---

## III. CÂY DANH MỤC THƯ VIỆN MẶC ĐỊNH

Xây dựng cây thư mục nhiều cấp, có thể mở rộng và thay đổi trực tiếp trong Admin.

Không hard-code cố định các danh mục vào mã nguồn.

### 01. GIÁO TRÌNH & PHƯƠNG PHÁP

**Piano**
- Piano nhập môn.
- Piano cơ bản.
- Piano trung cấp.
- Piano nâng cao.
- Piano cổ điển.
- Piano Solo.
- Piano đệm hát.
- Piano đệm hát thánh ca.
- Luyện ngón.
- Gam – hợp âm – kỹ thuật.
- Bộ sách Piano.
- Giáo trình tự biên soạn.

**Organ & Keyboard**
- Organ nhập môn.
- Organ cơ bản.
- Organ nâng cao.
- Keyboard.
- Đệm hát.
- Đệm hát thánh ca.
- Electone.
- Luyện kỹ thuật.
- Bộ sách Organ.

**Guitar**
- Guitar nhập môn.
- Guitar cổ điển.
- Guitar đệm hát.
- Guitar Fingerstyle.
- Guitar điện.
- Bass Guitar.
- Bộ sách Guitar.

**Kèn & Nhạc cụ hơi**
- Trumpet.
- Clarinet.
- Alto Saxophone.
- Tenor Saxophone.
- Trombone.
- Baritone.
- Euphonium.
- Tuba.
- Bass.
- Horn.
- Flute.
- Helicon.
- Luyện kỹ thuật.
- Bộ sách học kèn.
- Các nhạc cụ khác.

**Trống & Bộ gõ**
- Trống cơ.
- Trống điện.
- Luyện tiết tấu.
- Drum Rudiments.
- Drum Sheet.
- Snare Drum.
- Bass Drum.
- Timpani.
- Cymbal.
- Bộ sách học trống.

**Xướng âm**
- Xướng âm nhập môn.
- Xướng âm cơ bản.
- Xướng âm nâng cao.
- Luyện cao độ.
- Luyện trường độ.
- Luyện tiết tấu.
- Xướng âm một bè.
- Xướng âm nhiều bè.

**Thanh nhạc**
- Luyện thanh.
- Kỹ thuật thanh nhạc.
- Bài tập hơi thở.
- Bài tập cao độ.
- Ca khúc luyện tập.

**Nhạc cụ khác**
- Violin.
- Cello.
- Sáo.
- Đàn tranh.
- Đàn nguyệt.
- Nhạc cụ dân tộc.
- Các nhạc cụ bổ sung trong tương lai.

### 02. THÁNH NHẠC – NHẠC ĐẠO

**A. Thánh ca theo vị trí phụng vụ**

- Rước – Rước đoàn.
- Nhập lễ.
- Bộ lễ.
  - Kyrie – Xin Chúa thương xót.
  - Gloria – Vinh danh.
  - Credo – Kinh Tin Kính.
  - Sanctus – Thánh Thánh Thánh.
  - Tung hô sau truyền phép.
  - Amen.
  - Agnus Dei – Lạy Chiên Thiên Chúa.
- Đáp ca.
- Alleluia – Tung hô Tin Mừng.
- Dâng lễ.
- Hiệp lễ.
- Tạ lễ.
- Kết lễ.
- Các bài hát phụng vụ khác.

**B. Thánh ca theo mùa phụng vụ**

- Mùa Vọng.
- Mùa Giáng Sinh.
- Mùa Chay.
- Tuần Thánh.
- Tam Nhật Vượt Qua.
- Mùa Phục Sinh.
- Mùa Thường Niên.

**C. Thánh ca theo ngày lễ và chủ đề**

- Chúa Ba Ngôi.
- Chúa Giêsu.
- Chúa Thánh Thần.
- Chúa Kitô Vua.
- Thánh Tâm Chúa Giêsu.
- Thánh Thể.
- Chầu Thánh Thể.
- Đức Mẹ Maria.
- Thánh Giuse.
- Các Thánh.
- Các Thánh Tử Đạo Việt Nam.
- Các Thiên Thần.
- Lễ Quan Thầy.
- Ơn gọi.
- Truyền giáo.
- Tạ ơn.
- Cầu nguyện.
- Cầu hồn.
- An táng.
- Hôn phối.
- Gia đình.
- Thiếu nhi.
- Giới trẻ.
- Hành hương.
- Các chủ đề khác.

**D. Hình thức thể hiện thánh nhạc**

- Thánh ca giai điệu.
- Thánh ca có hợp âm.
- Piano đệm thánh ca.
- Organ đệm thánh ca.
- Guitar đệm thánh ca.
- Kèn thánh ca.
- Hợp xướng thánh ca.
- Band thánh ca.
- Hòa tấu thánh ca.
- Thánh ca không lời.
- Ca khúc sinh hoạt Công giáo.

**E. Bộ sách và tuyển tập thánh nhạc**

- Bộ sách thánh ca.
- Bộ sách kèn thánh ca.
- Bộ sách đệm hát thánh ca.
- Tuyển tập đáp ca.
- Tuyển tập bộ lễ.
- Tuyển tập hợp xướng.
- Tuyển tập theo nhạc sĩ.
- Tuyển tập theo mùa phụng vụ.
- Tuyển tập theo giáo xứ, giáo phận hoặc đơn vị.
- Bộ sách tự biên soạn.

Các ca khúc tôn giáo dùng trong sinh hoạt, biểu diễn hoặc cầu nguyện cần được phân biệt với các bài phù hợp sử dụng trong phụng vụ.

Không tự động xác nhận một bài hát được phép sử dụng trong phụng vụ chỉ dựa trên nội dung lời ca.

### 03. NHẠC ĐỜI

**Nhạc Việt Nam**
- Nhạc trẻ – V-Pop.
- Nhạc trữ tình.
- Bolero.
- Nhạc tiền chiến.
- Nhạc quê hương.
- Nhạc dân ca.
- Nhạc thiếu nhi.
- Nhạc cách mạng.
- Nhạc truyền thống.
- Nhạc không lời.
- Ca khúc sinh hoạt.
- Nhạc sự kiện.

**Nhạc quốc tế**
- Pop.
- Ballad.
- Rock.
- Jazz.
- Blues.
- Country.
- Latin.
- R&B.
- Funk.
- Soul.
- EDM.
- Classical.
- New Age.
- Nhạc phim.
- Nhạc sân khấu.
- Nhạc không lời.

**Chủ đề**
- Tình yêu.
- Gia đình.
- Cha mẹ.
- Thầy cô.
- Bạn bè.
- Quê hương.
- Tuổi trẻ.
- Mùa xuân.
- Mùa hè.
- Sinh nhật.
- Lễ cưới.
- Sự kiện.
- Các chủ đề khác.

Các thể loại, phong cách và chủ đề có thể được gắn đồng thời cho một tác phẩm.

### 04. HÒA TẤU & BIỂU DIỄN

**Band nhạc**
- Acoustic Band.
- Pop Band.
- Rock Band.
- Jazz Band.
- Worship Band.
- Band nhạc sự kiện.
- Band nhạc không lời.

**Dàn kèn**
- Brass Band.
- Wind Band.
- Marching Band.
- Concert Band.
- Dàn kèn nhà thờ.
- Dàn kèn nhạc đời.
- Dàn kèn nghi lễ.

**Hòa tấu**
- Song tấu.
- Tam tấu.
- Tứ tấu.
- Ensemble.
- Chamber Music.
- Piano & Violin.
- Piano & Cello.
- Piano & Flute.
- Hòa tấu nhạc cụ dân tộc.
- Orchestra.
- Symphony Orchestra.

**Hợp xướng**
- Đồng ca.
- Hợp ca hai bè.
- Hợp ca ba bè.
- SATB.
- Hợp xướng thiếu nhi.
- Hợp xướng nam.
- Hợp xướng nữ.
- Hợp xướng hỗn hợp.
- Hợp xướng có dàn nhạc đệm.

Cho phép kết hợp các thuộc tính nhạc đời, thánh nhạc, mùa phụng vụ, thể loại và nhạc cụ.

### 05. KIẾN THỨC & BÀI TẬP

**Nhạc lý**
- Cao độ.
- Trường độ.
- Ký hiệu âm nhạc.
- Khóa nhạc.
- Nhịp phách.
- Quãng.
- Gam.
- Điệu thức.
- Vòng tròn ngũ độ.
- Hợp âm.

**Hòa âm**
- Hòa âm cơ bản.
- Hòa âm nâng cao.
- Vòng hợp âm.
- Đệm hát.
- Phối khí.
- Sáng tác.

**Luyện tập**
- Luyện đọc nốt nhạc.
- Note Flashcards.
- Luyện tai – Ear Training.
- Luyện nhận biết quãng.
- Luyện nhận biết hợp âm.
- Luyện tiết tấu.
- Luyện cao độ.
- Bài tập kiểm tra.
- Đề thi.
- Bài tập thực hành.

### 06. TÀI NGUYÊN ÂM THANH

**Beat & Backing Track**
- Beat có giai điệu.
- Beat không giai điệu.
- Beat nhạc đời.
- Beat thánh ca.
- Beat luyện Piano.
- Beat luyện kèn.
- Beat luyện trống.
- Beat luyện thanh.
- Backing Track hòa tấu.

**Vocal**
- Nam.
- Nữ.
- Song ca.
- Hợp ca.
- Vocal từng bè.
- Vocal hướng dẫn.

**Stem**
- Vocal.
- Piano.
- Organ.
- Guitar.
- Bass.
- Drum.
- Strings.
- Brass.
- Các track nhạc cụ khác.

**Tài nguyên âm thanh kỹ thuật**
- MIDI.
- SoundFont.
- Sample.
- Drum Sample.
- Drum Kit.
- Drum Loop.
- Style.
- Âm thanh Metronome.
- Âm thanh đếm nhịp.
- Âm thanh nhạc cụ ảo.

### 07. TÀI NGUYÊN GIẢNG DẠY

- Tài liệu PDF.
- Tài liệu Word.
- Bản nhạc hình ảnh.
- Video mẫu.
- Video hướng dẫn.
- Hình ảnh minh họa.
- Hình ảnh nhạc cụ.
- Sơ đồ ngón tay.
- Bảng hợp âm.
- Drum Map.
- Bảng thế bấm kèn.
- Giáo án.
- Tài liệu dành cho giáo viên.
- Tư liệu âm nhạc.
- Tài liệu tham khảo.
- Tài nguyên đồ họa phục vụ bài học.

### 08. THƯ VIỆN CÁ NHÂN

Đây là không gian làm việc riêng của từng tài khoản Admin.

Cho phép người dùng tự xây dựng cây thư mục cá nhân theo phương pháp quản lý của mình.

Bao gồm:
- Tài nguyên cá nhân.
- Bộ sách cá nhân.
- Tuyển tập cá nhân.
- Tài nguyên được chia sẻ.
- Tài nguyên đã chia sẻ.
- Tài nguyên yêu thích.
- Tài nguyên sử dụng gần đây.

### 09. CHỜ PHÂN LOẠI

- File mới upload.
- File thiếu thông tin.
- File chưa gắn tác phẩm.
- File chưa phân loại.
- File nghi ngờ trùng lặp.
- File chờ kiểm tra.
- Tài nguyên chờ phê duyệt.

Không bắt buộc giáo viên hoàn thành toàn bộ metadata ngay khi upload.

Lưu ý: Các nhóm trên là những góc nhìn và danh mục logic. Thư viện cá nhân, trạng thái chờ phân loại, bộ sách và tài nguyên chia sẻ không nhất thiết phải là những thư mục vật lý riêng biệt.

---

## IV. PHÂN LOẠI ĐA CHIỀU – METADATA & TAG

Không giới hạn mỗi tài nguyên chỉ thuộc một thư mục.

Xây dựng hệ thống thuộc tính chuẩn:

| Thuộc tính | Ví dụ |
|---|---|
| Tên tác phẩm | Cao Cung Lên |
| Tên khác | Tên gọi khác của tác phẩm |
| Mã tác phẩm | WORK-000001 |
| Dòng nhạc | Thánh nhạc, Nhạc đời |
| Thể loại | Pop, Ballad, Classical |
| Phong cách | Acoustic, Cinematic, Jazz |
| Mùa phụng vụ | Giáng Sinh, Phục Sinh |
| Vị trí phụng vụ | Nhập lễ, Dâng lễ, Hiệp lễ |
| Chủ đề | Đức Mẹ, Các Thánh, Quê hương |
| Nhạc cụ | Piano, Organ, Trumpet, Trống |
| Hình thức | Solo, Đệm hát, Hòa tấu |
| Đội hình | Band, Brass Band, SATB |
| Trình độ | Nhập môn, Cơ bản, Nâng cao |
| Tác giả | Nhạc sĩ sáng tác |
| Người viết lời | Tác giả lời ca |
| Phối khí | Người phối khí, chuyển soạn |
| Giọng | C Major, D Minor |
| Nhịp | 2/4, 3/4, 4/4, 6/8 |
| Tempo | BPM |
| Số ô nhịp | Tổng số ô nhịp |
| Số bè | Số part hoặc voice |
| Ngôn ngữ | Việt, Anh, Latin... |
| Bộ sách | Tên sách, tập, số bài, trang |
| Module | Piano, Kèn, Trống, Xướng âm... |
| Chủ sở hữu | Admin hoặc Giáo viên |
| Quyền truy cập | Riêng tư, Chia sẻ, Dùng chung |
| Hình thức khai thác | Free, Thương mại |
| Bản quyền | Nguồn, giấy phép |
| Trạng thái | Nháp, Chờ duyệt, Đã duyệt |
| Phiên bản | Original, Version 01, Version 02 |

Yêu cầu:

- Hỗ trợ nhiều giá trị trên cùng một thuộc tính khi phù hợp.
- Cho phép Admin quản trị thêm nhóm thuộc tính và giá trị mới.
- Sử dụng danh mục và Tag chuẩn để tránh trùng lặp tên gọi.
- Hỗ trợ từ đồng nghĩa và tên gọi khác.
- Hỗ trợ tìm kiếm tiếng Việt có dấu và không dấu.
- Tìm kiếm kết hợp nhiều điều kiện.
- Cho phép lưu bộ lọc thường dùng.
- Cho phép chỉnh sửa thuộc tính hàng loạt.
- Phân biệt thuộc tính của tác phẩm với thuộc tính của từng phiên bản và từng file.

Không bắt buộc tất cả loại file phải có đầy đủ metadata âm nhạc.

---

## V. QUẢN LÝ TÁC PHẨM VÀ PHIÊN BẢN

Mỗi tác phẩm có một hồ sơ chính.

Trong hồ sơ có thể quản lý nhiều phiên bản:

- Bản gốc.
- Bản giản lược.
- Bản nâng cao.
- Bản chuyển giọng.
- Bản chuyển soạn.
- Bản Piano Solo.
- Bản đệm Piano.
- Bản đệm Organ.
- Bản Guitar.
- Bản dàn kèn.
- Bản trống.
- Bản hợp xướng.
- Bản Band.
- Bản hòa tấu.
- Bản xướng âm.

Mỗi phiên bản có thể liên kết nhiều tài nguyên:

- MusicXML.
- MXL.
- MuseScore.
- MIDI.
- PDF.
- MP3.
- WAV.
- Beat.
- Vocal.
- Stem.
- Video.
- Hình ảnh.
- Tài liệu hướng dẫn.

Cho phép quản lý lịch sử phiên bản.

Khi thay đổi file, cần lựa chọn:

- Tạo phiên bản mới.
- Thay thế file hiện tại có kiểm soát.
- Giữ phiên bản cũ cho các bài học đang sử dụng.
- Cập nhật các bài học được lựa chọn sang phiên bản mới.

Không tự động thay đổi toàn bộ bài học khi giáo viên cập nhật một tài nguyên.

---

## VI. QUẢN LÝ BỘ SÁCH, TUYỂN TẬP VÀ GIÁO TRÌNH

Bộ sách, tuyển tập và giáo trình là những đối tượng quản lý độc lập, không đơn thuần là thư mục chứa file.

### Thông tin bộ sách

- Tên bộ sách.
- Mã bộ sách.
- Hình ảnh bìa.
- Tác giả.
- Người biên soạn.
- Nhà xuất bản.
- Năm xuất bản.
- Phiên bản.
- Mô tả.
- Nhạc cụ.
- Trình độ.
- Chủ đề.
- Chủ sở hữu.
- Phân quyền.
- Thông tin bản quyền.

### Cấu trúc bên trong

- Bộ sách.
- Tập.
- Phần.
- Chương.
- Mục.
- Bài.
- Số trang.
- Thứ tự hiển thị.

Cho phép kéo thả sắp xếp thứ tự.

Một tác phẩm có thể thuộc nhiều bộ sách mà không cần upload lại.

### Ví dụ: Bộ sách kèn thánh ca

BỘ SÁCH KÈN THÁNH CA

- 01. Rước.
- 02. Nhập lễ.
- 03. Bộ lễ.
- 04. Đáp ca – Alleluia.
- 05. Dâng lễ.
- 06. Hiệp lễ.
- 07. Kết lễ.
- 08. Đức Mẹ.
- 09. Các Thánh.
- 10. Thánh Thể.
- 11. Cầu hồn.
- 12. Hôn phối.
- 13. Mùa Vọng.
- 14. Giáng Sinh.
- 15. Mùa Chay.
- 16. Phục Sinh.
- 17. Các chủ đề khác.

Trong mỗi bài có thể quản lý:

- Tổng phổ.
- Trumpet 1.
- Trumpet 2.
- Clarinet.
- Alto Saxophone.
- Tenor Saxophone.
- Trombone.
- Baritone.
- Euphonium.
- Tuba.
- Bass.
- Horn.
- Flute.
- Snare Drum.
- Bass Drum.
- Timpani.
- Cymbal.
- Phân phổ từng bè.
- PDF in ấn.
- Audio mẫu.
- Beat luyện tập.
- Video hướng dẫn.

Nếu MusicXML tổng phổ đã chứa đầy đủ các bè, hệ thống phải đọc và khai thác từng bè trực tiếp, không bắt buộc upload lại từng phân phổ.

Cho phép quản trị viên hoặc giáo viên lựa chọn bè nào được hiển thị, phát âm thanh hoặc sử dụng trong từng bài học.

Các thiết lập hiển thị bè thuộc cấu hình của bài học hoặc module, không làm thay đổi file tổng phổ gốc.

### Giáo trình

Giáo trình có thể sử dụng tài nguyên từ nhiều bộ sách hoặc thư viện khác nhau.

Một bài học có thể được đưa vào nhiều giáo trình nếu có quyền phù hợp.

Giáo viên có thể tạo giáo trình riêng mà không làm thay đổi bộ sách gốc.

---

## VII. PHÂN QUYỀN THƯ VIỆN

Giữ nguyên mô hình phân quyền tổng thể hiện có của Học Nhạc:

- Admin 1 – Quản trị cao nhất.
- Admin 2 – Giáo viên.
- Học viên.
- Khách truy cập.

### A. ADMIN 1 – QUẢN TRỊ CAO NHẤT

Admin 1 có quyền quản lý toàn bộ hệ thống.

Giao diện thư viện bao gồm:

- Tổng quan thư viện.
- Toàn bộ tài nguyên.
- Thư viện chung Học Nhạc.
- Thư viện riêng của Quản trị.
- Thư viện của từng Giáo viên.
- Bộ sách và tuyển tập.
- Giáo trình.
- Tài nguyên được chia sẻ.
- Tài nguyên chờ phê duyệt.
- Tài nguyên chưa phân loại.
- Tài nguyên nghi ngờ trùng lặp.
- Thùng rác toàn hệ thống.
- Quản lý danh mục.
- Quản lý thuộc tính và Tag.
- Quản lý phân quyền.
- Quản lý dung lượng.
- Nhật ký hoạt động.

Admin 1 được phép:

- Xem và quản lý toàn bộ thư viện.
- Quản lý tài nguyên của từng giáo viên.
- Tạo cây danh mục dùng chung.
- Tạo, sửa, đổi tên và sắp xếp thư mục.
- Di chuyển và phân loại tài nguyên.
- Upload file và thư mục hàng loạt.
- Quản lý bộ sách toàn hệ thống.
- Phân quyền theo giáo viên, nhóm giáo viên và module.
- Phân quyền theo từng thư mục, bộ sách và tài nguyên.
- Cấp hoặc thu hồi quyền.
- Phê duyệt tài nguyên đưa vào thư viện chung.
- Quản lý quyền sở hữu.
- Chuyển giao quyền sở hữu tài nguyên.
- Giới hạn dung lượng từng giáo viên.
- Khôi phục tài nguyên đã xóa.
- Xóa vĩnh viễn tài nguyên đủ điều kiện.
- Kiểm tra lịch sử hoạt động.
- Quản lý thông tin bản quyền.

Mọi thao tác quản trị trên tài nguyên của giáo viên cần được lưu nhật ký.

### B. ADMIN 2 – GIÁO VIÊN

Mỗi giáo viên có một không gian thư viện độc lập.

Giao diện bao gồm:

- Thư viện của tôi.
- Thư viện chung Học Nhạc.
- Được Quản trị chia sẻ.
- Được Giáo viên khác chia sẻ.
- Tài nguyên tôi đã chia sẻ.
- Bộ sách và tuyển tập của tôi.
- Giáo trình của tôi.
- Tài nguyên yêu thích.
- Tài nguyên sử dụng gần đây.
- Chờ phân loại.
- Chờ phê duyệt.
- Thùng rác của tôi.
- Dung lượng đã sử dụng.

Giáo viên được phép:

- Tạo cây thư mục cá nhân.
- Tự tổ chức tài nguyên theo phương pháp giảng dạy.
- Upload file hoặc thư mục.
- Đổi tên và di chuyển tài nguyên của mình.
- Phân loại và gắn Tag.
- Tạo bộ sách, tuyển tập và giáo trình.
- Tạo phiên bản riêng của tài nguyên nếu được cấp quyền.
- Sử dụng tài nguyên chung được phép.
- Sử dụng tài nguyên được chia sẻ.
- Gắn tài nguyên vào bài học.
- Chia sẻ tài nguyên cá nhân theo chính sách hệ thống.
- Đề xuất tài nguyên vào thư viện chung.
- Thu hồi quyền chia sẻ thuộc phạm vi quản lý của mình.

Giáo viên không được:

- Tự ý truy cập tài nguyên riêng của giáo viên khác.
- Tự ý sửa hoặc xóa tài nguyên của người khác.
- Tự thay đổi danh mục chung của hệ thống.
- Tự cấp quyền vượt quá quyền được Admin 1 cho phép.
- Tự thay đổi giới hạn dung lượng.
- Tự xóa vĩnh viễn file vật lý ngoài chính sách quản trị.
- Tự ý chia sẻ tài nguyên không thuộc quyền sở hữu hoặc không được cấp quyền chia sẻ tiếp.

### C. HỌC VIÊN

Học viên không truy cập giao diện quản lý Media Library của Admin.

Học viên chỉ được khai thác:

- Bài học đã được cấp quyền.
- Giáo trình đã được cấp quyền.
- Tài nguyên được giáo viên gắn vào bài học.
- Tài nguyên Free được công bố.
- Tài nguyên đã mua hoặc được cấp quyền sử dụng hợp lệ.

Quyền học bài không mặc nhiên đồng nghĩa với quyền tải file gốc.

### D. KHÁCH TRUY CẬP

Khách chỉ được sử dụng:

- Tài nguyên công khai.
- Nội dung xem thử.
- Bài học Free.
- Các nội dung được Admin cho phép hiển thị ngoài trang chủ.

Không truy cập tài nguyên cá nhân, tài nguyên riêng tư hoặc dữ liệu chưa công bố.

---

## VIII. CƠ CHẾ CHIA SẺ VÀ CẤP QUYỀN CHI TIẾT

Hỗ trợ các phạm vi chia sẻ:

1. Riêng tư – Chủ sở hữu và Admin 1.
2. Chia sẻ cho một giáo viên.
3. Chia sẻ cho nhiều giáo viên.
4. Chia sẻ cho nhóm giáo viên.
5. Chia sẻ theo module.
6. Chia sẻ toàn bộ giáo viên.
7. Chia sẻ cho học viên thông qua bài học hoặc giáo trình.
8. Công khai trên hệ thống.

Các quyền có thể bật hoặc tắt độc lập:

- Nhìn thấy tài nguyên.
- Xem trước.
- Nghe thử.
- Sử dụng trong bài học.
- Sử dụng trong giáo trình.
- Tải file gốc.
- In hoặc xuất bản nhạc.
- Chỉnh sửa metadata.
- Tạo phiên bản riêng.
- Thay thế file.
- Quản lý thư mục con.
- Chia sẻ tiếp.
- Xóa liên kết tài nguyên.

Ví dụ:

Admin 1 chia sẻ bộ sách kèn thánh ca cho một nhóm giáo viên, cho phép:

- Xem bản nhạc.
- Phát bản nhạc tương tác.
- Sử dụng để tạo bài học.

Nhưng không cho phép:

- Tải file MusicXML gốc.
- Thay đổi bản phối.
- Xóa file.
- Chia sẻ tiếp cho người khác.

### Kế thừa quyền

- Hỗ trợ kế thừa quyền từ thư mục cha xuống thư mục con.
- Cho phép thiết lập ngoại lệ tại từng thư mục, bộ sách hoặc tài nguyên.
- Quy định rõ thứ tự ưu tiên khi các quyền xung đột.
- Không cấp quyền vượt quá phạm vi của người chia sẻ.
- Mặc định từ chối nếu không có quyền hợp lệ.

Việc cấp quyền truy cập file thông qua bài học phải được kiểm tra độc lập với quyền truy cập Media Library.

Khi thu hồi quyền chia sẻ cần cảnh báo các bài học, giáo trình và học viên bị ảnh hưởng.

### Phân quyền theo module

Admin 1 được phép bật/tắt quyền quản lý từng module đối với mỗi Admin Giáo viên:

- Học Piano.
- Học Organ.
- Đệm hát Piano.
- Đệm hát thánh ca.
- Học Guitar.
- Học Kèn.
- Học Trống.
- Xướng âm.
- Thanh nhạc.
- Hòa tấu.
- Band nhạc.
- Nhạc lý.
- Các module bổ sung.

Quyền module và quyền tài nguyên là hai cơ chế độc lập.

Giáo viên được cấp quyền Module Piano không mặc nhiên được truy cập toàn bộ tài nguyên Piano của hệ thống.

---

## IX. THIẾT KẾ GIAO DIỆN MEDIA LIBRARY

Yêu cầu giao diện chuyên nghiệp, hiện đại, khoa học, đơn giản và không rườm rà.

Tham khảo cách tổ chức của Windows Explorer, Google Drive và các Media Library chuyên nghiệp.

### Giao diện PC và Laptop

Chia thành ba khu vực chính:

**Bên trái – Điều hướng**

- Thư viện chung.
- Thư viện cá nhân.
- Thư viện được chia sẻ.
- Cây danh mục nhiều cấp.
- Bộ sách và tuyển tập.
- Bộ lọc thường dùng.
- Yêu thích.
- Gần đây.
- Thùng rác.

Cho phép thu gọn hoặc thay đổi chiều rộng khu vực này.

**Ở giữa – Danh sách tài nguyên**

Hỗ trợ:

- Chế độ danh sách.
- Chế độ lưới.
- Chế độ tác phẩm.
- Chế độ bộ sách.
- Sắp xếp theo tên.
- Sắp xếp theo ngày upload.
- Sắp xếp theo dung lượng.
- Sắp xếp theo loại file.
- Sắp xếp theo tác giả.
- Sắp xếp theo thứ tự tùy chỉnh.

Các cột có thể bật/tắt:

- Tên tài nguyên.
- Định dạng.
- Tác phẩm.
- Phiên bản.
- Nhạc cụ.
- Chủ đề.
- Bộ sách.
- Giọng.
- Tempo.
- Chủ sở hữu.
- Quyền truy cập.
- Dung lượng.
- Ngày cập nhật.

**Bên phải – Thông tin chi tiết**

- Xem trước tài nguyên.
- Metadata.
- Tag.
- Chủ sở hữu.
- Phân quyền.
- Phiên bản.
- Danh sách bài học đang sử dụng.
- Danh sách giáo trình đang sử dụng.
- Danh sách bộ sách đang sử dụng.
- Nhật ký thay đổi.

Cho phép đóng hoặc mở bảng thông tin để mở rộng không gian làm việc.

### Giao diện iPad

- Tối ưu cảm ứng.
- Cây thư mục có thể thu gọn.
- Xem trước tài nguyên thuận tiện.
- Không bắt buộc hiển thị đồng thời cả ba cột.
- Hỗ trợ chọn nhiều file.
- Hỗ trợ kéo thả khi thiết bị cho phép.

### Giao diện iPhone và Android

- Bố cục một cột.
- Điều hướng thư mục rõ ràng.
- Bộ lọc dạng bảng mở.
- Nút upload dễ thao tác.
- Xem trước tài nguyên toàn màn hình.
- Hạn chế chữ nhỏ và các thao tác phức tạp.
- Tối ưu tốc độ tải và dung lượng dữ liệu.

### Thanh công cụ

- Upload.
- Tạo thư mục.
- Tạo tác phẩm.
- Tạo bộ sách.
- Tìm kiếm.
- Bộ lọc.
- Sắp xếp.
- Chọn nhiều.
- Di chuyển.
- Gắn Tag.
- Chia sẻ.
- Đổi tên.
- Tải xuống nếu có quyền.
- Xóa.
- Khôi phục.

Ưu tiên sử dụng icon thống nhất, có tooltip hoặc tên rõ ràng khi cần.

### Màu sắc nhận diện quyền sở hữu

- Vàng: Thư mục thông thường.
- Xanh dương: Thư viện chung.
- Xanh lá: Thư viện cá nhân.
- Tím: Tài nguyên được chia sẻ.
- Cam: Tài nguyên chờ duyệt.
- Đỏ: Tài nguyên hạn chế quyền hoặc cảnh báo.
- Xám: Tài nguyên chưa phân loại.

Màu sắc nhẹ nhàng, không lòe loẹt.

Không sử dụng màu sắc làm dấu hiệu nhận diện duy nhất; cần kết hợp icon và nhãn.

---

## X. UPLOAD VÀ PHÂN LOẠI THÔNG MINH

Hỗ trợ:

- Upload một file.
- Upload nhiều file.
- Upload cả thư mục.
- Kéo thả file.
- Kéo thả thư mục.
- Upload từ điện thoại.
- Upload file dung lượng lớn theo giới hạn hosting.
- Hiển thị tiến trình upload.
- Hủy upload.
- Thử lại khi lỗi.
- Tiếp tục upload gián đoạn nếu kiến trúc lưu trữ hỗ trợ.

### Quy trình upload

**Bước 1: Chọn tài nguyên**

Chọn file hoặc thư mục cần upload.

**Bước 2: Tự động nhận diện**

Nhận diện:
- Tên file.
- Định dạng.
- Dung lượng.
- Mã kiểm tra file.
- Metadata có sẵn.
- Tên tác phẩm gợi ý.
- Nhạc cụ gợi ý.
- File trùng lặp.

**Bước 3: Gắn tác phẩm**

- Tìm tác phẩm đã tồn tại.
- Gắn vào phiên bản đã có.
- Tạo tác phẩm mới.
- Tạo phiên bản mới.
- Hoặc lưu vào Chờ phân loại.

**Bước 4: Phân loại**

Chọn danh mục, nhạc cụ, bộ sách, chủ đề, module, trình độ và các thuộc tính cần thiết.

Cho phép áp dụng thông tin chung cho nhiều file cùng lúc.

**Bước 5: Phân quyền và lưu**

- Thư viện cá nhân.
- Thư viện chung nếu có quyền.
- Chia sẻ giáo viên.
- Chia sẻ nhóm.
- Chờ phê duyệt.

Phải có chế độ upload nhanh, không bắt buộc thực hiện đầy đủ năm bước đối với mọi file.

---

## XI. NHẬN DIỆN VÀ KHAI THÁC MUSICXML

Đây là chức năng trọng tâm của thư viện Học Nhạc.

Hỗ trợ MusicXML, XML bản nhạc và MXL.

Tự động trích xuất dữ liệu nếu file có thông tin:

- Tên tác phẩm.
- Tác giả.
- Người viết lời.
- Người phối khí.
- Giọng.
- Nhịp.
- Tempo và các thay đổi tempo.
- Khóa nhạc.
- Nhạc cụ.
- Part.
- Voice.
- Số bè.
- Số ô nhịp.
- Lời ca.
- Hợp âm.
- Số ngón tay.
- Ký hiệu âm nhạc.
- Repeat & Jumps.
- Segno.
- Coda.
- D.C.
- D.S.
- Fine.
- Khung thay đổi 1–2.
- Thông tin MIDI.
- Drum Map nếu có.

Không được tự suy đoán và ghi đè metadata gốc khi không xác định chắc chắn.

### Xem trước MusicXML

- Hiển thị bản nhạc.
- Xem tổng phổ.
- Chọn từng bè.
- Phát thử.
- Dừng.
- Điều chỉnh tempo khi xem thử.
- Zoom.
- Xem toàn màn hình.
- Nghe từng bè nếu được hỗ trợ.
- Xem thông tin nhạc cụ.

Tận dụng trình hiển thị và trình phát bản nhạc tương tác của Học Nhạc.

Đảm bảo không làm thay đổi MusicXML gốc khi thao tác xem trước.

### Khai thác tổng phổ

Một file tổng phổ có thể chứa nhiều nhạc cụ.

Hệ thống cần cho phép:

- Nhận diện từng part.
- Ánh xạ part với nhạc cụ.
- Chọn bè hiển thị.
- Chọn bè phát âm thanh.
- Chọn bè dùng để luyện tập.
- Ẩn hoặc hiện từng bè.
- Lưu cấu hình theo từng bài học.
- Xuất phân phổ nếu được cấp quyền.

Không làm mất các ký hiệu âm nhạc và cấu trúc trình diễn của file gốc.

---

## XII. TÍCH HỢP THƯ VIỆN VỚI TẤT CẢ MODULE

Tất cả các module sử dụng chung một hệ thống Media Library và API.

| Module | Tài nguyên ưu tiên |
|---|---|
| Học Piano | MusicXML Piano, MIDI, PDF, Video |
| Đệm hát Piano | Giai điệu, hợp âm, Beat, Vocal |
| Đệm hát thánh ca | Thánh ca, hợp âm, bản đệm, bộ sách |
| Học Organ | MusicXML, MIDI, Style, Beat |
| Học Guitar | Bản nhạc, hợp âm, Tab, Beat |
| Học Kèn | Tổng phổ, phân phổ, Beat, Audio |
| Học Trống | MusicXML trống, Drum Map, Beat |
| Xướng âm | MusicXML giai điệu, Audio mẫu |
| Thanh nhạc | Vocal, Beat, bản nhạc, Video |
| Hòa tấu | Tổng phổ, phân phổ, Stem |
| Band nhạc | Tổng phổ, Beat, Stem |
| Nhạc lý | Hình ảnh, bài tập, PDF, MusicXML |
| Sheet & Video mẫu | PDF, hình ảnh, Video |
| Nội dung bài học | Các tài nguyên được cấp quyền |

### Cửa sổ chọn tài nguyên dùng chung

Trong Admin quản trị và Admin giáo viên, tại các trường chọn file của bài học cần thống nhất:

- Upload file mới.
- Chọn từ thư viện.

Áp dụng cho:

- Bản nhạc tương tác.
- Beat.
- Vocal.
- PDF.
- Sheet.
- Video mẫu.
- Hình ảnh.
- Audio mẫu.
- Tài nguyên bổ sung.

Khi mở thư viện từ một trường cụ thể, hệ thống tự lọc định dạng phù hợp.

Ví dụ:

- Trường MusicXML chỉ hiển thị định dạng bản nhạc phù hợp.
- Trường Beat ưu tiên file âm thanh.
- Trường PDF ưu tiên PDF.
- Module Kèn ưu tiên các tổng phổ và tài nguyên kèn.
- Module Trống ưu tiên Drum Sheet, Beat và MusicXML bộ gõ.

Cho phép mở rộng tìm kiếm sang toàn bộ tài nguyên mà người dùng được cấp quyền.

Không tự động nhân bản file khi gắn vào bài học.

---

## XIII. TÍCH HỢP CÔNG CỤ ÂM NHẠC MIỄN PHÍ

Thư viện có thể cung cấp tài nguyên dùng chung cho các công cụ Free trên trang chủ Học Nhạc:

- Metronome.
- Đo BPM.
- Tuner Piano.
- Tuner Guitar.
- Tuner Violin.
- Tuner nhạc cụ dây.
- Tuner đàn tranh.
- Tuner đàn nguyệt.
- Bàn phím Piano ảo.
- Vòng tròn ngũ độ.
- Tra cứu và kiểm tra hợp âm.
- Note Flashcards.
- Ear Training.
- Luyện tiết tấu.
- Luyện nhận biết quãng.

Các công cụ sử dụng được tài nguyên âm thanh, SoundFont, Sample, bài tập và dữ liệu âm nhạc đã được cấp quyền công khai.

Không làm lộ tài nguyên thương mại hoặc thư viện riêng khi các công cụ Free truy cập API.

---

## XIV. QUẢN LÝ FILE TRÙNG LẶP

Sử dụng checksum như SHA-256 để nhận diện các file có nội dung giống hệt nhau.

Phân biệt:

- File giống hệt nội dung.
- File cùng tên nhưng nội dung khác.
- File khác tên nhưng nội dung giống.
- Cùng tác phẩm nhưng khác phiên bản.
- Cùng bản nhạc nhưng khác giọng.
- Cùng bản nhạc nhưng khác bản phối.

Không coi tất cả file trùng tên là file trùng lặp.

Khi phát hiện trùng nội dung, cho phép:

- Sử dụng lại file đã có nếu có quyền.
- Tạo liên kết logic mới.
- Tạo metadata riêng nếu phù hợp.
- Bỏ qua upload vật lý trùng lặp.
- Đưa vào danh sách kiểm tra.

Việc chống trùng lặp không được làm lộ sự tồn tại hoặc nội dung tài nguyên riêng của giáo viên khác.

Duy trì quyền sở hữu và quyền truy cập độc lập ngay cả khi nhiều tài nguyên logic tham chiếu chung một file vật lý.

---

## XV. QUẢN LÝ DUNG LƯỢNG VÀ LƯU TRỮ

Admin 1 có bảng thống kê:

- Tổng dung lượng hosting.
- Dung lượng Media Library.
- Dung lượng từng giáo viên.
- Dung lượng theo định dạng.
- Dung lượng file trùng lặp.
- Dung lượng thùng rác.
- Dung lượng file tạm.
- Dung lượng theo tháng.
- Số lượng tác phẩm.
- Số lượng phiên bản.
- Số lượng tài nguyên.
- Số lượng bộ sách.

Cho phép cấu hình:

- Giới hạn dung lượng từng giáo viên.
- Giới hạn dung lượng mỗi lần upload.
- Giới hạn theo loại file.
- Định dạng được phép upload.
- Thời gian giữ file trong thùng rác.
- Thời gian giữ file tạm.
- Chính sách lưu phiên bản cũ.

Cảnh báo khi dung lượng gần đầy.

Không tự động xóa tài nguyên đang được sử dụng để giải phóng dung lượng.

---

## XVI. KIẾN TRÚC LƯU TRỮ FILE VẬT LÝ

Không tổ chức file vật lý phụ thuộc trực tiếp vào tên cây thư mục hiển thị.

Việc đổi tên thư mục hoặc di chuyển tài nguyên không được làm hỏng liên kết bài học.

Sử dụng mã định danh duy nhất cho tài nguyên.

Cấu trúc tham khảo:

    storage/
      musicxml/
        year/month/
          asset_uuid.musicxml
      midi/
      pdf/
      audio/
      video/
      images/
      soundfonts/
      samples/
      styles/
      documents/
      thumbnails/
      temporary/

Tên file gốc, tên hiển thị, danh mục, chủ sở hữu, metadata và quyền truy cập được quản lý trong database.

Tài nguyên cá nhân và thương mại phải được lưu hoặc phục vụ qua cơ chế bảo vệ phù hợp, không để đường dẫn công khai có thể truy cập tùy ý.

Thiết kế lớp lưu trữ có khả năng chuyển đổi giữa:

- Hosting hiện tại.
- Local Storage.
- Object Storage.
- S3-compatible Storage.
- CDN cho tài nguyên được phép công khai.

Không bắt buộc mua thêm dịch vụ lưu trữ ở giai đoạn đầu nếu hosting hiện tại đáp ứng đủ nhu cầu.

---

## XVII. KIẾN TRÚC DATABASE ĐỀ XUẤT

Ưu tiên tương thích MySQL/MariaDB và hạ tầng Hostinger Business hiện tại, trừ khi chủ dự án quyết định sử dụng hạ tầng khác.

Các nhóm bảng dữ liệu tham khảo:

### Nhóm tài nguyên

- works
- arrangements
- media_assets
- storage_objects
- asset_versions
- asset_metadata
- asset_links

### Nhóm phân loại

- categories
- work_categories
- arrangement_categories
- asset_categories
- tags
- entity_tags
- attribute_definitions
- attribute_values

### Nhóm bộ sách

- collections
- collection_sections
- collection_items

### Nhóm giáo trình và bài học

- courses
- course_sections
- lessons
- lesson_assets
- course_lessons
- modules
- module_asset_configurations

### Nhóm thư viện và phân quyền

- libraries
- folders
- folder_items
- users
- roles
- permissions
- user_module_permissions
- teacher_groups
- teacher_group_members
- resource_permissions
- resource_shares

### Nhóm quản lý hệ thống

- upload_jobs
- audit_logs
- favorites
- recent_assets
- trash_records
- migration_mappings
- storage_usage

Đây là kiến trúc tham khảo, không bắt buộc tạo lại những bảng đã tồn tại.

Claude Code phải phân tích schema hiện tại trước, tận dụng các bảng và quan hệ phù hợp, chỉ bổ sung hoặc điều chỉnh khi thực sự cần thiết.

Yêu cầu:

- Quan hệ nhiều–nhiều.
- Foreign Key và Index phù hợp.
- Quản lý quyền sở hữu.
- Kiểm tra toàn vẹn dữ liệu.
- Transaction cho các thao tác quan trọng.
- Phân trang tại backend.
- Tối ưu truy vấn tìm kiếm.
- Không lưu file dung lượng lớn trực tiếp vào database khi không cần thiết.
- Có cơ chế migration và rollback.

---

## XVIII. THÙNG RÁC, PHIÊN BẢN VÀ NHẬT KÝ

Áp dụng cơ chế Soft Delete.

Khi xóa tài nguyên, kiểm tra:

- Đang sử dụng trong bài học nào.
- Đang sử dụng trong giáo trình nào.
- Đang thuộc bộ sách nào.
- Đang chia sẻ cho ai.
- Có tài nguyên logic khác cùng tham chiếu file vật lý không.

Phân biệt:

- Xóa liên kết khỏi thư mục.
- Xóa liên kết khỏi bộ sách.
- Gỡ khỏi bài học.
- Xóa tài nguyên logic.
- Xóa file vật lý vĩnh viễn.

Không xóa file vật lý khi còn tham chiếu hợp lệ.

Admin 1 được cấu hình thời gian lưu thùng rác.

Nhật ký cần ghi:

- Người thao tác.
- Thời gian.
- Tài nguyên.
- Nội dung thay đổi.
- Giá trị trước và sau khi thay đổi đối với các thao tác quan trọng.
- Thay đổi quyền truy cập.
- Upload.
- Xóa.
- Khôi phục.
- Chia sẻ.
- Thu hồi quyền.
- Chuyển giao quyền sở hữu.

---

## XIX. BẢO MẬT

Kiểm tra quyền tại backend và API, không chỉ ẩn icon hoặc nút trên giao diện.

Yêu cầu:

- Kiểm tra xác thực người dùng.
- Kiểm tra quyền theo từng tài nguyên.
- Chống truy cập file qua ID hoặc URL trái phép.
- Kiểm tra MIME type.
- Kiểm tra nội dung và định dạng file thực tế.
- Kiểm tra dung lượng.
- Chặn file thực thi nguy hiểm.
- Làm sạch tên file upload.
- Chống Path Traversal.
- Chống SQL Injection.
- Chống XSS.
- Chống CSRF khi phù hợp.
- Giới hạn tần suất request.
- Bảo vệ file thương mại và tài nguyên riêng tư.
- Xử lý XML an toàn, vô hiệu hóa thực thể ngoài không cần thiết.
- Kiểm tra file nén MXL và ZIP trước khi giải nén.
- Không công khai thông tin cá nhân của giáo viên và học viên.
- Không đưa API key, mật khẩu hoặc dữ liệu thật vào repository.

Có thể sử dụng URL có thời hạn hoặc endpoint kiểm tra quyền khi phục vụ file riêng tư.

Cần hiểu rằng tài nguyên được phát hoặc hiển thị trên trình duyệt không thể được bảo vệ tuyệt đối khỏi mọi hình thức sao chép. Mục tiêu là ngăn truy cập trái phép, tải trực tiếp ngoài quyền hạn và hạn chế khai thác trái phép.

---

## XX. TỐI ƯU HIỆU NĂNG

Thư viện cần hoạt động tốt khi có số lượng lớn tài nguyên.

Yêu cầu:

- Phân trang phía server.
- Lazy Loading.
- Không tải toàn bộ cây thư mục ngay khi mở giao diện.
- Không tải toàn bộ file âm thanh hoặc MusicXML khi chưa cần.
- Chỉ tải thumbnail và metadata cần thiết.
- Tối ưu tìm kiếm.
- Cache phù hợp với quyền truy cập.
- Debounce ô tìm kiếm.
- Tối ưu truy vấn database.
- Tạo Index cho các trường thường xuyên tìm kiếm.
- Giới hạn số request đồng thời.
- Xử lý upload và trích xuất metadata theo hàng đợi nếu hạ tầng hỗ trợ.
- Tối ưu iPhone, iPad và các thiết bị cấu hình thấp.

Không triển khai các dịch vụ nền bắt buộc chạy liên tục nếu chưa kiểm tra khả năng hỗ trợ của gói hosting hiện tại.

---

## XXI. BẢO TOÀN VÀ CHUYỂN ĐỔI DỮ LIỆU CŨ

Đây là yêu cầu bắt buộc vì hocnhac.net đã có giáo viên, học viên, giáo trình và bài học đang sử dụng.

Không xây dựng lại bằng cách xóa database hoặc dữ liệu upload hiện tại.

### Dữ liệu cần bảo toàn

- Tài khoản Admin 1.
- Tài khoản Admin 2.
- Tài khoản học viên.
- Thông tin đăng ký.
- Số điện thoại.
- Mã học viên.
- Quyền học tập.
- Giáo trình.
- Bài học.
- Thứ tự bài học.
- Quyền quản lý module.
- File MusicXML.
- PDF.
- Beat.
- Vocal.
- Video.
- Hình ảnh.
- Tài nguyên cá nhân của giáo viên.
- Liên kết bài học với file.
- Cấu hình hiện có.
- Trạng thái Free và Thương mại.

### Quy trình Migration

1. Phân tích mã nguồn và database hiện tại.
2. Kiểm kê toàn bộ cấu trúc upload.
3. Sao lưu database.
4. Sao lưu file upload.
5. Kiểm tra liên kết giữa tài nguyên và bài học.
6. Lập bảng ánh xạ ID và đường dẫn cũ.
7. Bổ sung cấu trúc thư viện mới.
8. Nhập dữ liệu cũ vào cấu trúc mới.
9. Giữ nguyên các tham chiếu đang hoạt động.
10. Kiểm tra quyền sở hữu.
11. Kiểm tra số lượng và tính toàn vẹn.
12. Kiểm tra tất cả các module.
13. Kiểm thử trên môi trường staging.
14. Chỉ chuyển sang hệ thống chính thức sau khi đạt yêu cầu.
15. Có khả năng rollback.

Các file chưa xác định được tác phẩm hoặc danh mục đưa vào Chờ phân loại.

Không tự động xóa file nghi ngờ dư thừa.

Không tự động chuyển tài nguyên riêng của giáo viên thành tài nguyên dùng chung.

Không bắt buộc người quản trị phải phân loại lại toàn bộ kho dữ liệu cũ ngay lập tức.

---

## XXII. API VÀ ĐỊNH HƯỚNG PHÁT TRIỂN APP

Media Library phải là một dịch vụ dữ liệu thống nhất để website và ứng dụng di động cùng khai thác.

Chuẩn bị API cho:

- Danh mục.
- Cây thư mục.
- Tìm kiếm tài nguyên.
- Bộ lọc.
- Tác phẩm.
- Phiên bản.
- Bộ sách.
- Giáo trình.
- Metadata.
- Upload.
- Preview.
- Playback.
- Phân quyền.
- Chia sẻ.
- Yêu thích.
- Lịch sử sử dụng.
- Tài nguyên công khai.
- Thống kê dung lượng.

API cần kiểm tra xác thực, phân quyền, phân trang và giới hạn truy cập.

Không xây dựng kho tài nguyên riêng biệt cho từng ứng dụng hoặc từng module.

---

## XXIII. KIỂM THỬ VÀ TIÊU CHÍ NGHIỆM THU

Cần kiểm thử tối thiểu các tình huống:

1. Admin 1 xem được toàn bộ thư viện.
2. Admin 2 chỉ xem được tài nguyên thuộc quyền của mình.
3. Hai giáo viên không thể tự ý truy cập thư viện riêng của nhau.
4. Giáo viên sử dụng được tài nguyên được chia sẻ.
5. Giáo viên không tải được file gốc nếu không được cấp quyền.
6. Quyền module không tự động mở quyền thư viện.
7. Upload hàng loạt hoạt động chính xác.
8. Nhận diện file trùng nội dung chính xác.
9. Tạo liên kết không nhân bản file vật lý.
10. Di chuyển thư mục không làm hỏng bài học.
11. Đổi tên tài nguyên không làm hỏng bài học.
12. MusicXML đọc được metadata và các bè có sẵn.
13. Tổng phổ sử dụng được trong các module phù hợp.
14. Cấu hình ẩn/hiện bè không thay đổi file gốc.
15. Xem trước PDF, Audio, Video hoạt động ổn định.
16. Tìm kiếm tiếng Việt có dấu và không dấu.
17. Lọc kết hợp nhiều thuộc tính.
18. Một tác phẩm xuất hiện được trong nhiều bộ sách.
19. Không xóa file vật lý đang được sử dụng.
20. Khôi phục tài nguyên từ thùng rác.
21. Thu hồi quyền chia sẻ có kiểm soát.
22. Không truy cập được file bằng URL trái phép.
23. Tài khoản cũ vẫn đăng nhập được.
24. Giáo trình và bài học cũ vẫn hoạt động.
25. Quyền học viên cũ không thay đổi.
26. Giao diện PC, Laptop, iPad, iPhone hoạt động tốt.
27. Không phát sinh lỗi khi kho tài nguyên tăng lớn.
28. Không làm thay đổi ngoài phạm vi các module đang hoạt động.

---

## XXIV. THỨ TỰ TRIỂN KHAI

Không phát triển tất cả chức năng cùng lúc khi chưa hoàn thiện kiến trúc nền tảng.

### Giai đoạn 1 – Phân tích và thiết kế

- Kiểm tra mã nguồn hiện có.
- Kiểm tra database.
- Kiểm tra thư mục upload.
- Kiểm tra phân quyền hiện có.
- Thiết kế sơ đồ database.
- Thiết kế kiến trúc lưu trữ.
- Thiết kế migration.
- Thiết kế giao diện.

### Giai đoạn 2 – Xây dựng thư viện nền tảng

- Kho tài nguyên tập trung.
- Cây thư mục.
- Upload.
- Tìm kiếm.
- Bộ lọc.
- Xem trước.
- Metadata cơ bản.
- Phân quyền Admin 1 và Admin 2.
- Thùng rác.
- Liên kết dữ liệu cũ.

### Giai đoạn 3 – Quản lý dữ liệu âm nhạc

- Hồ sơ tác phẩm.
- Phiên bản.
- Tag đa chiều.
- Bộ sách.
- Tuyển tập.
- MusicXML Metadata.
- Nhận diện từng bè.
- Phát hiện trùng lặp.

### Giai đoạn 4 – Tích hợp module

- Cửa sổ chọn từ thư viện dùng chung.
- Nội dung bài học.
- Piano.
- Organ.
- Đệm hát.
- Kèn.
- Trống.
- Xướng âm.
- Hòa tấu.
- Các module còn lại.

### Giai đoạn 5 – Hoàn thiện quản trị

- Chia sẻ nâng cao.
- Quản lý dung lượng.
- Nhật ký.
- Phiên bản.
- Báo cáo.
- Tối ưu bảo mật và hiệu năng.

### Giai đoạn 6 – Mở rộng

- API ứng dụng điện thoại.
- Công cụ âm nhạc Free.
- Gợi ý phân loại bằng AI.
- Tự động bổ sung metadata có kiểm duyệt.
- Mở rộng lưu trữ.
- Tìm kiếm âm nhạc nâng cao.

---

## XXV. YÊU CẦU ĐỐI VỚI CLAUDE CODE

Trước khi lập trình:

- Đọc toàn bộ mã nguồn chuẩn hiện tại.
- Phân tích database và dữ liệu upload hiện có.
- Kiểm tra hệ thống phân quyền.
- Xác định các chức năng có thể tái sử dụng.
- Không tự ý loại bỏ chức năng cũ.
- Không tự ý thay đổi nền tảng database.
- Không tự ý thay đổi công nghệ hoặc hosting nếu chưa cần thiết.
- Không tự ý chuyển tài nguyên của giáo viên sang sở hữu chung.

Cần trình bày:

1. Kiến trúc tổng thể Media Library.
2. Sơ đồ quan hệ database.
3. Cấu trúc thư mục logic.
4. Cấu trúc lưu file vật lý.
5. Sơ đồ phân quyền.
6. Thiết kế giao diện Admin 1.
7. Thiết kế giao diện Admin 2.
8. Giao diện cửa sổ chọn tài nguyên.
9. Phương án liên kết các module.
10. Kế hoạch chuyển đổi dữ liệu cũ.
11. Kế hoạch bảo mật.
12. Kế hoạch kiểm thử.
13. Các giới hạn kỹ thuật của hosting hiện tại.
14. Lộ trình triển khai theo từng giai đoạn.

Sau khi chủ dự án thống nhất phương án mới tiến hành triển khai.

Mỗi giai đoạn cần có phiên bản mã nguồn rõ ràng, ghi chú thay đổi, hướng dẫn triển khai và phương án khôi phục nếu xảy ra lỗi.

Ưu tiên hệ thống khoa học, ổn định, dễ sử dụng, có khả năng mở rộng lâu dài nhưng không phức tạp hóa các thao tác thường ngày của giáo viên.

---

## ĐỊNH HƯỚNG CỐT LÕI

**Một tác phẩm – Nhiều phiên bản.**

**Một file vật lý – Nhiều nơi sử dụng.**

**Một kho lưu trữ – Nhiều thư viện logic.**

**Một hệ thống phân quyền – Nhiều đối tượng sử dụng.**

**Một nguồn dữ liệu – Tất cả các module.**

**Một nền tảng thống nhất – Website và ứng dụng Học Nhạc.**

Mục tiêu cuối cùng là xây dựng Music Media Library trở thành nền tảng dữ liệu âm nhạc trung tâm của hocnhac.net, có thể sử dụng và phát triển lâu dài mà không phải tổ chức lại toàn bộ kho tài nguyên mỗi khi bổ sung module, giáo viên, bộ sách hoặc phương pháp giảng dạy mới.
