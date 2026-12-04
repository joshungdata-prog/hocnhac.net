import { PPQ, type CursorStep, type Lane, type PlayNote, type Score, type TempoSegment, type Timeline } from "./types";
import { unrollMeasures } from "./unroll";

export const DEFAULT_BPM = 120;

export interface TimelineOptions {
  /** Bè/khuông của giai điệu cho viên bi. Mặc định bè 0, khuông 0. */
  melody?: { part: number; staff: number };
  /**
   * Bỏ qua tempo ghi trong bản nhạc và dùng một tempo cố định cho cả bài.
   * Bản V10.14F phát mọi bài theo tempo của bài học (lessons.tempo), và beat/vocal
   * được căn theo cách đó, nên trang bài học truyền giá trị này để giữ khớp.
   */
  fixedBpm?: number;
}

/** Tempo đang có hiệu lực tại một tick của bản viết. */
export function writtenTempoAt(score: Score, tick: number): number {
  let bpm = score.tempos[0]?.bpm ?? DEFAULT_BPM;
  for (const t of score.tempos) {
    if (t.tick <= tick) bpm = t.bpm;
    else break;
  }
  return bpm;
}

export function buildTimeline(score: Score, opts: TimelineOptions = {}): Timeline {
  const occurrences = unrollMeasures(score.measures);
  const notesByMeasure = new Map<number, typeof score.notes>();
  for (const n of score.notes) {
    const arr = notesByMeasure.get(n.measure);
    if (arr) arr.push(n);
    else notesByMeasure.set(n.measure, [n]);
  }

  // 1. Nốt âm thanh theo thứ tự phát, nối dây liên.
  const notes: PlayNote[] = [];
  const openTies = new Map<string, PlayNote>();
  const stepMap = new Map<number, CursorStep>();
  const tempoRaw: { playTick: number; bpm: number }[] = [];

  for (const occ of occurrences) {
    const m = score.measures[occ.measure];
    const offset = occ.playTick - m.startTick;
    tempoRaw.push({ playTick: occ.playTick, bpm: opts.fixedBpm ?? writtenTempoAt(score, m.startTick) });
    if (!opts.fixedBpm) for (const t of score.tempos) {
      if (t.tick > m.startTick && t.tick < m.startTick + m.durationTicks) {
        tempoRaw.push({ playTick: t.tick + offset, bpm: t.bpm });
      }
    }

    const written = [...(notesByMeasure.get(occ.measure) ?? [])].sort(
      (a, b) => a.tick - b.tick || a.part - b.part || a.staff - b.staff || (a.midi ?? 0) - (b.midi ?? 0),
    );
    for (const n of written) {
      const playTick = n.tick + offset;
      if (!n.grace) {
        let step = stepMap.get(playTick);
        if (!step) {
          step = { playTick, measure: occ.measure, occurrenceId: occ.occurrenceId, scoreTick: n.tick, noteIds: [], melodyNoteId: null, laneNoteIds: [] };
          stepMap.set(playTick, step);
        }
        step.noteIds.push(n.id);
      }
      if (n.rest || n.midi === null) continue;

      const key = `${n.part}:${n.staff}:${n.voice}:${n.midi}`;
      const prior = openTies.get(key);
      if (n.tieStop && prior && prior.playTick + prior.durationTicks >= playTick - 1) {
        prior.durationTicks = playTick + n.durationTicks - prior.playTick;
        if (!n.tieStart) openTies.delete(key);
        continue;
      }
      const pn: PlayNote = {
        noteId: n.id, part: n.part, staff: n.staff, voice: n.voice, midi: n.midi,
        playTick: n.grace ? playTick - PPQ / 16 : playTick,
        durationTicks: n.grace ? PPQ / 16 : n.durationTicks,
        grace: n.grace, occurrenceId: occ.occurrenceId,
      };
      notes.push(pn);
      if (n.tieStart && !n.grace) openTies.set(key, pn);
      else openTies.delete(key);
    }
  }
  notes.sort((a, b) => a.playTick - b.playTick || a.midi - b.midi);

  // 2. Bước con trỏ + nốt đang vang của từng làn (bè trên khuông) tại mỗi bước.
  const steps = [...stepMap.values()].sort((a, b) => a.playTick - b.playTick);
  const byId = new Map(score.notes.map((n) => [n.id, n]));
  const laneKey = (n: { part: number; staff: number; voice: string }) => `${n.part}:${n.staff}:${n.voice}`;
  const laneMap = new Map<string, Lane>();
  for (const n of notes) if (!n.grace && !laneMap.has(laneKey(n))) laneMap.set(laneKey(n), { part: n.part, staff: n.staff, voice: n.voice });
  const lanes = [...laneMap.values()].sort((a, b) => a.part - b.part || a.staff - b.staff || a.voice.localeCompare(b.voice, undefined, { numeric: true }));

  /** Nốt cao nhất đang vang của một nhóm nốt tại mỗi bước (đầu nốt nối nếu có). */
  const sounding = (group: PlayNote[], same: (w: { part: number; staff: number; voice: string }) => boolean) => {
    const out: (number | null)[] = [];
    let k = 0;
    for (const step of steps) {
      while (k < group.length && group[k].playTick + group[k].durationTicks <= step.playTick) k++;
      let best: PlayNote | null = null;
      for (let j = k; j < group.length && group[j].playTick <= step.playTick; j++) {
        const n = group[j];
        if (n.playTick + n.durationTicks > step.playTick && (!best || n.midi > best.midi)) best = n;
      }
      if (!best) {
        out.push(null);
        continue;
      }
      // Nốt nối: viên bi chuyển sang đầu nốt được nối (vị trí đang thấy trên bản nhạc).
      const cont = step.noteIds.map((id) => byId.get(id)).find(
        (w) => w && w.tieStop && same(w) && w.midi === best!.midi,
      );
      out.push(cont ? cont.id : best.noteId);
    }
    return out;
  };

  const mel = opts.melody ?? { part: 0, staff: 0 };
  const melody = sounding(
    notes.filter((n) => n.part === mel.part && n.staff === mel.staff && !n.grace),
    (w) => w.part === mel.part && w.staff === mel.staff,
  );
  const perLane = lanes.map((ln) =>
    sounding(
      notes.filter((n) => !n.grace && n.part === ln.part && n.staff === ln.staff && n.voice === ln.voice),
      (w) => w.part === ln.part && w.staff === ln.staff && w.voice === ln.voice,
    ),
  );
  steps.forEach((step, i) => {
    step.melodyNoteId = melody[i];
    step.laneNoteIds = perLane.map((l) => l[i]);
  });

  // 3. Bản đồ tempo trên trục phát.
  const tempo: TempoSegment[] = [];
  tempoRaw.sort((a, b) => a.playTick - b.playTick);
  for (const t of tempoRaw) {
    const last = tempo.at(-1);
    if (last && last.playTick === t.playTick) {
      last.bpm = t.bpm;
      continue;
    }
    if (last && last.bpm === t.bpm) continue;
    const seconds = last ? last.seconds + ((t.playTick - last.playTick) / PPQ) * (60 / last.bpm) : 0;
    tempo.push({ playTick: t.playTick, bpm: t.bpm, seconds });
  }
  // Tính lại giây sau khi gộp (mốc cùng tick có thể đã đổi bpm).
  for (let i = 1; i < tempo.length; i++) {
    const p = tempo[i - 1];
    tempo[i].seconds = p.seconds + ((tempo[i].playTick - p.playTick) / PPQ) * (60 / p.bpm);
  }
  if (!tempo.length) tempo.push({ playTick: 0, bpm: DEFAULT_BPM, seconds: 0 });

  const lastOcc = occurrences.at(-1);
  return {
    occurrences, notes, steps, lanes, tempo,
    durationTicks: lastOcc ? lastOcc.playTick + lastOcc.durationTicks : 0,
  };
}

function segmentAtTick(tempo: TempoSegment[], tick: number): TempoSegment {
  let lo = 0, hi = tempo.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (tempo[mid].playTick <= tick) lo = mid;
    else hi = mid - 1;
  }
  return tempo[lo];
}

/** Giây (thời gian thật) tại một tick phát. `rate` = hệ số tempo người học chọn (1 = như bản nhạc). */
export function tickToSeconds(tl: Timeline, tick: number, rate = 1): number {
  const s = segmentAtTick(tl.tempo, tick);
  return (s.seconds + ((tick - s.playTick) / PPQ) * (60 / s.bpm)) / rate;
}

export function secondsToTick(tl: Timeline, seconds: number, rate = 1): number {
  const target = seconds * rate;
  let lo = 0, hi = tl.tempo.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (tl.tempo[mid].seconds <= target) lo = mid;
    else hi = mid - 1;
  }
  const s = tl.tempo[lo];
  return s.playTick + ((target - s.seconds) * s.bpm * PPQ) / 60;
}

/** Bước con trỏ đang có hiệu lực tại một tick (bước cuối có playTick <= tick). */
export function stepIndexAt(tl: Timeline, tick: number): number {
  const st = tl.steps;
  if (!st.length || tick < st[0].playTick) return -1;
  let lo = 0, hi = st.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (st[mid].playTick <= tick) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export interface Beat {
  playTick: number;
  /** Phách đầu ô nhịp. */
  downbeat: boolean;
  measure: number;
}

/**
 * Các phách trên trục phát (cho metronome và count-in). Ô thiếu phách (pickup)
 * được căn theo cuối ô, như bản cũ.
 */
export function beatTicks(score: Score, tl: Timeline): Beat[] {
  const beats: Beat[] = [];
  for (const occ of tl.occurrences) {
    const m = score.measures[occ.measure];
    const unit = Math.round((4 * PPQ) / m.timeSignature.beatType);
    const end = occ.playTick + occ.durationTicks;
    if (m.implicit) {
      const first = end - Math.floor(occ.durationTicks / unit) * unit;
      for (let t = first; t < end; t += unit) beats.push({ playTick: t, downbeat: false, measure: occ.measure });
    } else {
      for (let t = occ.playTick, i = 0; t < end; t += unit, i++) beats.push({ playTick: t, downbeat: i === 0, measure: occ.measure });
    }
  }
  return beats;
}
