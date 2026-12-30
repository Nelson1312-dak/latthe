// Ôn tập: thẻ lỗi của chính mình trước, rồi bài tập từ kho Lichess.
//
// Thẻ lỗi quan trọng hơn bài tập chung: đó là chỗ bạn thật sự đã sai.

import { boardSvg, type Arrow } from '../../board/Board.ts';
import { answerDaily, currentDaily, loadDaily } from '../../app/daily.ts';
import { BoardView } from '../../board/BoardView.ts';
import { loadPieces } from '../../board/sprite.ts';
import { shownPrefs } from '../../app/prefs.ts';
import { Game, type Side, type Square } from '../../../shared/chess.ts';
import { playSound } from '../../app/sound.ts';
import { auth } from '../../app/session.ts';
import {
  answerCard,
  answerPuzzle,
  dueCards,
  nextPuzzle,
  puzzleById,
  themeName,
  type Card,
  type Puzzle,
} from '../../app/training.ts';
import { button, figurine, notice, pieceGlyph, sheet, toolbar } from '../components/index.ts';
import type { PieceCode } from '../../../shared/fen.ts';
import { studentHome, studentTask } from '../../app/classes.ts';
import { sendAnswer, sendUnsent, unsent } from '../../app/unsent.ts';
import { byDue, CLASS_THEMES } from '../../../shared/classes.ts';
import { markLessonDone } from '../../app/training.ts';
import { LESSONS, type Lesson } from '../../training/lessons.ts';

/** Bài kế tiếp trong lộ trình. */
function nextLessonAfter(id?: string): Lesson | null {
  const i = LESSONS.findIndex((l) => l.id === id);
  return i >= 0 && i + 1 < LESSONS.length ? LESSONS[i + 1] : null;
}

type Kind = 'card' | 'puzzle';
type Phase = 'loading' | 'solving' | 'wrong' | 'solved' | 'empty';

interface Task {
  kind: Kind;
  /** Ván dùng để đi thử; đã đi sẵn nước của đối phương nếu là bài tập. */
  game: Game;
  /** Bên người học cầm. */
  side: Side;
  /** Các nước phải đi, dạng UCI. */
  solution: string[];
  /** Đã đi đúng mấy nước trong lời giải. */
  step: number;
  label: string;
  rating?: number;
  card?: Card;
  puzzle?: Puzzle;
}

let phase: Phase = 'loading';
let task: Task | null = null;
let view: BoardView | null = null;
let queue: Card[] = [];
let cardCount = { total: 0, due: 0 };
let theme: string | undefined;
let hintShown = false;
let khoBai = 0;
let doneToday = 0;
let lastResult: { correct: boolean; text: string } | null = null;
/** Kết quả các bài vừa làm trong phiên (mới nhất cuối), hiện thành dãy ✓ ✕ như Lichess. */
const gầnĐây: boolean[] = [];
/** Elo bài tập vừa cập nhật sau bài gần nhất (null: lấy theo tài khoản). */
let eloBàiTập: number | null = null;
let loadedOnce = false;
/** Đang học một bài: lấy bài tập theo chủ đề của bài đó. */
let lesson: Lesson | null = null;
let lessonDone = 0;
let lessonIntroShown = false;

/**
 * Bài của lớp. Học sinh làm bài được giao (#/on-tap?lop=<mã>), hoặc thầy cô mở một bài để
 * chữa (#/on-tap?chua=<bài>&ve=<lớp>): không chấm, không tính Elo. `puzzles` null: chưa lấy về.
 */
interface ClassRun {
  key: string;
  id: number;
  theme: string;
  count: number;
  done: number;
  puzzles: Puzzle[] | null;
  review?: { puzzle: string; label: string };
  back: string;
  error?: string;
  /** Có khi đã làm hết: đúng mấy bài, còn lượt nào chưa làm. */
  end?: { correct: number; next?: { id: number; theme: string } };
}
let classRun: ClassRun | null = null;

/** Gọi trước mỗi lần vẽ, với phần ?... của địa chỉ (null: không ở màn Ôn tập). Trả về: có đang mở bài của lớp không. */
export function syncClassRun(q: URLSearchParams | null): boolean {
  const id = Number(q?.get('lop')) || 0;
  const chữa = q?.get('chua') ?? '';
  const key = chữa ? `chua:${chữa}` : id ? `lop:${id}` : '';
  if ((classRun?.key ?? '') === key) return Boolean(key);
  classRun = null;
  if (key) {
    classRun = { key, id, theme: '', count: 0, done: 0, puzzles: null, back: '#/vao-lop' };
    if (chữa) {
      const chủĐề = q!.get('chu-de') ?? '';
      const nhãn = (CLASS_THEMES as readonly string[]).includes(chủĐề) ? themeName(chủĐề) : 'Bài của lớp';
      const số = Number(q!.get('so')) || 0;
      classRun.review = { puzzle: chữa, label: số ? `${nhãn} · bài ${số}` : nhãn };
      classRun.back = q!.get('ve') === 'mau' ? '#/lop?id=mau' : `#/lop?id=${Number(q!.get('ve')) || ''}`;
    }
  }
  lesson = null;
  theme = undefined;
  handedPuzzle = null;
  queue = [];
  loadedOnce = false;
  phase = 'loading';
  return Boolean(key);
}

/** Bắt đầu một bài học; màn Ôn tập sẽ chạy bài tập của bài đó. */
export function startLesson(l: Lesson): void {
  lesson = l;
  lessonDone = 0;
  lessonIntroShown = false;
  theme = l.theme;
  queue = [];
  loadedOnce = false;
}

/** Bài tập người dùng vừa bấm ở Sảnh; mở đúng bài đó chứ không bốc bài khác. */
let handedPuzzle: Puzzle | null = null;
/** Id bài tập của ngày đang giải (để ghi kết quả và báo chuỗi ngày). */
let dailyId: string | null = null;

/** Mở bài tập của ngày. */
export function startDaily(p: Puzzle): void {
  startPuzzle(p);
  dailyId = p.id;
}

export function startPuzzle(p: Puzzle): void {
  handedPuzzle = p;
  lesson = null;
  theme = undefined;
  loadedOnce = false;
}

/** Mã bài mở từ trang bài tập công khai (#/on-tap?bai-tap=<mã>); lấy về ở lần tải tới. */
let handedId: string | null = null;

export function startPuzzleId(id: string): void {
  handedId = id;
  handedPuzzle = null;
  lesson = null;
  theme = undefined;
  loadedOnce = false;
}

/** Thoát chế độ bài học, quay về ôn tập bình thường. */
function exitLesson(): void {
  lesson = null;
  theme = undefined;
  loadedOnce = false;
}

/* ---------------- Lấy việc tiếp theo ---------------- */

async function loadNext(rerender: () => void): Promise<void> {
  phase = 'loading';
  hintShown = false;
  lastResult = null;
  rerender();

  if (classRun) {
    await loadClassPuzzle(classRun, rerender);
    return;
  }

  // Thẻ lỗi của mình luôn được ưu tiên — trừ khi đang học một bài cụ thể, hoặc
  // vừa bấm vào một bài cụ thể ở Sảnh
  if (!lesson && !handedPuzzle && !handedId && !queue.length && auth.user) {
    const r = await dueCards();
    queue = r.cards;
    cardCount = { total: r.total, due: r.due };
  }

  const card = handedPuzzle || handedId ? undefined : queue.shift();
  if (card) {
    const game = new Game(card.fen);
    task = {
      kind: 'card',
      game,
      side: game.turn,
      solution: [card.best_uci],
      step: 0,
      label: 'Lỗi của bạn — tìm nước tốt hơn',
      card,
    };
    phase = 'solving';
    rerender();
    return;
  }

  const id = handedId;
  handedId = null;
  let r = handedPuzzle ? { puzzle: handedPuzzle, kho: khoBai } : id ? await puzzleById(id) : await nextPuzzle(theme);
  // Mã sai hoặc kho đã đổi: bốc một bài khác thay vì báo hết bài
  if (id && !r.puzzle) r = await nextPuzzle(theme);
  handedPuzzle = null;
  khoBai = r.kho;
  if (!r.puzzle) {
    phase = 'empty';
    rerender();
    return;
  }
  openPuzzle(r.puzzle, r.puzzle.id === dailyId ? 'Bài tập của ngày' : (r.puzzle.themes.map(themeName)[0] ?? 'Bài tập'));
  rerender();
}

async function loadClassPuzzle(run: ClassRun, rerender: () => void): Promise<void> {
  try {
    if (!run.puzzles && run.review) {
      const { puzzle } = await puzzleById(run.review.puzzle);
      if (!puzzle) throw new Error('Không mở được bài này. Kiểm tra mạng rồi thử lại.');
      run.puzzles = [puzzle];
    } else if (!run.puzzles) {
      await sendUnsent().catch(() => {});
      const t = await studentTask(run.id);
      // Bài đã làm mà vẫn chưa gửi được thì không bắt làm lại
      const kẹt = new Set(unsent(run.id).map((a) => a.puzzle));
      const puzzles = t.puzzles.filter((p) => !kẹt.has(p.id));
      Object.assign(run, { theme: t.theme, count: t.count, done: t.count - puzzles.length, puzzles });
    }
    if (!run.puzzles?.length) {
      // Bấm nhanh hơn mạng: đợi gửi xong rồi mới hỏi điểm, không thì thiếu bài cuối
      await sendUnsent();
      const tasks = (await studentHome())?.tasks ?? [];
      const next = byDue(tasks.filter((t) => t.done < t.count && t.id !== run.id))[0];
      run.end = { correct: tasks.find((t) => t.id === run.id)?.correct ?? 0, next };
    }
  } catch (e) {
    run.error = (e as Error).message;
  }
  // Mạng chậm: chờ quân hình về rồi mới bày bàn, khỏi hiện quân chữ một lúc hoặc bàn trống
  await loadPieces(shownPrefs().pieces).catch(() => {});
  if (classRun !== run) return; // đã sang việc khác trong lúc chờ
  const p = run.error ? undefined : run.puzzles?.shift();
  if (p) openPuzzle(p, run.review?.label ?? `${themeName(run.theme)} · bài ${run.done + 1}/${run.count}`);
  else {
    task = null;
    phase = 'empty';
  }
  rerender();
}

function openPuzzle(p: Puzzle, label: string): void {
  // Nước đầu trong dữ liệu Lichess là của đối phương; đi sẵn rồi mới tới lượt người học
  const game = new Game(p.fen);
  const first = p.moves[0];
  game.move(first.slice(0, 2) as Square, first.slice(2, 4) as Square, first[4]);
  task = {
    kind: 'puzzle',
    game,
    side: game.turn,
    solution: p.moves.slice(1),
    step: 0,
    label,
    rating: p.rating,
    puzzle: p,
  };
  phase = 'solving';
}

/* ---------------- Chấm một nước ---------------- */

function onMove(from: Square, to: Square, rerender: () => void): boolean {
  if (!task || phase !== 'solving') return false;
  const want = task.solution[task.step];
  if (!want) return false;

  const played = `${from}${to}`;
  // Phong cấp: dữ liệu ghi cả quân phong, so sánh phần ô trước
  const đúng = want.slice(0, 4) === played;
  if (!đúng) {
    const probe = task.game.move(from, to, want[4]);
    if (!probe) return false; // nước không hợp lệ: coi như chưa đi gì
    task.game.undo();
    playSound('wrong');
    phase = 'wrong';
    void finish(false, rerender);
    return false;
  }

  task.game.move(from, to, want[4]);
  task.step++;
  playSound(task.game.inCheck ? 'check' : 'move');

  const nextOpponent = task.solution[task.step];
  if (!nextOpponent) {
    phase = 'solved';
    void finish(true, rerender);
    return true;
  }
  // Đối phương đi nước tiếp theo trong lời giải, rồi tới lượt người học
  const t = task;
  setTimeout(() => {
    if (task !== t || phase !== 'solving') return; // đã sang bài khác hoặc xem lời giải
    t.game.move(
      nextOpponent.slice(0, 2) as Square,
      nextOpponent.slice(2, 4) as Square,
      nextOpponent[4],
    );
    t.step++;
    if (!t.solution[t.step]) {
      phase = 'solved';
      void finish(true, rerender);
    }
    rerender();
  }, 350);
  rerender();
  return true;
}

async function finish(correct: boolean, rerender: () => void): Promise<void> {
  // Giữ bài đang chấm: người dùng có thể đã bấm sang bài khác trong lúc chờ máy chủ
  const t = task;
  if (!t) return;
  // Dùng gợi ý thì không tính là giải đúng
  const tínhĐúng = correct && !hintShown;
  if (correct) doneToday++;
  gầnĐây.push(correct);
  if (gầnĐây.length > 12) gầnĐây.shift();
  if (lesson && correct) {
    lessonDone++;
    if (lessonDone >= lesson.count) void markLessonDone(lesson.id);
  }

  if (classRun && t.puzzle) {
    // Bài của lớp: chỉ ghi cho lớp, không đụng Elo bài tập của tài khoản đang đăng nhập
    const run = classRun;
    if (!run.review) {
      run.done++;
      await sendAnswer({ task: run.id, puzzle: t.puzzle.id, correct: tínhĐúng });
      if (task !== t) return;
    }
    lastResult = {
      correct,
      text: correct ? (hintShown ? (run.review ? 'Đúng rồi.' : 'Đúng, nhưng có xem gợi ý nên chưa tính.') : 'Đúng ngay lần đầu.') : 'Chưa đúng.',
    };
  } else if (t.kind === 'card' && t.card) {
    await answerCard(t.card.id, tínhĐúng);
    if (task !== t) return;
    lastResult = {
      correct,
      text: correct ? 'Đúng rồi. Thẻ này sẽ quay lại sau một thời gian dài hơn.' : 'Chưa đúng.',
    };
  } else if (t.puzzle && auth.user) {
    const r = await answerPuzzle(t.puzzle.id, t.puzzle.rating, tínhĐúng);
    eloBàiTập = r.rating;
    if (task !== t) return;
    lastResult = {
      correct,
      text: correct ? `Đúng rồi. Độ khó của bạn: ${r.rating}.` : 'Chưa đúng.',
    };
  } else {
    lastResult = { correct, text: correct ? 'Đúng rồi.' : 'Chưa đúng.' };
  }
  // Bài tập của ngày: ghi kết quả (lần đầu), báo chuỗi ngày
  if (t.puzzle && t.puzzle.id === dailyId) {
    dailyId = null;
    const me = await answerDaily(t.puzzle.id, tínhĐúng, Boolean(auth.user));
    if (task !== t) return;
    const chuỗi = me && auth.user ? (me.streak > 0 ? ` Chuỗi: ${me.streak} ngày liên tiếp.` : '') : ' Đăng nhập để giữ chuỗi ngày.';
    lastResult = {
      correct,
      text: correct
        ? `Xong bài tập của ngày!${tínhĐúng ? chuỗi : ' (Có dùng gợi ý nên không tính vào chuỗi.)'}`
        : 'Chưa đúng — bài của ngày chỉ tính lần đầu. Mai có bài mới.',
    };
  }
  playSound(correct ? 'end' : 'wrong');
  rerender();
}

/* ---------------- Vẽ màn hình ---------------- */

/**
 * Lối vào Bài tập của ngày, ở cuối cột phải màn Ôn tập (trước nằm trong danh sách
 * "Hôm nay" của Sảnh). Chỉ hiện khi hôm nay chưa làm và không đang làm chính bài đó.
 */
function dailyLink(): string {
  const d = currentDaily();
  if (!d?.puzzle || d.me?.done || lesson || classRun || dailyId === d.puzzle.id || task?.puzzle?.id === d.puzzle.id) return '';
  const chuỗi = d.me?.streak ? ` · giữ chuỗi ${d.me.streak} ngày` : '';
  // Một dòng chữ bấm được như "Hai người một máy" ở bảng chơi: lối phụ, không tranh với Gợi ý
  return `<button class="link-btn" data-daily>Bài tập của ngày${chuỗi}</button>`;
}

let hỏiNgày = false;

export function train(): string {
  const head = `<div class="screen-head play-head">
    <h1>${classRun ? 'Bài của lớp' : lesson ? lesson.title : 'Ôn tập'}</h1>
    <span class="head-meta">${
      classRun
        ? 'Bài của lớp' // chủ đề và số bài đã có ngay dưới, cạnh "Trắng đi"
        : lesson
        ? `${lesson.chapter} · ${lessonDone}/${lesson.count} bài tập`
        : // Đây là dòng tiêu đề của cột phải: ngắn và viết hoa đầu câu. Số bài đã
          // làm hôm nay đã có trong bảng "Hôm nay" ngay bên dưới.
          cardCount.due
          ? `Ôn ${cardCount.due} thẻ lỗi`
          : 'Bài tập'
    }</span>
    ${toolbar(
      classRun
        ? [`<a class="btn btn-text" href="${classRun.back}"><span>Về lớp</span></a>`]
        : lesson
        ? [button({ label: 'Thoát bài học', kind: 'text', icon: 'close' })]
        : [button({ label: 'Bài khác', icon: 'cards' })],
    )}
  </div>`;

  if (classRun && phase === 'empty') {
    const { error, end, back, count } = classRun;
    const kẹt = unsent(classRun.id).length;
    return `<div class="screen screen-narrow class-page">
      <div class="screen-head"><h1>${error ? 'Bài của lớp' : 'Xong bài'}</h1></div>
      ${error ? notice(kẹt ? `Chưa gửi được ${kẹt} bài cho thầy cô. Máy đang giữ kết quả. Kiểm tra mạng rồi bấm Gửi lại.` : error, 'danger') : `<p class="prose">${themeName(classRun.theme)}: đúng ${end?.correct ?? 0}/${count} bài ngay lần đầu.</p>`}
      <div class="class-actions">
        ${error && kẹt ? button({ label: 'Gửi lại', kind: 'primary' }) : ''}
        ${end?.next ? `<a class="btn btn-primary" href="#/on-tap?lop=${end.next.id}"><span>Làm tiếp: ${themeName(end.next.theme)}</span></a>` : ''}
        <a class="btn ${end?.next || (error && kẹt) ? 'btn-secondary' : 'btn-primary'}" href="${back}"><span>Về lớp</span></a>
      </div>
    </div>`;
  }

  // Đọc phần giải thích trước, rồi mới làm bài tập
  if (lesson && !lessonIntroShown) {
    return `<div class="screen screen-narrow">${head}
      <div class="lesson-intro">
        <p class="prose">${lesson.intro}</p>
        <p class="note note-key"><b>Cần nhớ:</b> ${lesson.keyPoint}</p>
        <div class="setup-go">${button({ label: 'Làm bài tập', kind: 'primary', icon: 'play' })}</div>
      </div>
    </div>`;
  }

  // Làm xong đủ số bài của bài học
  if (lesson && lessonDone >= lesson.count) {
    return `<div class="screen screen-narrow">${head}
      <div class="lesson-intro">
        <p class="task-done is-right"><b>Xong bài</b> — bạn đã giải đúng ${lessonDone} bài tập.</p>
        <p class="note note-key"><b>Cần nhớ:</b> ${lesson.keyPoint}</p>
        <div class="setup-go">
          ${button({ label: 'Bài học tiếp theo', kind: 'primary', icon: 'next' })}
          ${button({ label: 'Thoát bài học', kind: 'text' })}
        </div>
      </div>
    </div>`;
  }

  if (phase === 'loading') return `<div class="screen screen-narrow">${head}${notice(classRun?.puzzles && !classRun.puzzles.length ? 'Đang gửi bài cho thầy cô…' : 'Đang lấy bài…', 'info', 'clock')}</div>`;

  if (phase === 'empty') {
    return `<div class="screen screen-narrow">${head}
      ${
        auth.offline
          ? notice(
              'Máy chủ đang nghỉ, tạm chưa ôn tập được.',
              'locked',
              'engine',
            )
          : khoBai === 0
            ? notice('Kho bài tập chưa được nạp. Chạy `npm run puzzles` trên máy chủ.', 'locked', 'engine')
            : notice('Hết bài phù hợp. Chơi thêm để có thẻ mới.', 'info', 'play')
      }
      ${auth.user || auth.offline ? '' : notice('Đăng nhập để lưu tiến độ và ôn lại chính lỗi của bạn.', 'locked', 'user')}
    </div>`;
  }

  const t = task!;
  const done = phase === 'solved' || phase === 'wrong';

  return `<div class="screen">
    ${head}
    <div class="game">
      <div class="game-board">
        <div class="puzzle-head only-narrow">
          <span class="to-move">${t.side === 'w' ? 'Trắng' : 'Đen'} đi</span>
          <span class="theme-tag">${t.label}</span>
          ${t.rating ? `<span class="puzzle-rating">độ khó <b class="mono">${t.rating}</b></span>` : ''}
        </div>
        <div class="board-row"><div id="board" class="board-host"></div></div>
      </div>

      <div class="game-side">
        ${sheet(
          // Máy tính: ai đi, chủ đề, độ khó nằm ở đầu cột như Lichess (điện thoại: trên bàn cờ)
          `<div class="pz-head">
            <span class="pz-turn">${pieceGlyph((t.side + 'k') as PieceCode, 'pz-king')}<b>${t.side === 'w' ? 'Trắng' : 'Đen'} đi</b></span>
            <span class="pz-meta">${t.label}${t.rating ? ` · độ khó <b class="mono">${t.rating}</b>` : ''}</span>
          </div>`,
          done
            ? `<p class="task-done ${lastResult?.correct ? 'is-right' : 'is-wrong'}">
                 ${lastResult?.text ?? ''}${
                   lastResult && !lastResult.correct ? ` <span class="task-answer">Nước đúng: ${figurine(sanOfSolution(), t.side)}</span>` : ''
                 }
               </p>${
                 classRun && unsent(classRun.id).length
                   ? `<p class="task-unsent">Còn ${unsent(classRun.id).length} bài chưa gửi được cho thầy cô. Máy đang giữ, có mạng sẽ gửi.</p>`
                   : ''
               }`
            : `<p class="pz-task">${
                hintShown ? `Hãy nhìn con ${pieceOfSolution()}.` : t.kind === 'card' ? 'Thế cờ bạn từng đi sai. Tìm nước tốt hơn.' : 'Tìm nước mạnh nhất.'
              }</p>`,
          // Số liệu thật của người chơi, không bày số 0: Elo bài tập, dãy kết quả vừa làm
          !classRun && (auth.user || gầnĐây.length || cardCount.due > 0)
            ? `<dl class="facts facts-compact">
                ${auth.user ? `<div class="fact"><dt>Elo bài tập</dt><dd><b class="mono">${eloBàiTập ?? auth.user.puzzleRating}</b></dd></div>` : ''}
                ${cardCount.due - doneToday > 0 ? `<div class="fact"><dt>Thẻ lỗi đến hạn</dt><dd><b class="mono">${cardCount.due - doneToday}</b></dd></div>` : ''}
                ${
                  gầnĐây.length
                    ? `<div class="fact"><dt>Vừa làm</dt><dd class="pz-recent">${gầnĐây
                        .map((ok) => `<span class="${ok ? 'is-ok' : 'is-bad'}" title="${ok ? 'Đúng' : 'Sai'}">${ok ? '✓' : '✕'}</span>`)
                        .join('')}</dd></div>`
                    : ''
                }
              </dl>`
            : '',
          `<div class="puzzle-bar">
            ${
              done
                ? classRun?.review
                  ? `<a class="btn btn-primary" href="${classRun.back}"><span>Về lớp</span></a>`
                  : button({ label: classRun && !classRun.puzzles?.length ? 'Xem kết quả' : 'Bài tiếp theo', kind: 'primary', icon: 'next' })
                : button({ label: hintShown ? 'Đã xem gợi ý' : 'Gợi ý', icon: 'hint', disabled: hintShown })
            }
            <span class="spacer"></span>
            ${done ? '' : button({ label: 'Xem lời giải', kind: 'text' })}
            ${classRun && !(classRun.review && done) ? `<a class="btn btn-text only-narrow" href="${classRun.back}"><span>Về lớp</span></a>` : ''}
            ${done || lesson || classRun ? '' : `<span class="only-narrow">${button({ label: 'Bài khác', kind: 'text' })}</span>`}
          </div>`,
          dailyLink(),
        )}
      </div>
    </div>
  </div>`;
}

function solutionArrow(): Arrow[] {
  const uci = task?.solution[task.step];
  if (!uci) return [];
  return [{ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square }];
}

/** Ký hiệu nước đúng, tính từ thế cờ hiện tại của bài. */
function sanOfSolution(): string {
  const t = task;
  if (!t) return '';
  const uci = t.solution[t.step] ?? t.solution[t.solution.length - 1];
  if (!uci) return '';
  const probe = new Game(t.game.fen);
  const m = probe.move(uci.slice(0, 2) as Square, uci.slice(2, 4) as Square, uci[4]);
  return m?.san ?? uci;
}

function pieceOfSolution(): string {
  const san = sanOfSolution();
  return { K: 'Vua', Q: 'Hậu', R: 'Xe', B: 'Tượng', N: 'Mã' }[san[0]] ?? 'Tốt';
}

/* ---------------- Gắn bàn cờ ---------------- */

export function mountTrain(rerender: () => void): void {
  // Bài tập của ngày: cả khách cũng thấy. Hỏi một lần, có thì vẽ lại một lần.
  if (!hỏiNgày && !classRun) {
    hỏiNgày = true;
    void loadDaily().then((d) => d?.puzzle && rerender());
  }
  if (!loadedOnce) {
    loadedOnce = true;
    void loadNext(rerender);
    return;
  }
  const host = document.querySelector<HTMLElement>('#board');
  if (!host || !task) return;

  view = new BoardView(host, {
    id: 'train',
    legalFrom: (from) => (phase === 'solving' ? task!.game.legalFrom(from) : { quiet: [], captures: [] }),
    canPick: (sq) => {
      if (phase !== 'solving') return false;
      const l = task!.game.legalFrom(sq);
      return l.quiet.length + l.captures.length > 0;
    },
    onMove: (from, to) => onMove(from, to, rerender),
  });

  const last = task.game.lastMove;
  view.render({
    fen: task.game.fen,
    orientation: task.side,
    lastMove: last ? [last.from, last.to] : undefined,
    check: task.game.checkedKing ?? undefined,
    label: 'Bàn cờ bài tập',
    // Làm sai: chỉ nước đúng ngay trên bàn, khỏi phải đọc ký hiệu
    arrows: phase === 'wrong' ? solutionArrow() : undefined,
  });
}

export function handleTrainClick(target: HTMLElement, rerender: () => void): boolean {
  const btn = target.closest<HTMLButtonElement>('button');
  if (!btn) return false;
  const label = btn.getAttribute('title') ?? btn.textContent?.trim() ?? '';

  const actions: Record<string, () => void> = {
    'Làm bài tập': () => {
      lessonIntroShown = true;
      void loadNext(rerender);
    },
    'Thoát bài học': () => {
      exitLesson();
      location.hash = '#/hoc';
    },
    'Bài học tiếp theo': () => {
      const next = nextLessonAfter(lesson?.id);
      if (next) startLesson(next);
      else exitLesson();
      location.hash = '#/hoc';
    },
    'Bài tiếp theo': () => void loadNext(rerender),
    'Xem kết quả': () => void loadNext(rerender),
    'Gửi lại': () => {
      if (classRun) classRun.error = undefined;
      void loadNext(rerender);
    },
    'Bài khác': () => void loadNext(rerender),
    'Gợi ý': () => {
      hintShown = true;
      rerender();
    },
    'Xem lời giải': () => {
      hintShown = true;
      phase = 'wrong';
      void finish(false, rerender);
    },
  };
  const run = actions[label];
  if (!run) return false;
  run();
  rerender();
  return true;
}

/** Ảnh thu nhỏ cho màn Sảnh. */
export function trainThumbnail(fen: string): string {
  return boardSvg({ fen, coordinates: false, label: 'Bài tập' });
}
