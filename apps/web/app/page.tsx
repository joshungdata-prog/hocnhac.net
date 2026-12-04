import Link from "next/link";

export default function Home() {
  return (
    <main>
      <h1>Học Nhạc V11</h1>
      <p className="muted">Bản xây dựng lại của hocnhac.net trên Next.js. Trang này chỉ dùng để kiểm tra trên môi trường thử nghiệm.</p>
      <p><Link href="/dang-nhap">Đăng nhập bằng tài khoản cũ</Link></p>
      <p><Link href="/cong-cu">Công cụ âm nhạc miễn phí</Link> (metronome, đo BPM, tuner, piano ảo)</p>
    </main>
  );
}
