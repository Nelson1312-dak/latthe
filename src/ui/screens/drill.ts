// Luyện nước sai: bảng chấm vừa chỉ ra chỗ hỏng thì cho đi lại đúng những thế cờ đó.
//
// Vào từ nút "Luyện N nước sai" của bảng chấm (src/ui/report.ts), địa chỉ #/luyen. Mọi thứ nằm trong
// trang: không cần đăng nhập, không gửi gì về máy chủ. Nước thử được chấm bằng chính engine và cách
// chấm của bảng chấm (src/analysis/drill.ts), nên nước tốt khác đáp án vẫn là đúng.
//
// Đi hỏng thì thấy ngay đối thủ phạt thế nào rồi thử lại, không lộ đáp án.

import { BoardView } from '../../board/BoardView.ts';
import type { BoardOptions } from '../../board/Board.ts';
import { Game, type Side, type Square } from '../../../shared/chess.ts';
import type { PieceCode } from '../../../shared/fen.ts';
import { drillItems, judge, withPromotion, type Attempt, type DrillItem } from '../../analysis/drill.ts';
import { highlight, moveReason } from '../../analysis/explain.ts';
import { cachedAnalyser } from '../../analysis/precompute.ts';
import type { ReviewResult } from '../../analysis/review.ts';
import { playSound } from '../../app/sound.ts';
import { ping } from '../../app/ping.ts';
import { moveNo, whyBad } from '../report.ts';
import { button, classBadge, esc, figurine, pieceGlyph, sheet, toolbar } from '../components/index.ts';

type Phase = 'solving' | 'checking' | 'missed' | 'solved' | 'shown';

/** Xong một nước bằng cách nào. */
type Done = 'first' | 'hint' | 'retry' | 'shown';
const XONG: Record<Done, string> = {
  first: 'Đúng ngay',
  hint: 'Đúng nhờ gợi ý',
  retry: 'Đúng khi thử lại',
  shown: 'Đã xem đáp án',
};

interface Run {
  items: DrillItem[];
  i: number;
  phase: Phase;
  /** Nước vừa thử ở thế cờ hiện tại. */
  attempt: Attempt | null;
  /** Bàn cờ lúc đang chờ chấm nước vừa đi. */
  pending: { fen: string; uci: string } | null;
  hinted: boolean;
  /** Đã đi hỏng ít nhất một lần ở thế cờ hiện tại. */
  stumbled: boolean;
  /** undefined là chưa xong. */
  done: (Done | undefined)[];
  /** Không chấm được nước vừa thử (engine không chạy). */
  error: string;
  back: string;
}

let run: Run | null = null;

export const hasDrill = (): boolean => run !== null;

const begin = (items: DrillItem[], back: string): Run => ({
  items,
  i: 0,
  phase: 'solving',
  attempt: null,
  pending: null,
  hinted: false,
  stumbled: false,
  done: [],
  error: '',
  back,
});

/** `back` là địa chỉ của bảng chấm. Trả về false nếu ván không có gì để luyện. */
export function startDrill(r: ReviewResult, view: Side | null, back: string): boolean {
  const items = drillItems(r, view);
  if (!items.length) return false;
  run = begin(items, back);
  ping('drill_start');
  return true;
}

/* ---------------- Vẽ ---------------- */

/** Câu nối tiếp sau dấu hai chấm: chữ đầu viết thường, trừ tên quân. */
const nối = (x: string) => (/^(Vua|Hậu|Xe|Tượng|Mã|Tốt) /.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1));

const TÊN: Record<string, string> = { K: 'Vua', Q: 'Hậu', R: 'Xe', B: 'Tượng', N: 'Mã' };

/** "Mã d4: ăn Tốt, chiếu Vua." — nước và nó làm được gì. */
function moveWith(it: DrillItem, uci: string, san: string): string {
  const lý = moveReason(it.move.fenBefore, uci, it.prev ?? undefined);
  return `${figurine(san, it.move.side)}${lý ? `: ${highlight(esc(lý))}` : ''}`;
}

/** Lời ở cột phải theo từng bước. */
function words(d: Run): string {
  const it = d.items[d.i];
  const m = it.move;
  const kia: Side = m.side === 'w' ? 'b' : 'w';
  const a = d.attempt;
  const best = m.best[0];
  const câu = (x: string) => `<p class="rv-why">${x}</p>`;
  switch (d.phase) {
    case 'solving':
      return d.error
        ? `<p class="task-done is-wrong">${esc(d.error)}</p>`
        : `<p class="pz-task">${d.hinted ? `Hãy nhìn con ${TÊN[best.san[0]] ?? (best.san.startsWith('O') ? 'Vua' : 'Tốt')}.` : 'Tìm nước tốt hơn.'}</p>`;
    case 'checking':
      return '<p class="pz-task">Đang xem nước này…</p>';
    case 'missed': {
      if (!a) return '';
      if (a.verdict === 'near') return `<p class="task-done">Tạm được</p>${câu('Nước này không hỏng, nhưng còn nước tốt hơn.')}`;
      const đầu = '<p class="task-done is-wrong">Chưa đúng</p>';
      if (a.harmless || !a.reply) return đầu + câu('Nước này chưa mất gì, nhưng bỏ qua một nước mạnh hơn hẳn.');
      const lý = moveReason(a.fenAfter, a.reply.uci, a);
      return đầu + câu(`<b>Đối thủ có thể đáp</b> ${figurine(a.reply.san, kia)}${lý ? `: ${highlight(esc(lý))}` : ''}.`);
    }
    default: {
      const vìSao = whyBad(m, it.reply);
      // Nước hỏng giữ màu của nó, không xanh theo nước đúng ở câu trên
      const cũ = vìSao
        ? `<p class="rv-why" style="--hl:var(--cls-${m.cls})"><b>Nước trong ván</b> ${figurine(m.san, m.side)}: ${highlight(esc(nối(vìSao)))}</p>`
        : '';
      if (d.phase === 'shown') return `<p class="task-done">Nước nên đi</p>${câu(`${moveWith(it, best.uci, best.san)}.`)}${cũ}`;
      const đi = a!;
      const khác = đi.uci !== best.uci && đi.cls !== 'best' ? câu(`Mạnh nhất là ${moveWith(it, best.uci, best.san)}.`) : '';
      return `<p class="task-done is-right">Đúng rồi</p>${câu(`${moveWith(it, đi.uci, đi.san)}.`)}${khác}${cũ}`;
    }
  }
}

const state = (x: Done | undefined) => (x ? `<span class="drill-state is-${x}">${XONG[x]}</span>` : '');

/** Các nước sai của ván, đang ở nước nào, nước nào đã xong. Không lộ nước nên đi. */
const list = (d: Run) =>
  `<ol class="drill-list" aria-label="Các nước sai trong ván">${d.items
    .map(
      ({ move: m }, i) => `<li${i === d.i ? ' class="is-current" aria-current="step"' : ''}>
        <span class="mono">${moveNo(m)}</span><span class="drill-san">${figurine(m.san, m.side)}${classBadge(m.cls)}</span>${state(d.done[i])}
      </li>`,
    )
    .join('')}</ol>`;

function endScreen(d: Run): string {
  const đúng = d.done.filter((x) => x === 'first').length;
  const còn = d.items.length - đúng;
  const hàng = d.items
    .map(
      ({ move: m }, i) => `<div class="log-row drill-row">
        <span class="mono">${moveNo(m)}</span>
        <span class="log-name">${figurine(m.san, m.side)} → ${figurine(m.best[0].san, m.side)}</span>
        ${state(d.done[i])}
      </div>`,
    )
    .join('');
  return `<div class="screen screen-narrow class-page">
    <div class="screen-head"><h1>Luyện xong</h1></div>
    <p class="prose">Đúng ngay lần đầu ${đúng}/${d.items.length} nước.</p>
    ${sheet(`<div class="log"><div class="log-row drill-row drill-cols"><span></span><span>Đã đi → nên đi</span></div>${hàng}</div>`)}
    <div class="class-actions">
      ${còn ? button({ label: `Làm lại ${còn} nước`, kind: 'primary' }) : ''}
      <a class="btn ${còn ? 'btn-secondary' : 'btn-primary'}" href="${esc(d.back)}"><span>Về bảng chấm</span></a>
    </div>
  </div>`;
}

export function drill(): string {
  const d = run;
  if (!d) return '';
  if (d.i >= d.items.length) return endScreen(d);
  const m = d.items[d.i].move;
  const xong = d.phase === 'solved' || d.phase === 'shown';
  const cuối = d.i === d.items.length - 1;
  const đi = m.side === 'w' ? 'Trắng' : 'Đen';
  const trongVán = `<span>Trong ván đã đi</span><span class="mono">${moveNo(m)}</span>${figurine(m.san, m.side)}${classBadge(m.cls, 'md')}`;
  return `<div class="screen">
    <div class="screen-head play-head">
      <h1>Luyện nước sai</h1>
      <span class="head-meta">Nước sai ${d.i + 1}/${d.items.length}</span>
      ${toolbar([`<a class="btn btn-text" href="${esc(d.back)}"><span>Về bảng chấm</span></a>`])}
    </div>
    <div class="game">
      <div class="game-board">
        <div class="puzzle-head drill-head only-narrow">
          <span class="to-move">${đi} đi</span>
          <span class="rv-move drill-played">${trongVán}</span>
          <span class="puzzle-rating"><b class="mono">${d.i + 1}/${d.items.length}</b></span>
        </div>
        <div class="board-row"><div id="board" class="board-host"></div></div>
      </div>
      <div class="game-side">
        ${sheet(
          `<div class="pz-head"><span class="pz-turn">${pieceGlyph((m.side + 'k') as PieceCode, 'pz-king')}<b>${đi} đi</b></span></div>`,
          `<p class="rv-move drill-played">${trongVán}</p>`,
          `<div class="drill-words" role="status" style="--hl:var(--cls-${xong ? 'best' : (d.attempt?.cls ?? m.cls)})">${words(d)}</div>`,
          d.items.length > 1 ? list(d) : '',
          `<div class="puzzle-bar">
            ${
              xong
                ? button({ label: cuối ? 'Xem kết quả' : 'Nước tiếp theo', kind: 'primary', icon: 'next' })
                : d.phase === 'missed'
                  ? button({ label: 'Thử lại', kind: 'primary' })
                  : d.hinted
                    ? ''
                    : button({ label: 'Gợi ý', icon: 'hint', disabled: d.phase === 'checking' })
            }
            <span class="spacer"></span>
            ${xong ? '' : button({ label: 'Xem đáp án', kind: 'text', disabled: d.phase === 'checking' })}
            <a class="btn btn-text only-narrow" href="${esc(d.back)}"><span>Bảng chấm</span></a>
          </div>`,
        )}
      </div>
    </div>
  </div>`;
}

/* ---------------- Bàn cờ ---------------- */

const hai = (uci: string): [Square, Square] => [uci.slice(0, 2) as Square, uci.slice(2, 4) as Square];

/** Thế cờ, nhãn và mũi tên trên bàn theo từng bước. */
function boardFor(d: Run): BoardOptions {
  const { move: m, prev } = d.items[d.i];
  const a = d.attempt;
  const gốc: BoardOptions = { fen: m.fenBefore, lastMove: prev ? hai(prev.uci) : undefined };
  if (d.phase === 'checking' && d.pending) return { fen: d.pending.fen, lastMove: hai(d.pending.uci) };
  if (d.phase === 'shown') return { ...gốc, arrows: [{ from: hai(m.best[0].uci)[0], to: hai(m.best[0].uci)[1], kind: 'coach' }] };
  if ((d.phase === 'missed' || d.phase === 'solved') && a) {
    const phạt = d.phase === 'missed' && a.verdict === 'wrong' && !a.harmless ? a.reply : null;
    return {
      fen: a.fenAfter,
      lastMove: hai(a.uci),
      badge: { square: hai(a.uci)[1], cls: a.cls },
      arrows: phạt ? [{ from: hai(phạt.uci)[0], to: hai(phạt.uci)[1], brush: 'r' }] : undefined,
    };
  }
  return gốc;
}

export function mountDrill(rerender: () => void): void {
  const d = run;
  const host = document.querySelector<HTMLElement>('#board');
  if (!d || !host || d.i >= d.items.length) return;
  const { move: m } = d.items[d.i];
  const thế = boardFor(d);
  const g = new Game(thế.fen);
  const view = new BoardView(host, {
    id: 'drill',
    legalFrom: (from) => (d.phase === 'solving' ? g.legalFrom(from) : { quiet: [], captures: [] }),
    canPick: (sq) => {
      if (d.phase !== 'solving') return false;
      const l = g.legalFrom(sq);
      return l.quiet.length + l.captures.length > 0;
    },
    onMove: (from, to) => tryMove(d, withPromotion(m, from, to), rerender),
  });
  view.render({ ...thế, orientation: m.side, check: g.checkedKing ?? undefined, label: `Thế cờ trước nước ${moveNo(m)}` });
}

/* ---------------- Chấm nước vừa thử ---------------- */

function tryMove(d: Run, uci: string, rerender: () => void): boolean {
  const { move: m } = d.items[d.i];
  const đi = new Game(m.fenBefore).move(...hai(uci), uci[4]);
  if (!đi || d.phase !== 'solving') return false;
  Object.assign(d, { phase: 'checking', pending: { fen: đi.fen, uci }, error: '' });
  playSound(đi.captured ? 'capture' : 'move');
  const lúc = d.i;
  void judge(m, uci, cachedAnalyser).then(
    (a) => {
      if (run !== d || d.i !== lúc || d.phase !== 'checking') return;
      if (!a) d.phase = 'solving';
      else {
        const đúng = a.verdict === 'right';
        d.attempt = a;
        d.phase = đúng ? 'solved' : 'missed';
        if (đúng) d.done[lúc] = d.stumbled ? 'retry' : d.hinted ? 'hint' : 'first';
        else d.stumbled = true;
        playSound(đúng ? 'end' : 'wrong');
      }
      rerender();
    },
    () => {
      if (run !== d || d.i !== lúc) return;
      Object.assign(d, { phase: 'solving', error: 'Máy chưa chấm được nước này. Đi lại thử nhé.' });
      rerender();
    },
  );
  rerender();
  return true;
}

export function handleDrillClick(target: HTMLElement, rerender: () => void): boolean {
  const d = run;
  const btn = target.closest<HTMLButtonElement>('button');
  if (!d || !btn) return false;
  const label = btn.textContent?.trim() ?? '';
  const sang = (i: number) => {
    const cũ = i === d.i;
    Object.assign(d, { i, phase: 'solving', attempt: null, pending: null, hinted: cũ && d.hinted, stumbled: cũ && d.stumbled, error: '' });
  };
  if (label === 'Gợi ý') d.hinted = true;
  else if (label === 'Thử lại') sang(d.i);
  else if (label === 'Xem đáp án') {
    d.done[d.i] = 'shown';
    d.phase = 'shown';
  } else if (label === 'Nước tiếp theo' || label === 'Xem kết quả') sang(d.i + 1);
  else if (label.startsWith('Làm lại')) run = begin(d.items.filter((_, i) => d.done[i] !== 'first'), d.back);
  else return false;
  rerender();
  // Vẽ lại làm mất nút vừa bấm: bàn phím đi tiếp từ bàn cờ, hoặc từ nút chính khi không còn gì để đi
  if (run!.phase === 'solving' && run!.i < run!.items.length) document.querySelector<HTMLElement>('#board')?.focus({ preventScroll: true });
  else document.querySelector<HTMLElement>('.puzzle-bar .btn-primary, .class-actions .btn-primary')?.focus({ preventScroll: true });
  return true;
}
