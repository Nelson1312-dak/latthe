// Đọc ván dán từ nơi khác (chess.com, Lichess). Người ta dán đủ kiểu: PGN đầy đủ, một đoạn trong
// PGN, danh sách nước chép thẳng từ trang (mỗi nước một dòng, kèm giờ), có lẫn lời nhắn. Việc của
// máy là tự nhặt nước đi ra, không bắt người dùng chép cho đúng kiểu.
//
// Hai chuyện hay gặp khi chép thẳng danh sách nước:
//  - Thứ tự lộn xộn (chép theo cột): xếp lại theo số nước, hoặc ghép cột Trắng với cột Đen.
//  - Mất hình quân: chess.com vẽ quân bằng hình nên "Nf3" chép ra chỉ còn "f3". Thử mọi cách đọc
//    hợp luật, lấy cách hợp lý nhất và báo những nước còn mơ hồ.
//
// Mọi thứ ở đây do người dùng dán vào: tên, Elo phải thoát HTML khi hiện ra.

import { Chess } from 'chess.js';
import { Game, type EndReason, type Side } from '../../shared/chess.ts';

export interface ImportedGame {
  /** PGN sạch, chỉ còn các nước. */
  pgn: string;
  /** Số nước đi đã đọc được (tính từng bên). */
  plies: number;
  names: { w: string; b: string };
  ratings: Partial<Record<Side, number>>;
  winner: Side | 'draw' | null;
  reason: EndReason | null;
  /** Điều người dùng cần biết: chỉ đọc được một phần, hay có nước phải đoán. */
  note: string;
  /** Những nước đoán mà chưa chắc (chỉ có khi phần dán mất hình quân). */
  unsure: { no: string; san: string; side: Side }[];
}

interface Token {
  /** K Q R B N, rỗng là Tốt hoặc bị mất chữ. */
  piece: string;
  from: string;
  takes: boolean;
  to: string;
  promo: string;
  check: boolean;
  castle: string;
  raw: string;
  /** Vị trí theo số nước ghi kèm: 0 là nước đầu của Trắng. null là không ghi. */
  slot: number | null;
}

const MAX = 60_000;
const KẾT: Record<string, Side | 'draw'> = { '1-0': 'w', '0-1': 'b', '1/2-1/2': 'draw', '½-½': 'draw' };
/** Ký hiệu quân Unicode (U+2654 Vua trắng … U+265F Tốt đen) hay có trong ván chép từ web: chỉ để đọc vào, không hiện ra. */
const HÌNH: Record<string, string> = Object.fromEntries(
  [...'KQRBN', ''].flatMap((q, i) => [
    [String.fromCharCode(0x2654 + i), q],
    [String.fromCharCode(0x265a + i), q],
  ]),
);
const GIÁ: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** Lý do hết ván theo dòng Termination của chess.com và Lichess. */
function reasonOf(text: string): EndReason | null {
  if (/resign/i.test(text)) return 'resign';
  if (/on time|time forfeit/i.test(text)) return 'timeout';
  if (/agreement/i.test(text)) return 'agreement';
  if (/repetition/i.test(text)) return 'threefold';
  if (/stalemate/i.test(text)) return 'stalemate';
  if (/insufficient/i.test(text)) return 'insufficient';
  return null;
}

/** Bỏ các nhánh phụ trong ngoặc, từ trong ra ngoài. Ngoặc lẻ (mặt buồn trong lời nhắn) thì kệ. */
function dropVariations(s: string): string {
  for (let i = 0; i < 20; i++) {
    const t = s.replace(/\([^()]*\)/g, ' ');
    if (t === s) break;
    s = t;
  }
  return s;
}

/* ---------------- Nhặt nước đi ---------------- */

const NHẶT = new RegExp(
  [
    '(?<kết>1-0|0-1|1/2-1/2|½-½)',
    '(?<![\\d.:])(?<số>\\d{1,3})\\s*(?<chấm>\\.+|…)(?!\\d)',
    '(?<![\\p{L}\\d])(?<nhập>[O0o][-–][O0o](?:[-–][O0o])?)(?![\\p{L}\\d])',
    '(?<![\\p{L}\\d])(?<quân>[KQRBN\\u2654-\\u265F]?)\\s?(?<từ>[a-h]?[1-8]?)(?<ăn>[x×]?)(?<tới>[a-h][1-8])(?:=?(?<phong>[QRBN\\u2655-\\u2658\\u265B-\\u265E]))?(?<chiếu>[+#]?)(?![\\p{L}\\d])',
  ].join('|'),
  'gu',
);

function scan(text: string): { tokens: Token[]; winner: Side | 'draw' | null } {
  const tokens: Token[] = [];
  let winner: Side | 'draw' | null = null;
  let slot: number | null = null;
  for (const m of text.matchAll(NHẶT)) {
    const g = m.groups!;
    if (g.kết) {
      winner = KẾT[g.kết];
      if (tokens.length) break; // phần sau kết quả là ván khác hoặc lời nhắn
    } else if (g.số) {
      slot = Number(g.số) > 0 ? (Number(g.số) - 1) * 2 + (g.chấm.length > 1 || g.chấm === '…' ? 1 : 0) : null;
    } else {
      const castle = g.nhập ? (g.nhập.length > 3 ? 'O-O-O' : 'O-O') : '';
      tokens.push({
        castle,
        piece: castle ? '' : (HÌNH[g.quân] ?? g.quân),
        from: g.từ ?? '',
        takes: Boolean(g.ăn),
        to: g.tới ?? '',
        promo: g.phong ? (HÌNH[g.phong] ?? g.phong) : '',
        check: Boolean(g.chiếu),
        raw: m[0].trim(),
        slot,
      });
      // "8. Nxd4 Nxd4": nước thứ hai sau số là của Đen; nước thứ ba thì không còn biết
      slot = slot !== null && slot % 2 === 0 ? slot + 1 : null;
    }
  }
  return { tokens, winner };
}

/* ---------------- Đọc dãy nước theo luật cờ ---------------- */

const SAN = /^([KQRBN]?)([a-h]?[1-8]?)(x?)([a-h][1-8])(?:=([QRBN]))?([+#]?)$/;

/** Các nước hợp luật khớp với chữ đã nhặt. */
function fits(board: Chess, t: Token): string[] {
  if (t.castle) return board.moves().filter((s) => s.replace(/[+#]/, '') === t.castle);
  return board
    .moves({ verbose: true })
    .filter(
      (m) =>
        m.to === t.to &&
        m.piece === (t.piece.toLowerCase() || 'p') &&
        (!t.from || (t.from.length === 2 ? m.from === t.from : m.from.includes(t.from))) &&
        (!t.takes || m.captured) &&
        (m.promotion ?? 'q') === (t.promo.toLowerCase() || 'q'),
    )
    .map((m) => m.san);
}

/** Đọc đúng như chữ đã ghi, tới nước đầu tiên không đi được. */
function read(tokens: Token[]): string[] {
  let xaNhất: string[] = [];
  const board = new Chess();
  const đi: string[] = [];
  const hạn = Date.now() + 800;
  const thử = (i: number): boolean => {
    if (đi.length > xaNhất.length) xaNhất = [...đi];
    if (i === tokens.length) return true;
    // Thường chỉ có một nước khớp; hai Mã cùng tới một ô mà không ghi rõ thì thử lần lượt
    for (const san of fits(board, tokens[i])) {
      if (Date.now() > hạn) return false;
      board.move(san);
      đi.push(san);
      if (thử(i + 1)) return true;
      đi.pop();
      board.undo();
    }
    return false;
  };
  thử(0);
  return xaNhất;
}

/** Nước vừa đi có vẻ lạ tới đâu: đặt quân vào chỗ bị ăn không thì khó là ván thật. */
function oddness(board: Chess, m: { piece: string; to: string; color: 'w' | 'b'; captured?: string }): number {
  // Mã ra f3, c3, f6, c6 là chuyện thường; Tốt lên đó thì hiếm hơn
  const lạ = m.piece === 'p' && !m.captured && /^[cf][36]$/.test(m.to) ? 0.5 : 0;
  const ô = m.to as Parameters<Chess['get']>[0];
  const kẻĂn = board.attackers(ô, board.turn());
  if (!kẻĂn.length || m.piece === 'k') return lạ;
  const giá = GIÁ[m.piece];
  const rẻ = Math.min(...kẻĂn.map((s) => GIÁ[board.get(s)!.type]));
  const mất = board.attackers(ô, m.color).length ? Math.max(0, giá - rẻ) : giá;
  return lạ + Math.max(0, mất - (m.captured ? GIÁ[m.captured] : 0));
}

/** Số cách đọc giữ song song ở mỗi nước: ít trước cho nhanh, tắc thì mới tăng. */
const SONG_SONG = [40, 160, 640];

/**
 * Đọc khi chữ quân bị mất ("f3" có thể là Tốt, có thể là Mã): mỗi nước giữ lại những cách đọc
 * hợp luật và hợp lý nhất, hai cách ra cùng một thế cờ thì tính là một.
 */
function guess(tokens: Token[]): { sans: string[]; unsure: number[] } {
  let xa = guessWith(tokens, SONG_SONG[0]);
  for (const n of SONG_SONG.slice(1)) {
    if (xa.sans.length === tokens.length) break;
    const x = guessWith(tokens, n);
    if (x.sans.length > xa.sans.length) xa = x;
  }
  return xa;
}

function guessWith(tokens: Token[], giữ: number): { sans: string[]; unsure: number[] } {
  type Nhánh = { fen: string; sans: string[]; lạ: number };
  const checks = tokens.some((t) => t.check);
  let nhánh: Nhánh[] = [{ fen: new Chess().fen(), sans: [], lạ: 0 }];
  for (const t of tokens) {
    const mới = new Map<string, Nhánh>();
    for (const n of nhánh) {
      const board = new Chess(n.fen, { skipValidation: true });
      for (const san of board.moves()) {
        const m = SAN.exec(san);
        if (t.castle ? san.replace(/[+#]/, '') !== t.castle : !m || m[4] !== t.to || (m[3] === 'x') !== t.takes || (m[5] ?? '') !== t.promo || m[2] !== t.from) continue;
        if (checks && /[+#]$/.test(san) !== t.check) continue;
        const đi = board.move(san);
        const x: Nhánh = { fen: board.fen(), sans: [...n.sans, san], lạ: n.lạ + oddness(board, đi) };
        board.undo();
        const cũ = mới.get(x.fen);
        if (!cũ || x.lạ < cũ.lạ) mới.set(x.fen, x);
      }
    }
    if (!mới.size) break;
    nhánh = [...mới.values()].sort((a, b) => a.lạ - b.lạ).slice(0, giữ);
  }
  const { sans } = nhánh[0];
  return { sans, unsure: sans.flatMap((s, i) => (nhánh.some((n) => n.sans[i][0] !== s[0]) ? [i] : [])) };
}

/** Những thứ tự có thể có của dãy đã nhặt: như đã chép, theo số nước, hoặc cột Trắng rồi cột Đen. */
function orders(tokens: Token[]): Token[][] {
  const ra = [tokens];
  if (tokens.some((t) => t.slot !== null)) {
    const ô = new Map<number, Token>();
    for (const t of tokens) if (t.slot !== null && !ô.has(t.slot)) ô.set(t.slot, t);
    const xếp = [...ô.keys()].sort((a, b) => a - b);
    if (xếp.every((k, i) => k === i)) ra.push(xếp.map((k) => ô.get(k)!));
  }
  const nửa = Math.ceil(tokens.length / 2);
  if (tokens.length >= 6) ra.push(tokens.map((_, i) => (i % 2 ? tokens[nửa + (i >> 1)] : tokens[i >> 1])));
  return ra;
}

const số = (ply: number) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}`;

/** Đọc ván dán vào; không đọc được thì ném lỗi, lời lỗi là câu cho người dùng đọc. */
export function readGame(text: string): ImportedGame {
  const raw = text.slice(0, MAX).trim();
  if (!raw) throw new Error('Chưa có ván nào. Dán ván vào ô trên.');
  if (/^https?:\/\/\S+$/.test(raw)) throw new Error('Đây là link, trong đó không có nước đi. Mở link, bấm Share (Chia sẻ), chép PGN rồi dán vào đây.');

  const head = new Map<string, string>();
  const thân = raw
    .replace(/\[(\w+)\s+"([^"\n]*)"\]/g, (_, k: string, v: string) => {
      if (!head.has(k)) head.set(k, v.trim());
      return ' ';
    })
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    // "1e4 e5 2Nf3": số nước dính liền nước đi
    .replace(/(?<![\p{L}\d.:])(\d{1,3})(?=[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?![\p{L}\d])|O-O)/gu, '$1. ');
  const biếnThể = head.get('Variant');
  if (head.has('FEN') || (biếnThể && !/^(standard|from position)$/i.test(biếnThể)))
    throw new Error('Ván này không bắt đầu từ thế cờ thường nên chưa chấm được.');

  const { tokens, winner: ghi } = scan(dropVariations(thân));
  if (!tokens.length) throw new Error('Không thấy nước đi nào trong phần vừa dán. Ván có dạng: 1. e4 e5 2. Nf3 Nc6…');
  const đầu = Math.min(...tokens.map((t) => t.slot ?? Infinity));
  if (tokens[0].slot !== null && đầu >= 2 && đầu < Infinity)
    throw new Error(`Thiếu đoạn đầu ván: phần vừa dán bắt đầu từ nước ${số(đầu)} Chép lại từ nước 1.`);

  // Mất chữ quân: cả ván không có lấy một chữ K Q R B N, và không phải PGN có đầu đề
  const mấtChữ = !head.size && tokens.length >= 4 && !tokens.some((t) => t.piece);
  const cách = orders(tokens);
  let dài: string[] = [];
  let note = '';
  let unsure: ImportedGame['unsure'] = [];
  for (const dãy of cách) {
    const r = mấtChữ ? guess(dãy) : { sans: read(dãy), unsure: [] };
    if (r.sans.length <= dài.length) continue;
    dài = r.sans;
    unsure = r.unsure.map((i) => ({ no: số(i), san: dài[i], side: i % 2 ? 'b' : 'w' }));
    note = mấtChữ
      ? 'Ván dán vào mất hình quân nên máy tự đoán quân nào đi. Muốn đúng hẳn thì chép phần PGN ở nút Share (Chia sẻ).'
      : '';
    if (dài.length === dãy.length) break;
  }
  const sans = dài;
  // Dừng ở nước chiếu hết thì ván đã trọn, chữ thừa phía sau không cần nhắc
  if (sans.length < tokens.length && !Game.fromPgn(sans.join(' ')).outcome()) {
    const kẹt = tokens[dài.length]?.raw.slice(0, 12) ?? '';
    if (dài.length < 8)
      throw new Error(dài.length ? `Nước ${số(dài.length)} ${kẹt} không đi được theo luật cờ. Xem lại chỗ đó, hoặc dán lại cả ván.` : 'Phần vừa dán không giống một ván cờ. Ván có dạng: 1. e4 e5 2. Nf3 Nc6…');
    note = `Chỉ đọc được ${dài.length} nước đầu, từ nước ${số(dài.length)} ${kẹt} trở đi không khớp luật cờ nên máy chỉ chấm phần đọc được.`;
  }

  const game = Game.fromPgn(sans.join(' '));
  const elo = (k: string) => {
    const n = Number(head.get(k));
    return Number.isInteger(n) && n > 0 && n < 4000 ? n : undefined;
  };
  const tên = (k: string, thay: string) => {
    const v = head.get(k)?.slice(0, 40);
    return v && v !== '?' ? v : thay;
  };
  const ratings: ImportedGame['ratings'] = {};
  if (elo('WhiteElo')) ratings.w = elo('WhiteElo');
  if (elo('BlackElo')) ratings.b = elo('BlackElo');
  const hết = game.outcome();
  const winner = hết?.winner ?? ghi ?? KẾT[head.get('Result') ?? ''] ?? null;
  return {
    pgn: game.pgn(),
    plies: sans.length,
    names: { w: tên('White', 'Trắng'), b: tên('Black', 'Đen') },
    ratings,
    winner,
    unsure,
    reason: hết?.reason ?? (winner ? reasonOf(head.get('Termination') ?? '') : null),
    note,
  };
}
