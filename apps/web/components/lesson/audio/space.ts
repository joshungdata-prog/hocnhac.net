/**
 * Không gian (vang) dùng chung cho tiếng kèn và tiếng trống, mô phỏng phòng hoà nhạc lớn như bản phối phòng thu:
 * - phản xạ sớm thưa, lệch trái/phải (cho cảm giác rộng);
 * - đuôi vang dài, tắt dần và tối dần (mất cao tần theo thời gian như không khí và tường thật);
 * - kênh trái/phải khác nhau hoàn toàn để tiếng nở rộng hai bên;
 * - cắt trầm trước khi vào vang để vang không làm đục tiếng bass/kick.
 */

/** Số giả ngẫu nhiên 0..1 cố định theo hạt giống. */
export function hash(n: number) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Xung vang hội trường: `seconds` dài, `predelay` giây trước khi vang bắt đầu, `dark` 0..1 càng lớn càng ấm. */
export function hallImpulse(ctx: BaseAudioContext, seconds = 2.8, predelay = 0.022, dark = 0.55) {
  const sr = ctx.sampleRate;
  const len = Math.round(sr * seconds);
  const pre = Math.round(sr * predelay);
  const b = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / (len - pre);
      // Bộ lọc thấp một cực, đóng dần theo thời gian: đầu vang sáng, cuối vang ấm.
      const k = Math.max(0.04, (1 - dark * 0.6) - t * (0.55 + dark * 0.3));
      lp += k * ((hash(i * 1.37 + c * 7919) * 2 - 1) - lp);
      // Vang nở ra trong ~60 ms rồi tắt theo hàm mũ.
      const swell = Math.min(1, (i - pre) / (sr * 0.06));
      d[i] = lp * swell * Math.exp(-6.2 * t) * 2.2;
    }
    // Phản xạ sớm: vài tiếng dội rời rạc trong 80 ms đầu, mỗi kênh một kiểu.
    for (let e = 0; e < 12; e++) {
      const at = pre + Math.round(sr * (0.004 + hash(e * 7.1 + c * 3.3) * 0.075));
      if (at < len) d[at] += (hash(e * 13 + c) > 0.5 ? 1 : -1) * (0.7 - e * 0.045);
    }
  }
  return b;
}

/** Một đường gửi vang: input (gain) -> cắt trầm -> convolver -> output. */
export function makeSpace(ctx: BaseAudioContext, destination: AudioNode, opts: { seconds?: number; predelay?: number; dark?: number; lowCut?: number } = {}) {
  const input = ctx.createGain();
  input.gain.value = 0;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = opts.lowCut ?? 200;
  const conv = ctx.createConvolver();
  conv.buffer = hallImpulse(ctx, opts.seconds, opts.predelay, opts.dark);
  const ret = ctx.createGain();
  input.connect(hp);
  hp.connect(conv);
  conv.connect(ret);
  ret.connect(destination);
  return { input, ret };
}

/** Bão hoà mềm (tanh): tiếng dày và tròn hơn, không vỡ. */
export function softClip(amount: number) {
  const n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(amount * x) / Math.tanh(amount);
  }
  return curve;
}
