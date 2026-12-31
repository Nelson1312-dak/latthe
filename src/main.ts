import './ui/tokens.css';
import './ui/base.css';
import './ui/components/components.css';
import './ui/app.css';
import './ui/screens/screens.css';
// Nạp sau cùng: lớp tinh chỉnh gỡ các dấu hiệu "giao diện AI làm" (docs/DESIGN.md mục 2)
import './ui/refine.css';

import { installApiHeader } from './app/api-header.ts';
import { ping, pingVisit, startPresence } from './app/ping.ts';
import { currentDaily } from './app/daily.ts';
import { snapBoards } from './board/snap.ts';
import { icon, type IconName } from './ui/icons.ts';
import {
  auth,
  consumeJustLoggedIn,
  devLogin,
  loadMe,
  logout,
  onAuthChange,
  renderGoogleButton,
  savePrefsRemote,
  serverPrefs,
} from './app/session.ts';
import { closeGate, currentGate, type Gate } from './app/gate.ts';
import { esc } from './ui/components/index.ts';
import { handleWelcomeClick, welcomeDialog } from './ui/screens/welcome.ts';
import { handleStatsClick, mountStats, refreshStats, stats } from './ui/screens/stats.ts';
import { mountShared, sharedIdFromPath, sharedView } from './ui/screens/shared.ts';
import { setSoundEnabled, soundEnabled } from './app/sound.ts';
import { applyPrefs, BOARD_THEMES, fitBoardToPieces, PIECE_SETS, pickLook, prefs, setClassLook, setPref, shownPrefs, type BoardTheme, type PieceSet, type Prefs } from './app/prefs.ts';
import { homeSide, mountHome, resetHome } from './ui/screens/home.ts';
import { handlePlayClick, mountPlay, play, playBar, setBotLevel } from './ui/screens/play.ts';
import { playBot } from './ui/screens/play-bot.ts';
import type { Side } from '../shared/chess.ts';
import { focusReviewView, pickBestMove, pickReviewView, shownReview } from './ui/report.ts';
import { enterReview, handleReviewClick, handleReviewInput, handleReviewPaste, handleReviewSubmit, mountReview, review } from './ui/screens/review.ts';
import { drill, handleDrillClick, hasDrill, mountDrill, startDrill } from './ui/screens/drill.ts';
import { handleTrainClick, mountTrain, startDaily, startLesson, startPuzzleId, syncClassRun, train } from './ui/screens/train.ts';
import { handleLearnClick, learn, mountLearn, resetLearn } from './ui/screens/learn.ts';
import { handleOnlineClick, hasLiveGame, leaveOnline, markOnlineEndSeen, miniOnline, mountOnline, online, onlineBar } from './ui/screens/online.ts';
import { playMode, setPlayMode } from './app/playmode.ts';
import { live } from './app/live.ts';
import { routeName, routeQuery } from './app/route.ts';
import { inAppBrowser } from './app/in-app.ts';
import { copyText } from './app/copy.ts';
import { LESSONS } from './training/lessons.ts';
import { canInstall, initPwa, installApp, iosHint } from './app/pwa.ts';
import { IS_MINI, MINI_MODE, closeMini, fitMiniWindow, miniOpen, openMini, saveHandoff, takeHandoff } from './app/mini.ts';
import {
  exportPlayState,
  importPlayState,
  miniPlay,
  playStarted,
  resetPlay,
  resumeSavedGame,
  saveAfterLogin,
  startBotGame,
  tapStarts,
  type PlayHandoff,
} from './ui/screens/play.ts';
import { muteHere } from './app/sound.ts';
import { account, handleAccountClick, mountAccount, resetAccount } from './ui/screens/account.ts';
import { coachScreen, handleCoachClick, mountCoach, resetCoach } from './ui/screens/coach.ts';
import { classroom, handleClassroomClick, handleClassroomSubmit, leaveClassroom, mountClassroom } from './ui/screens/classroom.ts';
import { handleStudentClick, handleStudentSubmit, leaveStudentScreen, mountStudent, student } from './ui/screens/student.ts';
import { specimen } from './ui/screens/specimen.ts';

/** Tên app, đặt theo bộ với latbai.vn. Đổi ở đây là đổi cả header lẫn tiêu đề tab. */
export const APP_NAME = 'Lật Cờ';

type Screen = { title: string; render: () => string };

const SCREENS: Record<string, Screen> = {
  // Sảnh dùng chung bàn cờ của màn Chơi, gắn thêm phần riêng vào cột phải
  '': { title: 'Sảnh', render: () => (onlineView() ? online() : play(homeSide())) },
  // Chơi và Sảnh cùng một màn: dưới bảng chọn đối thủ là việc hôm nay và ván gần đây
  // (trước đây cột phải của Chơi trống một khoảng to dưới "Hai người một máy")
  choi: { title: 'Chơi', render: () => (onlineView() ? online() : play(homeSide())) },
  'choi-may': { title: 'Chơi với máy', render: playBot },
  'xem-lai': { title: 'Chấm ván', render: review },
  // Luyện lại nước sai của ván vừa chấm; không có trên thanh điều hướng, vào từ bảng chấm
  luyen: { title: 'Luyện nước sai', render: drill },
  'on-tap': { title: 'Ôn tập', render: train },
  hoc: { title: 'Học', render: learn },
  lop: { title: 'Lớp học cờ', render: classroom },
  'vao-lop': { title: 'Vào lớp', render: student },
  'huan-luyen': { title: 'Huấn luyện viên', render: coachScreen },
  'tai-khoan': { title: 'Hồ sơ', render: account },
  'thong-ke': { title: 'Thống kê', render: stats },
  'thiet-ke': { title: 'Trang thiết kế', render: specimen },
};

const NAV: { route: string; label: string; icon: IconName }[] = [
  // Đấu với người là một chế độ của tab Chơi, không có tab riêng.
  { route: 'choi', label: 'Chơi', icon: 'nav-play' },
  // Dán ván từ chess.com, Lichess và mở lại ván cũ (người dùng muốn nó là tab chính, 31/12/2026)
  { route: 'xem-lai', label: 'Chấm ván', icon: 'nav-review' },
  { route: 'on-tap', label: 'Ôn tập', icon: 'nav-puzzle' },
  { route: 'hoc', label: 'Học', icon: 'nav-learn' },
  // AI đọc lịch sử ván của bạn: lỗi hay lặp lại + lộ trình học
  { route: 'huan-luyen', label: 'Huấn luyện', icon: 'nav-coach' },
];

function route(): string {
  // routeName() đã bỏ phần ?... đi, nên '#/xem-lai?game=12' vẫn là màn Xem lại
  // chứ không thành một tên lạ rồi rơi về Sảnh.
  const r = routeName();
  return r in SCREENS ? r : '';
}

/** Tên gọi ngắn để hiện trên header: người Việt gọi nhau bằng tên, không phải họ. */
function shortName(): string {
  if (auth.offline) return 'Ngoại tuyến';
  if (!auth.user) return 'Đăng nhập';
  // Tên ngắn (thường là tên gọi tự đặt) thì hiện đủ; tên dài kiểu họ tên đầy
  // đủ của Google thì lấy chữ cuối. Tự đặt "Hiên Cờ" mà hiện mỗi "Cờ" là sai.
  const name = auth.user.name.trim();
  return name.length <= 14 ? name : (name.split(/\s+/).pop() ?? 'Tôi');
}

function topLink(route: string, label: string, name: IconName, current: string): string {
  return (
    `<a class="top-link${route === current ? ' is-active' : ''}" href="#/${route}" title="${esc(label)}" aria-label="${esc(label)}"` +
    `${route === current ? ' aria-current="page"' : ''}>${icon(name, 18)}<span>${label}</span></a>`
  );
}

/** Mục đang sáng trên thanh điều hướng. Lớp học cờ nằm trong mục Học. */
const tabOf = (r: string) => {
  const q = routeQuery();
  const bàiCủaLớp = r === 'on-tap' && (q.has('lop') || q.has('chua'));
  return r === '' ? 'choi' : r === 'luyen' ? 'xem-lai' : r === 'lop' || r === 'vao-lop' || bàiCủaLớp ? 'hoc' : r;
};

/** Header chung: tên app bên trái, điều hướng ở giữa, tài khoản bên phải. */
function siteHeader(current: string): string {
  return (
    `<header class="site-head">` +
    `<a class="brand" href="/#/" aria-label="${APP_NAME} — về sảnh">` +
    `<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><use href="#brand-n"/></svg>` +
    `<span>${APP_NAME}</span></a>` +
    `<nav class="top-nav" aria-label="Chính">` +
    NAV.map((n) => topLink(n.route, n.label, n.icon, tabOf(current))).join('') +
    (auth.user?.admin ? topLink('thong-ke', 'Thống kê', 'nav-stats', current) : '') +
    `</nav>` +
    // "Thiết kế" (trang mẫu của design system) không còn trên thanh điều hướng:
    // người chơi không cần nó, và nó làm trang trông như công cụ của dev.
    // Vẫn vào được bằng #/thiet-ke.
    `<div class="site-right">` +
    `<button class="top-link" title="Cài đặt" aria-label="Cài đặt">${icon('nav-settings', 18)}<span>Cài đặt</span></button>` +
    topLink('tai-khoan', shortName(), 'nav-user', current) +
    `</div></header>`
  );
}

const bộQuân = () => PIECE_SETS.find((s) => s.id === shownPrefs().pieces) ?? PIECE_SETS[0];

/**
 * Dòng chân trang. GPL-3 yêu cầu người nhận bản chạy phải được mời xem mã nguồn,
 * nên link tới kho mã là bắt buộc chứ không phải cho đẹp.
 */
function siteFooter(): string {
  return (
    `<footer class="site-foot">` +
    // Link sang các trang đọc được (bài học, luật, khai cuộc): người mới cần, Google cũng lần theo
    `<nav class="foot-links" aria-label="Tìm hiểu thêm">` +
    `<a href="/hoc/">Bài học cờ vua</a><a href="/bai-tap-co-vua/">Bài tập</a><a href="/luat-co-vua/">Luật cờ vua</a>` +
    `<a href="/khai-cuoc/">Khai cuộc</a><a href="/bay-khai-cuoc/">Bẫy khai cuộc</a><a href="/tan-cuoc/">Tàn cuộc</a>` +
    `<a href="/cham-van-co-vua/">Chấm ván</a>` +
    `<a href="https://github.com/Nelson1312-dak/latthe" target="_blank" rel="noopener">Mã nguồn</a>` +
    `<a href="/pieces/sets/LICENSES.txt" target="_blank" rel="noopener">Giấy phép</a>` +
    `<a href="/chinh-sach-rieng-tu/">Quyền riêng tư</a>` +
    `</nav>` +
    `<p class="foot-note">${APP_NAME} là phần mềm tự do theo GPL-3. Engine Stockfish, ` +
    (bộQuân().id === 'chu'
      ? `bộ quân Chữ cái tự vẽ.</p>`
      : `bộ quân ${bộQuân().name} của ${bộQuân().author} (${bộQuân().license}).</p>`) +
    `</footer>`
  );
}

/** Thanh điều hướng dưới đáy, chỉ hiện trên điện thoại. Tài khoản nằm trên header cho đủ chỗ năm mục; Thống kê (chủ trang) vào từ màn Tài khoản. */
function bottomNav(r: string): string {
  const current = tabOf(r); // sảnh là tab Chơi, như siteHeader
  const item = (route: string, label: string, name: IconName) =>
    `<a class="nav-item${route === current ? ' is-active' : ''}" href="#/${route}">${icon(name, 22)}<span>${label}</span></a>`;
  return (
    `<nav class="nav" aria-label="Chính (điện thoại)">` +
    NAV.map((n) => item(n.route, n.label, n.icon)).join('') +
    `</nav>`
  );
}

/* ---------------- Mời đăng nhập ---------------- */

/** Hộp mời đăng nhập, bật lên khi người chưa đăng nhập muốn lưu ván vừa xong. */
function gateDialog(g: Gate): string {
  return (
    `<div class="dialog-backdrop gate-backdrop"><div class="dialog gate" role="dialog" aria-modal="true" aria-label="${esc(g.title)}">` +
    `<h2>${esc(g.title)}</h2><div class="dialog-body">` +
    `<p>${esc(g.text)}</p>` +
    `<div id="gate-google" class="google-btn google-slot"></div>` +
    `<p id="login-error" class="notice notice-danger" hidden></p>` +
    `</div>` +
    (g.guest ? `<div class="dialog-actions"><button class="link-btn" data-gate-guest>${esc(g.guest)}</button></div>` : '') +
    `<button class="btn btn-icon end-close" data-gate-close aria-label="Đóng">${icon('close', 18)}</button>` +
    `</div></div>`
  );
}

/* ---------------- Hồ sơ đi theo tài khoản ---------------- */

/** Việc làm tiếp sau hộp chào mừng (ví dụ: vào ván vừa định chơi). */
let afterWelcome: (() => void) | null = null;
/** Hộp chào mừng đang mở (nổi trên bàn cờ của tab Chơi). */
let welcomeOpen = false;
const needsWelcome = () => Boolean(auth.user && !auth.user.onboarded);

/** Đẩy cài đặt hiện tại lên tài khoản. */
function pushPrefs(): void {
  savePrefsRemote({
    ...prefs(),
    theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
    sound: soundEnabled(),
  });
}

/** Người dùng của lần đồng bộ cài đặt gần nhất, để mỗi lần đăng nhập chỉ làm một lần. */
let prefsUser: number | null = null;

/**
 * Vừa đăng nhập: tài khoản đã có cài đặt thì dùng cài đặt đó (sang máy khác vẫn
 * y như cũ); chưa có thì lưu cài đặt đang dùng lên tài khoản.
 */
function syncPrefsOnLogin(): void {
  const u = auth.user;
  if (!u) {
    prefsUser = null;
    return;
  }
  if (prefsUser === u.id) return;
  prefsUser = u.id;
  const p = serverPrefs;
  if (!p) return pushPrefs();
  if (typeof p.board === 'string' && BOARD_THEMES.some((t) => t.id === p.board)) setPref('board', p.board as BoardTheme);
  if (typeof p.pieces === 'string' && PIECE_SETS.some((s) => s.id === p.pieces)) setPref('pieces', p.pieces as PieceSet);
  fitBoardToPieces(typeof p.board === 'string' && BOARD_THEMES.some((t) => t.id === p.board));
  for (const k of ['coords', 'legal', 'autoQueen', 'assist'] as const) if (typeof p[k] === 'boolean') setPref(k, p[k]);
  if (p.theme === 'dark' || p.theme === 'light') applyTheme(p.theme);
  if (typeof p.sound === 'boolean') setSoundEnabled(p.sound);
}

/**
 * Đăng nhập / đăng xuất / nạp lại người dùng.
 *
 * Mở web ra thì luôn là tab có bàn cờ, không nhảy đi đâu. Chỉ ngay sau khi bấm
 * nút Google, với người mới, mới hiện hộp chào mừng — nổi trên bàn cờ của tab
 * Chơi. Đăng nhập từ hộp mời lúc bấm Chơi thì chào xong là vào ván luôn.
 */
function onAuth(): void {
  syncPrefsOnLogin();
  saveAfterLogin();
  const fresh = consumeJustLoggedIn();
  const g = currentGate();
  if (g && auth.user) closeGate();
  // Thầy cô vừa đăng nhập để tạo lớp thì ở lại trang lớp, không kéo sang bàn cờ
  if (fresh && needsWelcome() && route() !== 'lop') {
    welcomeOpen = true;
    afterWelcome = g?.then ?? null;
    // Đăng nhập từ trang Hồ sơ hay chỗ khác: về tab Chơi, hộp chào nổi trên bàn cờ
    if (route() !== 'choi' && route() !== '') location.hash = '#/choi';
  } else if (g && auth.user) g.then();
  render();
}

/* ---------------- Cài đặt ---------------- */

let settingsOpen = false;

/** Một dòng bật/tắt trong hộp Cài đặt. */
function toggleRow(key: string, label: string, note: string, on: boolean): string {
  return (
    `<button class="pref-row" data-pref="${key}" role="switch" aria-checked="${on}">` +
    `<span class="pref-text"><b>${label}</b><span>${note}</span></span>` +
    `<span class="switch${on ? ' is-on' : ''}" aria-hidden="true"><i></i></span></button>`
  );
}

/**
 * Hộp Cài đặt dùng chung cho mọi màn. Mọi thứ đổi ngay khi bấm, không có nút
 * Lưu: người chơi thấy luôn bàn cờ đổi màu phía sau hộp.
 */
function settingsDialog(): string {
  const p = shownPrefs();
  const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  // Ô mẫu: 2x2 ô cờ. Bàn có vân thì lấy đúng ảnh vân thu nhỏ.
  const ô = (x: number, y: number, light: boolean, t: (typeof BOARD_THEMES)[number]) =>
    t.dots
      ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${t.dark}"/><circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.07" fill="#8d8a83"/>`
      : t.tex
      ? `<image href="/board/${t.tex[light ? 0 : 1]}.webp" x="${x}" y="${y}" width="1" height="1" preserveAspectRatio="none"/>`
      : `<rect x="${x}" y="${y}" width="1" height="1" fill="${light ? t.light : t.dark}"/>`;
  const swatch = BOARD_THEMES.map(
    (t) =>
      `<button class="swatch${p.board === t.id ? ' is-active' : ''}" data-set-board="${t.id}" aria-pressed="${p.board === t.id}" title="${t.name}" aria-label="${t.name}">` +
      `<svg class="swatch-board" viewBox="0 0 2 2" width="44" height="44" aria-hidden="true" shape-rendering="crispEdges">` +
      ô(0, 0, true, t) + ô(1, 0, false, t) + ô(0, 1, false, t) + ô(1, 1, true, t) +
      // Bàn Trắng đen trên nền tối của hộp gần như vô hình: viền mảnh quanh ô mẫu
      (t.dots ? `<rect x="0.02" y="0.02" width="1.96" height="1.96" fill="none" stroke="#6b6862" stroke-width=".04"/>` : '') +
      `</svg><span>${t.name}</span></button>`,
  ).join('');
  const quân = PIECE_SETS.map(
    (s) =>
      `<button class="piece-opt${p.pieces === s.id ? ' is-active' : ''}" data-set-pieces="${s.id}" aria-pressed="${p.pieces === s.id}">` +
      `<img src="/pieces/sets/${s.id}.preview.svg" alt="" width="64" height="32" loading="lazy"><span>${s.name}</span></button>`,
  ).join('');
  return (
    `<div class="dialog-backdrop settings-backdrop"><div class="dialog settings" role="dialog" aria-modal="true" aria-label="Cài đặt">` +
    `<div class="settings-head"><h2>Cài đặt</h2>` +
    `<button class="btn btn-icon" data-close-settings aria-label="Đóng">${icon('close', 18)}</button></div>` +
    `<div class="dialog-body">` +
    `<p class="setup-label">Bộ quân</p><div class="piece-opts">${quân}</div>` +
    `<p class="setup-label">Bàn cờ</p><div class="swatches">${swatch}</div>` +
    `<p class="setup-label">Giao diện</p>` +
    `<div class="seg seg-fill" role="group" aria-label="Giao diện">` +
    `<button class="seg-item${theme === 'dark' ? ' is-active' : ''}" data-set-theme="dark">${icon('moon', 17)} Tối</button>` +
    `<button class="seg-item${theme === 'light' ? ' is-active' : ''}" data-set-theme="light">${icon('sun', 17)} Sáng</button>` +
    `</div>` +
    `<div class="pref-list">` +
    toggleRow('sound', 'Âm thanh', 'Đi quân, ăn quân, chiếu', soundEnabled()) +
    toggleRow('coords', 'Toạ độ', 'a–h, 1–8 ở mép bàn', p.coords) +
    toggleRow('legal', 'Chấm nước đi được', 'Khi cầm quân', p.legal) +
    toggleRow('autoQueen', 'Tự phong Hậu', 'Không hỏi khi phong cấp', p.autoQueen) +
    (canInstall()
      ? `<button class="pref-row" data-install-app><span class="pref-text"><b>Cài lên máy</b>` +
        `<span>Mở như app từ màn hình chính</span></span>${icon('next', 16)}</button>`
      : '') +
    `</div>` +
    (iosHint()
      ? `<p class="pref-keys">iPhone: Safari → Chia sẻ → <b>Thêm vào MH chính</b>.</p>`
      : '') +
    `<p class="pref-keys only-mouse"><kbd>←</kbd> <kbd>→</kbd> lùi/tiến · <kbd>F</kbd> lật bàn · chuột phải kéo: mũi tên, bấm: tô ô ` +
    `(<kbd>Shift</kbd> xanh, <kbd>Ctrl</kbd> đỏ, <kbd>Alt</kbd> lam) · chuột trái: xoá.</p>` +
    `</div><div class="dialog-actions">` +
    `<button class="btn btn-primary" data-close-settings>Xong</button>` +
    `</div></div></div>`
  );
}

/** Màn hình đang hiện, để biết lúc nào người dùng rời khỏi một màn. */
let mànTrước: string | null = null;

/** Tab Chơi đang hiện ván online (đang đánh, hoặc vừa xong mà chưa rời). */
function onlineView(): boolean {
  return playMode() === 'online' && hasLiveGame();
}
const PLAY_ROUTES = ['', 'choi'];

/** Đang đánh trên tab Chơi: thanh điều khiển ván thay thanh điều hướng (điện thoại). */
function gameBarFor(r: string, away: boolean): string {
  if (away || !PLAY_ROUTES.includes(r)) return '';
  if (onlineView()) return onlineBar();
  return playMode() === 'online' ? '' : playBar();
}

/* ---------------- Bàn cờ nổi ---------------- */

/** Trong bàn cờ nổi: đang che bàn cờ bằng tấm trơn (Esc). */
let miniCovered = false;
/** Che / hiện bàn cờ nổi: che thì thu cửa sổ thành thanh ngang, hiện thì trả cỡ cũ. */
function setMiniCovered(v: boolean): void {
  miniCovered = v;
  fitMiniWindow(v);
  render();
}
/** Lúc vừa bỏ tấm che: cú click đi kèm cú nhấn đó không được tính là bấm vào bàn cờ. */
let miniUncoveredAt = 0;

/** Tiêu đề trang chủ viết sẵn trong index.html. */
const TIÊU_ĐỀ_GỐC = document.title || APP_NAME;

/** Bàn cờ nổi chỉ có một màn: bàn cờ chơi với máy. */
function renderMini(): void {
  document.title = APP_NAME;
  const app = document.querySelector<HTMLDivElement>('#app')!;
  app.className = 'app-mini';
  if (playMode() === 'online') {
    app.innerHTML = miniOnline(miniCovered);
    mountOnline(render);
    snapBoards(app);
    return;
  }
  app.innerHTML = miniPlay(miniCovered);
  mountPlay(render);
  snapBoards(app);
  // Ghi ván sau mỗi lần vẽ: đóng cửa sổ lúc nào thì trang chính cũng có ván mới nhất
  saveHandoff(exportPlayState());
}

/** Trang chính, trong lúc bàn cờ đang ở cửa sổ nổi. */
function miniAway(): string {
  return `<div class="screen"><div class="mini-away">
    <span class="mini-away-icon">${icon('float', 28)}</span>
    <h1>Bàn cờ đang ở cửa sổ nổi</h1>
    <p>Đóng cửa sổ nổi là ván quay về đây.</p>
    <button class="btn btn-primary" data-mini-back>Đưa bàn cờ về đây</button>
  </div></div>`;
}

/** Cửa sổ nổi vừa đóng: lấy ván về chơi tiếp ở trang chính. */
function onMiniClosed(): void {
  const h = takeHandoff<PlayHandoff>();
  if (h) importPlayState(h);
  markOnlineEndSeen();
  render();
}

/**
 * Sổ nước đi tự cuộn tới nước đang xem (như chess.com, Lichess): ván dài thì nước mới
 * nằm khuất phía dưới. Chỉ cuộn trong chính sổ nước — không dùng scrollIntoView, vì nó
 * cuộn luôn cả khung app bên ngoài làm trang trượt lên.
 */
function hiệnNướcĐangXem(root: ParentNode, nướcTrước: string | null): void {
  for (const list of root.querySelectorAll<HTMLElement>('.move-list')) {
    const nước = list.querySelector<HTMLElement>('.move.is-current');
    if (!nước) continue;
    const hàng = (nước.closest('.move-row') as HTMLElement | null) ?? nước;
    if (list.scrollHeight > list.clientHeight) {
      // Sổ tự cuộn riêng (lúc đang đánh). Toạ độ trong nội dung của sổ.
      const trên = hàng.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
      const dưới = trên + hàng.offsetHeight;
      if (trên < list.scrollTop) list.scrollTop = trên;
      else if (dưới > list.scrollTop + list.clientHeight) list.scrollTop = dưới - list.clientHeight;
      continue;
    }
    // Sổ hiện đủ dài, cả cột phải cuộn (hết ván, xem lại). Chỉ theo nước khi người
    // chơi đang tua (nước đổi) — lúc vừa hết ván thì để cột ở trên cùng cho thấy kết quả.
    const cột = list.closest<HTMLElement>('.game-side');
    if (!cột || cột.scrollHeight <= cột.clientHeight || nướcTrước === null || nướcTrước === nước.dataset.ply) continue;
    const thanh = cột.querySelector<HTMLElement>('.move-bar')?.offsetHeight ?? 0;
    const c = cột.getBoundingClientRect();
    const h = hàng.getBoundingClientRect();
    if (h.top < c.top) cột.scrollTop -= c.top - h.top;
    else if (h.bottom > c.bottom - thanh) {
      // Đang đọc thẻ "vì sao nước này hỏng" (bấm Tiếp, ◁ ▷) thì đừng cuộn nó khỏi màn để
      // theo sổ nước. Đã kéo xuống đọc sổ rồi thì cứ theo.
      const thẻ = cột.querySelector('.rv-focus .rv-move')?.getBoundingClientRect().top ?? -Infinity;
      if (thẻ < c.top - 1) cột.scrollTop += h.bottom - (c.bottom - thanh);
    }
  }
}

function render(): void {
  if (IS_MINI) {
    renderMini();
    return;
  }
  // Link cũ #/ban (tab Đấu đã gộp vào tab Chơi): về Chơi, chế độ Với người
  if (routeName() === 'ban') {
    setPlayMode('online');
    location.replace('#/choi');
    return;
  }
  // Trang ván được chia sẻ: latbai.vn/van/<id>. Bấm sang mục khác (#/...) thì
  // quay về trang gốc, vì phần còn lại của app chạy theo #.
  const vanId = sharedIdFromPath();
  if (vanId && routeName() !== '') {
    location.replace('/' + location.hash);
    return;
  }
  if (vanId) {
    document.title = `Ván được chia sẻ · ${APP_NAME}`;
    const app = document.querySelector<HTMLDivElement>('#app')!;
    app.className = 'app';
    app.innerHTML = siteHeader('xem-lai') + `<main>${sharedView(vanId)}${siteFooter()}</main>` + bottomNav('xem-lai') +
      (settingsOpen ? settingsDialog() : '');
    mountShared(vanId, render);
    mànTrước = 'xem-lai';
    return;
  }

  // Bài của lớp: #/on-tap?lop=<mã> (học sinh làm), ?chua=<bài> (thầy cô chữa). Để nguyên trên
  // địa chỉ, tải lại trang vẫn đúng bài. Đứng trước các lối mở bài khác vì nó dọn bài cũ.
  setClassLook(syncClassRun(routeName() === 'on-tap' ? routeQuery() : null));

  // Mở thẳng một bài học từ trang công khai: #/hoc?bai=<id>
  if (routeName() === 'hoc') {
    const bài = LESSONS.find((l) => l.id === routeQuery().get('bai'));
    if (bài) {
      startLesson(bài);
      location.replace('#/on-tap');
      return;
    }
  }

  // Mở thẳng một bài tập từ trang bài tập công khai: #/on-tap?bai-tap=<mã>
  if (routeName() === 'on-tap') {
    const mã = routeQuery().get('bai-tap');
    if (mã) {
      startPuzzleId(mã);
      location.replace('#/on-tap');
      return;
    }
  }

  // Tải lại trang giữa lúc luyện nước sai: ván đang luyện chỉ nằm trong trang, không còn nữa
  if (routeName() === 'luyen' && !hasDrill()) {
    location.replace('#/xem-lai');
    return;
  }

  // Đang dở một ván online thì tab Chơi luôn hiện ván đó
  if (live.state && !live.state.over) setPlayMode('online');
  const r = route();
  // Luyện nước sai là đi ra từ bảng chấm rồi quay lại: ván online vừa xong phải còn nguyên đó
  if (r !== 'luyen') {
    if (mànTrước !== null && PLAY_ROUTES.includes(mànTrước) && !PLAY_ROUTES.includes(r)) leaveOnline();
    mànTrước = r;
  }
  if (r !== 'vao-lop') leaveStudentScreen();
  if (r !== 'lop') leaveClassroom();
  const screen = SCREENS[r];
  // Trang chủ giữ nguyên tiêu đề trong index.html (tiêu đề cho Google, có từ khoá)
  document.title = r ? `${screen.title} · ${APP_NAME}` : TIÊU_ĐỀ_GỐC;
  const app = document.querySelector<HTMLDivElement>('#app')!;
  app.className = 'app';
  const away = miniOpen() && PLAY_ROUTES.includes(r);
  // Vẽ lại cùng một màn (đi một nước, bấm ◁ ▷): giữ chỗ đang cuộn của cột phải
  const cuộnCũ = app.dataset.route === r ? (app.querySelector<HTMLElement>('.game-side')?.scrollTop ?? 0) : 0;
  const nướcCũ = app.dataset.route === r ? (app.querySelector<HTMLElement>('.move-list .move.is-current')?.dataset.ply ?? null) : null;
  // Bấm "Tiếp" (khoảnh khắc sau) bằng bàn phím: vẽ lại thay nút mới, giữ tiêu điểm ở đó
  const đangỞTiếp = document.activeElement?.classList.contains('rv-next') ?? false;
  if (r === 'xem-lai') enterReview(app.dataset.route !== r && app.dataset.route !== 'luyen');
  app.innerHTML =
    siteHeader(r) +
    `<main>${away ? miniAway() : screen.render()}${siteFooter()}</main>` +
    (gameBarFor(r, away) || bottomNav(r)) +
    (settingsOpen ? settingsDialog() : '') +
    (currentGate() && !auth.user ? gateDialog(currentGate()!) : '') +
    (welcomeOpen && auth.user ? welcomeDialog() : '');
  if ((r === 'choi' || r === '') && !away) {
    if (onlineView()) mountOnline(render);
    else {
      mountPlay(render);
      // Chế độ Với người: mở luồng tới server để tìm trận / nhận lời mời
      if (playMode() === 'online') mountOnline(render);
    }
  }
  app.dataset.route = r;
  const cột = app.querySelector<HTMLElement>('.game-side');
  if (cột && cuộnCũ) cột.scrollTop = cuộnCũ;
  hiệnNướcĐangXem(app, nướcCũ);
  if (đangỞTiếp) {
    // Hết khoảnh khắc thì nút "Tiếp" không còn: về ô của khoảnh khắc đang xem
    app.querySelector<HTMLElement>('.rv-next, .rv-chip.is-current')?.focus({ preventScroll: true });
  }
  if (r === 'xem-lai') mountReview(render);
  if (r === 'luyen') mountDrill(render);
  if (r === 'on-tap') mountTrain(render);
  if (r === 'tai-khoan') mountAccount(render);
  if (r === 'thong-ke') mountStats(render);
  if (r === 'hoc') mountLearn(render);
  if (r === 'lop') mountClassroom(render);
  if (r === 'vao-lop') mountStudent(render);
  if (r === 'huan-luyen') mountCoach(render);
  if (r === '' || r === 'choi') mountHome(render);
  snapBoards(app);
  // Nút Google ở bất cứ chỗ nào có chỗ cho nó: trang Đăng nhập, hộp mời đăng nhập
  if (!auth.user && !auth.offline) {
    const nhúng = inAppBrowser();
    for (const slot of document.querySelectorAll<HTMLElement>('.google-slot')) {
      if (nhúng) slot.insertAdjacentHTML('beforebegin', inAppNote(nhúng, slot));
      void renderGoogleButton(slot, showLoginError);
    }
  }
}

/**
 * Mở từ Zalo, Messenger...: Google có thể chặn đăng nhập, chỉ cách sang trình duyệt của máy.
 * Riêng hộp mời lưu ván thì không: ván chỉ nằm trong trang đang mở, sang chỗ khác là mất.
 */
function inAppNote(app: string, slot: HTMLElement): string {
  const chặn = `Google có thể chặn đăng nhập trong ${app}.`;
  if (slot.closest('.gate')) return `<p class="in-app">${chặn} Không vào được thì đóng hộp này và bấm Sao chép PGN để giữ ván.</p>`;
  const chỗ = app === 'Zalo' ? 'ở góc trên' : 'ở góc màn hình';
  return (
    `<div class="in-app"><p>${chặn} Bấm dấu ⋯ ${chỗ}, chọn mở bằng trình duyệt.</p>` +
    `<button class="btn btn-secondary" data-copy-here><span>Chép link trang này</span></button>` +
    `<p class="muted">Không thấy mục đó thì chép link, dán vào Chrome hoặc Safari.</p></div>`
  );
}

function showLoginError(msg: string): void {
  const el = document.querySelector<HTMLElement>('#login-error');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
}

/* ---------------- Giao diện sáng/tối ---------------- */

export function applyTheme(theme: 'dark' | 'light'): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch {
    /* chế độ riêng tư: bỏ qua */
  }
}

function initTheme(): void {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem('theme');
  } catch {
    /* bỏ qua */
  }
  // Giao diện tối là mặc định (xem docs/DESIGN.md); người dùng đổi thì nhớ lựa chọn đó.
  applyTheme(saved === 'light' ? 'light' : 'dark');
}

/* ---------------- Bắt sự kiện ---------------- */

document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;

  // Bấm vào ô link chia sẻ thì chọn hết (không dùng onclick viết trong HTML: CSP chặn)
  if (el instanceof HTMLInputElement && el.matches('[data-select-all]')) el.select();

  // Hộp mời đăng nhập: chơi luôn không lưu, hoặc đóng
  const g = currentGate();
  if (g && el.closest('[data-gate-guest]')) {
    closeGate();
    g.then();
    render();
    return;
  }
  if (g && (el.closest('[data-gate-close]') || el.classList.contains('gate-backdrop'))) {
    closeGate();
    render();
    return;
  }

  // Hộp chào mừng: lưu xong thì vào ván (nếu đang định chơi) với cấp máy hợp trình độ
  if (
    welcomeOpen &&
    handleWelcomeClick(el, render, (bot) => {
      if (bot) setBotLevel(bot);
      welcomeOpen = false;
      const after = afterWelcome;
      afterWelcome = null;
      after?.();
      render();
    })
  )
    return;

  const chépLink = el.closest<HTMLElement>('[data-copy-here]');
  if (chépLink) {
    void copyText(location.href).then((ok) => {
      if (ok) chépLink.querySelector('span')!.replaceChildren('Đã chép');
      else if (!document.querySelector('.in-app input')) {
        chépLink.insertAdjacentHTML('afterend', `<input class="field" readonly aria-label="Link trang này" value="${esc(location.href)}">`);
        document.querySelector<HTMLInputElement>('.in-app input')!.select();
      }
    });
    return;
  }

  if (route() === 'lop' && handleClassroomClick(el, render)) return;
  if (route() === 'vao-lop' && handleStudentClick(el, render)) return;

  if (route() === 'thong-ke' && handleStatsClick(el, render)) return;
  if (route() === 'thong-ke' && el.closest('[data-stats-refresh]')) {
    refreshStats(render);
    render();
    return;
  }

  // Màn Hồ sơ: đổi tên, xoá tài khoản
  if (
    route() === 'tai-khoan' &&
    handleAccountClick(el, render, () => {
      resetHome();
      resetLearn();
      location.hash = '#/';
      render();
    })
  )
    return;

  // Cài đặt: mở, đóng (nút Xong hoặc bấm ra ngoài), và từng tuỳ chọn
  if (el.closest('button[title="Cài đặt"]')) {
    settingsOpen = true;
    render();
    return;
  }
  if (settingsOpen && (el.closest('[data-close-settings]') || el.classList.contains('settings-backdrop'))) {
    settingsOpen = false;
    render();
    return;
  }
  if (el.closest('[data-install-app]')) {
    void installApp().then(() => render());
    return;
  }
  const pref = el.closest<HTMLElement>('[data-pref]');
  if (pref) {
    const key = pref.dataset.pref as keyof Prefs | 'sound';
    if (key === 'sound') setSoundEnabled(!soundEnabled());
    else if (key === 'coords' || key === 'legal' || key === 'autoQueen' || key === 'assist') setPref(key, !prefs()[key]);
    pushPrefs();
    render();
    return;
  }

  const bộ = el.closest<HTMLElement>('[data-set-pieces]');
  if (bộ) {
    if (PIECE_SETS.some((s) => s.id === bộ.dataset.setPieces)) {
      pickLook('pieces', bộ.dataset.setPieces as PieceSet);
    }
    pushPrefs();
    render();
    return;
  }
  const themed = el.closest<HTMLElement>('[data-set-theme], [data-set-board]');
  if (themed) {
    if (themed.dataset.setTheme) applyTheme(themed.dataset.setTheme as 'dark' | 'light');
    if (themed.dataset.setBoard) {
      // Trang mẫu thiết kế có bàn cờ mẫu riêng; ở mọi màn khác đây là tuỳ chọn của người chơi
      if (BOARD_THEMES.some((t) => t.id === themed.dataset.setBoard)) {
        pickLook('board', themed.dataset.setBoard as BoardTheme);
      }
      else document.documentElement.dataset.board = themed.dataset.setBoard;
    }
    pushPrefs();
    render();
    return;
  }

  // Bàn cờ nổi: che / hiện bàn cờ (tấm che tự mở khi vừa chạm, xem pointerdown bên dưới)
  if (IS_MINI && el.closest('[data-mini-hide]')) {
    setMiniCovered(!miniCovered);
    return;
  }
  // Trang chính: mở bàn cờ nổi (mang theo ván đang dở), hoặc đưa nó về
  if (!IS_MINI && el.closest('button[title="Bàn cờ nổi"]')) {
    // Với máy: ván đang dở đi theo cửa sổ. Với người: ván nằm trên server, cửa sổ tự nối vào.
    const chếĐộ = playMode();
    saveHandoff(chếĐộ === 'machine' ? exportPlayState() : null);
    void openMini(onMiniClosed, chếĐộ).then((ok) => {
      if (ok) ping('mini_open');
      if (ok && chếĐộ === 'machine') resetPlay();
      if (!ok) saveHandoff(null);
      render();
    });
    return;
  }
  if (el.closest('[data-mini-back]')) {
    closeMini();
    return;
  }

  // Bảng chấm: bấm một nước nên đi thì mũi tên trên bàn cờ chỉ nước đó
  const nênĐi = el.closest<HTMLElement>('[data-best]');
  if (nênĐi) {
    const i = Number(nênĐi.dataset.best);
    pickBestMove(i);
    render();
    document.querySelector<HTMLElement>(`[data-best="${i}"]`)?.focus({ preventScroll: true });
    return;
  }

  // Bảng chấm nào cũng có nút này: tab Chấm ván, tab Chơi sau ván, ván online
  if (el.closest('[data-drill]')) {
    const xem = shownReview();
    if (xem && startDrill(xem.result, xem.view, location.hash || '#/choi')) location.hash = '#/luyen';
    return;
  }
  if (route() === 'luyen' && handleDrillClick(el, render)) return;

  // Màn chơi và màn xem lại tự lo các nút của chúng
  if ((route() === 'xem-lai' || sharedIdFromPath()) && handleReviewClick(el, render)) return;
  // Đổi bên đang xem ở bảng chấm hiện ngay sau ván (tab Chơi, ván online)
  const bên = el.closest<HTMLElement>('[data-review-view]');
  if (bên) {
    pickReviewView((bên.dataset.reviewView || null) as Side | null);
    render();
    // Tới luôn lỗi đầu tiên của bên vừa chọn
    document.querySelector<HTMLElement>('.rv .rv-chip')?.click();
    focusReviewView();
    return;
  }
  if (route() === 'choi' || route() === '') {
    if (onlineView()) {
      if (handleOnlineClick(el, render)) return;
    } else {
      if (handlePlayClick(el, render)) return;
      if (playMode() === 'online' && handleOnlineClick(el, render)) return;
    }
  }
  if (route() === 'on-tap' && handleTrainClick(el, render)) return;
  if (route() === 'hoc' && handleLearnClick(el)) return;
  if (route() === 'huan-luyen' && handleCoachClick(el, render)) return;

  // Bài tập của ngày (nút ở màn Ôn tập): mở đúng bài đó
  if (el.closest('[data-daily]')) {
    const p = currentDaily()?.puzzle;
    if (p) {
      startDaily(p);
      // Đang ở Ôn tập rồi thì đổi hash không có tác dụng: tự vẽ lại
      if (route() === 'on-tap') render();
      else location.hash = '#/on-tap';
    }
    return;
  }

  // Ô có data-go thì chuyển màn
  const go = el.closest<HTMLElement>('[data-go]');
  if (go?.dataset.go) {
    location.hash = `#/${go.dataset.go}`;
    return;
  }

  const btn = el.closest<HTMLButtonElement>('button');
  if (!btn) return;
  const label = btn.textContent?.trim();
  if (btn.title === 'Âm thanh') {
    setSoundEnabled(!soundEnabled());
    pushPrefs();
    render();
  } else if (label === 'Đăng xuất') {
    void logout().then(() => {
      resetAccount();
      resetCoach();
      resetHome();
      resetLearn();
      render();
    });
  } else if (label === 'Vào thử') {
    const name = document.querySelector<HTMLInputElement>('#dev-name')?.value.trim() || 'Nelson';
    btn.disabled = true;
    void devLogin(name)
      .then(() => {
        location.hash = '#/';
        render();
      })
      .catch((err: Error) => {
        btn.disabled = false;
        showLoginError(err.message);
      });
  }
});

// Tấm che của bàn cờ nổi: mở ngay lúc vừa nhấn chuột, không chờ đủ một cú click
// (click hỏng nếu giữa lúc nhấn và nhả màn hình bị vẽ lại, hoặc cửa sổ nổi chưa
// được chọn — bấm mãi không mở là đúng lỗi người chơi đã gặp).
// Cùng lý do, bấm vào bàn cờ lúc chưa vào ván là bắt đầu ván ngay khi nhấn: bàn
// cờ tự vẽ lại lúc nhấn chuột nên cú click không bao giờ tới được đây. Bắt ở pha
// capture (trước bàn cờ), vì sau đó ô vừa bấm đã bị gỡ khỏi trang.
/** Cú nhấn đang chờ xem là chạm hay vuốt (bàn to, trước ván). */
let tap: { x: number; y: number; at: number } | null = null;
document.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const t = e.target as HTMLElement;
  // Bàn to, cầm Đen hay bốc thăm: chạm vào bàn cờ là vào ván (cầm Trắng thì cứ đi nước đầu)
  // Chờ tới lúc nhấc tay mới tính: vuốt để cuộn trang cũng bắt đầu bằng một cú nhấn lên bàn
  if (!IS_MINI) {
    tap = PLAY_ROUTES.includes(route()) && t.closest('#board') && tapStarts() ? { x: e.clientX, y: e.clientY, at: performance.now() } : null;
    return;
  }
  if (miniCovered && t.closest('[data-mini-cover]')) {
    e.preventDefault();
    miniUncoveredAt = performance.now();
    setMiniCovered(false);
    return;
  }
  // Bàn cờ nổi chưa vào ván: bấm vào bàn cờ là vào ván luôn, khỏi tìm nút Chơi
  if (playMode() === 'machine' && !miniCovered && !playStarted() && t.closest('#board') && performance.now() - miniUncoveredAt > 500) {
    startBotGame();
    render();
  }
}, true);

document.addEventListener(
  'pointerup',
  (e) => {
    const t0 = tap;
    tap = null;
    if (!t0 || !tapStarts() || performance.now() - t0.at > 500 || Math.hypot(e.clientX - t0.x, e.clientY - t0.y) > 8) return;
    startBotGame();
    render();
  },
  true,
);
document.addEventListener('pointercancel', () => (tap = null), true);

/* ---------------- Gửi biểu mẫu (Lớp học cờ, Chấm ván) ---------------- */

document.addEventListener('input', (e) => {
  if (route() === 'xem-lai') handleReviewInput(e, render);
});
document.addEventListener('paste', (e) => {
  if (route() === 'xem-lai') handleReviewPaste(e, render);
});

document.addEventListener('submit', (e) => {
  const f = e.target as HTMLFormElement;
  if (f.matches('[data-pgn-form], [data-out-form]')) {
    e.preventDefault();
    handleReviewSubmit(f, render);
    return;
  }
  if (!f.matches('[data-class-form]')) return;
  e.preventDefault();
  if (route() === 'lop') handleClassroomSubmit(f, render);
  else handleStudentSubmit(f, render);
});

/* ---------------- Phím tắt ---------------- */

/**
 * Lùi/tiến nước bằng phím mũi tên, như Lichess và chess.com. Bấm đúng cái nút
 * đang có trên màn (theo title), nên màn nào có sổ nước là chạy, khỏi viết riêng.
 */
const KEYS: Record<string, string> = {
  ArrowLeft: 'Lùi một nước',
  ArrowRight: 'Tiến một nước',
  Home: 'Về đầu ván',
  End: 'Tới nước mới nhất',
  f: 'Lật bàn cờ',
  F: 'Lật bàn cờ',
};

document.addEventListener('keydown', (e) => {
  // Bàn cờ nổi: Esc che bàn cờ ngay, bấm lại là mở
  if (IS_MINI && e.key === 'Escape') {
    setMiniCovered(!miniCovered);
    return;
  }
  if (e.key === 'Escape' && settingsOpen) {
    settingsOpen = false;
    render();
    return;
  }
  // Esc đóng hộp thoại hết ván
  if (e.key === 'Escape') {
    const x = document.querySelector<HTMLElement>('[data-end-close]');
    if (x) {
      x.click();
      return;
    }
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target as HTMLElement;
  // Đang gõ chữ, hoặc đang đi quân bằng bàn phím trên bàn cờ, thì để yên
  if (t.closest('input, textarea, select, [contenteditable], [role="application"]')) return;
  const title = KEYS[e.key];
  if (!title) return;
  const btn = document.querySelector<HTMLButtonElement>(`button[title="${title}"]:not(:disabled)`);
  if (!btn) return;
  e.preventDefault();
  btn.click();
});

installApiHeader();
initTheme();
applyPrefs();
onAuthChange(onAuth);
window.addEventListener('hashchange', render);
if (IS_MINI) {
  // Bàn cờ nổi để chơi ở chỗ làm: không kêu, không hỏi đăng nhập (đã đăng nhập
  // thì ván vẫn được lưu), và nhận ván với máy đang dở từ trang chính.
  muteHere();
  setPlayMode(MINI_MODE);
  if (MINI_MODE === 'machine') {
    const h = takeHandoff<PlayHandoff>();
    if (h) importPlayState(h);
  }
} else {
  resumeSavedGame();
  initPwa(() => {
    if (settingsOpen) render();
  });
}
// Link lớp học /vao-lop/?ma=..., /lop-mau/ là trang tĩnh trong public/ (mo-app.js chuyển vào
// app). Khi trả về vỏ app thay vì trang đó (service worker lúc mạng yếu, máy thử) thì tự chuyển.
const lốiTắt = /^\/(vao-lop|lop-mau)\/?$/.exec(location.pathname)?.[1];
if (lốiTắt) location.replace(lốiTắt === 'lop-mau' ? '/#/lop?id=mau' : `/#/vao-lop${location.search}`);
render();
void loadMe();
if (!IS_MINI) {
  pingVisit();
  // Đang ở mục nào (cho bảng Thống kê trực tiếp): ván online tính riêng
  startPresence(() => {
    const r = route();
    // Học sinh làm bài của lớp: cả lớp mở cùng lúc, 45 giây báo một lần thì hết hạn mức ngrok
    if (r === 'vao-lop' || (r === 'on-tap' && routeQuery().has('lop'))) return null;
    if (r === '' || r === 'choi') return onlineView() || playMode() === 'online' ? 'online' : 'choi';
    return r === 'luyen' ? 'xem-lai' : r;
  });
}
