// Luyện nước sai: chọn thế cờ nào đem ra luyện, và chấm nước người học thử.
import { describe, expect, it, vi } from 'vitest';
import { drillItems, judge, MAX_DRILL, withPromotion } from '../src/analysis/drill.ts';
import type { Analyser, ReviewedMove, ReviewResult } from '../src/analysis/review.ts';
import type { MoveClass, Score } from '../shared/winrate.ts';

const nước = (ply: number, cls: MoveClass, thêm: Partial<ReviewedMove> = {}): ReviewedMove => ({
  ply, cls, san: 'd3', uci: 'd2d3', side: ply % 2 ? 'w' : 'b', fenBefore: '', fenAfter: '',
  scoreBefore: { cp: 0 }, scoreAfter: { cp: ply % 2 ? -300 : 300 }, best: [{ uci: 'e2e4', san: 'e4', score: { cp: 0 } }], accuracy: 30, ...thêm,
});
const ván = (...moves: ReviewedMove[]): ReviewResult => ({ moves, accuracy: { w: 50, b: 50 }, opening: null });

describe('drillItems', () => {
  it('chỉ nước sai thật của bên đang xem, theo thứ tự ván, kèm nước ngay trước và nước đáp', () => {
    const r = ván(nước(1, 'best'), nước(2, 'mistake'), nước(3, 'inaccuracy'), nước(4, 'good'), nước(5, 'blunder'), nước(6, 'best'), nước(7, 'miss'));
    expect(drillItems(r, 'w').map((x) => x.move.ply)).toEqual([5, 7]);
    expect(drillItems(r, null).map((x) => x.move.ply)).toEqual([2, 5, 7]);
    expect(drillItems(r, 'w')[0].prev?.ply).toBe(4);
    expect(drillItems(r, 'w')[0].reply?.uci).toBe('e2e4');
    expect(drillItems(r, 'w')[1].reply).toBeUndefined(); // nước cuối ván
  });

  it('không có nước nên đi thì không luyện được; nhiều quá thì lấy nước mất nhiều nhất', () => {
    expect(drillItems(ván(nước(1, 'blunder', { best: [] })), 'w')).toEqual([]);
    const nhiều = Array.from({ length: 24 }, (_, i) => nước(i + 1, 'mistake', { scoreAfter: { cp: (i % 2 ? 1 : -1) * (100 + i * 20) } }));
    const chọn = drillItems(ván(...nhiều), 'w').map((x) => x.move.ply);
    expect(chọn).toHaveLength(MAX_DRILL);
    expect(chọn).toEqual([9, 11, 13, 15, 17, 19, 21, 23]);
  });
});

/* Trắng bỏ lỡ Hậu ăn f7 chiếu hết, để Hậu h5 cho Mã f6 ăn */
const FEN = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
const M = nước(7, 'miss', {
  fenBefore: FEN,
  scoreBefore: { mate: 1 },
  scoreAfter: { cp: -800 },
  best: [
    { uci: 'h5f7', san: 'Qxf7#', score: { mate: 1 } },
    { uci: 'h5f3', san: 'Qf3', score: { cp: 40 } },
  ],
});
const máy = (score: Score, uci = 'f6h5') => {
  const analyse = vi.fn(async () => ({ lines: [{ uci, score }] }));
  return { analyse } satisfies Analyser;
};

describe('judge', () => {
  it('nước tốt nhất thì đúng ngay, không cần hỏi engine', async () => {
    const e = máy({ cp: 0 });
    expect(await judge(M, 'h5f7', e)).toMatchObject({ verdict: 'right', cls: 'best', san: 'Qxf7#' });
    expect(e.analyse).not.toHaveBeenCalled();
  });

  it('chiếu hết bằng cách khác đáp án vẫn là đúng', async () => {
    const m = nước(7, 'blunder', { fenBefore: '6k1/5ppp/8/8/8/8/8/RR4K1 w - - 0 1', scoreBefore: { mate: 1 }, best: [{ uci: 'a1a8', san: 'Ra8#', score: { mate: 1 } }] });
    expect(await judge(m, 'b1b8', máy({ cp: 0 }))).toMatchObject({ verdict: 'right' });
  });

  it('nước hỏng: kèm nước đối thủ đáp', async () => {
    expect(await judge(M, 'd2d3', máy({ cp: -800 }))).toMatchObject({ verdict: 'wrong', cls: 'miss', harmless: false, reply: { san: 'Nxh5' } });
  });

  it('không mất gì nhưng bỏ qua nước mạnh hơn hẳn thì không đổ cho đối thủ', async () => {
    expect(await judge(M, 'h5f3', máy({ cp: 40 }, 'd7d5'))).toMatchObject({ verdict: 'wrong', harmless: true });
  });

  it('nước ngoài đáp án mà không mất gì là đúng; mất chút ít là tạm được', async () => {
    const m = nước(7, 'blunder', { fenBefore: FEN, scoreBefore: { cp: 100 }, best: [{ uci: 'h5f3', san: 'Qf3', score: { cp: 100 } }] });
    expect(await judge(m, 'h5e2', máy({ cp: 80 }, 'd7d5'))).toMatchObject({ verdict: 'right', cls: 'good' });
    expect(await judge(m, 'h5e2', máy({ cp: 20 }, 'd7d5'))).toMatchObject({ verdict: 'near', cls: 'inaccuracy' });
  });

  it('nước đi không hợp luật thì không tính', async () => {
    expect(await judge(M, 'e1e3', máy({ cp: 0 }))).toBeNull();
  });
});

describe('withPromotion', () => {
  const FEN_PHONG = '8/P6k/8/8/8/8/8/K7 w - - 0 1';
  it('phong theo nước nên đi, không thì phong Hậu; nước thường giữ nguyên', () => {
    const m = (uci: string) => nước(1, 'blunder', { fenBefore: FEN_PHONG, best: [{ uci, san: '', score: { cp: 0 } }] });
    expect(withPromotion(m('a7a8n'), 'a7', 'a8')).toBe('a7a8n');
    expect(withPromotion(m('a1b1'), 'a7', 'a8')).toBe('a7a8q');
    expect(withPromotion(m('a7a8n'), 'a1', 'b1')).toBe('a1b1');
  });
});
