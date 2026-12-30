// Bài của lớp chưa gửi được: không mất, không gửi hai lần, không lẫn sang em khác.
import { beforeEach, describe, expect, it } from 'vitest';
import { forgetUnsent, sendAnswer, sendUnsent, unsent } from '../src/app/unsent.ts';

const hỏng = () => Promise.reject(new Error('mất mạng'));
const bài = (puzzle: string, task = 1) => ({ task, puzzle, correct: true });

beforeEach(forgetUnsent);

describe('kết quả chưa gửi được', () => {
  it('gửi hỏng thì giữ lại, có mạng thì gửi nốt đúng một lần', async () => {
    await sendAnswer(bài('a'), hỏng);
    await sendAnswer(bài('b', 2), hỏng);
    await sendAnswer(bài('c'), async () => {});
    expect(unsent().map((a) => a.puzzle)).toEqual(['a', 'b']);
    expect(unsent(1).map((a) => a.puzzle)).toEqual(['a']);
    const tới: string[] = [];
    const nhận = async (_t: number, p: string) => void tới.push(p);
    await sendUnsent(nhận);
    await sendUnsent(nhận);
    expect(tới).toEqual(['a', 'b']);
    expect(unsent()).toEqual([]);
  });

  it('gửi nốt mà vẫn hỏng thì báo lỗi và giữ nguyên', async () => {
    await sendAnswer(bài('a'), hỏng);
    await expect(sendUnsent(hỏng)).rejects.toThrow('mất mạng');
    expect(unsent()).toHaveLength(1);
  });

  it('đang gửi thì chưa kêu là kẹt; gửi nốt phải đợi lượt đang gửi', async () => {
    let xong = () => {};
    const lượt = sendAnswer(bài('a'), () => new Promise<void>((r) => (xong = r)));
    expect(unsent()).toEqual([]);
    const tới: string[] = [];
    const nốt = sendUnsent(async (_t, p) => void tới.push(p));
    xong();
    await Promise.all([lượt, nốt]);
    expect(tới).toEqual([]);
  });

  it('đổi người trong lớp thì bỏ bài của em trước', async () => {
    await sendAnswer(bài('a'), hỏng);
    forgetUnsent();
    expect(unsent()).toEqual([]);
  });
});
