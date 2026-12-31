// Ván đã chơi: danh sách ván đã lưu, và xem lại một ván — cùng một bố cục với
// lúc vừa đánh xong ở tab Chơi (bàn cờ bên trái, bảng xem lại bên phải), để
// người chơi không phải học hai giao diện.
//
// Ván đã chấm (lúc vừa đánh xong) thì mở ra là có ngay. Ván chưa chấm thì chấm
// ngay trên máy người chơi bằng Stockfish, rồi lưu lên server.

import { boardSvg } from '../../board/Board.ts';
import { END_TEXT, Game, outcomeText, type EndReason, type Outcome, type Side } from '../../../shared/chess.ts';
import { material, type Square } from '../../../shared/fen.ts';
import { gameAccuracy } from '../../../shared/winrate.ts';
import { upgradeReview, reviewGame, ReviewCancelled, type ReviewResult } from '../../analysis/review.ts';
import { cachedAnalyser, REVIEW_PV } from '../../analysis/precompute.ts';
import { readGame, type ImportedGame } from '../../analysis/pgnImport.ts';
import { loadOpenings } from '../../analysis/openings.ts';
import { openingNameVi } from '../../analysis/openingNames.ts';
import { auth } from '../../app/session.ts';
import { levelRating } from '../../engine/levels.ts';
import { routeQuery } from '../../app/route.ts';
import { recentGames, type GameRow } from '../../app/games.ts';
import { fetchGame, saveReview } from '../../app/reviews.ts';
import { boardMarks, focusReviewView, momentsOf, reviewPanel } from '../report.ts';
import { button, esc, figurine, iconButton, moveList, notice, playerStrip, rule, sheet, sideGlyph, toolbar } from '../components/index.ts';
import { clickOutside, keepTyping, mountOutside, outsideBlock, outsideTitle, submitOutside, typeOutside, when } from './outside.ts';
import type { OutsideGame } from '../../app/outside.ts';

type Phase = 'pick' | 'loading' | 'analysing' | 'done' | 'error';

interface State {
  phase: Phase;
  /** Ván đang xem; null khi đang ở danh sách ván. */
  gameId: number | null;
  /** Ván lấy theo tên từ chess.com, Lichess (mã ở OutsideGame). */
  outsideId: string | null;
  pgn: string;
  /** Bên của người chơi. null là hai người cùng máy — soi lỗi cả hai bên. */
  playerSide: Side | null;
  /** Đang xem lỗi của bên nào; null là cả hai. */
  view: Side | null;
  /** "Với Máy cấp 5", "Với Nam", "Hai người một máy". */
  title: string;
  /** "Bạn thắng · chiếu hết". */
  result: string;
  /** Tên đối thủ trên thanh người chơi. null là cứ ghi Trắng/Đen. */
  opponent: string | null;
  review: ReviewResult | null;
  /** Nước đang xem, 0 là thế cờ đầu. */
  ply: number;
  orientation: Side;
  progress: { done: number; total: number };
  error: string | null;
  games: GameRow[];
  /** Tên hai bên ghi sẵn (ván được chia sẻ): dùng thay cho tên người đang xem. */
  names: { w: string; b: string } | null;
  /** Elo cạnh tên từng bên, lúc ván diễn ra (bên nào không có thì để trống). */
  ratings: Partial<Record<Side, number | string>>;
  /** Đang xem ván người khác chia sẻ qua link. */
  shared: boolean;
  /** Lưu ý khi đọc ván dán vào (chỉ đọc được một phần, có nước phải đoán). */
  note: string;
  /** Những nước máy đoán mà chưa chắc. */
  unsure: ImportedGame['unsure'];
}

const state: State = {
  phase: 'pick',
  gameId: null,
  outsideId: null,
  pgn: '',
  playerSide: 'w',
  view: 'w',
  title: '',
  result: '',
  opponent: null,
  review: null,
  ply: 0,
  orientation: 'w',
  progress: { done: 0, total: 0 },
  error: null,
  games: [],
  names: null,
  ratings: {},
  shared: false,
  note: '',
  unsure: [],
};

let cancelRequested = false;

const sideName = (s: Side) => (s === 'w' ? 'Trắng' : 'Đen');

/** Kết quả ván nhìn từ phía người chơi: "Bạn thắng · chiếu hết". */
function resultFor(o: Outcome, me: Side | null): string {
  const [ai, vìSao] = outcomeText(o).split(' · ');
  if (!me) return outcomeText(o);
  const kq = o.winner === 'draw' ? 'Hòa' : o.winner === me ? 'Bạn thắng' : 'Bạn thua';
  return o.winner === 'draw' ? `${kq}${vìSao ? ` · ${vìSao}` : ''}` : `${kq} · ${vìSao ?? ai}`;
}

/* ---------------- Vào màn ---------------- */

export function review(): string {
  switch (state.phase) {
    case 'loading':
      return shell(notice('Đang mở ván…', 'info', 'clock'));
    case 'analysing':
      return shell(progressBlock());
    case 'error':
      return shell(
        notice(state.error ?? 'Có lỗi', 'danger', 'engine') +
          `<div class="setup-go">${button({ label: 'Thử lại', icon: 'review' })}</div>`,
      );
    case 'done':
      return state.review ? resultScreen(state.review) : shell(notice('Chưa có kết quả', 'info', 'review'));
    default:
      return pickScreen();
  }
}

function shell(body: string): string {
  return `<div class="screen screen-narrow">
    <div class="screen-head"><h1>${esc(state.title || 'Chấm ván')}</h1><span class="head-meta">${state.result}</span></div>
    ${body}
  </div>`;
}

/** Lưu ý khi đọc ván dán vào, kèm những nước còn phải đoán. */
function readNote(): string {
  if (!state.note) return '';
  const nước = state.unsure.slice(0, 4).map((u) => `<span class="nowrap">${u.no} ${figurine(u.san, u.side)}</span>`);
  return `<p class="notice notice-info"><span>${esc(state.note)}${
    nước.length ? ` Chưa chắc: ${nước.join(', ')}${state.unsure.length > 4 ? '…' : '.'}` : ''
  }</span></p>`;
}

function progressBlock(): string {
  const { done, total } = state.progress;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return `<div class="analysing">
    <p class="prose">Đang chấm ván này…</p>
    ${readNote()}
    <div class="progress"><span style="width:${pct}%"></span></div>
    <p class="head-meta"><span class="mono">${done}/${total}</span> thế cờ · ${pct}%</p>
    <div class="setup-go">${button({ label: 'Dừng', kind: 'danger', icon: 'close' })}</div>
  </div>`;
}

/* ---------------- Danh sách ván ---------------- */

function pickScreen(): string {
  const row = (g: GameRow) => {
    const win = g.winner === 'draw' ? 'd' : g.winner === g.playerSide ? 'w' : 'l';
    const text = g.winner === 'draw' ? 'Hòa' : win === 'w' ? 'Thắng' : 'Thua';
    const who = g.mode === 'bot' ? `Máy cấp ${g.level ?? '?'}` : 'Hai người';
    return `<button class="log-row" data-game="${g.id}">
      ${sideGlyph(g.playerSide)}
      <span class="log-name">${who}</span>
      <span class="log-result result-${win}">${text} · ${END_TEXT[g.reason as EndReason] ?? g.reason}</span>
      ${g.accuracy != null ? `<span class="log-acc mono" title="Độ chính xác">${gameAccuracy(g.accuracy).toFixed(1)}</span>` : '<span class="log-acc"></span>'}
      <span class="log-when">${g.moveCount} nước · ${when(g.createdAt)}</span>
    </button>`;
  };

  return `<div class="screen screen-narrow">
    <div class="screen-head">
      <h1>Chấm ván</h1>
    </div>
    ${rule(outsideTitle())}
    ${outsideBlock((g) => {
      const r = đãChấm.get(g.id);
      return r ? gameAccuracy(r.accuracy[g.side]).toFixed(1) : '';
    })}
    ${pasteForm()}
    ${rule('Ván trên Lật Cờ', state.games.length ? `<span class="head-meta">${state.games.length} ván</span>` : '')}
    ${
      !auth.user
        ? notice('Đăng nhập để lưu ván và xem lại bất cứ lúc nào.', 'locked', 'user')
        : state.games.length
          ? sheet(`<div class="log">${state.games.map(row).join('')}</div>`)
          : notice('Chưa có ván nào. Chơi xong là tự lưu.', 'info', 'play')
    }
  </div>`;
}

/* ---------------- Ván lấy theo tên (khối ở outside.ts) ---------------- */

/** Ván đã chấm trong lần mở trang này: bấm lại là có ngay, và danh sách ghi được độ chính xác. */
const đãChấm = new Map<string, ReviewResult>();

function openOutside(g: OutsideGame, rerender: () => void): void {
  let pgn = g.pgn;
  let nước: Pick<ImportedGame, 'note' | 'unsure'> = { note: '', unsure: [] };
  try {
    const đọc = readGame(g.pgn);
    pgn = đọc.pgn;
    nước = đọc;
  } catch (err) {
    Object.assign(state, { phase: 'error', pgn, title: '', result: '', error: (err as Error).message });
    rerender();
    return;
  }
  Object.assign(state, {
    gameId: null,
    outsideId: g.id,
    pgn,
    playerSide: null,
    view: g.side,
    orientation: g.side,
    opponent: null,
    names: g.names,
    ratings: g.ratings,
    shared: false,
    note: nước.note,
    unsure: nước.unsure,
    title: `${g.names.w} – ${g.names.b}`,
    result: g.reason ? outcomeText({ winner: g.winner, reason: g.reason }) : g.winner === 'draw' ? 'Hòa' : `${sideName(g.winner)} thắng`,
  });
  const có = đãChấm.get(g.id);
  if (!có) {
    void runReview(rerender);
    return;
  }
  Object.assign(state, { review: có, ply: firstPly(có, g.side), phase: 'done' });
  rerender();
}

/* ---------------- Dán ván từ chess.com, Lichess ---------------- */

let dán = { pgn: '', error: '' };

const ôDán = () => document.querySelector<HTMLTextAreaElement>('[data-pgn-form] [name=pgn]');

function pasteForm(): string {
  // Danh sách ván tải xong sẽ vẽ lại màn: giữ chữ đang gõ dở trong ô
  const ô = ôDán();
  if (ô) dán.pgn = ô.value;
  return `${rule('Dán ván')}
    <form class="class-form pgn-form" data-pgn-form>
      <label class="pgn-text">PGN hoặc danh sách nước; máy tự lọc rồi chấm luôn
        <textarea class="field mono" name="pgn" rows="4" spellcheck="false" autocomplete="off"${dán.error ? ' aria-invalid="true"' : ''} placeholder="1. e4 e5 2. Nf3 Nc6 …">${esc(dán.pgn)}</textarea>
      </label>
      <button class="btn btn-secondary" type="submit"><span>Chấm ván</span></button>
    </form>
    ${dán.error ? `<div role="alert">${notice(dán.error, 'danger')}</div>` : ''}
    <p class="muted">Lấy PGN: mở ván trên chess.com, bấm Share (Chia sẻ). Máy bạn tự chấm, miễn phí, ván không được lưu lại.</p>`;
}

/** Tên bên được xem lần gần nhất: lần sau dán ván có tên đó thì mở sẵn đúng bên. Chỉ nằm trên máy này. */
const BÊN = 'cham-van-xem-ten';

function rememberView(): void {
  // Ván lấy theo tên thì luôn mở đúng bên của tên đó, không cần nhớ
  if (!state.names || state.shared || state.outsideId || !state.view) return;
  try {
    localStorage.setItem(BÊN, state.names[state.view]);
  } catch {
    /* chế độ riêng tư: không nhớ được */
  }
}

function rememberedView(names: { w: string; b: string }): Side | null {
  let tên: string | null = null;
  try {
    tên = localStorage.getItem(BÊN);
  } catch {
    /* như trên */
  }
  if (!tên || tên === 'Trắng' || tên === 'Đen') return null;
  return names.w === tên ? 'w' : names.b === tên ? 'b' : null;
}

/** Dán nguyên một ván: thay hẳn chữ cũ trong ô, không để hai ván dính vào nhau. Dán một mẩu thì để trình duyệt chèn. */
export function handleReviewPaste(e: ClipboardEvent, rerender: () => void): void {
  if (!(e.target as HTMLElement).matches?.('[data-pgn-form] [name=pgn]')) return;
  const chữ = e.clipboardData?.getData('text/plain') ?? '';
  if (chữ.trim().length < 12) return;
  try {
    readGame(chữ);
  } catch {
    return;
  }
  e.preventDefault();
  dán.pgn = chữ;
  startPasted(rerender);
}

/** Chữ trong ô vừa dài ra một mạch là vừa dán (bàn phím điện thoại dán không phải lúc nào cũng có sự kiện paste). */
export function handleReviewInput(e: Event, rerender: () => void): void {
  const ô = e.target as HTMLTextAreaElement;
  if (ô.matches('[data-out-form] [name=ten]')) typeOutside(e.target as HTMLInputElement);
  if (!ô.matches('[data-pgn-form] [name=pgn]')) return;
  const dàiHơn = ô.value.length - dán.pgn.length;
  dán.pgn = ô.value;
  const vừaDán = /^insertFrom(Paste|Drop)/.test((e as InputEvent).inputType ?? '');
  if (dàiHơn >= 12 || (vừaDán && ô.value.length >= 12)) startPasted(rerender);
}

export function handleReviewSubmit(f: HTMLFormElement, rerender: () => void): void {
  if (f.matches('[data-out-form]')) {
    submitOutside(f, rerender);
    return;
  }
  dán.pgn = String(new FormData(f).get('pgn') ?? '');
  startPasted(rerender);
}

function startPasted(rerender: () => void): void {
  dán.error = '';
  try {
    const g = readGame(dán.pgn);
    // Ô chỉ còn nước đi, để thấy máy đã đọc ra gì
    dán.pgn = g.pgn.replace(/^\s*\[.*\]\s*$/gm, '').trim();
    const view = rememberedView(g.names);
    Object.assign(state, {
      gameId: null,
      outsideId: null,
      pgn: g.pgn,
      playerSide: null,
      view,
      orientation: view ?? 'w',
      opponent: null,
      names: g.names,
      ratings: g.ratings,
      shared: false,
      note: g.note,
      unsure: g.unsure,
      title: g.names.w === 'Trắng' && g.names.b === 'Đen' ? `Ván dán vào · ${Math.ceil(g.plies / 2)} nước` : `${g.names.w} – ${g.names.b}`,
      result: !g.winner
        ? ''
        : g.reason
          ? outcomeText({ winner: g.winner, reason: g.reason })
          : g.winner === 'draw'
            ? 'Hòa'
            : `${sideName(g.winner)} thắng`,
    });
    void runReview(rerender);
  } catch (err) {
    dán.error = (err as Error).message;
    const ô = ôDán();
    if (ô) ô.value = dán.pgn;
    rerender();
  }
}

/* ---------------- Xem lại một ván ---------------- */

function resultScreen(r: ReviewResult): string {
  const ply = state.ply;
  const move = ply > 0 ? r.moves[ply - 1] : null;
  const fen = move ? move.fenAfter : (r.moves[0]?.fenBefore ?? new Game().fen);
  const mat = material(fen);
  const or = state.orientation;
  const me = state.playerSide;
  const topSide: Side = or === 'w' ? 'b' : 'w';
  const opp: Side = me === 'b' ? 'w' : 'b';

  const tên = (side: Side) =>
    state.names
      ? state.names[side]
      : me && side === me && auth.user
        ? auth.user.name
        : me && side !== me && state.opponent
          ? state.opponent
          : sideName(side);

  const strip = (side: Side) =>
    playerStrip({
      name: tên(side),
      bot: !state.names && Boolean(me && side !== me && state.opponent?.startsWith('Máy')),
      side,
      you: !state.shared && side === me,
      rating: state.ratings[side],
      took: side === 'w' ? mat.whiteTook : mat.blackTook,
      diff: side === 'w' ? mat.diff : -mat.diff,
    });

  return `<div class="screen">
    <div class="screen-head play-head">
      <h1>${esc(state.title)}</h1>
      <span class="head-meta">${state.result || esc(state.title)}</span>
      ${toolbar([
        ...(state.shared ? [] : [iconButton('f-history', 'Chấm ván khác')]),
        iconButton('flip', 'Lật bàn cờ'),
      ])}
    </div>

    <div class="game">
      <div class="game-board">
        ${strip(topSide)}
        <div class="board-row">
          ${boardSvg({
            fen,
            orientation: or,
            lastMove: move ? [move.uci.slice(0, 2) as Square, move.uci.slice(2, 4) as Square] : undefined,
            ...boardMarks(r, ply),
            label: move ? `Thế cờ sau nước ${Math.ceil(ply / 2)}.${move.san}` : 'Thế cờ đầu ván',
          })}
        </div>
        ${strip(or)}
      </div>

      <div class="game-side">
        ${
          // Ván người khác chia sẻ: mời tự chơi, ở ngay đầu cột phải
          state.shared
            ? `<div class="share-banner"><p><b>Ván cờ trên Lật Cờ</b> · chấm ván miễn phí</p>
               <a class="btn btn-primary" href="/#/choi">Tự chơi một ván</a></div>`
            : ''
        }
        ${sheet(
          state.result ? `<p class="rv-result only-narrow">${state.result}</p>` : '',
          readNote(),
          reviewPanel(r, {
            me,
            view: state.view,
            opponent: tên(opp),
            ply,
            meName: state.shared && me ? tên(me) : undefined,
            noDrill: state.shared,
          }),
          // Điện thoại không có thanh công cụ phía trên: đây là đường quay lại duy nhất
          state.shared ? '' : `<button class="btn btn-secondary rv-again" type="button"><span>Chấm ván khác</span></button>`,
          r.opening ? `<p class="opening-line"><span class="mono">${esc(r.opening.eco)}</span> <span title="${esc(r.opening.name)}">${esc(openingNameVi(r.opening.name))}</span></p>` : '',
          moveList(
            r.moves.map((m) => ({ san: m.san, cls: m.cls })),
            ply,
          ),
          `<div class="move-bar">
            ${iconButton('first', 'Về đầu ván', { disabled: ply === 0 })}
            ${iconButton('prev', 'Lùi một nước', { disabled: ply === 0 })}
            ${iconButton('next', 'Tiến một nước', { disabled: ply >= r.moves.length })}
            ${iconButton('last', 'Tới nước mới nhất', { disabled: ply >= r.moves.length })}
          </div>`,
        )}
      </div>
    </div>
  </div>`;
}

/** Mở ra ở khoảnh khắc đầu tiên đáng xem (không có thì ở thế cờ cuối). */
function firstPly(r: ReviewResult, me: Side | null): number {
  return momentsOf(r, me)[0]?.ply ?? r.moves.length;
}

/* ---------------- Chấm ván chưa chấm ---------------- */

async function runReview(rerender: () => void): Promise<void> {
  state.phase = 'analysing';
  state.progress = { done: 0, total: 0 };
  state.error = null;
  cancelRequested = false;
  rerender();

  try {
    await loadOpenings();
    const result = await reviewGame(state.pgn, cachedAnalyser, {
      multipv: REVIEW_PV,
      onProgress: (done, total) => {
        state.progress = { done, total };
        if (done % 4 === 0 || done === total) rerender();
      },
      cancelled: () => cancelRequested,
    });
    state.review = result;
    state.ply = firstPly(result, state.view);
    state.phase = 'done';
    if (state.outsideId) đãChấm.set(state.outsideId, result);
    if (state.gameId) await saveReview(state.gameId, result);
    rerender();
  } catch (err) {
    if (err instanceof ReviewCancelled) {
      state.phase = 'pick';
    } else {
      state.phase = 'error';
      state.error = `Không chấm được ván: ${(err as Error).message}`;
    }
    rerender();
  }
}

function backToPick(): void {
  state.phase = 'pick';
  state.review = null;
  state.gameId = null;
  state.outsideId = null;
  state.title = '';
  state.result = '';
  state.note = '';
  state.unsure = [];
  dán.pgn = '';
  if (location.hash !== '#/xem-lai') location.hash = '#/xem-lai';
}

/** Từ bảng chấm về danh sách: đứng ở ván vừa chấm (bảng chấm dài, giữ chỗ cuộn cũ là rơi xuống cuối trang). */
function toPick(rerender: () => void): void {
  const vừaChấm = state.outsideId;
  backToPick();
  rerender();
  window.scrollTo(0, 0);
  if (vừaChấm) document.querySelector(`[data-out-game="${CSS.escape(vừaChấm)}"]`)?.scrollIntoView({ block: 'nearest' });
}

/**
 * Địa chỉ không chỉ đích danh ván nào mà đang mở bảng chấm: từ màn khác sang, hoặc bấm quay lại
 * từ một ván đã lưu, thì về màn chọn ván, không kẹt ở bảng chấm cũ.
 */
export function enterReview(fresh: boolean): void {
  if (routeQuery().get('game') || (state.phase !== 'done' && state.phase !== 'error')) return;
  if (fresh || state.gameId) backToPick();
}

/** Vào màn: tới thẳng một ván qua địa chỉ (#/xem-lai?game=N), hoặc nạp danh sách. */
export function mountReview(rerender: () => void): void {
  const muốn = Number(routeQuery().get('game'));
  if (muốn && state.gameId !== muốn && state.phase !== 'loading' && state.phase !== 'analysing') {
    // #/xem-lai?game=N&ply=M: mở thẳng tới nước M (Huấn luyện viên "xem ví dụ")
    openGame(muốn, rerender, Number(routeQuery().get('ply')) || undefined);
    return;
  }
  if (state.phase !== 'pick') return;
  mountOutside(rerender);
  if (auth.user && !state.games.length) {
    void recentGames().then((games) => {
      if (!games.length) return;
      state.games = games;
      keepTyping(rerender);
    });
  }
}

/** Mở một ván đã lưu theo id. */
export function openGame(id: number, rerender: () => void, ply?: number): void {
  state.phase = 'loading';
  state.names = null;
  state.ratings = {};
  state.shared = false;
  state.note = '';
  state.unsure = [];
  state.outsideId = null;
  state.gameId = id;
  state.title = '';
  state.result = '';
  rerender();
  void fetchGame(id).then((data) => {
    if (!data) {
      state.phase = 'error';
      state.error = 'Không mở được ván này';
      rerender();
      return;
    }
    const g = data.game;
    state.pgn = g.pgn;
    // Ván hai người thì không có "bên của mình": soi lỗi cả hai bên
    state.playerSide = g.mode === 'human' ? null : g.playerSide;
    state.view = state.playerSide;
    state.orientation = g.playerSide;
    state.opponent =
      g.mode === 'bot' ? `Máy cấp ${g.level ?? '?'}` : g.mode === 'online' ? (g.opponentName ?? null) : null;
    // Elo lúc vào ván: mình theo Elo trước ván, đối thủ theo Elo lưu kèm ván (máy: theo cấp)
    if (g.mode !== 'human') {
      const đối: Side = g.playerSide === 'w' ? 'b' : 'w';
      const r: Partial<Record<Side, number | string>> = {};
      if (g.ratingBefore != null) r[g.playerSide] = g.ratingBefore;
      if (g.mode === 'bot' && g.level) r[đối] = levelRating(g.level);
      else if (g.opponentRating != null) r[đối] = g.opponentRating;
      state.ratings = r;
    }
    state.title =
      g.mode === 'human' ? 'Hai người một máy' : `Với ${state.opponent ?? 'người chơi khác'}`;
    state.result = resultFor({ winner: g.winner, reason: g.reason as EndReason }, state.playerSide);
    if (data.review) {
      // Đã chấm rồi thì mở ra ngay, không chấm lại
      state.review = data.review && upgradeReview(data.review);
      state.ply = ply && ply <= data.review.moves.length ? ply : firstPly(data.review, state.view);
      state.phase = 'done';
      void loadOpenings().then(rerender);
      rerender();
    } else {
      void runReview(rerender);
    }
  });
}

export function handleReviewClick(target: HTMLElement, rerender: () => void): boolean {
  // Bấm lại tab "Chấm ván" khi đang xem một ván: địa chỉ không đổi nên trình duyệt không báo gì
  if (target.closest('a[href="#/xem-lai"]')) {
    if (state.phase === 'done' || state.phase === 'error') toPick(rerender);
    else rerender();
    return true;
  }

  const v = target.closest<HTMLElement>('[data-review-view]');
  if (v && state.review) {
    state.view = (v.dataset.reviewView || null) as Side | null;
    if (state.view) state.orientation = state.view;
    state.ply = firstPly(state.review, state.view);
    rememberView();
    rerender();
    focusReviewView();
    return true;
  }

  const ngoài = clickOutside(target, rerender);
  if (ngoài) {
    if (ngoài !== true) openOutside(ngoài, rerender);
    return true;
  }

  const pick = target.closest<HTMLElement>('[data-game]');
  if (pick) {
    location.hash = `#/xem-lai?game=${pick.dataset.game}`;
    return true;
  }

  const rp = target.closest<HTMLElement>('[data-report-ply], .move[data-ply]');
  if (rp && state.review) {
    state.ply = Number(rp.dataset.reportPly ?? rp.dataset.ply);
    rerender();
    return true;
  }

  const btn = target.closest<HTMLButtonElement>('button');
  if (!btn) return false;
  const label = btn.getAttribute('title') ?? btn.textContent?.trim() ?? '';
  const n = state.review?.moves.length ?? 0;

  const actions: Record<string, () => void> = {
    Dừng: () => {
      cancelRequested = true;
    },
    'Thử lại': () => void runReview(rerender),
    'Lật bàn cờ': () => {
      state.orientation = state.orientation === 'w' ? 'b' : 'w';
    },
    'Về đầu ván': () => {
      state.ply = 0;
    },
    'Lùi một nước': () => {
      state.ply = Math.max(0, state.ply - 1);
    },
    'Tiến một nước': () => {
      state.ply = Math.min(n, state.ply + 1);
    },
    'Tới nước mới nhất': () => {
      state.ply = n;
    },
  };

  if (label === 'Chấm ván khác') {
    toPick(rerender);
    return true;
  }
  const run = actions[label];
  if (!run) return false;
  run();
  rerender();
  return true;
}

/** Mở một ván ĐÃ chấm xong (ván được chia sẻ qua link). */
export function openReviewResult(o: {
  pgn: string;
  playerSide: Side | null;
  label: string;
  opponent: string | null;
  gameId: number | null;
  result: ReviewResult;
  ply?: number;
  names?: { w: string; b: string } | null;
  shared?: boolean;
}): void {
  state.names = o.names ?? null;
  state.ratings = {};
  state.shared = o.shared ?? false;
  state.phase = 'done';
  state.outsideId = null;
  state.gameId = o.gameId;
  state.pgn = o.pgn;
  state.playerSide = o.playerSide;
  state.view = o.playerSide;
  state.note = '';
  state.unsure = [];
  state.orientation = o.playerSide ?? 'w';
  const [title, ...rest] = o.label.split(' · ');
  state.title = title;
  state.result = rest.join(' · ');
  state.opponent = o.opponent;
  state.review = upgradeReview(o.result);
  state.ply = o.ply ?? firstPly(o.result, o.playerSide);
}
