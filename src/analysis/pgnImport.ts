// Đọc ván dán từ nơi khác (chess.com, Lichess): người ta dán cả cụm, có đầu đề, giờ đồng hồ,
// ký hiệu đánh giá $4, nhánh phụ, đôi khi lẫn cả lời nhắn phía sau. Chỉ lấy đúng dãy nước đi.
//
// Mọi thứ ở đây do người dùng dán vào: tên, Elo phải thoát HTML khi hiện ra.

import { Game, type EndReason, type Side } from '../../shared/chess.ts';

export interface ImportedGame {
  /** PGN sạch, chỉ còn các nước. */
  pgn: string;
  names: { w: string; b: string };
  ratings: Partial<Record<Side, number>>;
  winner: Side | 'draw' | null;
  reason: EndReason | null;
}

const MAX = 60_000;
const KẾT: Record<string, Side | 'draw'> = { '1-0': 'w', '0-1': 'b', '1/2-1/2': 'draw' };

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

/** Bỏ các nhánh phụ trong ngoặc, kể cả lồng nhau. */
function dropVariations(s: string): string {
  let sâu = 0;
  let ra = '';
  for (const c of s) {
    if (c === '(') sâu++;
    else if (c === ')') sâu = Math.max(0, sâu - 1);
    else if (!sâu) ra += c;
  }
  return ra;
}

/** Đọc ván dán vào; không đọc được thì ném lỗi, lời lỗi là câu cho người dùng đọc. */
export function readGame(text: string): ImportedGame {
  const raw = text.slice(0, MAX).trim();
  if (!raw) throw new Error('Chưa có ván nào. Dán PGN vào ô rồi bấm Chấm ván.');
  if (/^https?:\/\/\S+$/.test(raw)) throw new Error('Đây là link, chưa phải ván cờ. Mở link đó, bấm Share, chép phần PGN rồi dán vào đây.');

  const head = new Map<string, string>();
  const thân = raw.replace(/^\s*\[(\w+)\s+"([^"\n]*)"\]\s*$/gm, (_, k: string, v: string) => {
    if (!head.has(k)) head.set(k, v.trim());
    return ' ';
  });
  const biếnThể = head.get('Variant');
  if (head.has('FEN') || (biếnThể && !/^standard$/i.test(biếnThể)))
    throw new Error('Ván này không bắt đầu từ thế cờ thường nên chưa chấm được.');

  const sans: string[] = [];
  let winner = KẾT[head.get('Result') ?? ''] ?? null;
  for (const t of dropVariations(thân.replace(/\{[^}]*\}/g, ' ')).split(/\s+/)) {
    if (t in KẾT || t === '*') {
      winner = KẾT[t] ?? winner;
      break; // phần sau kết quả là ván khác hoặc lời nhắn
    }
    const san = t.replace(/^\d+\.+/, '').replace(/[!?]+$/, '').replace(/0-0-0/, 'O-O-O').replace(/0-0/, 'O-O');
    if (san && !san.startsWith('$')) sans.push(san);
  }
  if (!sans.length) throw new Error('Không thấy nước đi nào. PGN có dạng: 1. e4 e5 2. Nf3 Nc6…');

  let game: Game | null = null;
  // Thử cả ván một lần; hỏng thì dò xem hỏng ở nước nào để chỉ cho đúng chỗ
  const đọc = (n: number) => Game.fromPgn(sans.slice(0, n).join(' '));
  try {
    game = đọc(sans.length);
  } catch {
    const i = sans.findIndex((_, k) => {
      try {
        đọc(k + 1);
        return false;
      } catch {
        return true;
      }
    });
    const số = `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}`;
    throw new Error(i === 0 ? 'Không đọc được ván này. PGN có dạng: 1. e4 e5 2. Nf3 Nc6…' : `Nước ${số} ${sans[i].slice(0, 12)} không đi được. Chép lại cả ván rồi dán lại.`);
  }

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
  return {
    pgn: game.pgn(),
    names: { w: tên('White', 'Trắng'), b: tên('Black', 'Đen') },
    ratings,
    winner: hết?.winner ?? winner,
    reason: hết?.reason ?? (winner ? reasonOf(head.get('Termination') ?? '') : null),
  };
}
