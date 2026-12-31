// Luyện lại nước sai của một ván vừa chấm: chọn thế cờ nào đem ra luyện, và chấm nước người học
// vừa thử. Phần giao diện ở src/ui/screens/drill.ts.
//
// Khác bài tập trong kho: thế cờ thật thường có hơn một nước tốt. Nên không so với một đáp án mà
// chấm nước vừa đi bằng đúng cách chấm ván; nước nào không mất gì đều là đúng.

import { Game, type Side, type Square } from '../../shared/chess.ts';
import { classify, winningChances, type MoveClass, type Score } from '../../shared/winrate.ts';
import { kinder, mistakesOf, scoreAtEnd, type Analyser, type ReviewedMove, type ReviewResult } from './review.ts';

/** Nhiều hơn ngần này thì thành bài tập về nhà; lấy những nước mất nhiều nhất. */
export const MAX_DRILL = 8;

export interface DrillItem {
  move: ReviewedMove;
  /** Nước đáp mạnh nhất cho nước đã đi, để nói vì sao nó hỏng. */
  reply: { uci: string; san: string } | undefined;
  /** Nước ngay trước đó (của đối thủ), để tô ô như lúc đang chơi. */
  prev: ReviewedMove | null;
}

const chances = (s: Score, side: Side) => (side === 'w' ? 1 : -1) * winningChances(s);
const lost = (m: ReviewedMove) => chances(m.scoreBefore, m.side) - chances(m.scoreAfter, m.side);

/** Các thế cờ đáng luyện của bên đang xem (null: cả hai), theo thứ tự ván. */
export function drillItems(r: ReviewResult, view: Side | null): DrillItem[] {
  return mistakesOf(r, view ?? undefined)
    .filter((m) => m.best[0]?.uci && m.best[0].uci !== m.uci)
    .sort((a, b) => lost(b) - lost(a))
    .slice(0, MAX_DRILL)
    .sort((a, b) => a.ply - b.ply)
    .map((move) => ({ move, reply: r.moves[move.ply]?.best[0], prev: r.moves[move.ply - 2] ?? null }));
}

export interface Attempt {
  uci: string;
  san: string;
  fenAfter: string;
  cls: MoveClass;
  /** Không mất gì, chỉ là bỏ qua nước mạnh hơn hẳn: đừng đổ cho nước đáp của đối thủ. */
  harmless: boolean;
  /** Nước đối thủ đáp mạnh nhất (không có khi ván hết ngay). */
  reply: { uci: string; san: string } | null;
  /** right: nước tốt. near: tạm được nhưng còn nước hơn. wrong: hỏng. */
  verdict: 'right' | 'near' | 'wrong';
}

const verdictOf = (cls: MoveClass): Attempt['verdict'] =>
  cls === 'best' || cls === 'good' || cls === 'book' ? 'right' : cls === 'inaccuracy' ? 'near' : 'wrong';

/** Quân phong khi người học chỉ kéo Tốt lên: theo nước engine khuyên nếu trùng ô, không thì Hậu. */
export function withPromotion(m: ReviewedMove, from: Square, to: Square): string {
  const g = new Game(m.fenBefore);
  if (!g.needsPromotion(from, to)) return from + to;
  return m.best.find((b) => b.uci.slice(0, 4) === from + to)?.uci ?? `${from}${to}q`;
}

/** Chấm một nước thử. null: nước không hợp lệ. */
export async function judge(m: ReviewedMove, uci: string, engine: Analyser): Promise<Attempt | null> {
  const g = new Game(m.fenBefore);
  const đi = g.move(uci.slice(0, 2) as Square, uci.slice(2, 4) as Square, uci[4]);
  if (!đi) return null;
  const chung = { uci: đi.uci, san: đi.san, fenAfter: đi.fen };
  const i = m.best.findIndex((b) => b.uci === đi.uci);
  const trúng: Attempt = { ...chung, cls: 'best', harmless: true, reply: null, verdict: 'right' };
  if (i === 0) return trúng;
  const hết = g.outcome();
  if (hết?.reason === 'checkmate') return trúng;

  const lines = hết ? [] : (await engine.analyse(đi.fen, {})).lines;
  const sau = kinder(lines[0]?.score ?? scoreAtEnd(đi.fen), m.best[i]?.score, m.side);
  const cls =
    đi.uci === m.uci
      ? m.cls // chính nước đã đi trong ván: giữ đúng nhãn ở bảng chấm
      : classify({ before: m.scoreBefore, after: sau, side: m.side, isBest: false });
  const đáp = lines[0]?.uci ? new Game(đi.fen).move(lines[0].uci.slice(0, 2) as Square, lines[0].uci.slice(2, 4) as Square, lines[0].uci[4]) : null;
  return { ...chung, cls, harmless: chances(sau, m.side) > -0.1, reply: đáp && { uci: đáp.uci, san: đáp.san }, verdict: verdictOf(cls) };
}
