// Nói nước đi và thế cờ bằng lời, cho người mới đọc được.

import type { Side } from '../../shared/chess.ts';
import { winPercent, type Score } from '../../shared/winrate.ts';

const PIECE: Record<string, string> = { K: 'Vua', Q: 'Hậu', R: 'Xe', B: 'Tượng', N: 'Mã' };

/** Nước đi viết bằng chữ: "Nxf6+" → "Mã f6", "exd5" → "Tốt d5", "O-O" → "nhập thành gần". */
export function sanVi(san: string): string {
  const s = san.replace(/[+#!?]/g, '');
  if (s.startsWith('O-O-O')) return 'nhập thành xa';
  if (s.startsWith('O-O')) return 'nhập thành gần';
  const đích = /([a-h][1-8])(=?[QRBN])?$/.exec(s);
  const ô = đích?.[1] ?? s;
  const phong = đích?.[2] ? ` phong ${PIECE[đích[2].replace('=', '')]}` : '';
  const quân = PIECE[s[0]] ?? 'Tốt';
  return `${quân} ${ô}${phong}`;
}

const TRONG_CÂU =
  /(?<![\p{L}\d])(?:(Vua|Hậu|Xe|Tượng|Mã) )?([KQRBN][a-h]?[1-8]?x?[a-h][1-8][+#]?|(?:[a-h]x)?[a-h][18]=[QRBN][+#]?|O-O(?:-O)?[+#]?)(?![\p{L}\d])/gu;

/** Đổi mọi nước đi trong một câu thành chữ: "bỏ lỡ nước Nxh8" → "bỏ lỡ nước Mã ăn h8". */
export function movesVi(text: string): string {
  return text.replace(TRONG_CÂU, (_, trước: string | undefined, san: string) => {
    const nước = san.includes('x') ? sanVi(san).replace(' ', ' ăn ') : sanVi(san);
    // Câu đã viết sẵn "Mã Nf3" thì đừng thành "Mã Mã f3"
    return !trước || nước.startsWith(`${trước} `) ? nước : `${trước} ${nước}`;
  });
}

/**
 * Câu mẫu của Huấn luyện viên gọi bên vừa đi là "bạn", bên kia là "đối thủ". Xem nước của đối
 * thủ, hoặc ván chấm cả hai bên, thì phải đổi vai, không thì "bạn bỏ lỡ chiếu hết" là nói nhầm người.
 */
export function swapRoles(text: string, mover: string, other: string): string {
  return text.replace(/bạn|đối thủ/gi, (x) => {
    const tên = x.toLowerCase() === 'bạn' ? mover : other;
    return x[0] === x[0].toUpperCase() ? tên[0].toUpperCase() + tên.slice(1) : tên;
  });
}

/** Thế cờ nhìn từ phía `side`, nói bằng lời (điểm engine theo Trắng). */
export function thếCờ(score: Score, side: Side): string {
  const w = winPercent(score);
  const p = side === 'w' ? w : 100 - w;
  if (p >= 80) return 'thắng rõ';
  if (p >= 60) return 'đang hơn';
  if (p >= 40) return 'ngang ngửa';
  if (p >= 20) return 'đang kém';
  return 'thua rõ';
}
