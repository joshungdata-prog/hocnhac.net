import { describe, expect, it } from "vitest";
import { isApproved, lessonAccessCourse, toAccessEnrollment, type AccessCourse, type AccessData, type AccessEnrollment, type AccessLesson, type AccessUser } from "../lib/lesson-access";

const admin: AccessUser = { id: "a", role: "admin", active: true };
const t1: AccessUser = { id: "t1", role: "teacher", active: true };
const t2: AccessUser = { id: "t2", role: "teacher", active: true };
const s1: AccessUser = { id: "s1", role: "student", active: true };

const course = (id: string, o: Partial<AccessCourse> = {}): AccessCourse => ({ id, ownerId: "t1", accessType: "private", approvalStatus: "approved", ...o });
const lesson = (o: Partial<AccessLesson> = {}): AccessLesson => ({ id: "L3", accessType: "private", approvalStatus: "approved", courseIds: ["C"], orders: { C: 3 }, ...o });
const enr = (o: Partial<AccessEnrollment>): AccessEnrollment => ({
  userId: "s1", courseId: "C", teacherId: null, shareType: null, openMode: "progressive", openThroughOrder: 1, shareScope: "all", lessonIds: [], lessonOverrides: {}, ...o,
});
const data = (courses: AccessCourse[], enrollments: AccessEnrollment[] = []): AccessData => ({ courses: new Map(courses.map((c) => [c.id, c])), enrollments });

describe("quyền vào bài (như lesson-access.php)", () => {
  it("admin vào mọi bài; tài khoản bị khóa không vào được", () => {
    expect(lessonAccessCourse(admin, lesson(), data([course("C")]))).toBe("C");
    expect(lessonAccessCourse({ ...admin, active: false }, lesson(), data([course("C")]))).toBeNull();
    expect(lessonAccessCourse(null, lesson(), data([course("C")]))).toBeNull();
  });

  it("giáo viên: giáo trình của mình, được chia sẻ cả giáo trình hoặc đúng bài", () => {
    const d = data([course("C")]);
    expect(lessonAccessCourse(t1, lesson(), d)).toBe("C");
    expect(lessonAccessCourse(t2, lesson(), d)).toBeNull();
    expect(lessonAccessCourse(t2, lesson(), data([course("C")], [enr({ userId: "t2", shareType: "teacher_readonly" })]))).toBe("C");
    const some = enr({ userId: "t2", shareType: "teacher_teaching", shareScope: "lessons", lessonIds: ["L1"] });
    expect(lessonAccessCourse(t2, lesson(), data([course("C")], [some]))).toBeNull();
    expect(lessonAccessCourse(t2, lesson(), data([course("C")], [{ ...some, lessonIds: ["L3"] }]))).toBe("C");
    expect(lessonAccessCourse(t2, lesson({ accessType: "free" }), d)).toBe("C");
  });

  it("học viên: bài free mở; bài thường theo ghi danh, mở dần theo thứ tự", () => {
    const d = data([course("C")]);
    expect(lessonAccessCourse(s1, lesson(), d)).toBeNull();
    expect(lessonAccessCourse(s1, lesson({ accessType: "free" }), d)).toBe("C");
    expect(lessonAccessCourse(s1, lesson(), data([course("C")], [enr({ openThroughOrder: 2 })]))).toBeNull();
    expect(lessonAccessCourse(s1, lesson(), data([course("C")], [enr({ openThroughOrder: 3 })]))).toBe("C");
    expect(lessonAccessCourse(s1, lesson(), data([course("C")], [enr({ openMode: "all" })]))).toBe("C");
    expect(lessonAccessCourse(s1, lesson(), data([course("C")], [enr({ openMode: "all", lessonOverrides: { L3: false } })]))).toBeNull();
    expect(lessonAccessCourse(s1, lesson(), data([course("C")], [enr({ lessonOverrides: { L3: true } })]))).toBe("C");
  });

  it("học viên: giáo trình free mở hết; nội dung chưa duyệt thì khóa", () => {
    expect(lessonAccessCourse(s1, lesson(), data([course("C", { accessType: "free" })]))).toBe("C");
    expect(lessonAccessCourse(s1, lesson({ accessType: "free" }), data([course("C", { approvalStatus: "pending" })]))).toBeNull();
    expect(lessonAccessCourse(s1, lesson({ approvalStatus: "rejected" }), data([course("C", { accessType: "free" })]))).toBeNull();
  });

  it("học viên của giáo viên chỉ được chia sẻ một số bài thì không mở bài ngoài phạm vi", () => {
    const grant = enr({ userId: "t2", shareType: "teacher_teaching", shareScope: "lessons", lessonIds: ["L1"] });
    const mine = enr({ teacherId: "t2", openMode: "all" });
    expect(lessonAccessCourse(s1, lesson(), data([course("C")], [grant, mine]))).toBeNull();
    expect(lessonAccessCourse(s1, lesson(), data([course("C")], [{ ...grant, lessonIds: ["L3"] }, mine]))).toBe("C");
  });

  it("đọc share_scope, lesson_ids, lesson_overrides từ bản ghi gốc", () => {
    const e = toAccessEnrollment({ userId: "s", courseId: "C", teacherId: "", shareType: null, openMode: null, openThroughOrder: null, legacy: { share_scope: "lessons", lesson_ids: [1, "L2"], lesson_overrides: { L3: 0, L4: true } } });
    expect(e).toMatchObject({ teacherId: null, shareScope: "lessons", lessonIds: ["1", "L2"], lessonOverrides: { L3: false, L4: true } });
    expect(toAccessEnrollment({ userId: "s", courseId: "C", teacherId: null, shareType: null, openMode: null, openThroughOrder: null, legacy: {} }).shareScope).toBe("all");
  });
});

describe("trạng thái duyệt", () => {
  it("bài trong thùng rác (deleted) coi như chưa duyệt; dữ liệu cũ không có trạng thái vẫn là đã duyệt", () => {
    expect(isApproved("deleted")).toBe(false);
    expect(isApproved("pending")).toBe(false);
    expect(isApproved(null)).toBe(true);
    expect(isApproved("approved")).toBe(true);
  });
});

describe("thùng rác (web mới)", () => {
  const open = [enr({ openMode: "all" })];
  it("giáo trình trong thùng rác: học viên đã ghi danh không vào được bài, kể cả bài free", () => {
    expect(lessonAccessCourse(s1, lesson(), data([course("C")], open))).toBe("C");
    expect(lessonAccessCourse(s1, lesson(), data([course("C", { approvalStatus: "deleted" })], open))).toBeNull();
    expect(lessonAccessCourse(s1, lesson({ accessType: "free" }), data([course("C", { approvalStatus: "deleted" })], open))).toBeNull();
  });
  it("bài free còn nằm ở giáo trình khác chưa xóa thì vẫn học được qua giáo trình đó", () => {
    const l = lesson({ accessType: "free", courseIds: ["C", "D"], orders: { C: 1, D: 1 } });
    expect(lessonAccessCourse(s1, l, data([course("C", { approvalStatus: "deleted" }), course("D")], open))).toBe("D");
  });
  it("bài trong thùng rác: học viên không vào được", () => {
    expect(lessonAccessCourse(s1, lesson({ approvalStatus: "deleted" }), data([course("C")], open))).toBeNull();
  });
});
