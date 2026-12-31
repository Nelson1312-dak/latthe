import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { highlight, moveReason } from '../src/analysis/explain.ts';

/** Lý do của nước cuối trong dãy nước. */
function sau(moves: string): string {
  const c = new Chess();
  for (const s of moves.split(' ')) c.move(s);
  const h = c.history({ verbose: true });
  const m = h[h.length - 1];
  const p = h[h.length - 2];
  return moveReason(m.before, m.from + m.to + (m.promotion ?? ''), p && { uci: p.from + p.to, san: p.san });
}

describe('moveReason: nói nước đi làm được gì, chỉ nói điều đúng', () => {
  it.each([
    ['chiếu hết', 'f3 e5 g4 Qh4#', 'chiếu hết'],
    ['ăn không quân hở', 'e4 e5 Nf3 a6 Nxe5', 'ăn không Tốt ở e5'],
    ['Vua ăn lại', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7', 'ăn lại Mã ở f7'],
    ['ăn lại', 'e4 d5 exd5 Qxd5', 'ăn lại Tốt ở d5'],
    ['nhập thành', 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 'nhập thành, Vua vào chỗ an toàn'],
    ['nhắm Hậu', 'e4 d5 exd5 Qxd5 Nc3', 'nhắm Hậu ở d5, đưa Mã vào cuộc'],
    ['thí quân', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7', 'thí Mã lấy Tốt ở f7'],
    ['ghim', 'e4 e5 Nf3 d6 d4 Bg4', 'ghim Mã ở f3, sau lưng là Hậu'],
    ['mở đường Tượng', 'e4 e5 d3', 'mở đường cho Tượng ra'],
    ['đổi quân, không phải thí quân', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Nd4 Nxd4', 'đổi Mã ở d4'],
    ['không cho Tượng tới', 'e4 e5 Nf3 Nc6 Bc4 d6 h3', 'không cho Tượng đối phương tới g4'],
    ['trung tâm', 'e4', 'Tốt chiếm trung tâm'],
  ])('%s', (_, nước, mong) => {
    expect(sau(nước)).toMatch(new RegExp(`^(${mong})`));
  });

  it('doạ chiếu hết và đỡ đòn chiếu hết', () => {
    expect(sau('e4 e5 Bc4 Nc6 Qh5')).toMatch(/doạ chiếu hết/);
    expect(sau('e4 e5 Bc4 Nc6 Qh5 g6')).toMatch(/đỡ đòn chiếu hết/);
  });

  it('đòn đôi của Mã, và đưa quân ra khỏi chỗ bị nhắm', () => {
    expect(moveReason('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 30', 'd5c7')).toMatch(/đòn đôi, nhắm Vua e8 và Xe a8/);
    expect(moveReason('4k3/8/8/8/8/2r1N3/8/4K3 w - - 0 30', 'e3f5')).toBe('cứu Mã đang bị nhắm mà không ai giữ');
    expect(moveReason('4k3/8/8/8/3p4/4N3/5P2/4K3 w - - 0 30', 'e3f5')).toBe('cứu Mã đang bị Tốt nhắm');
  });

  it('không có gì rõ ràng, hoặc dữ liệu hỏng, thì im lặng', () => {
    expect(sau('e4 e5 a4')).toBe('');
    expect(moveReason('hỏng', 'e2e4')).toBe('');
    expect(moveReason(new Chess().fen(), 'e2e5')).toBe('');
  });
});

describe('highlight', () => {
  it('tô quân + ô và tên đòn, không tô chữ thường', () => {
    expect(highlight('Mã ở e4 đang bị Tốt nhắm.')).toBe('<mark>Mã ở e4</mark> đang bị Tốt nhắm.');
    expect(highlight('Đòn đôi, nhắm Vua e8 và Xe a8')).toBe('<mark>Đòn đôi</mark>, nhắm <mark>Vua e8</mark> và <mark>Xe a8</mark>');
    expect(highlight('Nước này làm thế cờ xấu đi.')).toBe('Nước này làm thế cờ xấu đi.');
  });
});
