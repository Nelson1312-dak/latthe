// Lớp học cờ. Thầy cô là tài khoản đăng nhập; học sinh chỉ có biệt danh trong một lớp,
// nhận ra bằng cookie riêng (không dính gì tới bảng users / sessions).

import { createHash, randomBytes, randomInt } from 'node:crypto';
import { all, cleanName, one, type Db } from './db.ts';
import { pickPuzzle, puzzleById, type Puzzle } from './puzzles.ts';
import {
  CLASS_COUNTS,
  CLASS_LEVELS,
  CLASS_THEMES,
  MAX_CLASSES,
  MAX_STUDENTS,
  MAX_TASKS,
  type ClassDetail,
  type ClassLevel,
  type ClassTask,
} from '../shared/classes.ts';

export const STUDENT_COOKIE = 'latco_hs';
const STUDENT_DAYS = 365;
const REJOIN_HOURS = 24;

/** Không có 0/O, 1/I/L: học sinh nhỏ chép mã từ bảng hay nhầm. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LEN = 6;
const REJOIN_LEN = 8;
const randomCode = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const normalCode = (v: unknown) =>
  typeof v === 'string' ? v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) : '';

const hash = (s: string) => createHash('sha256').update(s).digest('hex');

export function studentCookie(token: string | null, secure: boolean): string {
  return [
    `${STUDENT_COOKIE}=${token ?? ''}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    secure ? 'Secure' : '',
    `Max-Age=${token ? STUDENT_DAYS * 86400 : 0}`,
  ]
    .filter(Boolean)
    .join('; ');
}

/* ---------------- Thầy cô ---------------- */

interface ClassRow {
  id: number;
  teacher_id: number;
  name: string;
  code: string;
}
interface TaskRow {
  id: number;
  class_id: number;
  theme: string;
  level: string;
  puzzle_ids: string;
  due_on: string | null;
  created_at: string;
}

const toTask = (r: TaskRow): ClassTask => ({
  id: r.id,
  theme: r.theme,
  level: r.level as ClassLevel,
  puzzles: r.puzzle_ids.split(' '),
  dueOn: r.due_on,
  createdAt: r.created_at,
});

const count = (db: Db, sql: string, ...p: (string | number)[]) => one<{ c: number }>(db, sql, ...p)?.c ?? 0;

export function listClasses(db: Db, teacherId: number) {
  return all<{ id: number; name: string; code: string; students: number; tasks: number }>(
    db,
    `SELECT c.id, c.name, c.code,
            (SELECT count(*) FROM class_students s WHERE s.class_id = c.id) students,
            (SELECT count(*) FROM class_tasks t WHERE t.class_id = c.id) tasks
       FROM classes c WHERE c.teacher_id = ? ORDER BY c.id DESC`,
    teacherId,
  );
}

/** Trả về lớp mới, hoặc câu báo lỗi. */
export function createClass(db: Db, teacherId: number, rawName: unknown): { id: number } | string {
  const name = cleanName(rawName, 40);
  if (name.length < 2) return 'Đặt tên lớp từ 2 chữ trở lên.';
  if (count(db, 'SELECT count(*) c FROM classes WHERE teacher_id = ?', teacherId) >= MAX_CLASSES)
    return `Mỗi tài khoản tối đa ${MAX_CLASSES} lớp.`;
  for (;;) {
    const code = randomCode(CODE_LEN);
    if (one(db, 'SELECT 1 FROM classes WHERE code = ?', code)) continue;
    const r = db
      .prepare('INSERT INTO classes (teacher_id, name, code, created_at) VALUES (?, ?, ?, ?)')
      .run(teacherId, name, code, new Date().toISOString());
    return { id: Number(r.lastInsertRowid) };
  }
}

/** Lớp của đúng thầy cô này; lớp của người khác coi như không có. */
export function ownClass(db: Db, teacherId: number, classId: number): ClassRow | undefined {
  return one<ClassRow>(db, 'SELECT * FROM classes WHERE id = ? AND teacher_id = ?', classId, teacherId);
}

export function classDetail(db: Db, c: ClassRow): ClassDetail {
  return {
    id: c.id,
    name: c.name,
    code: c.code,
    students: all<{ id: number; name: string }>(
      db,
      'SELECT id, nickname name FROM class_students WHERE class_id = ? ORDER BY name_key',
      c.id,
    ).map((s) => ({ ...s })),
    tasks: all<TaskRow>(db, 'SELECT * FROM class_tasks WHERE class_id = ? ORDER BY id DESC', c.id).map(toTask),
    results: all<{ task: number; student: number; puzzle: string; correct: number }>(
      db,
      `SELECT r.task_id task, r.student_id student, r.puzzle_id puzzle, r.correct
         FROM class_results r JOIN class_tasks t ON t.id = r.task_id WHERE t.class_id = ?`,
      c.id,
    ).map((r) => ({ ...r, correct: r.correct === 1 })),
  };
}

export function deleteClass(db: Db, classId: number): void {
  db.prepare('DELETE FROM classes WHERE id = ?').run(classId);
}

export function createTask(db: Db, classId: number, body: Record<string, unknown>): { id: number } | string {
  const theme = CLASS_THEMES.find((t) => t === body.theme);
  const level = typeof body.level === 'string' && Object.hasOwn(CLASS_LEVELS, body.level) ? (body.level as ClassLevel) : null;
  const n = CLASS_COUNTS.find((x) => x === body.count);
  if (!theme || !level || !n) return 'Chọn chủ đề, độ khó và số bài.';
  const due = body.dueOn == null || body.dueOn === '' ? null : String(body.dueOn);
  if (due !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(due) || Number.isNaN(Date.parse(due)))) return 'Hạn nộp chưa đúng.';
  if (count(db, 'SELECT count(*) c FROM class_tasks WHERE class_id = ?', classId) >= MAX_TASKS)
    return `Mỗi lớp tối đa ${MAX_TASKS} lượt giao. Xoá bớt lượt cũ rồi giao tiếp.`;

  // Bài cả lớp từng làm thì không giao lại
  const đãGiao = all<{ puzzle_ids: string }>(db, 'SELECT puzzle_ids FROM class_tasks WHERE class_id = ?', classId).flatMap(
    (r) => r.puzzle_ids.split(' '),
  );
  const chọn: Puzzle[] = [];
  while (chọn.length < n) {
    const exclude = [...đãGiao, ...chọn.map((p) => p.id)];
    const opts = { rating: CLASS_LEVELS[level].rating, theme, exclude };
    // Chủ đề hẹp có thể thưa bài quanh mức này: nới khoảng độ khó rồi mới chịu thua
    const p = pickPuzzle(db, { ...opts, spread: 150 }) ?? pickPuzzle(db, { ...opts, spread: 600 });
    if (!p) break;
    chọn.push(p);
  }
  if (!chọn.length) return 'Kho chưa có bài hợp với lựa chọn này.';
  // Dễ trước, khó sau
  chọn.sort((a, b) => a.rating - b.rating);
  const r = db
    .prepare('INSERT INTO class_tasks (class_id, theme, level, puzzle_ids, due_on, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(classId, theme, level, chọn.map((p) => p.id).join(' '), due, new Date().toISOString());
  return { id: Number(r.lastInsertRowid) };
}

export const deleteTask = (db: Db, classId: number, taskId: number): boolean =>
  Number(db.prepare('DELETE FROM class_tasks WHERE id = ? AND class_id = ?').run(taskId, classId).changes) > 0;

export const removeStudent = (db: Db, classId: number, studentId: number): boolean =>
  Number(db.prepare('DELETE FROM class_students WHERE id = ? AND class_id = ?').run(studentId, classId).changes) > 0;

/** Mã để một em vào lại trên máy khác: dùng một lần, hết hạn sau một ngày. */
export function rejoinCode(db: Db, classId: number, studentId: number, now = new Date()): string | null {
  const code = randomCode(REJOIN_LEN);
  const r = db
    .prepare('UPDATE class_students SET rejoin_hash = ?, rejoin_until = ? WHERE id = ? AND class_id = ?')
    .run(hash(code), new Date(now.getTime() + REJOIN_HOURS * 3600_000).toISOString(), studentId, classId);
  return Number(r.changes) > 0 ? code : null;
}

/* ---------------- Học sinh ---------------- */

export interface Student {
  id: number;
  class_id: number;
  nickname: string;
}

export function studentFor(db: Db, token: string | undefined): Student | null {
  if (!token) return null;
  return one<Student>(db, 'SELECT id, class_id, nickname FROM class_students WHERE token_hash = ?', hash(token)) ?? null;
}

/**
 * Vào lớp: mã lớp (6 ký tự) kèm biệt danh, hoặc mã vào lại (8 ký tự, không cần biệt danh).
 * Trả về mã cookie, hoặc câu báo lỗi.
 */
export function joinClass(db: Db, rawCode: unknown, rawName: unknown, now = new Date()): { token: string } | string {
  const code = normalCode(rawCode);
  const token = randomBytes(32).toString('base64url');
  if (code.length === REJOIN_LEN) {
    const r = db
      .prepare(
        'UPDATE class_students SET token_hash = ?, rejoin_hash = NULL, rejoin_until = NULL WHERE rejoin_hash = ? AND rejoin_until > ?',
      )
      .run(hash(token), hash(code), now.toISOString());
    return Number(r.changes) > 0 ? { token } : 'Mã vào lại không đúng hoặc đã hết hạn. Xin thầy cô mã mới.';
  }
  const c = code.length === CODE_LEN ? one<ClassRow>(db, 'SELECT * FROM classes WHERE code = ?', code) : undefined;
  if (!c) return 'Không có lớp nào mang mã này. Xem lại mã thầy cô gửi.';
  const name = cleanName(rawName, 20);
  if (name.length < 2) return 'Biệt danh cần từ 2 chữ trở lên.';
  const key = name.toLocaleLowerCase('vi').normalize('NFC');
  if (one(db, 'SELECT 1 FROM class_students WHERE class_id = ? AND name_key = ?', c.id, key))
    return `Lớp đã có bạn tên ${name}. Nếu đó là em, xin thầy cô mã vào lại; nếu không, chọn tên khác.`;
  if (count(db, 'SELECT count(*) c FROM class_students WHERE class_id = ?', c.id) >= MAX_STUDENTS)
    return `Lớp đã đủ ${MAX_STUDENTS} bạn.`;
  db.prepare('INSERT INTO class_students (class_id, nickname, name_key, token_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(
    c.id,
    name,
    key,
    hash(token),
    now.toISOString(),
  );
  return { token };
}

/** Những gì một em thấy: tên lớp, bài được giao, mình làm tới đâu. Không có gì về bạn khác. */
export function studentHome(db: Db, s: Student) {
  const tasks = all<TaskRow>(db, 'SELECT * FROM class_tasks WHERE class_id = ? ORDER BY id DESC', s.class_id).map(toTask);
  const rs = all<{ task_id: number; done: number; correct: number }>(
    db,
    'SELECT task_id, count(*) done, sum(correct) correct FROM class_results WHERE student_id = ? GROUP BY task_id',
    s.id,
  );
  return {
    name: s.nickname,
    className: one<{ name: string }>(db, 'SELECT name FROM classes WHERE id = ?', s.class_id)?.name ?? '',
    tasks: tasks.map((t) => {
      const r = rs.find((x) => x.task_id === t.id);
      return { id: t.id, theme: t.theme, count: t.puzzles.length, dueOn: t.dueOn, done: r?.done ?? 0, correct: r?.correct ?? 0 };
    }),
  };
}

const ownTask = (db: Db, s: Student, taskId: number) => {
  const r = one<TaskRow>(db, 'SELECT * FROM class_tasks WHERE id = ? AND class_id = ?', taskId, s.class_id);
  return r ? toTask(r) : null;
};

/** Các bài em chưa làm trong một lượt giao. */
export function studentTask(db: Db, s: Student, taskId: number) {
  const t = ownTask(db, s, taskId);
  if (!t) return null;
  const done = new Set(
    all<{ puzzle_id: string }>(
      db,
      'SELECT puzzle_id FROM class_results WHERE task_id = ? AND student_id = ?',
      t.id,
      s.id,
    ).map((r) => r.puzzle_id),
  );
  const puzzles = t.puzzles.filter((id) => !done.has(id)).flatMap((id) => puzzleById(db, id) ?? []);
  return { id: t.id, theme: t.theme, count: t.puzzles.length, done: done.size, puzzles };
}

/** Ghi lần làm đầu. False nếu bài không thuộc lượt giao của lớp em, hoặc đã ghi rồi. */
export function answerTask(db: Db, s: Student, taskId: number, puzzleId: string, correct: boolean, now = new Date()): boolean {
  if (!ownTask(db, s, taskId)?.puzzles.includes(puzzleId)) return false;
  const r = db
    .prepare('INSERT OR IGNORE INTO class_results (task_id, student_id, puzzle_id, correct, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(taskId, s.id, puzzleId, correct ? 1 : 0, now.toISOString());
  return Number(r.changes) > 0;
}
