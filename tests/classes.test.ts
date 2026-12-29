// Lớp học cờ: quyền của thầy cô, học sinh vào lớp bằng mã, giao bài, tính ai yếu gì.
import { beforeEach, describe, expect, it } from 'vitest';
import { createLocalUser, one, openDb, type Db } from '../server/db.ts';
import {
  answerTask, classDetail, createClass, createTask, deleteClass, joinClass, listClasses, ownClass, rejoinCode,
  removeStudent, studentFor, studentHome, studentTask,
} from '../server/classes.ts';
import { deleteUser } from '../server/profile.ts';
import { byDue, byTheme, hardest, isWeak, parentReport, type ClassDetail } from '../shared/classes.ts';

let db: Db;
let thầy: number;
let lớp: number;
const vào = (name: string, code = ownClass(db, thầy, lớp)!.code) => {
  const r = joinClass(db, code, name);
  if (typeof r === 'string') throw new Error(r);
  return studentFor(db, r.token)!;
};

beforeEach(() => {
  db = openDb(':memory:');
  db.exec(`CREATE TABLE puzzles (id TEXT PRIMARY KEY, fen TEXT NOT NULL, moves TEXT NOT NULL, rating INTEGER NOT NULL, themes TEXT NOT NULL, popularity INTEGER NOT NULL)`);
  db.exec('CREATE TABLE puzzle_themes (theme TEXT NOT NULL, puzzle_id TEXT NOT NULL, rating INTEGER NOT NULL)');
  for (let i = 0; i < 12; i++) {
    db.prepare('INSERT INTO puzzles VALUES (?, ?, ?, ?, ?, 90)').run(`fork${i}`, '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'd1d8 g8g7', 700 + i * 10, 'fork');
    db.prepare('INSERT INTO puzzle_themes VALUES (?, ?, ?)').run('fork', `fork${i}`, 700 + i * 10);
  }
  thầy = createLocalUser(db, 'Thầy Nam').id;
  lớp = (createClass(db, thầy, 'Cờ thứ Bảy') as { id: number }).id;
});

describe('thầy cô', () => {
  it('chỉ thấy lớp của mình', () => {
    const khác = createLocalUser(db, 'Cô Lan').id;
    expect(ownClass(db, khác, lớp)).toBeUndefined();
    expect(listClasses(db, khác)).toEqual([]);
    expect(listClasses(db, thầy)).toMatchObject([{ name: 'Cờ thứ Bảy', students: 0, tasks: 0 }]);
  });

  it('tên lớp trống hoặc mang thẻ HTML', () => {
    expect(createClass(db, thầy, ' ')).toBeTypeOf('string');
    const r = createClass(db, thầy, '<b>A1</b>') as { id: number };
    expect(ownClass(db, thầy, r.id)!.name).not.toMatch(/[<>]/);
  });

  it('giao đủ số bài, không trùng, lần sau không lặp bài cũ, dễ trước khó sau', () => {
    createTask(db, lớp, { theme: 'fork', level: 'de', count: 5 });
    createTask(db, lớp, { theme: 'fork', level: 'de', count: 5 });
    const [b, a] = classDetail(db, ownClass(db, thầy, lớp)!).tasks;
    expect(new Set([...a.puzzles, ...b.puzzles]).size).toBe(10);
    const số = a.puzzles.map((p) => Number(p.slice(4)));
    expect(số).toEqual([...số].sort((x, y) => x - y));
  });

  it('từ chối lựa chọn lạ, hạn sai, chủ đề chưa có bài', () => {
    for (const b of [{ theme: 'x', level: 'de', count: 5 }, { theme: 'fork', level: 'toString', count: 5 }, { theme: 'fork', level: 'de', count: 999 }, { theme: 'fork', level: 'de', count: 5, dueOn: '30/12' }, { theme: 'pin', level: 'de', count: 5 }])
      expect(createTask(db, lớp, b)).toBeTypeOf('string');
  });

  it('xoá lớp, hoặc thầy cô xoá tài khoản, thì xoá sạch dữ liệu học sinh', () => {
    const { id } = createTask(db, lớp, { theme: 'fork', level: 'de', count: 5 }) as { id: number };
    const s = vào('Bin');
    answerTask(db, s, id, studentTask(db, s, id)!.puzzles[0].id, true);
    const còn = () => ['class_students', 'class_tasks', 'class_results'].map((t) => one<{ c: number }>(db, `SELECT count(*) c FROM ${t}`)!.c);
    expect(còn()).toEqual([1, 1, 1]);
    deleteUser(db, thầy);
    expect(còn()).toEqual([0, 0, 0]);
    expect(() => deleteClass(db, lớp)).not.toThrow();
  });
});

describe('học sinh', () => {
  it('vào bằng mã (viết thường, có dấu cách cũng được); mã sai hay tên trùng thì báo', () => {
    const { code } = ownClass(db, thầy, lớp)!;
    expect(vào('Bin', ` ${code.slice(0, 3).toLowerCase()} ${code.slice(3)} `).nickname).toBe('Bin');
    expect(joinClass(db, 'ZZZZZZ', 'An')).toMatch(/Không có lớp/);
    expect(joinClass(db, code, 'BIN')).toMatch(/đã có bạn/);
    expect(joinClass(db, code, 'x')).toMatch(/Biệt danh/);
  });

  it('mã vào lại: dùng một lần, có hạn, giữ nguyên kết quả, máy cũ thôi hiệu lực', () => {
    const { code } = ownClass(db, thầy, lớp)!;
    const cũ = joinClass(db, code, 'Bin') as { token: string };
    const s = studentFor(db, cũ.token)!;
    const mã = rejoinCode(db, lớp, s.id)!;
    expect(joinClass(db, mã, '', new Date(Date.now() + 25 * 3600_000))).toBeTypeOf('string');
    const mới = joinClass(db, mã, '') as { token: string };
    expect(studentFor(db, mới.token)!.id).toBe(s.id);
    expect(studentFor(db, cũ.token)).toBeNull();
    expect(joinClass(db, mã, '')).toBeTypeOf('string');
    expect(rejoinCode(db, lớp + 1, s.id)).toBeNull();
  });

  it('không lưu mã cookie thô', () => {
    const r = joinClass(db, ownClass(db, thầy, lớp)!.code, 'Bin') as { token: string };
    expect(JSON.stringify(one(db, 'SELECT * FROM class_students'))).not.toContain(r.token);
  });

  it('chỉ lần làm đầu được tính; không ghi được vào bài của lớp khác', () => {
    const { id } = createTask(db, lớp, { theme: 'fork', level: 'de', count: 5 }) as { id: number };
    const s = vào('Bin');
    const p = studentTask(db, s, id)!.puzzles[0].id;
    expect(answerTask(db, s, id, p, false)).toBe(true);
    expect(answerTask(db, s, id, p, true)).toBe(false);
    expect(answerTask(db, s, id, 'khac', true)).toBe(false);
    expect(studentHome(db, s).tasks[0]).toMatchObject({ done: 1, correct: 0, count: 5 });
    expect(studentTask(db, s, id)!.puzzles).toHaveLength(4);

    const lớp2 = (createClass(db, thầy, 'Lớp khác') as { id: number }).id;
    const lạ = vào('Na', ownClass(db, thầy, lớp2)!.code);
    expect(studentTask(db, lạ, id)).toBeNull();
    expect(answerTask(db, lạ, id, p, true)).toBe(false);
    expect(removeStudent(db, lớp2, s.id)).toBe(false);
  });
});

describe('tổng hợp cho thầy cô', () => {
  const c: ClassDetail = {
    id: 1, name: 'A', code: 'X',
    students: [{ id: 1, name: 'Bin' }, { id: 2, name: 'Na' }],
    tasks: [
      { id: 1, theme: 'fork', level: 'de', puzzles: ['a', 'b', 'c'], dueOn: null, createdAt: '' },
      { id: 2, theme: 'pin', level: 'de', puzzles: ['d', 'e', 'f'], dueOn: null, createdAt: '' },
    ],
    results: [
      ...['a', 'b', 'c'].map((p) => ({ task: 1, student: 1, puzzle: p, correct: true })),
      ...['d', 'e', 'f'].map((p) => ({ task: 2, student: 1, puzzle: p, correct: p === 'f' })),
      { task: 2, student: 2, puzzle: 'd', correct: false },
    ],
  };

  it('chủ đề yếu nhất đứng trước; ít bài quá thì chưa kết luận', () => {
    expect(byTheme(c, 1).map((t) => [t.theme, isWeak(t)])).toEqual([['pin', true], ['fork', false]]);
    expect(isWeak(byTheme(c, 2)[0])).toBe(false);
  });

  it('học sinh làm bài sắp hết hạn trước, bài không hạn sau cùng', () => {
    const t = (id: number, dueOn: string | null) => ({ id, dueOn });
    expect(byDue([t(4, null), t(3, '2027-01-05'), t(2, '2027-01-03'), t(1, null)]).map((x) => x.id)).toEqual([2, 3, 1, 4]);
  });

  it('bài nhiều em sai', () => {
    expect(hardest(c)).toEqual([{ puzzle: 'd', no: 1, theme: 'pin', wrong: ['Bin', 'Na'], done: 2 }]);
  });

  it('báo cáo gửi phụ huynh chỉ nói về một em', () => {
    const t = parentReport(c, 1, (x) => x);
    expect(t).toContain('Đã làm 6/6 bài được giao, đúng ngay lần đầu 4 bài.');
    expect(t).toContain('Cần luyện thêm: pin (1/3).');
    expect(t).not.toContain('Na');
  });
});
