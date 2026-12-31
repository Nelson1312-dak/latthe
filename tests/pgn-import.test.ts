// Ván dán từ chess.com, Lichess: người dùng dán gì cũng phải đọc đúng hoặc nói rõ hỏng ở đâu.
import { describe, expect, it } from 'vitest';
import { Game } from '../shared/chess.ts';
import { readGame } from '../src/analysis/pgnImport.ts';

const CHESSCOM = `[Event "Live Chess"]
[Site "Chess.com"]
[White "an_nguyen"]
[Black "binh2015"]
[Result "0-1"]
[CurrentPosition "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3"]
[WhiteElo "549"]
[BlackElo "585"]
[Termination "binh2015 won by resignation"]
[Link "https://www.chess.com/analysis/game/live/1/review?move=59"]

1. e4 e5 $6 2.
Nf3 $2 Nc6 $4 0-1
Tôi có ván này, chấm giúp`;

describe('readGame', () => {
  it('chess.com: ký hiệu $, xuống dòng giữa nước, lời nhắn phía sau', () => {
    const g = readGame(CHESSCOM);
    expect(Game.fromPgn(g.pgn).history.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
    expect(g).toMatchObject({ names: { w: 'an_nguyen', b: 'binh2015' }, ratings: { w: 549, b: 585 }, winner: 'b', reason: 'resign' });
  });

  it('Lichess: đồng hồ, nhánh phụ lồng nhau, 1... e5, dấu ?!', () => {
    const g = readGame('1. e4 { [%clk 0:10:00] } 1... e5?! (1... c5 2. Nf3 (2. c3 d5) d6) 2. Nf3! Nc6 3. Bc4 Bc5 4. 0-0 Nf6 1/2-1/2');
    expect(Game.fromPgn(g.pgn).history.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6']);
    expect(g).toMatchObject({ names: { w: 'Trắng', b: 'Đen' }, winner: 'draw', reason: null });
  });

  it('chiếu hết trên bàn thì tin bàn cờ, không cần đầu đề', () => {
    expect(readGame('1. f3 e5 2. g4 Qh4#')).toMatchObject({ winner: 'b', reason: 'checkmate' });
  });

  const V = 'e4 c5 d4 e6 Nf3 Nf6 e5 Ne4 Bd3 f5 O-O Nc6 Nc3 cxd4 Nxd4 Nxd4 Nxe4 fxe4 Bxe4 Nc6 Bf4 Qh4 g3 Qe7'.split(' ');
  const nước = (text: string) => Game.fromPgn(readGame(text).pgn).history.map((m) => m.san);

  it('lẫn chữ, giờ, link, ký hiệu quân bằng hình: tự nhặt nước đi', () => {
    const lẫn = `Ván hôm nay nè, xem hộ: https://www.chess.com/game/live/19e4\n` +
      V.map((s, i) => `${i % 2 ? '' : `${i / 2 + 1}. `}${s.replace(/^N/, '♘')}  ${(i * 0.7).toFixed(1)}s`).join('\n') + '\nHết, tôi thua.';
    expect(nước(lẫn)).toEqual(V);
  });

  it('có mặt buồn, số dính liền nước đi, nhánh phụ lồng nhau: vẫn đọc được', () => {
    const dính = V.map((s, i) => (i % 2 ? s : `${i / 2 + 1}${s}`)).join(' ');
    expect(nước(`thua rồi :( ${dính}`)).toEqual(V);
    expect(nước(`1. e4 (1. d4 d5 (1... Nf6 2. c4) 2. c4) 1... c5 2. d4 e6`)).toEqual(V.slice(0, 4));
  });

  it('đã chiếu hết thì chữ thừa phía sau bị bỏ, không báo hỏng', () => {
    const g = readGame('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# e5 e6');
    expect([g.plies, g.winner, g.reason, g.note]).toEqual([7, 'w', 'checkmate', '']);
  });

  it('chép theo cột: hết Trắng rồi mới tới Đen', () => {
    expect(nước([...V.filter((_, i) => i % 2 === 0), ...V.filter((_, i) => i % 2)].join('\n'))).toEqual(V);
  });

  it('các đoạn dán lộn xộn thì xếp lại theo số nước', () => {
    const hàng = Array.from({ length: 12 }, (_, i) => `${i + 1}. ${V[2 * i]} ${V[2 * i + 1]}`);
    expect(nước([...hàng.slice(6), ...hàng.slice(0, 6)].join('\n'))).toEqual(V);
  });

  it('mất hình quân (Nf3 chỉ còn f3): đọc trọn ván và nói rõ là đoán', () => {
    const g = readGame(V.map((s) => s.replace(/^[KQRBN]/, '')).join('\n'));
    expect(g.plies).toBe(V.length);
    expect(Game.fromPgn(g.pgn).history.slice(0, 20).map((m) => m.san)).toEqual(V.slice(0, 20));
    expect(g.note).toMatch(/mất hình quân.*Share/);
  });

  it('PGN có đầu đề mà toàn nước Tốt thì không coi là mất hình quân', () => {
    expect(readGame('[Event "x"]\n1. e4 e5 2. d4 exd4 3. c3 dxc3 4. f3 f6 *').note).toBe('');
  });

  it('hỏng giữa chừng: chấm phần đọc được và báo hỏng ở đâu', () => {
    const g = readGame([...V.slice(0, 14), 'Ka8', ...V.slice(15)].join(' '));
    expect(g.plies).toBe(14);
    expect(g.note).toMatch(/14 nước đầu, từ nước 8\. Ka8/);
  });

  it.each([
    ['', /Chưa có ván/],
    ['8. Nxd4 Nxd4 9. Nxe4 fxe4', /Thiếu đoạn đầu ván: phần vừa dán bắt đầu từ nước 8\./],
    ['https://www.chess.com/game/live/1', /Đây là link/],
    ['xin chào', /Không thấy nước đi/],
    ['[Event "x"]', /Không thấy nước đi/],
    ['1. e4 e5 2. Nf3 Nc6 3. Ke4 d6', /Nước 3\. Ke4 không đi được theo luật/],
    ['[FEN "8/8/8/8/8/8/8/K1k5 w - - 0 1"]\n1. Ka2', /thế cờ thường/],
  ])('báo rõ khi không đọc được: %s', (vào, lỗi) => expect(() => readGame(vào)).toThrow(lỗi));
});
