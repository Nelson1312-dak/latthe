// Lớp học cờ: kiểu dữ liệu và phép tính dùng chung cho server, màn của thầy cô và test.

export const CLASS_LEVELS = {
  de: { label: 'Dễ', rating: 750 },
  vua: { label: 'Vừa', rating: 1100 },
  kho: { label: 'Khó', rating: 1500 },
} as const;
export type ClassLevel = keyof typeof CLASS_LEVELS;

/** Chủ đề giao được, theo thứ tự một lớp mới thường học. */
export const CLASS_THEMES = [
  'mateIn1',
  'hangingPiece',
  'fork',
  'pin',
  'skewer',
  'discoveredAttack',
  'backRankMate',
  'mateIn2',
  'promotion',
  'pawnEndgame',
  'rookEndgame',
] as const;

export const CLASS_COUNTS = [5, 10, 15] as const;
export const MAX_CLASSES = 20;
export const MAX_STUDENTS = 60;
export const MAX_TASKS = 60;

export interface ClassTask {
  id: number;
  theme: string;
  level: ClassLevel;
  puzzles: string[];
  dueOn: string | null;
  createdAt: string;
}

export interface ClassDetail {
  id: number;
  name: string;
  code: string;
  students: { id: number; name: string }[];
  /** Mới giao đứng trước. */
  tasks: ClassTask[];
  results: { task: number; student: number; puzzle: string; correct: boolean }[];
}

export interface Tally {
  done: number;
  correct: number;
}

/** Kết quả của một em ở một lượt giao. */
export function tally(c: ClassDetail, student: number, task: number): Tally {
  const rs = c.results.filter((r) => r.student === student && r.task === task);
  return { done: rs.length, correct: rs.filter((r) => r.correct).length };
}

export interface ThemeTally extends Tally {
  theme: string;
}

/** Tỉ lệ đúng theo chủ đề, của cả lớp hoặc một em. Chủ đề yếu nhất đứng trước. */
export function byTheme(c: ClassDetail, student?: number): ThemeTally[] {
  const theme = new Map(c.tasks.map((t) => [t.id, t.theme]));
  const m = new Map<string, ThemeTally>();
  for (const r of c.results) {
    if (student !== undefined && r.student !== student) continue;
    const t = theme.get(r.task);
    if (!t) continue;
    const x = m.get(t) ?? { theme: t, done: 0, correct: 0 };
    x.done++;
    if (r.correct) x.correct++;
    m.set(t, x);
  }
  return [...m.values()].sort((a, b) => a.correct / a.done - b.correct / b.done || b.done - a.done);
}

/** Dưới mức này thì gọi là yếu. Cần ít nhất 3 bài mới kết luận: sai 1 trên 1 chưa nói lên gì. */
export const isWeak = (t: Tally) => t.done >= 3 && t.correct / t.done < 0.6;

export interface HardPuzzle {
  puzzle: string;
  /** Bài thứ mấy trong lượt giao, đếm từ 1. */
  no: number;
  theme: string;
  wrong: string[];
  done: number;
}

/** Những bài nhiều em sai nhất: để thầy cô mang ra chữa trên lớp. */
export function hardest(c: ClassDetail, limit = 3): HardPuzzle[] {
  const name = new Map(c.students.map((s) => [s.id, s.name]));
  const out: HardPuzzle[] = [];
  for (const t of c.tasks) {
    for (const [i, p] of t.puzzles.entries()) {
      const rs = c.results.filter((r) => r.task === t.id && r.puzzle === p);
      const wrong = rs.filter((r) => !r.correct).map((r) => name.get(r.student) ?? '');
      if (wrong.length >= 2) out.push({ puzzle: p, no: i + 1, theme: t.theme, wrong, done: rs.length });
    }
  }
  return out.sort((a, b) => b.wrong.length - a.wrong.length || b.wrong.length / b.done - a.wrong.length / a.done).slice(0, limit);
}

/** Báo cáo dạng chữ để thầy cô dán vào Zalo gửi phụ huynh. */
export function parentReport(c: ClassDetail, student: number, themeName: (t: string) => string): string {
  const s = c.students.find((x) => x.id === student);
  if (!s) return '';
  const giao = c.tasks.reduce((n, t) => n + t.puzzles.length, 0);
  const rs = c.results.filter((r) => r.student === student);
  const đúng = rs.filter((r) => r.correct).length;
  const chủĐề = byTheme(c, student);
  const yếu = chủĐề.filter(isWeak);
  const chắc = chủĐề.filter((t) => t.done >= 3 && t.correct / t.done >= 0.8);
  const dòng = [`Lớp ${c.name} - bạn ${s.name}`, `Đã làm ${rs.length}/${giao} bài được giao, đúng ngay lần đầu ${đúng} bài.`];
  if (chắc.length) dòng.push(`Làm tốt: ${chắc.map((t) => `${themeName(t.theme)} (${t.correct}/${t.done})`).join(', ')}.`);
  if (yếu.length) dòng.push(`Cần luyện thêm: ${yếu.map((t) => `${themeName(t.theme)} (${t.correct}/${t.done})`).join(', ')}.`);
  if (rs.length < giao) dòng.push(`Còn ${giao - rs.length} bài chưa làm.`);
  return dòng.join('\n');
}

/** Bài sắp hết hạn đứng trước, không có hạn đứng sau, cùng hạn thì bài giao trước làm trước. */
export const byDue = <T extends { id: number; dueOn: string | null }>(ts: T[]): T[] =>
  [...ts].sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999') || a.id - b.id);
