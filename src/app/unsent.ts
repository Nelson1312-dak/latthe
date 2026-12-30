// Kết quả bài của lớp chưa tới được máy chủ. Ghi vào máy trước rồi mới gửi, nên mất mạng, bấm
// "Về lớp" hay đóng trang giữa chừng thì em không phải làm lại: lần sau mở lớp là gửi tiếp.
//
// Không ghi tên học sinh. Vào lớp hoặc ra khỏi lớp là đổi người, lúc đó phải gọi forgetUnsent()
// để không gửi nhầm bài của em trước.

import { answerTask } from './classes.ts';

export interface Answer {
  task: number;
  puzzle: string;
  correct: boolean;
}
type Post = (task: number, puzzle: string, correct: boolean) => Promise<unknown>;

const KEY = 'bai-chua-gui';
let list: Answer[] = read();
/** Đang trên đường gửi: chưa biết hỏng hay không nên chưa tính là chưa gửi được. */
const flying = new Map<Answer, Promise<void>>();

function read(): Answer[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Answer[];
    return raw.filter((a) => Number.isInteger(a.task) && typeof a.puzzle === 'string' && typeof a.correct === 'boolean');
  } catch {
    return [];
  }
}

function write(next: Answer[]): void {
  list = next;
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    /* chế độ riêng tư: chỉ nhớ trong phiên này */
  }
}

/** Những bài chưa gửi được (của một lượt giao, hoặc tất cả). */
export const unsent = (task?: number): Answer[] =>
  list.filter((a) => !flying.has(a) && (task === undefined || a.task === task));

/** Ghi vào máy rồi gửi. Hỏng thì bài nằm lại trong unsent(), không ném lỗi. */
export async function sendAnswer(a: Answer, post: Post = answerTask): Promise<void> {
  write([...list.filter((x) => x.task !== a.task || x.puzzle !== a.puzzle), a]);
  const gửi = post(a.task, a.puzzle, a.correct).then(
    () => {
      flying.delete(a);
      write(list.filter((x) => x !== a));
    },
    () => void flying.delete(a),
  );
  flying.set(a, gửi);
  await gửi;
}

/** Đợi các lượt đang gửi rồi gửi nốt những bài còn kẹt. Còn hỏng thì ném lỗi. */
export async function sendUnsent(post: Post = answerTask): Promise<void> {
  await Promise.all(flying.values());
  for (const a of unsent()) {
    await post(a.task, a.puzzle, a.correct);
    write(list.filter((x) => x !== a));
  }
}

export const forgetUnsent = (): void => write([]);
