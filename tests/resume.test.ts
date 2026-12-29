import { beforeEach, describe, expect, it } from 'vitest';
import { clearSavedGame, loadBotChoice, loadSavedGame, saveBotChoice, saveGameInProgress } from '../src/app/resume.ts';

const kho = new Map<string, string>();
beforeEach(() => {
  kho.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => kho.get(k) ?? null,
    setItem: (k: string, v: string) => void kho.set(k, v),
    removeItem: (k: string) => void kho.delete(k),
  };
});

describe('ván đánh dở', () => {
  it('lưu rồi đọc lại, xoá thì hết', () => {
    saveGameInProgress({ pgn: '1. e4' });
    expect(loadSavedGame()).toEqual({ pgn: '1. e4' });
    clearSavedGame();
    expect(loadSavedGame()).toBeNull();
  });
  it('bỏ dở quá ba ngày thì thôi', () => {
    saveGameInProgress({ pgn: '1. e4' });
    expect(loadSavedGame(Date.now() + 4 * 86400_000)).toBeNull();
  });
  it('dữ liệu hỏng không làm sập trang', () => {
    kho.set('van-dang-do', '{hỏng');
    expect(loadSavedGame()).toBeNull();
  });
});

describe('cấp máy đã chọn', () => {
  it('nhớ đúng cấp và bên', () => {
    saveBotChoice({ level: 5, pick: 'b' });
    expect(loadBotChoice()).toEqual({ level: 5, pick: 'b' });
  });
  it.each(['{"level":99,"pick":"w"}', '{"level":2,"pick":"x"}', 'null', '3'])('bỏ giá trị lạ %s', (v) => {
    kho.set('doi-thu', v);
    expect(loadBotChoice()).toBeNull();
  });
});
