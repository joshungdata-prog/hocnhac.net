// Chạy tay (không phải test CI): so quyền với bản PHP. DATABASE_URL=... npx tsx test/access-parity.local.ts
import { getDb } from "../lib/db";
import { schema } from "@hocnhac/db";
import { loadAccessContext } from "../lib/lesson";
import { lessonAccessCourse } from "../lib/lesson-access";
const db = getDb();
const users = await db.select({ id: schema.users.id }).from(schema.users);
const lessons = await db.select({ id: schema.lessons.id, accessType: schema.lessons.accessType, approvalStatus: schema.lessons.approvalStatus }).from(schema.lessons);
const out: string[] = [];
for (const u of users) {
  const ctx = await loadAccessContext(lessons.map((l) => l.id), u.id);
  for (const l of lessons) out.push(`${u.id}\t${l.id}\t${lessonAccessCourse(ctx.user, ctx.accessLesson(l), ctx.data) ?? "-"}`);
}
console.log(out.join("\n"));
process.exit(0);
