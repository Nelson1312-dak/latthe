// Chơi với người qua mạng.
//
// Ba cảnh trên cùng một màn: chưa chơi (chọn thể thức, tìm trận hoặc mời bạn),
// đang chờ ghép, và đang đánh. Server là trọng tài — màn này chỉ gửi ý định
// lên rồi vẽ lại cái server trả về.
//
// Engine và Huấn luyện viên không có mặt ở đây, và server cũng từ chối nếu ai
// đó gọi thẳng API trong lúc đang có ván.

import { copyText } from '../../app/copy.ts';
import { BoardView, PIECE_SLIDE_MS } from '../../board/BoardView.ts';
import { boardSvg, endBadgesFor } from '../../board/Board.ts';
import { boardMarks, createReporter, endClickable, endDialog, endSummary, pgnFromSans, reviewPanel, reviewProgress } from '../report.ts';
import { preAnalyse } from '../../analysis/precompute.ts';
import { invalidateCoach } from '../../app/coach.ts';
import { saveReview } from '../../app/reviews.ts';
import { ownsSquare, premoveDests } from '../../../shared/premove.ts';
import { Game, outcomeText, type Side } from '../../../shared/chess.ts';
import { material, type Square } from '../../../shared/fen.ts';
import { CONTROLS, DEFAULT_CONTROL } from '../../../shared/protocol.ts';
import {
  button,
  clock,
  dialog,
  iconButton,
  moveList,
  notice,
  pieceGlyph,
  playerStrip,
  rule,
  sheet,
  sideGlyph,
  stats,
  toolbar,
} from '../components/index.ts';
import { auth } from '../../app/session.ts';
import { icon } from '../icons.ts';
import { esc, levelRow } from '../components/index.ts';
import { setPlayMode } from '../../app/playmode.ts';
import { ping } from '../../app/ping.ts';
import { copyShareLink, createShareLink, downloadShareImage, shareStateFor, type ShareMeta } from '../../app/share.ts';
import { recentGames, type GameRow } from '../../app/games.ts';
import { playSound } from '../../app/sound.ts';
import {
  acceptDraw,
  challengeBot,
  clockNow,
  loadLadder,
  type LadderStep,
  connect,
  createInvite,
  declineDraw,
  joinByCode,
  joinQueue,
  leaveQueue,
  live,
  loadStatus,
  offerDraw,
  resign,
  sendMove,
} from '../../app/live.ts';

const PROMOTION_PIECES = [
  ['q', 'Hậu'],
  ['r', 'Xe'],
  ['b', 'Tượng'],
  ['n', 'Mã'],
] as const;

let control = DEFAULT_CONTROL;
let inviteCode: string | null = null;
let pendingPromotion: { from: Square; to: Square } | null = null;
let confirmResign = false;
let view: BoardView | null = null;
/** Ván cục bộ chỉ để biết nước nào đi được; sự thật vẫn ở server. */
let board: Game | null = null;
let shownPly = -1;
let shownFen = '';
let recent: GameRow[] = [];
/** Lúc hỏi server danh sách ván gần nhất lần cuối. */
let recentAt = 0;
let started = false;
/** Nước đi trước, chờ đối thủ đi xong là gửi luôn. */
let premove: [Square, Square] | null = null;
let premoveTimer: number | null = null;
/** Vừa bấm Tìm trận, đang chờ server nhận vào hàng chờ. */
let đangVàoHàng = false;
/** Bậc thang AI (sáu bot, đánh dấu bot đã thắng). */
let bậcThang: LadderStep[] = [];
let hỏiBậcThangLúc = 0;

/**
 * Rời khỏi màn Đấu.
 *
 * Ván đã xong thì bỏ đi, để lần sau quay lại là thấy sảnh chứ không phải cái
 * bàn cờ cũ. Ván đang chơi thì giữ nguyên — đi xem chỗ khác rồi quay lại vẫn
 * phải thấy ván của mình.
 */
/** Bỏ nước đi trước đang chờ. */
function dropPremove(): void {
  premove = null;
  if (premoveTimer !== null) clearTimeout(premoveTimer);
  premoveTimer = null;
}

/**
 * Đi một nước ngay trên màn hình, không chờ server.
 *
 * Không có bước này thì thả quân xong, quân bật về ô cũ một nhịp rồi mới nhảy
 * sang ô mới khi server trả lời — trông như bị từ chối. Server vẫn là trọng
 * tài: gói tin tiếp theo của server đè lên, và nếu server từ chối thì nạp lại.
 */
function applyLocal(from: Square, to: Square, promotion?: string): boolean {
  const s = live.state;
  if (!s || s.over || s.turn !== s.youAre) return false;
  const g = new Game(s.fen);
  const m = g.move(from, to, promotion);
  if (!m) return false;
  const tôi = s.youAre;
  // Đồng hồ của mình dừng đúng chỗ đang chạy, của đối thủ bắt đầu chạy từ giờ
  const tôiCòn = clockNow(s, tôi);
  live.state = {
    ...s,
    fen: g.fen,
    history: [...s.history, m.san],
    turn: tôi === 'w' ? 'b' : 'w',
    lastMove: [from, to],
    drawOfferFrom: null,
    white: tôi === 'w' ? { ...s.white, clockMs: tôiCòn } : s.white,
    black: tôi === 'b' ? { ...s.black, clockMs: tôiCòn } : s.black,
    at: Date.now(),
  };
  return true;
}

function playMove(from: Square, to: Square, promotion: string | undefined, rerender: () => void): boolean {
  if (!applyLocal(from, to, promotion)) return false;
  void sendMove(from, to, promotion).then((r) => {
    // Server từ chối (hết giờ đúng lúc đó chẳng hạn): nạp lại sự thật từ server
    if (!r) void loadStatus().then(rerender);
  });
  return true;
}

/** Cập nhật đồng hồ tại chỗ, không dựng lại cả trang mỗi giây. */
function tickClocks(): void {
  const s = live.state;
  if (!s) return;
  for (const side of ['w', 'b'] as const) {
    const el = document.querySelector<HTMLElement>(`[data-clock="${side}"]`);
    if (!el) continue;
    const ms = clockNow(s, side);
    const st = s.over ? 'idle' : s.turn === side ? (ms < 30_000 ? 'low' : 'running') : 'idle';
    el.outerHTML = clock(ms, st, side);
  }
  const hạn = document.querySelector<HTMLElement>('[data-reconnect]');
  if (hạn && s.reconnectBy) {
    hạn.innerHTML = notice(`Đối thủ mất kết nối · còn ${giây(s.reconnectBy - Date.now())} giây để vào lại`, 'danger', 'clock');
  }
}

export function leaveOnline(): void {
  if (live.state?.over) {
    live.state = null;
    recentAt = 0;
  }
  pendingPromotion = null;
  confirmResign = false;
  shownPly = -1;
  shownFen = '';
  if (!live.state || live.state.over) dropPremove();
}

export function resetOnline(): void {
  recentAt = 0;
  inviteCode = null;
  pendingPromotion = null;
  confirmResign = false;
  shownPly = -1;
  shownFen = '';
}

/* ---------------- Vẽ ---------------- */

const sideName = (s: Side) => (s === 'w' ? 'Trắng' : 'Đen');
const giây = (ms: number) => Math.max(0, Math.ceil(ms / 1000));

export function online(): string {
  if (!auth.user) return chưaĐăngNhập();
  if (live.state) return vánCờ();
  if (live.queue) return đangChờ();
  return sảnh();
}

function khung(body: string, meta: string, tools = ''): string {
  return `<div class="screen screen-narrow">
    <div class="screen-head">
      <h1>Chơi với người</h1>
      <span class="head-meta">${meta}</span>
      ${tools}
    </div>
    ${live.error ? notice(live.error, 'danger') : ''}
    ${body}
  </div>`;
}

function chưaĐăngNhập(): string {
  return khung(
    sheet(
      notice('Đăng nhập để đấu với người.', 'locked', 'user'),
      `<div class="row-actions">${button({ label: 'Tới trang đăng nhập', kind: 'primary', icon: 'user' })}</div>`,
    ),
    'ghép trận theo trình độ',
  );
}

/* ---------------- Cảnh 1: sảnh ---------------- */

function sảnh(): string {
  const r = auth.user?.gameRating ?? 1000;
  const chọn = Object.keys(CONTROLS)
    .map(
      (k) =>
        `<button class="chip${k === control ? ' is-on' : ''}" data-control="${k}" aria-pressed="${k === control}">${k}</button>`,
    )
    .join('');

  const vánCũ = recent.filter((g) => g.mode === 'online');

  return khung(
    `${sheet(
      `<div class="pick-row">
        <span class="pick-label">Thể thức</span>
        <div class="chips">${chọn}</div>
      </div>`,
      `<div class="row-actions">
        ${button({ label: 'Tìm trận', kind: 'primary', icon: 'play' })}
        ${button({ label: 'Mời người quen', icon: 'friends' })}
      </div>`,
      !live.connected ? notice('Chưa nối được tới server. Ván online cần server đang chạy.', 'danger') : '',
    )}

    ${
      inviteCode
        ? sheet(
            `<p class="muted">Gửi mã này cho bạn, họ nhập ở Chơi → Với người.</p>
             <div class="invite"><code class="mono">${inviteCode}</code>${button({ label: 'Sao chép', icon: 'copy' })}</div>`,
          )
        : ''
    }

    ${rule('Có mã mời?')}
    ${sheet(
      `<div class="invite">
        <input class="code-input mono" id="join-code" maxlength="8" placeholder="VD: K7M2QP" aria-label="Mã mời" />
        ${button({ label: 'Vào ván', icon: 'play' })}
      </div>`,
    )}

    ${rule('Trình độ của bạn')}
    ${sheet(
      stats([
        ['Elo ván đấu', String(r)],
        ['Đã chơi', `${auth.user?.gameCount ?? 0} ván`],
      ]),
    )}

    ${rule('5 ván online gần nhất')}
    ${
      vánCũ.length
        ? sheet(`<div class="log">${vánCũ.slice(0, 5).map(dòngVán).join('')}</div>`)
        : sheet(`<p class="muted">Chưa có ván nào.</p>`)
    }`,
    `Elo ${r} · ${CONTROLS[control]?.label ?? control}`,
  );
}

function dòngVán(g: GameRow): string {
  const thắng = g.winner === 'draw' ? 'd' : g.winner === g.playerSide ? 'w' : 'l';
  const chữ = thắng === 'd' ? 'Hòa' : thắng === 'w' ? 'Thắng' : 'Thua';
  const đổi = g.ratingAfter !== null && g.ratingBefore !== null ? g.ratingAfter - g.ratingBefore : null;
  return `<a class="log-row" href="#/xem-lai?game=${g.id}">
    ${sideGlyph(g.playerSide)}
    <span class="log-name">${esc(g.opponentName ?? 'Đối thủ')}</span>
    <span class="log-result result-${thắng}">${chữ}</span>
    ${đổi === null ? '' : `<span class="log-delta mono">${đổi > 0 ? `+${đổi}` : đổi}</span>`}
    <span class="log-when">${khiNào(g.createdAt)}</span>
  </a>`;
}

function khiNào(iso: string): string {
  const phút = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (phút < 60) return `${Math.max(1, phút)} phút trước`;
  const giờ = Math.round(phút / 60);
  if (giờ < 24) return `${giờ} giờ trước`;
  return `${Math.round(giờ / 24)} ngày trước`;
}

/* ---------------- Cảnh 2: đang chờ ghép ---------------- */

function đangChờ(): string {
  const q = live.queue!;
  const chờ = giây(q.waitedMs);
  const mộtMình = q.waiting <= 1;

  return khung(
    sheet(
      `<div class="searching">
        <span class="searching-dot" aria-hidden="true"></span>
        <b>Đang tìm trận ${CONTROLS[q.control]?.label ?? q.control}</b>
        <span class="mono">${chờ}s</span>
      </div>`,
      stats([
        ['Đang chờ cùng thể thức', `${q.waiting} người`],
        ['Chấp nhận lệch Elo', `±${q.band}`],
      ]),
      mộtMình
        ? notice(
            'Chỉ có bạn đang chờ. Sau 5 giây, AI cùng trình độ sẽ vào.',
            'info',
            'clock',
          )
        : `<p class="muted">Chờ càng lâu, khoảng Elo càng nới.</p>`,
      `<div class="row-actions">
        ${button({ label: 'Hủy tìm', kind: 'danger' })}
        ${button({ label: 'Chơi với máy', icon: 'play' })}
      </div>`,
    ),
    `đã chờ ${chờ} giây`,
  );
}

/* ---------------- Cảnh 3: đang đánh ---------------- */

/**
 * Hộp thoại hết ván đã đóng (hoặc người chơi đã rời ván) cho ván nào. Nhớ qua lần
 * tải lại trang: server còn giữ phòng đã xong 2 phút và gửi lại kết quả khi luồng
 * nối lại, không nhớ thì hộp thoại cứ bật lại cho một ván đã rời.
 */
let endClosedFor: string | null = (() => {
  try {
    return sessionStorage.getItem('end-closed');
  } catch {
    return null;
  }
})();
let endShownFor: string | null = null;
let endShownAt = 0;

/** Đánh dấu đã xong với hộp thoại hết ván của ván này. */
function closeEnd(id: string): void {
  endClosedFor = id;
  try {
    sessionStorage.setItem('end-closed', id);
  } catch {
    /* chế độ riêng tư: chỉ nhớ trong phiên */
  }
}

/** Ván online xong lúc đang chơi ở bàn cờ nổi: kết quả đã xem ở đó, về trang chính không bật lại. */
export function markOnlineEndSeen(): void {
  if (live.state?.over) closeEnd(live.state.id);
}

/** Hộp thoại hết ván online: kết quả, Elo đổi bao nhiêu, vài con số, việc làm tiếp. */
function endModal(): string {
  const s = live.state!;
  const o = s.over!;
  const tôi = s.youAre;
  const đổi = tôi === 'w' ? o.whiteChange : o.blackChange;
  const mới = tôi === 'w' ? o.whiteRating : o.blackRating;
  const họ = tôi === 'w' ? s.black : s.white;
  const sum = endSummary(reporter.current, pgnFromSans(s.history), tôi);
  if (endShownFor !== s.id) {
    endShownFor = s.id;
    endShownAt = performance.now();
  }
  const lýDo = outcomeText({ winner: o.winner, reason: o.reason }).split(' · ')[1];
  return endDialog({
    title: o.winner === 'draw' ? 'Hòa' : o.winner === tôi ? 'Bạn thắng' : 'Bạn thua',
    tone: o.winner === 'draw' ? 'draw' : o.winner === tôi ? 'win' : 'loss',
    why: `${lýDo} · ${esc(họ.name)}${họ.bot ? ' (AI)' : ''}`,
    body:
      `<p class="end-elo">Elo <b class="mono">${mới}</b> <span class="${đổi > 0 ? 'is-up' : đổi < 0 ? 'is-down' : ''}">${đổi > 0 ? `+${đổi}` : đổi}</span></p>` +
      sum.html,
    actions:
      `<button class="btn btn-primary btn-full" data-end-review="${sum.ply}">Xem lại ván</button>` +
      `<div class="end-row">${button({ label: 'Tìm trận mới' })}${
        họ.bot ? `<button class="btn btn-secondary" data-end-rematch="${họ.bot.id}">Đấu lại</button>` : button({ label: 'Về sảnh' })
      }</div>`,
    shownMs: performance.now() - endShownAt,
  });
}

/** Thanh điều khiển ván ở đáy màn điện thoại lúc đang đánh online (Đề nghị hòa, Đầu hàng). */
export function onlineBar(): string {
  const s = live.state;
  if (!auth.user || !s || s.over) return '';
  const họMời = s.drawOfferFrom !== null && s.drawOfferFrom !== s.youAre;
  return `<nav class="nav game-bar" aria-label="Điều khiển ván">
    ${họMời ? '<p class="gb-hint" role="status">Đối thủ đề nghị hòa.</p>' : ''}
    <div class="gb-acts">
      ${
        họMời
          ? `<button class="gb-act">${icon('f-check', 22)}<span>Đồng ý hòa</span></button>` +
            `<button class="gb-act">${icon('f-close', 22)}<span>Từ chối</span></button>`
          : `<button class="gb-act"${s.drawOfferFrom ? ' disabled' : ''}>${icon('f-draw', 22)}<span>Đề nghị hòa</span></button>`
      }
      <button class="gb-act">${icon('f-flag', 22)}<span>Đầu hàng</span></button>
    </div>
  </nav>`;
}

function vánCờ(): string {
  const s = live.state!;
  const tôi = s.youAre;
  const họ: Side = tôi === 'w' ? 'b' : 'w';
  const mat = material(s.fen);
  const xong = s.over !== null;
  const đếnLượtTôi = !xong && s.turn === tôi;

  const strip = (side: Side) => {
    const p = side === 'w' ? s.white : s.black;
    const ms = clockNow(s, side);
    return playerStrip({
      name: p.name,
      side,
      you: side === tôi,
      rating: p.rating,
      clockMs: ms,
      clockId: side,
      clockState: xong ? 'idle' : s.turn === side ? (ms < 30_000 ? 'low' : 'running') : 'idle',
      status: p.connected ? (xong ? undefined : s.turn === side ? 'đang nghĩ' : undefined) : 'mất kết nối',
      ai: Boolean(p.bot),
      took: side === 'w' ? mat.whiteTook : mat.blackTook,
      diff: side === 'w' ? mat.diff : -mat.diff,
    });
  };

  const đợiVàoLại =
    s.reconnectBy && !xong
      ? `<div data-reconnect>${notice(`Đối thủ mất kết nối · còn ${giây(s.reconnectBy - Date.now())} giây để vào lại`, 'danger', 'clock')}</div>`
      : '';

  const hòaĐangChờ =
    !xong && s.drawOfferFrom
      ? s.drawOfferFrom === tôi
        ? notice('Đã gửi đề nghị hòa, đang chờ đối thủ trả lời.', 'info', 'draw')
        : `<div class="draw-offer">${notice('Đối thủ đề nghị hòa.', 'info', 'draw')}
           <div class="row-actions">${button({ label: 'Đồng ý hòa', kind: 'primary' })}${button({ label: 'Từ chối' })}</div></div>`
      : '';

  // Đối thủ là AI: báo thật rõ ngay đầu cột phải, suốt ván — không giả làm người
  const đối = tôi === 'w' ? s.black : s.white;
  const aiBáo = đối.bot
    ? `<div class="ai-alert" role="status">
        <p class="ai-alert-head">${icon('engine', 18)}<b>Bạn đang đấu với AI</b></p>
        <p>${esc(đối.name)} · Elo ${đối.rating} — ${đối.bot.blurb}</p>
        <p class="ai-alert-note">Không có ai chờ nên AI vào thay. Vẫn tính Elo.</p>
      </div>`
    : '';
  const lờiThoại = live.chat.length
    ? `<div class="bot-chat" aria-live="polite">${live.chat
        .slice(-3)
        .map((c) => `<p class="bot-line"><b>${c.name}</b><span>${c.text.replace(/[<>&]/g, '')}</span></p>`)
        .join('')}</div>`
    : '';

  return `<div class="screen">
    <div class="screen-head">
      <h1>Chơi với người</h1>
      <span class="head-meta">${s.control.label} · ${esc(s.white.name)}${s.white.bot ? ' (AI)' : ''} – ${esc(s.black.name)}${s.black.bot ? ' (AI)' : ''}</span>
      ${
        xong
          ? '' // Hai nút đã nằm trong ô kết quả, không bày lại ở đây
          : toolbar(
              [
                iconButton('float', 'Bàn cờ nổi').replace('class="btn btn-icon"', 'class="btn btn-icon only-mouse"'),
                iconButton('flip', 'Lật bàn cờ', { disabled: true }),
              ],
              [
                button({ label: 'Đề nghị hòa', icon: 'draw', disabled: Boolean(s.drawOfferFrom) }),
                button({ label: 'Đầu hàng', kind: 'danger', icon: 'resign' }),
              ],
            )
      }
    </div>

    <div class="game">
      <div class="game-board">
        ${strip(họ)}
        <div class="board-row"><div id="board" class="board-host"></div></div>
        ${strip(tôi)}
      </div>

      <div class="game-side">
        ${sheet(
          live.error ? notice(live.error, 'danger') : '',
          live.connected ? '' : notice('Mất kết nối tới server, đang thử nối lại…', 'danger'),
          aiBáo,
          lờiThoại,
          đợiVàoLại,
          hòaĐangChờ,
          xong ? (endClosedFor === s.id ? kếtQuả() : kếtQuảChấm()) : '',
          moveList(
            s.history.map((san, i) => ({ san, cls: đãChấm()?.moves[i]?.cls })),
            xong ? plyĐangXem() : s.history.length,
          ),
          xong
            ? `<div class="move-bar">
                ${iconButton('first', 'Về đầu ván', { disabled: plyĐangXem() === 0 })}
                ${iconButton('prev', 'Lùi một nước', { disabled: plyĐangXem() === 0 })}
                ${iconButton('next', 'Tiến một nước', { disabled: plyĐangXem() >= s.history.length })}
                ${iconButton('last', 'Tới nước mới nhất', { disabled: plyĐangXem() >= s.history.length })}
              </div>`
            : '',
          xong
            ? ''
            : `<div class="locked-block">
                ${notice('Bảng chấm ván hiện ra ngay khi ván kết thúc.', 'locked', 'engine')}
              </div>`,
        )}
      </div>
    </div>

    ${
      pendingPromotion && đếnLượtTôi
        ? dialog(
            'Phong cấp thành quân gì?',
            `<div class="promo-row">${PROMOTION_PIECES.map(
              ([code, name]) =>
                `<button class="promo" data-promote="${code}" title="${name}">` +
                `${pieceGlyph(((tôi === 'w' ? 'w' : 'b') + code) as never, 'promo-piece')}<span>${name}</span></button>`,
            ).join('')}</div>`,
            button({ label: 'Hủy', kind: 'text' }),
          )
        : ''
    }
    ${
      confirmResign
        ? dialog(
            'Đầu hàng ván này?',
            '<p class="muted">Đối thủ được tính thắng và Elo của bạn sẽ giảm.</p>',
            `${button({ label: 'Đầu hàng', kind: 'danger' })}${button({ label: 'Đánh tiếp', kind: 'text' })}`,
          )
        : ''
    }
    ${xong && endClosedFor !== s.id ? endModal() : ''}
  </div>`;
}

/** Bảng chấm ván online, hiện ngay khi hết ván (xem src/ui/report.ts). */
const reporter = createReporter();

/** Tên đối thủ của mình trong ván đang xem. */
function đốiThủ(): string {
  const s = live.state!;
  return (s.youAre === 'w' ? s.black : s.white).name;
}

/**
 * Hết ván thì tua lại được ngay trên bàn cờ vừa đánh: nước đang xem (null là
 * thế cờ cuối). Ván mới bắt đầu thì về null.
 */
let xemPly: number | null = null;

function plyĐangXem(): number {
  const s = live.state;
  return xemPly ?? s?.history.length ?? 0;
}

/** Kết quả chấm của ván vừa xong (nếu đã chấm xong). */
function đãChấm() {
  const s = live.state;
  return s?.over ? reporter.resultFor(pgnFromSans(s.history)) : null;
}

/** Mọi thế cờ của ván online, để chấm ngầm trong lúc đánh. */
function fensOf(history: readonly string[]): string[] {
  try {
    const g = Game.fromPgn(pgnFromSans(history));
    return [new Game().fen, ...g.history.map((m) => m.fen)];
  } catch {
    return [];
  }
}

/** Thông tin ván online để chia sẻ. Đối thủ là AI thì ghi rõ "(AI)". */
function shareMetaOnline(): ShareMeta | null {
  const s = live.state;
  if (!s?.over) return null;
  const tên = (p: { name: string; bot?: unknown }) => (p.bot ? `${p.name} (AI)` : p.name);
  return {
    white: tên(s.white),
    black: tên(s.black),
    result: s.over.winner === 'draw' ? '½-½' : s.over.winner === 'w' ? '1-0' : '0-1',
    label: outcomeText({ winner: s.over.winner, reason: s.over.reason }),
    side: s.youAre,
  };
}

/** Bảng chấm ván riêng (lúc hộp thoại hết ván còn mở: kết quả đã ở trong hộp thoại). */
function kếtQuảChấm(): string {
  const s = live.state!;
  const cur = reporter.current;
  if (!cur || cur.pgn !== pgnFromSans(s.history)) return '';
  if (cur.phase !== 'done' || !cur.result) return reviewProgress(cur);
  return reviewPanel(cur.result, { me: s.youAre, opponent: đốiThủ(), ply: plyĐangXem(), share: shareStateFor(cur.pgn), coach: true });
}

function kếtQuả(): string {
  const s = live.state!;
  const o = s.over!;
  const tôi = s.youAre;
  const đổi = tôi === 'w' ? o.whiteChange : o.blackChange;
  const mới = tôi === 'w' ? o.whiteRating : o.blackRating;
  const ai = o.winner === 'draw' ? 'Hòa' : o.winner === tôi ? 'Bạn thắng' : 'Bạn thua';

  return `<div class="online-result">
    <b class="result-head">${ai}</b>
    <span class="muted">${outcomeText({ winner: o.winner, reason: o.reason })}</span>
    ${stats([['Elo mới', `${mới} (${đổi > 0 ? `+${đổi}` : đổi})`]])}
    <div class="row-actions">
      ${button({ label: 'Tìm trận mới', kind: 'primary', icon: 'play' })}
      ${button({ label: 'Về sảnh', kind: 'text' })}
    </div>
  </div>
  ${(() => {
    const cur = reporter.current;
    if (!cur || cur.pgn !== pgnFromSans(s.history)) return '';
    if (cur.phase !== 'done' || !cur.result) return reviewProgress(cur);
    return reviewPanel(cur.result, { me: tôi, opponent: đốiThủ(), ply: plyĐangXem(), share: shareStateFor(cur.pgn), coach: true });
  })()}`;
}

/* ---------------- Gắn vào DOM ---------------- */

export function mountOnline(rerender: () => void): void {
  if (!auth.user) return;
  // Bậc thang AI: hỏi lại khi quay về sảnh (thắng một bot là đổi)
  if (!live.state && Date.now() - hỏiBậcThangLúc > 15_000) {
    hỏiBậcThangLúc = Date.now();
    void loadLadder().then((l) => {
      bậcThang = l;
      rerender();
    });
  }
  if (!started) {
    started = true;
    connect(rerender, tickClocks);
    void loadStatus().then(rerender);
  }
  // Chỉ hỏi lại khi đang ở sảnh, và cách lần trước một lúc. Hỏi một lần rồi
  // thôi thì đánh xong một ván quay về sẽ thấy sổ ván cũ mèm.
  if (!live.state && !live.queue && Date.now() - recentAt > 10_000) {
    recentAt = Date.now();
    void recentGames().then((g) => {
      recent = g;
      rerender();
    });
  }

  const s = live.state;
  const host = document.querySelector<HTMLElement>('#board');
  if (!s || !host) {
    view = null;
    board = null;
    return;
  }

  // Hết ván: chấm luôn, ngay tại chỗ. start() tự bỏ qua nếu ván này đã/đang chấm.
  if (s.over) {
    const gameId = s.over.gameId;
    reporter.start(pgnFromSans(s.history), rerender, (r) => {
      // Lưu kết quả cùng ván (sinh thẻ ôn tập từ nước sai), lần sau mở ra là có ngay
      if (gameId) void saveReview(gameId, r).then(() => invalidateCoach());
    });
  } else xemPly = null;

  // Ván cục bộ chỉ dùng để tô ô đi được. Dựng lại mỗi khi thế cờ đổi.
  if (shownFen !== s.fen) board = new Game(s.fen);
  const tôiĐi = !s.over && s.turn === s.youAre;

  view = new BoardView(host, {
    id: 'online',
    legalFrom: (from) => (tôiĐi && board ? board.legalFrom(from) : { quiet: [], captures: [] }),
    canPick: (sq) => {
      if (!tôiĐi || !board) return false;
      const l = board.legalFrom(sq);
      return l.quiet.length + l.captures.length > 0;
    },
    onMove: (from, to) => {
      if (!tôiĐi || !board) return false;
      if (board.needsPromotion(from, to)) {
        pendingPromotion = { from, to };
        rerender();
        return true;
      }
      if (!playMove(from, to, undefined, rerender)) return false;
      rerender();
      return true;
    },
    premove: {
      active: () => Boolean(live.state && !live.state.over && live.state.turn !== live.state.youAre),
      canPick: (sq) => Boolean(live.state && ownsSquare(live.state.fen, sq, live.state.youAre)),
      dests: (from) => (live.state ? premoveDests(live.state.fen, from) : []),
      set: (from, to) => {
        premove = [from, to];
      },
      clear: dropPremove,
    },
  });

  // Tới lượt mình mà có nước đi trước: đợi nước của đối thủ trượt xong rồi đi.
  // Tốn của mình chừng ấy thời gian trên đồng hồ (chess.com tính 0,1 giây), đổi
  // lại hai quân không trượt chồng lên nhau.
  if (s.over) dropPremove();
  else if (s.turn === s.youAre && premove && premoveTimer === null) {
    premoveTimer = window.setTimeout(() => {
      premoveTimer = null;
      const pm = premove;
      premove = null;
      // Lúc chọn chưa biết đối thủ đi gì; giờ mới hỏi luật thật, sai thì bỏ
      if (pm) playMove(pm[0], pm[1], undefined, rerender);
      rerender();
    }, PIECE_SLIDE_MS);
  }

  // Trượt quân khi vừa có thêm đúng một nước
  const thêmMộtNước = s.history.length === shownPly + 1 && s.lastMove;
  if (s.history.length !== shownPly) {
    // Chấm ngầm từng thế cờ (kết quả chỉ hiện khi ván xong)
    preAnalyse(fensOf(s.history));
    const cuối = s.history[s.history.length - 1];
    if (cuối && shownPly >= 0) playSound(cuối.includes('x') ? 'capture' : 'move');
    if (s.over && shownPly >= 0) playSound('end');
  }
  shownPly = s.history.length;
  shownFen = s.fen;

  // Hết ván và đang tua lại một nước cũ: thế cờ lúc đó, nhãn xếp loại, mũi tên nước nên đi
  const r = đãChấm();
  if (s.over && r && xemPly !== null && xemPly !== s.history.length) {
    const m = xemPly > 0 ? r.moves[xemPly - 1] : null;
    view.render({
      fen: m ? m.fenAfter : (r.moves[0]?.fenBefore ?? new Game().fen),
      orientation: s.youAre,
      lastMove: m ? [m.uci.slice(0, 2) as Square, m.uci.slice(2, 4) as Square] : undefined,
      ...boardMarks(r, xemPly),
      label: m ? `Thế cờ sau nước ${Math.ceil(xemPly / 2)}.${m.san}` : 'Thế cờ đầu ván',
    });
    return;
  }

  view.render(
    {
      fen: s.fen,
      orientation: s.youAre,
      lastMove: s.lastMove ?? undefined,
      check: s.over ? undefined : (board?.checkedKing ?? undefined),
      premove: premove ?? undefined,
      // Hết ván: vương miện cho bên thắng, dấu # / lá cờ / đồng hồ cho bên thua
      endBadges: s.over ? endBadgesFor(s.fen, s.over) : undefined,
      ...(s.over ? boardMarks(r, s.history.length) : {}),
      label: `Bàn cờ, lượt ${sideName(s.turn)}`,
    },
    thêmMộtNước ? s.lastMove! : undefined,
  );
}

/* ---------------- Bấm nút ---------------- */

export function handleOnlineClick(target: HTMLElement, rerender: () => void): boolean {
  // Hộp thoại hết ván
  const sx = live.state;
  if (sx?.over) {
    if (target.closest('.end-backdrop') && !endClickable(performance.now() - endShownAt)) return true;
    if (target.closest('[data-end-close]') || target.classList.contains('end-backdrop')) {
      closeEnd(sx.id);
      rerender();
      return true;
    }
    const xemLại = target.closest<HTMLElement>('[data-end-review]');
    if (xemLại) {
      closeEnd(sx.id);
      const p = Number(xemLại.dataset.endReview);
      if (p > 0) xemPly = p;
      rerender();
      return true;
    }
    // Đấu lại với đúng con AI vừa rồi, cùng nhịp thời gian
    const lại = target.closest<HTMLElement>('[data-end-rematch]');
    if (lại) {
      if (đangVàoHàng) return true;
      đangVàoHàng = true;
      const nhịp = sx.control.label;
      closeEnd(sx.id);
      live.state = null;
      resetOnline();
      rerender();
      void challengeBot(lại.dataset.endRematch!, nhịp).then(async () => {
        await loadStatus();
        đangVàoHàng = false;
        rerender();
      });
      return true;
    }
  }
  // Chia sẻ ván
  if (target.closest('[data-share-create], [data-share-image]')) {
    const s = live.state;
    const pgn = s ? pgnFromSans(s.history) : '';
    const r = reporter.resultFor(pgn);
    const meta = shareMetaOnline();
    if (r && meta) {
      if (target.closest('[data-share-create]')) void createShareLink(pgn, r, meta, rerender);
      else void downloadShareImage(r, meta);
    }
    return true;
  }
  if (target.closest('[data-share-copy]')) {
    void copyShareLink(rerender);
    return true;
  }

  // Thử thách AI: đấu ngay với bot vừa chọn
  const botBtn = target.closest<HTMLElement>('[data-bot]');
  if (botBtn) {
    if (đangVàoHàng) return true;
    đangVàoHàng = true;
    live.error = null;
    rerender();
    void challengeBot(botBtn.dataset.bot!, control).then(async () => {
      await loadStatus();
      đangVàoHàng = false;
      hỏiBậcThangLúc = 0; // ván xong thì bậc thang có thể đã đổi
      rerender();
    });
    return true;
  }

  // Hết ván: tua lại ngay trên bàn cờ (ô nhịp ván, khoảnh khắc, sổ nước, nút tua)
  const s0 = live.state;
  if (s0?.over) {
    const n = s0.history.length;
    const rp = target.closest<HTMLElement>('[data-report-ply], .move[data-ply]');
    if (rp) {
      xemPly = Number(rp.dataset.reportPly ?? rp.dataset.ply);
      rerender();
      return true;
    }
    const t = target.closest<HTMLButtonElement>('button')?.getAttribute('title');
    const tới: Record<string, number> = {
      'Về đầu ván': 0,
      'Lùi một nước': Math.max(0, plyĐangXem() - 1),
      'Tiến một nước': Math.min(n, plyĐangXem() + 1),
      'Tới nước mới nhất': n,
    };
    if (t && t in tới) {
      xemPly = tới[t];
      rerender();
      return true;
    }
  }

  if (target.closest('[data-invite]')) {
    void createInvite(control).then((r) => {
      if (r) inviteCode = r.code;
      rerender();
    });
    return true;
  }

  const chip = target.closest<HTMLElement>('[data-control]');
  if (chip) {
    control = chip.dataset.control!;
    inviteCode = null;
    rerender();
    return true;
  }

  const promo = target.closest<HTMLElement>('[data-promote]');
  if (promo && pendingPromotion) {
    const { from, to } = pendingPromotion;
    pendingPromotion = null;
    playMove(from, to, promo.dataset.promote, rerender);
    rerender();
    return true;
  }

  const btn = target.closest<HTMLButtonElement>('button');
  if (!btn) return false;
  const nhãn = (btn.dataset.label ?? btn.textContent ?? '').trim();

  const việc: Record<string, () => void> = {
    'Tìm trận': () => {
      if (đangVàoHàng) return;
      ping('online_queue');
      đangVàoHàng = true;
      live.error = null;
      void joinQueue(control).then(async () => {
        // Hỏi ngay tình trạng (không đợi luồng sự kiện): đã vào hàng chờ thì hiện
        // màn chờ; server bảo đang dở một ván thì mở luôn ván đó
        await loadStatus();
        đangVàoHàng = false;
        rerender();
      });
    },
    'Tìm trận mới': () => {
      if (live.state?.over) closeEnd(live.state.id);
      live.state = null;
      resetOnline();
      void joinQueue(control);
    },
    'Hủy tìm': () => void leaveQueue(),
    'Chơi với máy': () => {
      void leaveQueue();
      setPlayMode('machine');
      location.hash = '#/choi';
    },
    // Ván xong: về sảnh online của tab Chơi (bàn cờ trống, chọn thời gian lại)
    'Về sảnh': () => {
      if (live.state?.over) closeEnd(live.state.id);
      live.state = null;
      resetOnline();
    },
    'Mời người quen': () =>
      void createInvite(control).then((r) => {
        if (r) inviteCode = r.code;
        rerender();
      }),
    'Sao chép': () => {
      if (inviteCode) void copyText(inviteCode);
    },
    'Vào ván': () => {
      const ô = document.querySelector<HTMLInputElement>('#join-code');
      if (ô?.value.trim()) void joinByCode(ô.value.trim());
    },
    'Đề nghị hòa': () => void offerDraw(),
    'Đồng ý hòa': () => void acceptDraw(),
    'Từ chối': () => void declineDraw(),
    'Đầu hàng': () => {
      if (confirmResign) {
        confirmResign = false;
        void resign();
      } else {
        confirmResign = true;
      }
    },
    'Đánh tiếp': () => {
      confirmResign = false;
    },
    Hủy: () => {
      pendingPromotion = null;
    },
    'Tới trang đăng nhập': () => {
      location.hash = '#/tai-khoan';
    },
  };

  const chạy = việc[nhãn];
  if (!chạy) return false;
  chạy();
  rerender();
  return true;
}

/* ---------------- Trong tab Chơi (chế độ "Với người") ---------------- */

/** Tên gọi nhịp ván, hiện dưới con số thời gian (phút + giây cộng mỗi nước). */
const TC_NAME: Record<string, string> = { '3+2': 'Chớp', '5+0': 'Nhanh', '10+0': 'Vừa', '15+10': 'Thong thả' };

/** Đang có ván online (đang đánh, hoặc vừa xong mà chưa rời) — tab Chơi hiện ván đó. */
export function hasLiveGame(): boolean {
  return Boolean(auth.user && live.state);
}

/**
 * Cột phải của tab Chơi khi chọn "Với người", lúc chưa vào ván: sảnh gọn
 * (thời gian, tìm trận, mã mời) hoặc đang chờ ghép. Bàn cờ bên trái vẫn là
 * bàn cờ của tab Chơi, nên chuyển qua lại hai chế độ không bị nhảy trang.
 */
/** Bấm một bậc trong Bậc thang AI (Hồ sơ): sang tab Chơi, chế độ Với người, đấu ngay bậc đó. */
export function challengeFromProfile(botId: string, rerender: () => void): void {
  if (đangVàoHàng) return;
  đangVàoHàng = true;
  live.error = null;
  setPlayMode('online');
  location.hash = '#/choi';
  void challengeBot(botId, control).then(async () => {
    await loadStatus();
    đangVàoHàng = false;
    rerender();
  });
}

/** Việc chính của sảnh online lúc này, cho hàng chơi nhanh dưới bàn cờ (điện thoại). */
export function onlineQuick(): { label: string; sum: string } | null {
  if (!auth.user) return null;
  if (live.queue) {
    return { label: 'Hủy tìm', sum: `Đang tìm trận ${CONTROLS[live.queue.control]?.label ?? live.queue.control}…` };
  }
  return {
    label: 'Tìm trận',
    sum: `${CONTROLS[control]?.label ?? control}${TC_NAME[control] ? ` · ${TC_NAME[control]}` : ''} · Elo ${auth.user.gameRating}`,
  };
}

export function onlinePanel(modeTabs: string): string {
  if (!auth.user) {
    return `<div class="setup">
      ${modeTabs}
      <div class="bot-card">
        <span class="bot-face">${icon('friends', 30)}</span>
        <span class="bot-text"><b>Đấu với người</b><span>Cùng trình độ, có Elo</span></span>
      </div>
      <p class="prose">Đăng nhập để ghép trận.</p>
      <div class="google-btn google-slot"></div>
      <p id="login-error" class="notice notice-danger" hidden></p>
    </div>`;
  }

  if (live.queue) {
    const q = live.queue;
    const mộtMình = q.waiting <= 1;
    return `<div class="setup">
      ${modeTabs}
      <div class="searching">
        <span class="searching-dot" aria-hidden="true"></span>
        <b>Đang tìm trận ${CONTROLS[q.control]?.label ?? q.control}</b>
        <span class="mono">${giây(q.waitedMs)}s</span>
      </div>
      ${stats([
        ['Đang chờ', `${q.waiting} người`],
        ['Lệch Elo', `±${q.band}`],
      ])}
      ${notice(
        mộtMình
          ? 'Chưa có ai chờ. Sau 5 giây, AI cùng trình độ sẽ vào.'
          : 'Sau 5 giây không ghép được người, AI sẽ vào thay.',
        'info',
        'engine',
      )}
      ${button({ label: 'Hủy tìm', kind: 'danger', full: true })}
    </div>`;
  }

  const r = auth.user.gameRating;
  const chọn = Object.keys(CONTROLS)
    .map(
      (k) =>
        `<button class="lv tc${k === control ? ' is-active' : ''}" data-control="${k}" aria-pressed="${k === control}">` +
        `<b>${k}</b><span>${TC_NAME[k] ?? ''}</span></button>`,
    )
    .join('');
  return `<div class="setup">
    ${modeTabs}
    ${levelRow([
      ['Elo online', String(r)],
      ['Ván online', String(auth.user.gameCount)],
    ])}
    <div class="setup-block">
      <p class="setup-label">Thời gian mỗi bên</p>
      <div class="tc-row" role="group" aria-label="Thời gian">${chọn}</div>
    </div>
    ${
      đangVàoHàng
        ? button({ label: 'Đang vào hàng chờ…', kind: 'primary', full: true, loading: true, disabled: true })
        : button({ label: 'Tìm trận', kind: 'primary', icon: 'play', full: true })
    }
    ${live.error ? notice(live.error, 'danger') : ''}
    ${
      inviteCode
        ? `<div class="invite-box">
             <p class="setup-label">Gửi mã này cho bạn của bạn</p>
             <div class="invite"><code class="mono">${inviteCode}</code>${button({ label: 'Sao chép', icon: 'copy' })}</div>
           </div>`
        : `<button class="link-btn" data-invite>Mời người quen bằng mã</button>`
    }
    ${
      bậcThang.length
        ? `<div class="setup-block">
            <p class="setup-label">Thử thách AI <span class="setup-label-note">· đã hạ ${bậcThang.filter((b) => b.beaten).length}/${bậcThang.length}</span></p>
            <div class="ladder">${bậcThang
              .map(
                (b) =>
                  `<button class="ladder-step${b.beaten ? ' is-beaten' : ''}" data-bot="${b.id}" title="${b.blurb}">` +
                  `<b>${b.name}</b><span class="mono">${b.elo}</span>${b.beaten ? icon('check', 14) : ''}</button>`,
              )
              .join('')}</div>
          </div>`
        : ''
    }
    <div class="setup-block">
      <p class="setup-label">Có mã mời?</p>
      <div class="invite">
        <input class="code-input mono" id="join-code" maxlength="8" placeholder="VD: K7M2QP" aria-label="Mã mời" />
        ${button({ label: 'Vào ván', icon: 'play' })}
      </div>
    </div>
    ${!live.connected ? notice('Đang nối tới server…', 'info', 'clock') : ''}
  </div>`;
}

/** Rời sảnh online (chuyển sang chế độ Với máy): bỏ hàng chờ nếu đang chờ. */
export function leaveOnlineMode(): void {
  if (live.queue) void leaveQueue();
  leaveOnline();
}

/* ---------------- Bàn cờ nổi: chế độ Với người (cửa sổ nhỏ, xem src/app/mini.ts) ---------------- */

/**
 * Bản thu nhỏ của chơi với người, cho cửa sổ nổi 320px: thanh trên là đối thủ +
 * đồng hồ của họ, thanh dưới là đồng hồ của mình + nút. Ván nằm trên server nên
 * cửa sổ nổi chỉ cần mở luồng kết nối của riêng nó (server cho một người nhiều
 * luồng), không phải chuyển ván qua lại với trang chính.
 *
 * Nút chỉ có icon thì kèm chữ ẩn (.sr): handleOnlineClick nhận nút theo chữ.
 */
export function miniOnline(covered: boolean): string {
  const nút = (name: Parameters<typeof icon>[0], nhãn: string, extra = '', disabled = false) =>
    `<button class="btn btn-icon mini-btn${extra}" title="${nhãn}" aria-label="${nhãn}"${disabled ? ' disabled' : ''}>` +
    `${icon(name, 17)}<span class="sr">${nhãn}</span></button>`;
  const chữ = (nhãn: string, chính = false) =>
    `<button class="btn ${chính ? 'btn-primary' : 'btn-secondary'} mini-go">${nhãn}</button>`;
  const tĩnh = (fen?: string) =>
    `<div class="board-row mini-board">${boardSvg({ fen: fen ?? new Game().fen, orientation: 'w', label: 'Bàn cờ' })}</div>`;
  const che = covered ? '<button class="mini-cover" data-mini-cover aria-label="Hiện bàn cờ"><span>Bấm để hiện bàn cờ</span></button>' : '';
  const mắt = covered
    ? `<button class="btn btn-icon mini-btn" title="Hiện bàn cờ (Esc)" aria-label="Hiện bàn cờ" data-mini-hide>${icon('show', 17)}</button>`
    : `<button class="btn btn-icon mini-btn" title="Che bàn cờ (Esc)" aria-label="Che bàn cờ" data-mini-hide>${icon('hide', 17)}</button>`;
  const thanh = (trái: string) => `<div class="mini-bar">${covered ? '' : trái}<span class="mini-gap"></span>${mắt}</div>`;

  // Đang che: cả cửa sổ chỉ còn một thanh ngang. Đang đánh thì có đồng hồ của mình
  // (data-clock: tự chạy mỗi giây) để không hết giờ trong lúc che.
  if (covered) {
    const s = live.state;
    let tt = '<span>Hiện bàn cờ</span>';
    if (s && !s.over) {
      const ms = clockNow(s, s.youAre);
      const mình = s.turn === s.youAre;
      tt =
        clock(ms, mình ? (ms < 30_000 ? 'low' : 'running') : 'idle', s.youAre) +
        `<span class="mini-dot${mình ? ' is-you' : ''}"></span><span>${mình ? 'tới lượt bạn' : 'đối thủ đang nghĩ'}</span>`;
    } else if (s?.over) tt = '<span>ván đã xong</span>';
    else if (live.queue) tt = '<span class="mini-dot"></span><span>đang tìm trận</span>';
    return `<div class="mini is-covered" data-mini-cover role="button" aria-label="Hiện bàn cờ">
      <div class="mini-tab">${icon('show', 16)}${tt}</div>
    </div>`;
  }

  if (!auth.user) {
    return `<div class="mini">${thanh('<span class="mini-title">Đấu với người</span>')}${tĩnh()}
      <div class="mini-bar"><span class="mini-title">Đăng nhập ở trang chính để đấu với người</span></div>${che}</div>`;
  }

  const s = live.state;
  if (!s) {
    // Sảnh: chọn thời gian, tìm trận — hoặc đang chờ ghép
    const keys = Object.keys(CONTROLS);
    const i = keys.indexOf(control);
    const q = live.queue;
    const dưới = q
      ? `<span class="mini-title">Đang tìm trận ${CONTROLS[q.control]?.label ?? q.control} · <span class="mono">${giây(q.waitedMs)}s</span></span>` +
        `<span class="mini-gap"></span>${chữ('Hủy tìm')}`
      : `<span class="mini-level">` +
        `<button class="btn btn-icon mini-btn" title="Nhanh hơn" aria-label="Nhanh hơn" data-control="${keys[Math.max(0, i - 1)]}"${i <= 0 ? ' disabled' : ''}>${icon('prev', 17)}</button>` +
        `<span class="mini-lv mono">${control}</span>` +
        `<button class="btn btn-icon mini-btn" title="Chậm hơn" aria-label="Chậm hơn" data-control="${keys[Math.min(keys.length - 1, i + 1)]}"${i >= keys.length - 1 ? ' disabled' : ''}>${icon('next', 17)}</button>` +
        `</span><span class="mini-gap"></span>${đangVàoHàng ? '<span class="mini-title">Đang vào hàng…</span>' : chữ('Tìm trận', true)}`;
    return `<div class="mini">${thanh(`<span class="mini-title">${q ? 'Đang chờ người chơi' : 'Đấu với người'}</span>`)}${tĩnh()}
      <div class="mini-bar">${dưới}</div>${che}</div>`;
  }

  const tôi = s.youAre;
  const họ: Side = tôi === 'w' ? 'b' : 'w';
  const xong = s.over !== null;
  const ng = (side: Side) => (side === 'w' ? s.white : s.black);
  const đồngHồ = (side: Side) => {
    const ms = clockNow(s, side);
    return clock(ms, xong ? 'idle' : s.turn === side ? (ms < 30_000 ? 'low' : 'running') : 'idle', side);
  };
  const tênHọ = ng(họ);
  const trên = xong
    ? `<span class="mini-title"><b>${s.over!.winner === 'draw' ? 'Hòa' : s.over!.winner === tôi ? 'Bạn thắng' : 'Bạn thua'}</b> · ${outcomeText({ winner: s.over!.winner, reason: s.over!.reason }).split(' · ')[1] ?? ''}</span>`
    : `<span class="mini-title"><b>${esc(tênHọ.name)}</b>${tênHọ.bot ? ' (AI)' : ''} <span class="mono">${tênHọ.rating}</span>${
        tênHọ.connected ? '' : ' · mất kết nối'
      }</span><span class="mini-gap"></span>${đồngHồ(họ)}`;

  let dưới: string;
  if (xong) {
    dưới =
      nút('prev', 'Lùi một nước', '', plyĐangXem() === 0) +
      nút('next', 'Tiến một nước', '', plyĐangXem() >= s.history.length) +
      `<span class="mini-gap"></span>${chữ('Về sảnh')}${chữ('Tìm trận mới', true)}`;
  } else if (confirmResign) {
    dưới = `<span class="mini-title">Đầu hàng ván này?</span><span class="mini-gap"></span>${chữ('Đánh tiếp')}${chữ('Đầu hàng', true)}`;
  } else if (s.drawOfferFrom && s.drawOfferFrom !== tôi) {
    dưới = `<span class="mini-title">Đối thủ mời hòa</span><span class="mini-gap"></span>${chữ('Từ chối')}${chữ('Đồng ý hòa', true)}`;
  } else {
    dưới =
      đồngHồ(tôi) +
      `<span class="mini-title">${s.turn === tôi ? ' tới lượt bạn' : ''}${s.drawOfferFrom === tôi ? ' · đã mời hòa' : ''}</span>` +
      `<span class="mini-gap"></span>` +
      nút('draw', 'Đề nghị hòa', '', Boolean(s.drawOfferFrom)) +
      nút('resign', 'Đầu hàng');
  }

  return `<div class="mini">
    ${thanh(trên)}
    <div class="board-row mini-board"><div id="board" class="board-host"></div></div>
    <div class="mini-bar">${dưới}</div>
    ${che}
    ${
      pendingPromotion && !xong && s.turn === tôi
        ? dialog(
            'Phong cấp thành quân gì?',
            `<div class="promo-row">${PROMOTION_PIECES.map(
              ([code, name]) =>
                `<button class="promo" data-promote="${code}" title="${name}">` +
                `${pieceGlyph(((tôi === 'w' ? 'w' : 'b') + code) as never, 'promo-piece')}<span>${name}</span></button>`,
            ).join('')}</div>`,
            button({ label: 'Hủy', kind: 'text' }),
          )
        : ''
    }
  </div>`;
}
