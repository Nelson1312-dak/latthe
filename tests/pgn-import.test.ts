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

  it.each([
    ['', /Chưa có ván/],
    ['https://www.chess.com/game/live/1', /Đây là link/],
    ['xin chào', /Không đọc được ván này/],
    ['[Event "x"]', /Không thấy nước đi/],
    ['1. e4 e5 2. Nf3 Nc6 3. Ke4 d6', /Nước 3\. Ke4 không đi được/],
    ['[FEN "8/8/8/8/8/8/8/K1k5 w - - 0 1"]\n1. Ka2', /thế cờ thường/],
  ])('báo rõ khi không đọc được: %s', (vào, lỗi) => expect(() => readGame(vào)).toThrow(lỗi));
});
