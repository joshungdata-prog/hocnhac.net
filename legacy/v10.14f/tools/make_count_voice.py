#!/usr/bin/env python3
"""Học Nhạc · Tạo bộ giọng đếm nhịp NỮ (one … sixteen, and) + các bản nói nhanh  ->  ./out/*.wav
Chép toàn bộ ./out/*.wav vào assets/count-voice-piper/ (giữ nguyên tên file).

CÁCH 1 — Giọng neural Piper (offline), mặc định:
  pip install piper-tts numpy        (cần ffmpeg)
  Tải mô hình: https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-en-us-libritts-high.tar.gz
  Giải nén ra thư mục ./model rồi chạy:   python make_count_voice.py
  Mô hình LibriTTS giấy phép CC BY 4.0 (cần ghi nguồn, xem assets/count-voice-piper/LICENSE.txt). Giọng = speaker 315.
  Đổi giọng: python make_count_voice.py --speaker 100   (thử vài số từ 0 đến 903)

CÁCH 2 — Dùng giọng THU THẬT của bạn (hoặc giọng người thật được cấp phép):
  Thu mỗi từ riêng một file, đặt tên one.wav, two.wav, … sixteen.wav, and.wav vào thư mục ./rec (nói rõ, dứt khoát, cùng giọng, cùng âm lượng).
  python make_count_voice.py --from-recordings rec
  Công cụ tự cắt lặng, cân bằng âm lượng và tạo các bản -fast/-veryfast/-ultrafast.
"""
import argparse, glob, io, os, subprocess, wave

ap = argparse.ArgumentParser()
ap.add_argument("--speaker", type=int, default=315)
ap.add_argument("--length", type=float, default=0.80, help="length_scale: nhỏ hơn 1 = nói nhanh hơn")
ap.add_argument("--from-recordings", default="", help="thư mục chứa file thu sẵn thay cho TTS")
args = ap.parse_args()

WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven",
         "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "and"]
os.makedirs("raw", exist_ok=True)
os.makedirs("out", exist_ok=True)

if args.from_recordings:
    for w in WORDS:
        src = os.path.join(args.from_recordings, w + ".wav")
        if not os.path.exists(src):
            raise SystemExit("Thiếu file thu: " + src)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-ac", "1", f"raw/{w}.wav"], check=True)
else:
    from piper import PiperVoice
    from piper.config import SynthesisConfig
    VOICE = PiperVoice.load(glob.glob("model/*.onnx")[0])
    CFG = SynthesisConfig(speaker_id=args.speaker, length_scale=args.length, noise_scale=0.5, noise_w_scale=0.5)
    for w in WORDS:
        with wave.open(f"raw/{w}.wav", "wb") as wf:
            VOICE.synthesize_wav(w, wf, syn_config=CFG)   # không dấu câu: giọng phẳng, không hạ giọng cuối từ

# Cắt lặng đầu/cuối, lọc ù, làm rõ phụ âm, chuẩn hóa âm lượng, fade nhẹ hai đầu.
FILTER = ("silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.01,areverse,"
          "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02,areverse,"
          "highpass=f=110,equalizer=f=3200:t=q:w=1.1:g=2.5,"
          "loudnorm=I=-16:TP=-1.5:LRA=7,aresample=44100,"
          "afade=t=in:d=0.004,areverse,afade=t=in:d=0.008,areverse")
for w in WORDS:
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"raw/{w}.wav", "-af", FILTER, "-ac", "1", f"out/{w}.wav"], check=True)
    for suffix, tempo in (("-fast", 1.3), ("-veryfast", 1.6), ("-ultrafast", 2.0)):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"out/{w}.wav", "-af", f"atempo={tempo}", "-ac", "1", f"out/{w}{suffix}.wav"], check=True)
    print("ok", w)
print("xong:", len(glob.glob("out/*.wav")), "file trong ./out")
