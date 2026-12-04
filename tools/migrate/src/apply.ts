import { sql, getTableColumns } from "drizzle-orm";
import type { MySqlTable } from "drizzle-orm/mysql-core";
import { createDb, schema } from "@hocnhac/db";
import type { Plan } from "./transform";

const TABLES: [keyof Plan["rows"] | "quarantine", MySqlTable][] = [
  ["users", schema.users], ["teacherProfiles", schema.teacherProfiles], ["courses", schema.courses], ["lessons", schema.lessons],
  ["courseLessons", schema.courseLessons], ["enrollments", schema.enrollments], ["accessCodes", schema.accessCodes],
  ["accessRequests", schema.accessRequests], ["agreements", schema.agreements], ["mediaFolders", schema.mediaFolders],
  ["media", schema.media], ["favorites", schema.favorites], ["progress", schema.progress], ["omrJobs", schema.omrJobs],
  ["siteDocuments", schema.siteDocuments], ["quarantine", schema.migrationQuarantine],
];

/** INSERT … ON DUPLICATE KEY UPDATE mọi cột: chạy lại nhiều lần cho cùng kết quả. */
function upsertSet(table: MySqlTable) {
  const set: Record<string, unknown> = {};
  for (const [key, col] of Object.entries(getTableColumns(table))) {
    if ((col as any).autoIncrement) continue;
    set[key] = sql.raw(`VALUES(\`${(col as any).name}\`)`);
  }
  return set;
}

export async function applyPlan(plan: Plan, checksums: Record<string, string>) {
  const { db, pool } = createDb();
  const counts: Record<string, number> = {};
  const now = new Date().toISOString().slice(0, 19).replace("T", " ");
  try {
    await db.transaction(async (tx) => {
      for (const [name, table] of TABLES) {
        const rows = name === "quarantine" ? plan.quarantine : plan.rows[name] ?? [];
        counts[name] = rows.length;
        for (let i = 0; i < rows.length; i += 200) {
          const batch = rows.slice(i, i + 200).map((r: any) => (name === "siteDocuments" ? { ...r, updatedAt: now } : r));
          await tx.insert(table).values(batch as any).onDuplicateKeyUpdate({ set: upsertSet(table) as any });
        }
      }
      await tx.insert(schema.migrationRuns).values({ startedAt: now, finishedAt: now, mode: "apply", sourceChecksums: checksums, summary: counts });
    });
  } finally {
    await pool.end();
  }
  return counts;
}
