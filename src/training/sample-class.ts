// Lớp mẫu (#/lop?id=mau): để thầy cô xem lớp có học sinh rồi thì trông thế nào, khỏi đăng
// nhập. Bài tập là bài thật trong kho; tên và kết quả là ví dụ, màn hình nói rõ điều đó.

import type { ClassDetail } from '../../shared/classes.ts';

const TASKS: [theme: string, level: 'de' | 'vua', puzzles: string][] = [
  ['backRankMate', 'vua', '0jqRu 3NqI7 3ijjK 50mxi 6uYie'],
  ['pin', 'vua', '0Jz3d 1y4LJ 3emuB 3j3zq 6KSUX'],
  ['fork', 'de', '2VZj6 53mLo 6iUGE 8qFmb EIsew'],
  ['mateIn1', 'de', '35zSM 3d8hw 6Ygxn 6oI7g 9Kmsq'],
];
/** Mỗi em một dòng, mỗi lượt giao một nhóm: 1 đúng, 0 sai, thiếu là chưa làm. */
const KẾT_QUẢ: Record<string, string> = {
  Bin: '1101 10010 11111 11111',
  Bông: '11111 11011 11101 11111',
  Khoai: ' 00010 11011 10111',
  Mây: '10100 10011 01111 11111',
  'Minh Anh': '11101 11111 11111 11111',
  Sóc: ' 010 11010 11011',
  Tôm: '01000 00110 10110 11101',
};

export function sampleClass(): ClassDetail {
  const tasks = TASKS.map(([theme, level, p], i) => ({
    id: i + 1,
    theme,
    level,
    puzzles: p.split(' '),
    dueOn: null,
    createdAt: '',
  }));
  const students = Object.keys(KẾT_QUẢ).map((name, i) => ({ id: i + 1, name }));
  const results = students.flatMap((s) =>
    KẾT_QUẢ[s.name].split(' ').flatMap((bits, t) =>
      [...bits].map((b, k) => ({ task: tasks[t].id, student: s.id, puzzle: tasks[t].puzzles[k], correct: b === '1' })),
    ),
  );
  return { id: 0, name: 'Cờ sáng thứ Bảy', code: 'ABC234', students, tasks, results };
}
