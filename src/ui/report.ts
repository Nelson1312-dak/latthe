// Xem lại ván: hết ván là có ngay, ngay trên bàn cờ vừa chơi — không sang màn khác.
// Dùng chung cho tab Chơi (với máy, hai người một máy), ván online, và ván đã lưu.
//
// Việc chấm là của Stockfish chạy trên máy người chơi (không phải AI), và phần lớn
// đã chấm ngầm trong lúc chơi (src/analysis/precompute.ts), nên thường không phải chờ.
//
// Bố cục cột phải sau ván, từ trên xuống:
// 1. Độ chính xác: của bạn (to) và của đối thủ (nhỏ).
// 2. Nhịp ván: mỗi ô một nước của bạn, tô theo xếp loại — thấy ngay ván đổ ở đâu.
// 3. Khoảnh khắc đáng xem (tối đa 5) và thẻ nước đang xem (nước nào cũng có): vì sao hay/dở,
//    thế cờ đổi ra sao, ba nước tốt nhất kèm lý do. Nút "Tiếp" nhảy tới khoảnh khắc sau; bàn cờ đi theo.
// Lời giải thích lấy từ engine và bộ nhận diện mô-típ, không gọi AI — AI chỉ làm
// Huấn luyện viên nhìn cả lịch sử ván (Hồ sơ).

import { reviewGame, ReviewCancelled, type ReviewResult, type ReviewedMove } from '../analysis/review.ts';
import { cachedAnalyser, REVIEW_PV } from '../analysis/precompute.ts';
import { loadOpenings } from '../analysis/openings.ts';
import { CLASS_LABEL } from '../board/Board.ts';
import { Game, type Side } from '../../shared/chess.ts';
import type { Square } from '../../shared/fen.ts';
import { gameAccuracy, scoreFor, THRESHOLD, winningChances, type MoveClass, type Score } from '../../shared/winrate.ts';
import { whyText } from '../../shared/advisor/templates.ts';
import { factsForMove } from '../app/advisor.ts';
import { swapRoles, thếCờ } from '../analysis/words.ts';
import { highlight, moveReason } from '../analysis/explain.ts';
import { drillItems } from '../analysis/drill.ts';
import { classBadge, esc, figurine, moveText, notice } from './components/index.ts';
import { icon } from './icons.ts';
import type { ShareState } from '../app/share.ts';

export interface Report {
  phase: 'running' | 'done' | 'error';
  done: number;
  total: number;
  /** Ván đã chấm (PGN). Ván đổi (đi lại, ván mới) thì bảng này hết dùng được. */
  pgn: string;
  result: ReviewResult | null;
  error?: string;
}

/** Một "người chấm" giữ đúng một bảng chấm; chấm ván mới là huỷ ván cũ. */
export interface Reporter {
  readonly current: Report | null;
  /** Kết quả chấm, nếu đã xong và đúng là của ván `pgn`. */
  resultFor(pgn: string): ReviewResult | null;
  start(pgn: string, rerender: () => void, onDone?: (r: ReviewResult) => void): void;
  drop(): void;
}

export function createReporter(): Reporter {
  let report: Report | null = null;
  let token = 0;
  return {
    get current() {
      return report;
    },
    resultFor(pgn) {
      return report?.phase === 'done' && report.result && report.pgn === pgn ? report.result : null;
    },
    drop() {
      token++;
      report = null;
    },
    start(pgn, rerender, onDone) {
      if (report && report.pgn === pgn) return; // đang chấm / đã chấm đúng ván này
      const my = ++token;
      let plies = 0;
      try {
        plies = Game.fromPgn(pgn).length;
      } catch {
        plies = 0;
      }
      if (plies < 2) {
        report = null;
        return;
      }
      report = { phase: 'running', done: 0, total: plies + 1, pgn, result: null };
      void (async () => {
        try {
          await loadOpenings();
          const result = await reviewGame(pgn, cachedAnalyser, {
            multipv: REVIEW_PV,
            onProgress: (done, total) => {
              if (my !== token || !report) return;
              report.done = done;
              report.total = total;
              if (done % 4 === 0) rerender();
            },
            cancelled: () => my !== token,
          });
          if (my !== token) return;
          report = { phase: 'done', done: plies + 1, total: plies + 1, pgn, result };
          onDone?.(result);
          rerender();
        } catch (err) {
          if (err instanceof ReviewCancelled || my !== token) return;
          report = { phase: 'error', done: 0, total: 0, pgn, result: null, error: (err as Error).message };
          rerender();
        }
      })();
    },
  };
}

export const BAD_MOVES: MoveClass[] = ['inaccuracy', 'mistake', 'blunder', 'miss'];
/** Mức nặng nhẹ, để chọn ra những khoảnh khắc đáng xem nhất. */
const SEVERITY: Record<MoveClass, number> = { miss: 4, blunder: 4, mistake: 3, inaccuracy: 2, good: 0, best: 0, book: 0 };
/** Tối đa ngần này khoảnh khắc: nhiều hơn là thành đọc lại cả ván. */
const MAX_MOMENTS = 5;

export const moveNo = (m: ReviewedMove) => `${Math.ceil(m.ply / 2)}.${m.side === 'b' ? '..' : ''}`;

/** Những nước đáng xem lại nhất của bạn (hai người một máy: của cả hai), theo thứ tự ván. */
export function momentsOf(r: ReviewResult, me: Side | null): ReviewedMove[] {
  return r.moves
    .filter((m) => (!me || m.side === me) && BAD_MOVES.includes(m.cls))
    .sort((a, b) => SEVERITY[b.cls] - SEVERITY[a.cls] || a.accuracy - b.accuracy)
    .slice(0, MAX_MOMENTS)
    .sort((a, b) => a.ply - b.ply);
}

/** Nước nên đi người xem vừa bấm để chỉ trên bàn cờ. */
let đangChỉ: { move: ReviewedMove; i: number } | null = null;
let nướcĐangXem: ReviewedMove | null = null;

export function pickBestMove(i: number): void {
  if (nướcĐangXem) đangChỉ = { move: nướcĐangXem, i };
}

/** Nước nên đi đang được mũi tên chỉ: nước vừa bấm; không thì nước tốt nhất, nhưng chỉ khi nước đã đi là nước hỏng. */
function shownBest(m: ReviewedMove): number {
  if (đangChỉ?.move === m) return đangChỉ.i;
  return BAD_MOVES.includes(m.cls) && m.best[0] && m.best[0].uci !== m.uci ? 0 : -1;
}

/** Nhãn xếp loại, ô được nhắc trong lời giải thích, và mũi tên nước nên đi, cho thế cờ sau nước `ply`. */
export function boardMarks(
  r: ReviewResult | null,
  ply: number,
): {
  badge?: { square: Square; cls: MoveClass };
  noted?: { squares: Square[]; cls: MoveClass };
  arrows?: { from: Square; to: Square; kind: 'coach' }[];
} {
  const m = r && ply > 0 ? r.moves[ply - 1] : null;
  if (!m) return {};
  const đích = m.uci.slice(2, 4) as Square;
  const best = m.best[shownBest(m)];
  const lỗi = BAD_MOVES.includes(m.cls) ? factsForMove(m, r!.moves[ply]?.best[0]).the[0] : undefined;
  // Ô của nước vừa đi đã có khung xếp loại; "bỏ lỡ" là chuyện của thế cờ trước, mũi tên đã chỉ
  const squares = !lỗi || lỗi.kind === 'missedCapture' ? [] : (lỗi.targets ?? (lỗi.square ? [lỗi.square] : [])).filter((x) => x !== đích);
  return {
    badge: { square: đích, cls: m.cls },
    noted: squares.length ? { squares: squares as Square[], cls: m.cls } : undefined,
    arrows: best ? [{ from: best.uci.slice(0, 2) as Square, to: best.uci.slice(2, 4) as Square, kind: 'coach' }] : undefined,
  };
}

/** Trong lúc chấm (thường chỉ vài giây vì đã chấm ngầm phần lớn). */
export function reviewProgress(report: Report | null): string {
  if (!report) return '';
  if (report.phase === 'error') {
    return notice(`Không chấm được ván: ${report.error ?? 'lỗi lạ'}`, 'danger', 'engine');
  }
  if (report.phase !== 'running') return '';
  const pct = report.total ? Math.round((report.done / report.total) * 100) : 0;
  return `<div class="rv rv-wait">
    <p class="rv-kicker">${icon('engine', 16)}<span>Đang chấm ván</span><b class="mono">${pct}%</b></p>
    <div class="progress"><span style="width:${pct}%"></span></div>
  </div>`;
}

export interface PanelView {
  /** Bên của người chơi; null là hai người một máy (chấm cả hai bên). */
  me: Side | null;
  /** Đang xem lỗi của bên nào; null là cả hai. Không ghi thì bảng tự nhớ theo từng ván (pickReviewView). */
  view?: Side | null;
  /** Tên đối thủ ("Máy cấp 3", tên người chơi online). */
  opponent: string;
  /** Nước đang xem trên bàn cờ (0 là thế cờ đầu). */
  ply: number;
  /** Tình trạng chia sẻ; undefined là không có nút chia sẻ (ván người khác). */
  share?: ShareState | null;
  /** Tên người chơi khi người xem không phải họ (ván được chia sẻ); thay cho chữ "bạn". */
  meName?: string;
  /** Không có nút luyện nước sai (ván của người khác, mở từ link chia sẻ). */
  noDrill?: boolean;
  /** Có dòng dẫn sang Huấn luyện viên (người đã đăng nhập, ván của chính mình). */
  coach?: boolean;
}

const hoa = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : x);

/** Lời cho nước không hỏng: nó làm được gì. Nhãn "Tốt nhất", "Khai cuộc chuẩn" đã ở ngay trên, không nhắc lại. */
function praise(m: ReviewedMove, prev?: ReviewedMove): string {
  const làm = moveReason(m.fenBefore, m.uci, prev);
  const duyNhất = m.cls === 'best' && m.best[1] && lossAgainstBest(m, m.best[1].score) >= THRESHOLD.mistake;
  const câu = [...(làm ? [`${hoa(làm)}.`] : []), ...(duyNhất ? ['Nước duy nhất: các nước khác đều kém hẳn.'] : [])];
  if (câu.length) return câu.join(' ');
  if (m.cls === 'book') return 'Nước quen thuộc trong sách khai cuộc.';
  return m.cls === 'best' ? 'Engine không tìm được nước nào hơn.' : 'Nước ổn, thế cờ gần như giữ nguyên.';
}

/** Đi nước có điểm này thay vì nước tốt nhất thì mất bao nhiêu cơ hội thắng (thang -1..1). */
const lossAgainstBest = (m: ReviewedMove, score: Score) =>
  (m.side === 'w' ? 1 : -1) * (winningChances(m.best[0].score) - winningChances(score));

/**
 * Các nước tốt nhất ở thế cờ trước nước này (tối đa 3): mỗi nước làm được gì. Bấm để xem trên bàn.
 * Không có nước đã đi (thẻ vừa nói về nó), nước kém hẳn nước đầu, hay nước đi vào chỗ bị chiếu hết.
 */
function bestMoves(m: ReviewedMove, prev?: ReviewedMove): string {
  if (!m.best.length) return '';
  const chỉ = shownBest(m);
  const bịHết = (score: Score) => (scoreFor(score, m.side).mate ?? 0) < 0;
  const đầu = thếCờ(m.best[0].score, m.side);
  const hàng = m.best.slice(0, 3).map((b, i) => {
    if (b.uci === m.uci) return '';
    if (i && (lossAgainstBest(m, b.score) >= THRESHOLD.mistake || (bịHết(b.score) && !bịHết(m.best[0].score)))) return '';
    const mate = scoreFor(b.score, m.side).mate ?? 0;
    const thế = thếCờ(b.score, m.side);
    const ghi = mate > 0 ? `chiếu hết sau ${mate} nước` : mate < 0 ? `bị chiếu hết sau ${-mate} nước` : i === 0 ? 'mạnh nhất' : thế !== đầu ? thế : '';
    return (
      `<button class="rv-opt${i === chỉ ? ' is-current' : ''}" data-best="${i}" aria-pressed="${i === chỉ}">` +
      `${figurine(b.san, m.side)}<span class="rv-opt-why">${esc(hoa(moveReason(m.fenBefore, b.uci, prev)))}</span>` +
      `<span class="rv-note">${ghi}</span></button>`
    );
  });
  if (!hàng.some(Boolean)) return '';
  const tên = BAD_MOVES.includes(m.cls) ? 'Nên đi' : 'Nước tốt khác';
  return `<div class="rv-best" role="group" aria-label="${tên}"><p class="rv-best-head">${tên}</p>${hàng.join('')}</div>`;
}

/**
 * Vì sao nước hỏng này hỏng, một câu, cho màn luyện lại (người luyện là "bạn"). Rỗng nếu không nhận
 * ra điều gì rõ ràng.
 */
export function whyBad(m: ReviewedMove, reply?: { uci: string; san: string }): string {
  const facts = factsForMove(m, reply);
  if (facts.the.length) return moveText(whyText(facts, { tip: false }));
  const đáp = reply && m.cls !== 'miss' ? moveReason(m.fenAfter, reply.uci, m) : '';
  return đáp ? moveText(`Đối thủ có thể đáp ${reply!.san}, ${đáp}.`) : '';
}

/** Thẻ nước đang xem: xếp loại, vì sao, đối thủ đáp gì, thế cờ đổi ra sao, và các nước nên đi. */
function focusCard(r: ReviewResult, ply: number, me: Side | null, meName?: string, view: Side | null = me): string {
  const m = ply > 0 ? (r.moves[ply - 1] ?? null) : null;
  nướcĐangXem = m;
  if (!m) return `<div class="rv-card"><p class="rv-why">Thế cờ đầu ván.</p></div>`;
  const prev = r.moves[ply - 2];
  const reply = r.moves[ply]?.best[0];
  const bad = BAD_MOVES.includes(m.cls);
  const gọi = (s: Side) => (!me ? (s === 'w' ? 'Trắng' : 'Đen') : s === me ? (meName ?? 'bạn') : 'đối thủ');
  const kia: Side = m.side === 'w' ? 'b' : 'w';
  // Nước đáp lại mạnh nhất: thấy đối thủ làm gì được mới hiểu vì sao nước vừa đi hỏng
  const đáp = reply && bad && m.cls !== 'miss' ? moveReason(m.fenAfter, reply.uci, m) : '';
  const facts = bad ? factsForMove(m, reply) : null;
  // Không nhận ra kiểu lỗi nào thì đừng nhắc lại cái nhãn ("Nước này chưa chính xác"): nước đáp chính là lý do
  const rõ = !facts || facts.the.length > 0;
  const vìSao = facts ? moveText(swapRoles(whyText(facts, { tip: m.side === (me ?? view) }), gọi(m.side), gọi(kia))) : praise(m, prev);
  const phạt =
    reply && bad && m.cls !== 'miss' && (đáp || m.cls !== 'inaccuracy')
      ? `<p class="rv-why rv-reply"><b>${hoa(gọi(kia))} có thể đáp</b> ${figurine(reply.san, kia)}${đáp ? `: ${rõ ? esc(đáp) : highlight(esc(đáp))}` : ''}.</p>`
      : '';
  const trước = thếCờ(m.scoreBefore, m.side);
  const sau = thếCờ(m.scoreAfter, m.side);
  return `<div class="rv-card" style="--hl:var(--cls-${m.cls})">
    <p class="rv-move">
      <span class="mono">${moveNo(m)}</span>${figurine(m.san, m.side)}${classBadge(m.cls, 'md')}
      <b>${CLASS_LABEL[m.cls]}</b>
    </p>
    ${rõ || !đáp ? `<p class="rv-why">${highlight(esc(vìSao))}</p>` : ''}
    ${phạt}
    ${bad && trước !== sau ? `<p class="rv-shift">Thế cờ của ${gọi(m.side)}: ${trước} → <b>${sau}</b></p>` : ''}
    ${bestMoves(m, prev)}
  </div>`;
}

/** Bên đang xem của từng bảng chấm hiện ngay sau ván (màn Chấm ván tự giữ lấy). */
const viewOf = new WeakMap<ReviewResult, Side | null>();
let đangHiện: ReviewResult | null = null;
let bênĐangHiện: Side | null = null;

/** Bảng chấm đang ở trên màn và bên đang xem, để nút "Luyện nước sai" biết luyện ván nào. */
export const shownReview = (): { result: ReviewResult; view: Side | null } | null =>
  đangHiện && { result: đangHiện, view: bênĐangHiện };

export function pickReviewView(view: Side | null): void {
  if (đangHiện) viewOf.set(đangHiện, view);
}

/** Vẽ lại màn làm mất tiêu điểm: trả bàn phím về đúng nút vừa bấm. */
export function focusReviewView(): void {
  document.querySelector<HTMLElement>('.rv-view .is-active')?.focus({ preventScroll: true });
}

/** Hàng nút đổi bên đang xem lỗi. */
function viewPicker(view: Side | null): string {
  const nút = (v: Side | null, nhãn: string) =>
    `<button class="seg-item${v === view ? ' is-active' : ''}" data-review-view="${v ?? ''}" aria-pressed="${v === view}">${nhãn}</button>`;
  return `<div class="rv-view"><span id="rv-view-label">Xem lỗi của</span>
    <div class="seg" role="group" aria-labelledby="rv-view-label">${nút('w', 'Trắng')}${nút('b', 'Đen')}${nút(null, 'Cả hai')}</div></div>`;
}

/**
 * Khối xem lại ván ở cột phải. Mọi thứ bấm được mang `data-report-ply` (nước
 * cần nhảy tới); màn hình chứa nó tự lo việc đổi thế cờ trên bàn.
 */
export function reviewPanel(r: ReviewResult, v: PanelView): string {
  const me = v.me;
  const view = v.view !== undefined ? v.view : viewOf.has(r) ? viewOf.get(r)! : me;
  đangHiện = r;
  bênĐangHiện = view;
  const luyện = v.noDrill ? 0 : drillItems(r, view).length;
  // Số to là của bên đang xem; xem cả hai thì của mình, không có mình thì của Trắng
  const chính: Side = view ?? me ?? 'w';
  const phụ: Side = chính === 'w' ? 'b' : 'w';
  const tên = (s: Side) => (!me ? (s === 'w' ? 'Trắng' : 'Đen') : s === me ? (v.meName ?? 'bạn') : v.opponent).replace(/[<>&"]/g, '');

  // Xem cả hai bên của ván không có "mình": hai con số ngang hàng nhau
  const ngang = !view && !me;

  const moments = momentsOf(r, view);
  const idx = moments.findIndex((m) => m.ply === v.ply);
  // Một nút chữ "Tiếp" (như "Next" ở Game Review của chess.com), không phải cặp ‹ ›:
  // ngay dưới đã có thanh ◁ ▷ của sổ nước, hai bộ mũi tên giống nhau đứng gần nhau
  // thì không biết bộ nào làm gì. Muốn quay lại khoảnh khắc trước thì bấm ô của nó.
  const next = moments.find((m) => m.ply > v.ply);
  const tiếp = next
    ? `<button class="btn btn-secondary rv-next" data-report-ply="${next.ply}" title="Khoảnh khắc sau">Tiếp</button>`
    : '';

  return `<section class="rv">
    ${viewPicker(view)}
    <div class="rv-focus">
      <div class="rv-focus-head">
        <span class="rv-kicker">${
          moments.length
            ? idx >= 0
              ? `Khoảnh khắc ${idx + 1}/${moments.length}`
              : `${moments.length} khoảnh khắc đáng xem`
            : view
              ? `${view === 'w' ? 'Trắng' : 'Đen'} không có nước hỏng đáng kể`
              : 'Không có nước hỏng đáng kể'
        }</span>
        ${tiếp}
      </div>
      ${
        moments.length
          ? `<div class="rv-chips">${moments
              .map(
                (m) =>
                  `<button class="rv-chip${m.ply === v.ply ? ' is-current' : ''}" data-report-ply="${m.ply}">` +
                  `<span class="mono">${moveNo(m)}</span>${figurine(m.san, m.side)}${classBadge(m.cls)}</button>`,
              )
              .join('')}</div>`
          : ''
      }
      ${focusCard(r, v.ply, me, v.meName?.replace(/[<>&"]/g, ''), view)}
    </div>
    ${luyện ? `<button class="btn btn-primary rv-drill" type="button" data-drill><span>Luyện ${luyện} nước sai</span></button>` : ''}
    <div class="rv-acc${ngang ? ' is-even' : ''}">
      <div class="rv-acc-main"><b class="mono">${gameAccuracy(r.accuracy[chính]).toFixed(1)}</b><span>độ chính xác của ${tên(chính)}</span></div>
      <div class="rv-acc-opp"><b class="mono">${gameAccuracy(r.accuracy[phụ]).toFixed(1)}</b><span>${hoa(tên(phụ))}</span></div>
    </div>
    ${evalGraph(r, v.ply, view)}
    ${
      v.coach
        ? `<a class="rv-coach" href="#/huan-luyen">${icon('coach', 18)}<span><b>Huấn luyện viên</b> · lỗi bạn hay lặp lại</span>${icon('next', 14)}</a>`
        : ''
    }
    ${
      v.share === undefined
        ? ''
        : v.share
          ? shareBox(v.share)
          : `<button class="link-btn" data-share-create>${icon('friends', 16)}<span>Chia sẻ ván này</span></button>`
    }
  </section>`;
}

/** Ô chia sẻ: link để gửi, chép link, tải ảnh tóm tắt. */
function shareBox(s: ShareState): string {
  if (s.busy) return `<p class="rv-note">Đang tạo link chia sẻ…</p>`;
  if (s.error || !s.url) {
    return `<div class="share-box">${notice(`Không tạo được link: ${s.error ?? 'lỗi lạ'}`, 'danger')}
      <button class="link-btn" data-share-create>Thử lại</button></div>`;
  }
  return `<div class="share-box">
    <p class="rv-note">Link ván này — ai mở cũng xem được bàn cờ và bảng chấm</p>
    <div class="share-link">
      <input class="field mono" readonly value="${s.url}" aria-label="Link chia sẻ" data-select-all>
      <button class="btn btn-primary" data-share-copy>${icon(s.copied ? 'check' : 'copy', 17)}<span>${s.copied ? 'Đã chép' : 'Chép link'}</span></button>
    </div>
    <button class="link-btn" data-share-image>${icon('review', 16)}<span>Tải ảnh tóm tắt để đăng Facebook, Zalo</span></button>
  </div>`;
}

/** PGN từ danh sách nước SAN (ván online chỉ có danh sách này). */
export function pgnFromSans(sans: readonly string[]): string {
  const out: string[] = [];
  sans.forEach((san, i) => out.push(i % 2 === 0 ? `${i / 2 + 1}. ${san}` : san));
  return out.join(' ');
}

/* ---------------- Hộp thoại hết ván ---------------- */

/**
 * Phần số của hộp thoại hết ván: độ chính xác, số nước tốt nhất, số nước hỏng,
 * và một câu chỉ ra nước đáng xem nhất. `ply` là nước đó (0 nếu không có), để nút
 * "Xem lại ván" nhảy thẳng tới. Đang chấm thì chỉ báo phần trăm; ván quá ngắn
 * hoặc chấm lỗi thì không có gì — hộp thoại vẫn dùng được không cần số.
 */
export function endSummary(cur: Report | null, pgn: string, me: Side | null): { html: string; ply: number } {
  if (!cur || cur.pgn !== pgn || cur.phase === 'error') return { html: '', ply: 0 };
  if (cur.phase !== 'done' || !cur.result) {
    const pct = cur.total ? Math.round((cur.done / cur.total) * 100) : 0;
    return { html: `<p class="end-wait">Đang chấm ván <b class="mono">${pct}%</b></p>`, ply: 0 };
  }
  const r = cur.result;
  const của = r.moves.filter((m) => !me || m.side === me);
  const tốtNhất = của.filter((m) => m.cls === 'best').length;
  const hỏngHẳn = của.filter((m) => m.cls === 'mistake' || m.cls === 'blunder' || m.cls === 'miss');
  const tệNhất = [...hỏngHẳn].sort((a, b) => SEVERITY[b.cls] - SEVERITY[a.cls] || a.accuracy - b.accuracy)[0];
  const ô = (v: string, nhãn: string) => `<span><b class="mono">${v}</b> ${nhãn}</span>`;
  const số = me
    ? ô(gameAccuracy(r.accuracy[me]).toFixed(1), 'chính xác') + ô(String(tốtNhất), 'nước tốt nhất') + ô(String(hỏngHẳn.length), 'nước hỏng')
    : ô(gameAccuracy(r.accuracy.w).toFixed(1), 'Trắng') + ô(gameAccuracy(r.accuracy.b).toFixed(1), 'Đen') + ô(String(hỏngHẳn.length), 'nước hỏng');
  const lời = tệNhất
    ? `Đáng xem nhất: ${moveNo(tệNhất)} ${figurine(tệNhất.san, tệNhất.side)} · ${CLASS_LABEL[tệNhất.cls].toLowerCase()}`
    : của.length >= 6
      ? 'Không có nước hỏng nào.'
      : '';
  return { html: `<p class="end-nums">${số}</p>${lời ? `<p class="end-coach">${lời}</p>` : ''}`, ply: tệNhất?.ply ?? 0 };
}

export interface EndView {
  title: string;
  tone: 'win' | 'loss' | 'draw';
  /** Lý do và đối thủ, một dòng. */
  why: string;
  body: string;
  actions: string;
  /**
   * Bao lâu (ms) kể từ lúc hộp thoại bắt đầu hiện. Màn vẽ lại liên tục (đang chấm
   * ván…), nên hiệu ứng tính theo thời gian: vẽ lại giữa chừng thì chạy tiếp đúng
   * chỗ (animation-delay âm), không bắt đầu lại, cũng không mất hẳn.
   */
  shownMs: number;
}

/** Hộp thoại đợi nước cuối đi xong rồi mới hiện (ms); hiện ra trong END_FADE_MS. */
export const END_DELAY_MS = 350;
const END_FADE_MS = 260;
/** Bấm trong lúc hộp thoại chưa hiện hẳn thì bỏ qua (tránh bấm nhầm khi đang đi quân). */
export const endClickable = (shownMs: number) => shownMs >= END_DELAY_MS + 120;

/**
 * Hộp thoại hết ván, nổi trên bàn cờ như chess.com: kết quả to, lý do, vài con
 * số, nút chính "Xem lại ván", hai nút phụ. Đóng bằng X, Esc hoặc bấm ra ngoài;
 * kết quả vẫn nằm ở cột bên.
 */
export function endDialog(v: EndView): string {
  const anim = v.shownMs < END_DELAY_MS + END_FADE_MS;
  const delay = ` style="animation-delay:${Math.round(END_DELAY_MS - v.shownMs)}ms"`;
  return `<div class="dialog-backdrop end-backdrop${anim ? ' is-enter' : ''}"${anim ? delay : ''}>
    <div class="dialog end-dialog" role="dialog" aria-modal="true" aria-labelledby="end-title"${anim ? delay : ''}>
      <button class="btn btn-icon end-close" data-end-close aria-label="Đóng">${icon('close', 18)}</button>
      <h2 id="end-title" class="end-title is-${v.tone}">${v.title}</h2>
      <p class="end-why">${v.why}</p>
      ${v.body}
      <div class="end-actions">${v.actions}</div>
    </div>
  </div>`;
}

/* ---------------- Biểu đồ đánh giá ---------------- */

/**
 * Biểu đồ đánh giá cả ván, như mọi trang cờ: phần sáng là lợi thế của Trắng, phần
 * tối của Đen, vạch giữa là cân bằng. Chấm màu ở những nước hỏng đáng xem (của bạn),
 * vạch dọc là nước đang xem. Bấm vào đâu thì bàn cờ nhảy tới nước đó.
 * Thay cho dải ô màu cũ (mỗi nước một ô): kiểu "dòng thời gian" tự chế đó không trang
 * cờ nào dùng, nhìn như đồ trang trí.
 */
function evalGraph(r: ReviewResult, ply: number, me: Side | null): string {
  const n = r.moves.length;
  if (!n) return '';
  const W = 600;
  const H = 72;
  const x = (i: number) => (i / n) * W;
  const y = (wc: number) => H / 2 - wc * (H / 2) * 0.92;
  // Sau nước chiếu hết engine trả "mate 0" (bên phải đi đã bị chiếu hết): bên vừa đi thắng
  const wc = (m: ReviewedMove) => (m.scoreAfter.mate === 0 ? (m.side === 'w' ? 1 : -1) : winningChances(m.scoreAfter));
  const pts = [`0,${H / 2}`, ...r.moves.map((m, i) => `${x(i + 1).toFixed(1)},${y(wc(m)).toFixed(1)}`)];
  const area = `M0,${H} L${pts.join(' L')} L${W},${H} Z`;
  // Cột bấm được: mỗi nước một dải dọc trong suốt
  const cols = r.moves
    .map(
      (m, i) =>
        `<rect x="${x(i).toFixed(1)}" y="0" width="${(W / n).toFixed(2)}" height="${H}" fill="transparent" data-report-ply="${m.ply}"><title>${moveNo(m)} ${m.san}</title></rect>`,
    )
    .join('');
  const cur = ply > 0 ? `<line class="eg-cur" x1="${x(ply)}" x2="${x(ply)}" y1="0" y2="${H}" vector-effect="non-scaling-stroke"/>` : '';
  const dots = momentsOf(r, me)
    .map((m) => {
      const left = (x(m.ply) / W) * 100;
      const top = (y(wc(m)) / H) * 100;
      return (
        // Chấm chỉ để nhìn; bấm thì dải cột bên dưới nhận (chấm nhỏ hơn vùng chạm 44px)
        `<span class="eg-dot" style="left:${left.toFixed(2)}%;top:${top.toFixed(2)}%;--c:var(--cls-${m.cls})" ` +
        `title="${moveNo(m)} ${m.san} — ${CLASS_LABEL[m.cls]}"></span>`
      );
    })
    .join('');
  return `<div class="eval-graph" aria-label="Biểu đồ đánh giá cả ván">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="false">
      <rect class="eg-black" width="${W}" height="${H}"/>
      <path class="eg-white" d="${area}"/>
      <line class="eg-mid" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" vector-effect="non-scaling-stroke"/>
      ${cur}${cols}
    </svg>${dots}
  </div>`;
}
