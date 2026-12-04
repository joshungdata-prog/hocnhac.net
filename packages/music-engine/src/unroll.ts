import type { Measure, MeasureOccurrence } from "./types";

/**
 * Trải bản viết thành thứ tự ô nhịp khi phát: repeat, volta, D.C., D.S., Segno, Coda, Fine.
 *
 * Thuật toán chép đúng hành vi của trình phát V10.14F (musicXmlPlaybackMeasureOrder trong
 * assets/front.js), vì beat/vocal của các bài đang dùng đã được căn theo thứ tự đó. Gồm cả
 * các trường hợp giáo viên hay dùng: Coda nằm trước To Coda (đoạn intro), và một ô cuối
 * mang cả "D.S. al Coda" lẫn "D.S. al Fine" (hai lượt nhảy liên tiếp).
 *
 * Mỗi lần đi qua một ô nhịp có occurrenceId riêng ("m<index>#<lần>").
 */
export function unrollMeasures(measures: Measure[]): MeasureOccurrence[] {
  const out: MeasureOccurrence[] = [];
  const n = measures.length;
  if (!n) return out;

  const segnoIndex = Math.max(0, measures.findIndex((m) => m.segno));
  // Bản cũ lấy ô có chữ "coda" đầu tiên, nên ô ghi "To Coda" bị coi là đích và phát hai lần.
  // Ở đây bỏ qua ô To Coda khi còn ô Coda khác (khác biệt có chủ ý duy nhất so với bản cũ).
  const realCoda = measures.findIndex((m) => m.coda && !m.toCoda);
  const codaIndex = realCoda >= 0 ? realCoda : measures.findIndex((m) => m.coda);
  const passes = new Map<number, number>();
  const order: number[] = [];

  let pc = 0;
  let repeatStart = 0;
  let repeatPass = 1;
  const repeatTaken = new Map<string, number>();
  let dcVisits = 0;
  let dsVisits = 0;
  let codaArmed = false;
  let jumpedCoda = false;
  let afterJump = false;
  const max = Math.max(64, n * 12);

  for (let guard = 0; guard < max && pc >= 0 && pc < n; guard++) {
    const m = measures[pc];

    // Repeat mở chỉ khởi tạo vòng lặp khi đi tới tự nhiên, không khi vừa quay lại.
    if (m.repeatForward && !(pc === repeatStart && repeatPass > 1)) {
      repeatStart = pc;
      repeatPass = 1;
    }

    // Ô thuộc volta của lượt khác bị bỏ qua hoàn toàn, kể cả dấu nhảy nằm trong ô đó.
    const endings = m.endingNumbers;
    if (endings.length && !endings.includes(repeatPass)) {
      pc++;
      continue;
    }

    order.push(pc);

    if (afterJump && m.fine && !codaArmed) break;
    if (afterJump && codaArmed && !jumpedCoda && m.toCoda && codaIndex >= 0) {
      // Coda có thể là đoạn intro; đọc tiếp tự nhiên từ đó và có thể gặp lại D.S.
      pc = codaIndex;
      jumpedCoda = true;
      afterJump = false;
      codaArmed = false;
      repeatStart = codaIndex;
      repeatPass = 1;
      repeatTaken.clear();
      continue;
    }
    if (m.dalSegno && dsVisits < (m.jumpToCoda && m.jumpToFine ? 2 : 1)) {
      const firstOfTwo = m.jumpToCoda && m.jumpToFine && dsVisits === 0;
      codaArmed = firstOfTwo || (m.jumpToCoda && !m.jumpToFine);
      dsVisits++;
      afterJump = true;
      jumpedCoda = false;
      pc = segnoIndex;
      repeatStart = segnoIndex;
      repeatPass = 1;
      repeatTaken.clear();
      continue;
    }
    if (m.daCapo && dcVisits < 1) {
      dcVisits++;
      afterJump = true;
      codaArmed = m.jumpToCoda;
      pc = 0;
      repeatStart = 0;
      repeatPass = 1;
      repeatTaken.clear();
      continue;
    }
    if (m.repeatBackward) {
      const key = `${pc}:${repeatStart}`;
      const taken = repeatTaken.get(key) ?? 1;
      if (taken < m.repeatTimes) {
        repeatTaken.set(key, taken + 1);
        repeatPass = taken + 1;
        pc = repeatStart;
        continue;
      }
      repeatTaken.delete(key);
      repeatPass = 1;
    }

    // Xong volta cuối và ô kế không thuộc volta nào: đoạn lặp sau bắt đầu lại từ lượt 1.
    const nextEndings = pc + 1 < n ? measures[pc + 1].endingNumbers : [];
    if (endings.length && !nextEndings.length && repeatPass > 1) {
      repeatPass = 1;
      repeatTaken.clear();
    }
    pc++;
  }

  if (!order.length) for (let i = 0; i < n; i++) order.push(i);

  let playTick = 0;
  for (const i of order) {
    const p = (passes.get(i) ?? 0) + 1;
    passes.set(i, p);
    out.push({ measure: i, pass: p, occurrenceId: `m${i}#${p}`, playTick, durationTicks: measures[i].durationTicks });
    playTick += measures[i].durationTicks;
  }
  return out;
}
