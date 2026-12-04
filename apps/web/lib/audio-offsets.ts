/**
 * Độ lệch beat/vocal (giây trong file tại đầu ô nhịp 1), dùng chung cho Piano/Đệm hát và Band Studio.
 * Lưu như bản cũ: site_documents "audio_offsets.json" = { lessonId: { beat, demo, updated_at, updated_by } }.
 */
import { eq, sql } from "drizzle-orm";
import { schema } from "@hocnhac/db";
import { getDb } from "@/lib/db";
import { loadEditable } from "@/lib/lesson-editor";
import { audit } from "@/lib/library/access";
import type { PermUser } from "@/lib/library/permissions";

const KEY = "audio_offsets.json";
const D = schema.siteDocuments;

export interface AudioOffsets {
  beat: number;
  demo: number;
}

/** Giữ trong ±30 giây, làm tròn 3 chữ số (như bản cũ). */
export const clampOffset = (v: unknown) => {
  const n = Number(v);
  return Math.round(Math.max(-30, Math.min(30, Number.isFinite(n) ? n : 0)) * 1000) / 1000;
};

type Doc = Record<string, { beat?: unknown; demo?: unknown; updated_at?: string; updated_by?: string }>;
const asDoc = (v: unknown): Doc => {
  const o = typeof v === "string" ? (() => { try { return JSON.parse(v); } catch { return {}; } })() : v;
  return o && typeof o === "object" && !Array.isArray(o) ? (o as Doc) : {};
};

export async function lessonOffsets(lessonId: string): Promise<AudioOffsets | null> {
  const [row] = await getDb().select().from(D).where(eq(D.key, KEY));
  const e = row ? asDoc(row.value)[lessonId] : undefined;
  if (!e) return null;
  return { beat: clampOffset(e.beat), demo: clampOffset(e.demo ?? e.beat) };
}

/** Admin, hoặc giáo viên sở hữu một giáo trình có bài này (như tnm_audio_offsets_save). */
export async function saveLessonOffsets(u: PermUser, lessonId: string, input: { beat?: unknown; demo?: unknown }) {
  await loadEditable(u, lessonId);
  const beat = clampOffset(input.beat);
  const entry = { beat, demo: clampOffset(input.demo ?? beat), updated_at: new Date().toISOString(), updated_by: u.id };
  let before: unknown = null;
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(D).where(eq(D.key, KEY)).for("update");
    const doc = row ? asDoc(row.value) : {};
    before = doc[lessonId] ?? null;
    doc[lessonId] = entry;
    if (row) await tx.update(D).set({ value: doc, updatedAt: sql`UTC_TIMESTAMP()` as unknown as string }).where(eq(D.key, KEY));
    else await tx.insert(D).values({ key: KEY, value: doc, updatedAt: sql`UTC_TIMESTAMP()` as unknown as string });
  });
  await audit(u.id, "lesson.audio_offsets", "lesson", lessonId, before, entry);
  return entry;
}
