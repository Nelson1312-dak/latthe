// Tuỳ chọn hiển thị của người chơi: màu bàn cờ, toạ độ, chấm nước đi, tự phong Hậu.
// Lưu trong trình duyệt (localStorage), không gửi lên server.
//
// Phần hiển thị (màu bàn, toạ độ, chấm) đặt thành thuộc tính trên <html> để CSS
// tự lo — không phải truyền tuỳ chọn qua từng màn hình có bàn cờ.

import { setDiscPieces } from '../board/Board.ts';
import { loadPieces } from '../board/sprite.ts';

export type BoardTheme =
  | 'green'
  | 'wood'
  | 'blue'
  | 'stone'
  | 'walnut'
  | 'olive'
  | 'sand'
  | 'teal'
  | 'purple'
  | 'coral'
  | 'tex-wood'
  | 'tex-rosewood'
  | 'tex-marble'
  | 'tex-slate'
  | 'tex-book'
  | 'mono';

/**
 * Bộ quân (public/pieces/sets, dựng bằng scripts/build-pieces.mjs). Bộ nào cũng do
 * hoạ sĩ vẽ, giấy phép mở — ghi công ở chân trang và trong LICENSES.txt.
 */
export const PIECE_SETS = [
  // Mặc định, đứng đầu ô chọn
  { id: 'merida', name: 'Merida', author: 'Armando Hernandez Marroquin', license: 'GPLv2+' },
  // Tự vẽ (scripts/build-letter-pieces.mjs): vòng tròn có chữ, đi cùng bàn Trắng đen
  { id: 'chu', name: 'Chữ cái', author: 'Lật Cờ', license: 'GPL-3' },
  { id: 'celtic', name: 'Celtic', author: 'Maurizio Monge', license: 'MIT' },
  { id: 'papercut', name: 'Papercut', author: 'Nikolay Anzarov', license: 'CC BY 4.0' },
  { id: 'fantasy', name: 'Fantasy', author: 'Maurizio Monge', license: 'MIT' },
  { id: 'spatial', name: 'Spatial', author: 'Maurizio Monge', license: 'MIT' },
  { id: 'chessnut', name: 'Chessnut', author: 'Alexis Luengas', license: 'Apache 2.0' },
  { id: 'mpchess', name: 'MPChess', author: 'Maxime Chupin', license: 'GPLv3+' },
  { id: 'cburnett', name: 'Cburnett', author: 'Colin M.L. Burnett', license: 'CC BY-SA 3.0' },
] as const;
export type PieceSet = (typeof PIECE_SETS)[number]['id'];

export interface Prefs {
  board: BoardTheme;
  /** Bộ quân cờ. */
  pieces: PieceSet;
  /** Chữ a–h, 1–8 ở mép bàn cờ. */
  coords: boolean;
  /** Chấm các ô đi được khi cầm quân. */
  legal: boolean;
  /** Tốt đi tới hàng cuối thì thành Hậu luôn, không hỏi. */
  autoQueen: boolean;
  /** Trợ lý khi chơi với máy: đi hỏng thì máy dừng lại, chỉ nước tốt hơn trên bàn cờ. */
  assist: boolean;
}

/**
 * Chủ đề bàn cờ. `light`/`dark` là màu đặc (ô mẫu, toạ độ); bàn có vân (`tex`) thì ô
 * cờ tô bằng ảnh vân sinh từ scripts/build-boards.mjs: một tấm cho cả bàn, nên vân
 * chạy liền qua các ô như bàn thật.
 */
export const BOARD_THEMES: {
  id: BoardTheme;
  name: string;
  light: string;
  dark: string;
  tex?: [string, string];
  /** Bàn một màu, mỗi ô một dấu chấm giữa (bàn cờ chữ, như sách và bàn tập). */
  dots?: string;
}[] = [
  // Mặc định, đứng đầu ô chọn
  { id: 'green', name: 'Xanh lá', light: '#ebecd0', dark: '#739552' },
  // Trắng đen: nền than một màu, không kẻ ô sáng tối; ô trống
  // có dấu chấm. Đi với bộ quân Chữ cái.
  { id: 'mono', name: 'Trắng đen', light: '#2a2926', dark: '#2a2926', dots: '#4a4843' },
  { id: 'tex-wood', name: 'Gỗ thật', light: '#e3c796', dark: '#7b4f2f', tex: ['maple', 'walnut'] },
  { id: 'tex-rosewood', name: 'Hồng mộc', light: '#ead6ad', dark: '#6b3121', tex: ['boxwood', 'rosewood'] },
  { id: 'tex-marble', name: 'Cẩm thạch', light: '#e9e7e1', dark: '#4f7564', tex: ['marble-white', 'marble-green'] },
  { id: 'tex-slate', name: 'Đá xám', light: '#e9e7e1', dark: '#6e6f73', tex: ['marble-white', 'marble-grey'] },
  { id: 'tex-book', name: 'Sách cờ', light: '#f1ead9', dark: '#b7ae9c', tex: ['paper', 'paper-hatch'] },
  { id: 'wood', name: 'Gỗ sáng', light: '#ead8b6', dark: '#b08a62' },
  { id: 'walnut', name: 'Óc chó', light: '#e6cfa8', dark: '#8e6141' },
  { id: 'blue', name: 'Xanh dương', light: '#dee3e6', dark: '#8ca2ad' },
  { id: 'stone', name: 'Đá', light: '#dadfe3', dark: '#8697a6' },
  { id: 'olive', name: 'Ô liu', light: '#e6e3c8', dark: '#878752' },
  { id: 'sand', name: 'Cát', light: '#f1e4c6', dark: '#c49d6e' },
  { id: 'teal', name: 'Ngọc', light: '#dce8e3', dark: '#5a8a7f' },
  { id: 'purple', name: 'Tím', light: '#e5e0ec', dark: '#81719f' },
  { id: 'coral', name: 'San hô', light: '#f0dfd2', dark: '#b97a63' },
];

// Mặc định từ 30/12/2026: quân hình trên bàn Xanh lá, vì trẻ em và người mới chưa đọc được
// K Q R B N. Trước đó (17–29/12) là bàn Trắng đen với quân Chữ cái; ai đã lưu cài đặt thì giữ
// nguyên. Có toạ độ, có chấm, hỏi khi phong cấp.
const DEFAULT: Prefs = { board: 'green', pieces: 'merida', coords: true, legal: true, autoQueen: false, assist: true };

/**
 * Bàn Trắng đen chỉ đi với bộ Chữ cái: quân hình màu Đen chìm vào nền tối. Ai đã tự
 * chọn bộ quân hình (mà chưa từng chọn bàn) thì giữ quân, đổi bàn về Xanh lá.
 */
function fitPair(p: Prefs, boardChosen: boolean): Prefs {
  if (p.board !== 'mono' || p.pieces === 'chu') return p;
  return boardChosen ? { ...p, pieces: 'chu' } : { ...p, board: 'green' };
}

let current: Prefs = load();

function load(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem('prefs') ?? '{}') as Partial<Prefs>;
    const chosen = BOARD_THEMES.some((t) => t.id === raw.board);
    return fitPair({
      board: chosen ? raw.board! : raw.pieces === 'chu' ? 'mono' : DEFAULT.board,
      pieces: PIECE_SETS.some((s) => s.id === raw.pieces) ? raw.pieces! : DEFAULT.pieces,
      coords: typeof raw.coords === 'boolean' ? raw.coords : DEFAULT.coords,
      legal: typeof raw.legal === 'boolean' ? raw.legal : DEFAULT.legal,
      autoQueen: typeof raw.autoQueen === 'boolean' ? raw.autoQueen : DEFAULT.autoQueen,
      assist: typeof raw.assist === 'boolean' ? raw.assist : DEFAULT.assist,
    }, chosen);
  } catch {
    return { ...DEFAULT };
  }
}

/** Sau khi nhận cài đặt từ tài khoản: chữa cặp bàn tối + quân hình (xem fitPair). */
export function fitBoardToPieces(boardChosen: boolean): void {
  const next = fitPair(current, boardChosen);
  if (next.board !== current.board) setPref('board', next.board);
  if (next.pieces !== current.pieces) setPref('pieces', next.pieces);
}

export function prefs(): Readonly<Prefs> {
  return current;
}

/* ---------------- Quân hình cho bài của lớp ---------------- */

// Trẻ 6–14 tuổi học trên quân thật, chưa quen K Q R B N. Khi làm bài của lớp mà máy đang để
// bộ Chữ cái (máy của người lớn, chẳng hạn) thì bàn cờ MƯỢN quân hình. Chỉ đổi cách hiện: cài đặt của
// người dùng không bị ghi đè, rời bài là bàn cờ trở lại như cũ.
const CLASS_LOOK = { board: 'green', pieces: 'merida' } as const;
/** Người dùng tự chọn lại quân chữ ngay trong bài của lớp: tôn trọng, nhớ trên máy này. */
const KEEP_LETTERS = 'lop-quan-chu';
let classLook = false;

const keepLetters = (): boolean => {
  try {
    return localStorage.getItem(KEEP_LETTERS) === '1';
  } catch {
    return false;
  }
};

/** Bật khi đang mở một bài của lớp. Gọi trước mỗi lần vẽ. */
export function setClassLook(on: boolean): void {
  const next = on && !keepLetters();
  if (next === classLook) return;
  classLook = next;
  applyPrefs();
}

/** Bàn cờ và bộ quân đang HIỆN; khác prefs() khi bài của lớp mượn quân hình. */
export function shownPrefs(): Readonly<Prefs> {
  return classLook && current.pieces === 'chu' ? { ...current, ...CLASS_LOOK } : current;
}

/** Người dùng tự chọn bàn cờ hoặc bộ quân trong Cài đặt: chọn trên cái đang thấy. */
export function pickLook(key: 'board' | 'pieces', value: BoardTheme | PieceSet): void {
  if (value === shownPrefs()[key]) return; // bấm lại đúng ô đang chọn: không đổi gì
  if (classLook && (value === 'chu' || value === 'mono')) {
    classLook = false;
    try {
      localStorage.setItem(KEEP_LETTERS, '1');
    } catch {
      /* chế độ riêng tư: không nhớ được */
    }
  } else current = shownPrefs();
  setPref(key, value as never);
  // Bàn Trắng đen và bộ Chữ cái đi thành cặp (xem fitPair): đổi một bên thì bên kia theo
  if (key === 'pieces') {
    keepPieces(null);
    if (value !== 'chu' && current.board === 'mono') setPref('board', 'green');
  } else if (value === 'mono') {
    if (current.pieces !== 'chu') {
      keepPieces(current.pieces);
      setPref('pieces', 'chu');
    }
  } else if (current.pieces === 'chu' && keptPieces()) {
    // Chạm thử Trắng đen rồi quay về bàn khác: trả lại bộ quân cũ, không để kẹt quân chữ
    setPref('pieces', keptPieces()!);
    keepPieces(null);
  }
}

/** Bộ quân đang dùng trước khi bàn Trắng đen tự đổi sang Chữ cái. */
const KEPT = 'quan-truoc';
function keepPieces(p: PieceSet | null): void {
  try {
    if (p) localStorage.setItem(KEPT, p);
    else localStorage.removeItem(KEPT);
  } catch {
    /* chế độ riêng tư: không nhớ được */
  }
}
function keptPieces(): PieceSet | null {
  try {
    const p = localStorage.getItem(KEPT);
    return PIECE_SETS.find((s) => s.id === p)?.id ?? null;
  } catch {
    return null;
  }
}

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): void {
  current = { ...current, [key]: value };
  try {
    localStorage.setItem('prefs', JSON.stringify(current));
  } catch {
    /* chế độ riêng tư: chỉ nhớ trong phiên này */
  }
  applyPrefs();
}

/** Đặt tuỳ chọn hiển thị lên <html> để CSS dùng. */
export function applyPrefs(): void {
  const d = document.documentElement.dataset;
  const { board, pieces } = shownPrefs();
  d.board = board;
  applyBoardTexture(board);
  setDiscPieces(pieces === 'chu');
  void loadPieces(pieces).catch((err) => console.error(err));
  d.coords = current.coords ? 'on' : 'off';
  d.legal = current.legal ? 'on' : 'off';
}

/**
 * Bàn có vân: hai <pattern> (ô sáng, ô tối) phủ cả bàn 400x400 (hệ toạ độ của
 * src/board/Board.ts), đặt vào trang để ô cờ tô `fill: url(#tex-light)`. Chỉ nạp
 * ảnh của chủ đề đang dùng; bàn màu đặc thì gỡ đi.
 */
function applyBoardTexture(id: BoardTheme): void {
  const theme = BOARD_THEMES.find((x) => x.id === id);
  const t = theme?.tex;
  let host = document.getElementById('board-tex');
  // Bàn chấm: cùng chỗ cắm <pattern> như bàn có vân, mẫu là một ô 50x50 (cỡ ô của
  // src/board/Board.ts) có chấm ở giữa, nên chấm rơi đúng tâm từng ô.
  if (theme?.dots) {
    const key = `dots/${theme.dark}/${theme.dots}`;
    if (host?.dataset.tex === key) return;
    if (!host) {
      host = document.createElement('div');
      host.id = 'board-tex';
      host.setAttribute('aria-hidden', 'true');
      host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
      document.body.prepend(host);
    }
    host.dataset.tex = key;
    const pat = (name: string) =>
      `<pattern id="${name}" patternUnits="userSpaceOnUse" width="50" height="50">` +
      `<rect class="mono-sq" width="50" height="50" fill="${theme.dark}"/><circle cx="25" cy="25" r="1.6" fill="${theme.dots}"/></pattern>`;
    host.innerHTML = `<svg width="0" height="0"><defs>${pat('tex-light')}${pat('tex-dark')}</defs></svg>`;
    return;
  }
  if (!t) {
    host?.remove();
    return;
  }
  const key = t.join('/');
  if (host?.dataset.tex === key) return;
  if (!host) {
    host = document.createElement('div');
    host.id = 'board-tex';
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.prepend(host);
  }
  host.dataset.tex = key;
  const pat = (name: string, img: string) =>
    `<pattern id="${name}" patternUnits="userSpaceOnUse" width="400" height="400">` +
    `<image href="/board/${img}.webp" width="400" height="400" preserveAspectRatio="none"/></pattern>`;
  host.innerHTML = `<svg width="0" height="0"><defs>${pat('tex-light', t[0])}${pat('tex-dark', t[1])}</defs></svg>`;
}
