// Một nước đi LÀM ĐƯỢC GÌ, nói bằng vài chữ: "ăn lại Mã ở e4", "đòn đôi, nhắm Vua e8 và Xe a8".
//
// Dùng cho cả nước đã đi lẫn các nước nên đi, để người mới hiểu vì sao engine chọn nước đó.
// Mọi câu tính ra từ luật cờ (không AI, không đoán): không chắc thì trả về rỗng, thà không nói
// còn hơn nói sai.

import { Chess, type Move, type Square as Sq } from 'chess.js';
import { hangingPieces, PIECE_NAME } from '../../shared/advisor/motifs.ts';

const GIÁ: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const TRUNG_TÂM = new Set(['d4', 'e4', 'd5', 'e5']);

/** Cùng thế cờ nhưng tới lượt bên kia (để xem bên đó đang doạ gì). Đang chiếu thì không lật được. */
function flip(board: Chess): Chess | null {
  if (board.inCheck()) return null;
  const f = board.fen().split(' ');
  f[1] = f[1] === 'w' ? 'b' : 'w';
  f[3] = '-';
  try {
    return new Chess(f.join(' '));
  } catch {
    return null;
  }
}

const mateInOne = (board: Chess | null) => Boolean(board?.moves().some((s) => s.endsWith('#')));

/** Quân đối phương mà quân đứng ở `ô` nhắm vào có lợi: Vua, quân đắt hơn, hoặc quân không ai giữ. */
function targetsOf(board: Chess, ô: Sq, m: Move): { type: string; square: Sq }[] {
  const bênKia = m.color === 'w' ? 'b' : 'w';
  const giá = GIÁ[m.promotion ?? m.piece];
  return board
    .board()
    .flat()
    .flatMap((c) =>
      c && c.color === bênKia && board.attackers(c.square, m.color).includes(ô) &&
      (c.type === 'k' || GIÁ[c.type] > giá || (c.type !== 'p' && !board.attackers(c.square, bênKia).length))
        ? [{ type: c.type, square: c.square }]
        : [],
    )
    .sort((a, b) => GIÁ[b.type] - GIÁ[a.type]);
}

/** Quân đối phương bị quân đứng ở `ô` ghim: đi khỏi đường thẳng đó là lộ Vua, hoặc quân đắt hơn, phía sau. */
function pinFrom(board: Chess, ô: Sq, m: Move): { type: string; square: Sq; sau: string } | null {
  const loại = m.promotion ?? m.piece;
  const hướng = [
    ...(loại !== 'b' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : []),
    ...(loại !== 'r' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : []),
  ];
  if (!'brq'.includes(loại)) return null;
  for (const [dc, dh] of hướng) {
    let trước: { type: string; square: Sq } | null = null;
    for (let c = ô.charCodeAt(0) + dc, h = Number(ô[1]) + dh; c >= 97 && c <= 104 && h >= 1 && h <= 8; c += dc, h += dh) {
      const sq = `${String.fromCharCode(c)}${h}` as Sq;
      const p = board.get(sq);
      if (!p) continue;
      if (p.color === m.color) break;
      if (trước) {
        // Quân phía sau phải đắt hơn cả quân bị ghim lẫn quân ghim, không thì chẳng ai sợ
        if (GIÁ[p.type] > GIÁ[trước.type] && GIÁ[p.type] > GIÁ[loại]) return { ...trước, sau: p.type };
        break;
      }
      if (p.type === 'k' || p.type === 'p') break;
      trước = { type: p.type, square: sq };
    }
  }
  return null;
}

/** Tốt ở `ô` là Tốt thông: phía trước, cột mình và hai cột bên, không còn Tốt đối phương chặn. */
function isPassed(board: Chess, ô: Sq, side: 'w' | 'b'): boolean {
  return !board
    .board()
    .flat()
    .some(
      (c) =>
        c?.type === 'p' && c.color !== side && Math.abs(c.square.charCodeAt(0) - ô.charCodeAt(0)) <= 1 &&
        (side === 'w' ? Number(c.square[1]) > Number(ô[1]) : Number(c.square[1]) < Number(ô[1])),
    );
}

const movesFrom = (board: Chess | null, ô: Sq) => board?.moves({ square: ô }).length ?? 0;

/**
 * `prev` là nước ngay trước đó (để nhận ra "ăn lại"). Trả về cụm chữ thường, không dấu chấm;
 * rỗng nếu không có gì rõ ràng để nói.
 */
export function moveReason(fen: string, uci: string, prev?: { uci: string; san: string }): string {
  const khoá = `${fen}|${uci}|${prev?.san ?? ''}`;
  let có = nhớ.get(khoá);
  if (có === undefined) {
    có = tính(fen, uci, prev);
    if (nhớ.size > 800) nhớ.clear();
    nhớ.set(khoá, có);
  }
  return có;
}

/** Màn vẽ lại liên tục khi tua nước; tính một lần là đủ. */
const nhớ = new Map<string, string>();

function tính(fen: string, uci: string, prev?: { uci: string; san: string }): string {
  try {
    const trước = new Chess(fen);
    const sau = new Chess(fen);
    const m = sau.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return reasons(trước, sau, m, prev).slice(0, 2).join(', ');
  } catch {
    return '';
  }
}

function reasons(trước: Chess, sau: Chess, m: Move, prev?: { uci: string; san: string }): string[] {
  if (sau.isCheckmate()) return ['chiếu hết'];
  if (sau.isStalemate()) return ['hết nước đi, ván hòa'];
  const out: string[] = [];
  const mình = m.color;
  const tên = PIECE_NAME[m.piece];
  const giá = GIÁ[m.piece];
  const nước = Number(trước.fen().split(' ')[5]);
  // Đối thủ ăn lại được thật (tính cả ghim, chiếu) và rẻ nhất bằng quân gì
  const ănLại = sau.moves({ verbose: true }).filter((r) => r.to === m.to && r.captured);
  const rẻNhất = Math.min(...ănLại.map((r) => (r.piece === 'k' ? 0 : GIÁ[r.piece])));
  const cóNgườiGiữ = sau.attackers(m.to, mình).length > 0;
  const đứngVững = !ănLại.length || (cóNgườiGiữ && rẻNhất >= giá);
  const bênKia = mình === 'w' ? 'b' : 'w';
  // Quân mình đang bị nhắm mà nước này gỡ được
  const hởTrước = hangingPieces(trước.fen(), mình).filter((h) => h.value >= 3);
  const hởSau = new Set(hangingPieces(sau.fen(), mình).map((h) => h.square as string));
  const chạy = hởTrước.find((h) => h.square === m.from);
  // Kẻ nhắm rẻ hơn thì nói tên nó ra; không thì quân mình bị nhắm vì không ai giữ
  const kẻNhắm = chạy && trước.attackers(m.from, bênKia).map((a) => trước.get(a)!.type).sort((a, b) => GIÁ[a] - GIÁ[b])[0];
  const bịNhắm = kẻNhắm && (GIÁ[kẻNhắm] < giá ? `đang bị ${PIECE_NAME[kẻNhắm]} nhắm` : 'đang bị nhắm mà không ai giữ');

  if (m.captured) {
    const nạnNhân = PIECE_NAME[m.captured];
    const được = GIÁ[m.captured];
    if (prev && prev.san.includes('x') && prev.uci.slice(2, 4) === m.to) out.push(`ăn lại ${nạnNhân} ở ${m.to}`);
    else if (!ănLại.length) out.push(`ăn không ${nạnNhân} ở ${m.to}`);
    else if (được > giá) out.push(`lấy ${nạnNhân} ở ${m.to} chỉ bằng ${tên}`);
    else if (được === giá) out.push(m.captured === m.piece ? `đổi ${tên} ở ${m.to}` : `đổi ${tên} lấy ${nạnNhân} ở ${m.to}`);
    else if (đứngVững) out.push(`ăn ${nạnNhân} ở ${m.to}`);
    // Bị ăn lại nhưng mình lại ăn tiếp: cộng cả hai lần không lỗ thì là đổi quân, không phải bỏ quân
    else if (cóNgườiGiữ && được + rẻNhất >= giá) out.push(`đổi ${tên} lấy ${nạnNhân} ở ${m.to}`);
    else out.push(bịNhắm && kẻNhắm && GIÁ[kẻNhắm] < giá ? `${tên} ${bịNhắm}, đổi lấy ${nạnNhân} ở ${m.to}` : `thí ${tên} lấy ${nạnNhân} ở ${m.to}`);
  }
  if (m.promotion) out.push(`phong ${PIECE_NAME[m.promotion]}`);

  const nhắm = đứngVững ? targetsOf(sau, m.to, m) : [];
  if (nhắm.length >= 2) out.push(`đòn đôi, nhắm ${nhắm.slice(0, 3).map((x) => `${PIECE_NAME[x.type]} ${x.square}`).join(' và ')}`);

  if (trước.inCheck()) {
    if (!m.captured) out.push(m.piece === 'k' ? 'đưa Vua ra khỏi chiếu' : 'chặn nước chiếu');
  } else if (mateInOne(flip(trước)) && !mateInOne(sau)) {
    out.push('đỡ đòn chiếu hết');
  }

  if (bịNhắm && !m.captured && đứngVững && !hởSau.has(m.to)) out.push(`cứu ${tên} ${bịNhắm}`);
  else if (!chạy) {
    const cứu = hởTrước.find((h) => !hởSau.has(h.square));
    if (cứu) out.push(`giữ được ${cứu.piece} ở ${cứu.square}`);
  }

  if (sau.inCheck()) {
    if (nhắm.length < 2) out.push('chiếu Vua');
  } else {
    if (mateInOne(flip(sau))) out.push('doạ chiếu hết');
    const ghim = đứngVững ? pinFrom(sau, m.to, m) : null;
    if (ghim) out.push(`ghim ${PIECE_NAME[ghim.type]} ở ${ghim.square}, sau lưng là ${PIECE_NAME[ghim.sau]}`);
    else if (nhắm.length === 1) out.push(`nhắm ${PIECE_NAME[nhắm[0].type]} ở ${nhắm[0].square}`);
  }

  if (m.san.startsWith('O-O')) out.push('nhập thành, Vua vào chỗ an toàn');
  if (!m.captured && nước <= 14) {
    const hàngNhà = mình === 'w' ? '1' : '8';
    if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === hàngNhà && m.to[1] !== hàngNhà) out.push(`đưa ${tên} vào cuộc`);
    if (m.piece === 'p' && TRUNG_TÂM.has(m.to)) out.push('Tốt chiếm trung tâm');
  }
  if (m.piece === 'r' && m.from[0] !== m.to[0] && !sau.board().flat().some((c) => c?.type === 'p' && c.square[0] === m.to[0])) {
    out.push(`đưa Xe ra cột ${m.to[0]} đang mở`);
  }
  if (m.piece === 'p' && !m.promotion && (mình === 'w' ? '567' : '432').includes(m.to[1]) && đứngVững && isPassed(sau, m.to, mình)) {
    out.push('đẩy Tốt thông tiến lên');
  }
  if (out.length) return out;

  // Nước lặng: không có đòn gì ngay, nói xem nó cải thiện điều gì
  const lật = flip(sau);
  const tốtHở = hangingPieces(trước.fen(), mình).find((h) => h.value === 1 && h.square !== m.from && !hởSau.has(h.square));
  if (tốtHở) return [`giữ được Tốt ở ${tốtHở.square}`];
  const nhà = mình === 'w' ? '1' : '8';
  if (m.piece === 'p' && nước <= 14) {
    const mở = (['c', 'f'] as const).some((c) => {
      const sq = `${c}${nhà}` as Sq;
      const p = sau.get(sq);
      return p?.type === 'b' && p.color === mình && !movesFrom(trước, sq) && movesFrom(lật, sq) > 0;
    });
    if (mở) return ['mở đường cho Tượng ra'];
  }
  // Tốt lấy mất ô mà Mã, Tượng đối phương đang nhảy tới được
  const chặn = m.piece === 'p' ? flip(trước)?.moves({ verbose: true }).find((r) => (r.piece === 'n' || r.piece === 'b') && !r.captured && sau.attackers(r.to, mình).includes(m.to)) : undefined;
  if (chặn) return [`không cho ${PIECE_NAME[chặn.piece]} đối phương tới ${chặn.to}`];
  // Đứng ở chỗ mới thì giữ thêm được một quân đang bị nhắm
  const giữThêm = sau
    .board()
    .flat()
    .find(
      (c) =>
        c && c.color === mình && c.type !== 'k' && c.square !== m.to && sau.attackers(c.square, bênKia).length > 0 &&
        sau.attackers(c.square, mình).includes(m.to) && !trước.attackers(c.square, mình).includes(m.from),
    );
  if (giữThêm) return [`giữ thêm cho ${PIECE_NAME[giữThêm.type]} ở ${giữThêm.square}`];
  if (m.piece === 'r' && 'de'.includes(m.to[0]) && !'de'.includes(m.from[0])) return [`đưa Xe ra cột ${m.to[0]} ở giữa bàn`];
  const cònHậu = sau.board().flat().some((c) => c?.type === 'q');
  const xaGiữa = (sq: string) => Math.max(Math.abs(sq.charCodeAt(0) - 100.5), Math.abs(Number(sq[1]) - 4.5));
  if (m.piece === 'k' && !cònHậu && xaGiữa(m.to) < xaGiữa(m.from)) return ['đưa Vua ra giữa bàn'];
  if ('nbrq'.includes(m.piece) && đứngVững && movesFrom(lật, m.to) >= movesFrom(trước, m.from) + 3) return [`đưa ${tên} tới chỗ đi được nhiều ô hơn`];
  return out;
}

/** Bọc các chỗ đáng chú ý trong lời giải thích (quân + ô, "đòn đôi", "chiếu hết"…). `html` đã thoát sẵn. */
const ĐÁNG_CHÚ_Ý =
  /(?:(?:ăn không|ăn lại|giữ được|giữ thêm cho|ghim) )?(?:Vua|Hậu|Xe|Tượng|Mã|Tốt)(?: [^.,:]{1,40}? nhảy vào| ở| ăn)? [a-h][1-8]|(?<![\p{L}\d])[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|không (?:được )?ai bảo vệ|đòn đôi|(?:đường |đòn |doạ )?chiếu hết|là lỗ|thiệt \d+ điểm quân|chiếu Vua/giu;
export const highlight = (html: string): string => html.replace(ĐÁNG_CHÚ_Ý, '<mark>$&</mark>');
