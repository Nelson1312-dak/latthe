// Lấy ván đã chơi trên chess.com, Lichess theo tên người chơi, để chấm mà không phải chép PGN.
//
// Trình duyệt hỏi thẳng hai trang đó (API công khai, không cần mật khẩu), không qua máy chủ của
// Lật Cờ: tên và ván không đi qua mình. Hai địa chỉ này phải có trong CSP (security-headers.mjs).
//
// Mọi thứ nhận về là chữ của trang khác: tên phải thoát HTML khi hiện ra.

import type { EndReason, Side } from '../../shared/chess.ts';

export type Site = 'chesscom' | 'lichess';
export const SITE_NAME: Record<Site, string> = { chesscom: 'chess.com', lichess: 'Lichess' };

export interface OutsideGame {
  id: string;
  pgn: string;
  /** Bên của người có tên vừa tìm. */
  side: Side;
  names: { w: string; b: string };
  ratings: Partial<Record<Side, number>>;
  winner: Side | 'draw';
  /** null: trang kia không nói rõ (đối thủ bỏ đi…). */
  reason: EndReason | null;
  /** "10 phút", "3+2", "theo ngày". */
  pace: string;
  endedAt: number;
}

/** Lấy về nhiều nhất ngần này ván gần nhất. */
export const MAX_GAMES = 30;
/** chess.com xếp ván theo tháng: lùi tối đa ngần này tháng có ván. */
const MONTHS = 3;

/* ---------------- Tên người chơi ---------------- */

/** Đọc ô tên: tên trần, @tên, hoặc link trang cá nhân (link thì biết luôn trang nào). */
export function readName(text: string, site: Site): { site: Site; name: string } {
  const chữ = text.trim();
  if (!chữ) throw new Error(`Gõ tên của bạn trên ${SITE_NAME[site]} đã nhé.`);
  const cc = /chess\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:member|games\/archive|stats\/[\w/]+)\/([\w-]+)/i.exec(chữ);
  if (cc) return { site: 'chesscom', name: cc[1] };
  const li = /lichess\.org\/@\/([\w-]+)/i.exec(chữ);
  if (li) return { site: 'lichess', name: li[1] };
  if (/^(https?:\/\/)?(www\.)?(chess\.com|lichess\.org)\//i.test(chữ))
    throw new Error('Link này không phải trang cá nhân. Gõ tên người chơi, máy sẽ tìm các ván gần đây.');
  const name = chữ.replace(/^@/, '');
  if (!/^[\w-]{2,30}$/.test(name)) throw new Error('Tên chỉ gồm chữ không dấu, số, gạch nối, gạch dưới. Xem lại tên trong trang cá nhân của bạn.');
  return { site, name };
}

/* ---------------- Đọc dữ liệu hai trang ---------------- */

/** Thời gian ván như người chơi vẫn gọi. */
function paceOf(initial: number, increment: number): string {
  if (!initial) return '';
  const phút = initial / 60;
  const số = Number.isInteger(phút) ? String(phút) : initial < 60 ? '' : phút.toFixed(1).replace('.', ',');
  if (!số) return `${initial} giây`;
  return increment ? `${số}+${increment}` : `${số} phút`;
}

const isElo = (x: unknown): x is number => typeof x === 'number' && x > 0 && x < 4000;

/** Kết quả của bên thua (hoặc cả hai bên khi hòa) theo cách ghi của chess.com. */
const CC_REASON: Record<string, EndReason> = {
  checkmated: 'checkmate',
  resigned: 'resign',
  timeout: 'timeout',
  agreed: 'agreement',
  repetition: 'threefold',
  stalemate: 'stalemate',
  insufficient: 'insufficient',
  timevsinsufficient: 'insufficient',
  '50move': 'fifty-move',
};

interface CcSide {
  username?: string;
  rating?: number;
  result?: string;
}
interface CcGame {
  url?: string;
  uuid?: string;
  pgn?: string;
  rules?: string;
  initial_setup?: string;
  time_control?: string;
  end_time?: number;
  white?: CcSide;
  black?: CcSide;
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';

/** Một tháng ván của chess.com, mới nhất trước. Bỏ các kiểu cờ khác và ván không có nước nào. */
export function fromChessCom(data: unknown, name: string): OutsideGame[] {
  const games = (data as { games?: CcGame[] } | null)?.games;
  if (!Array.isArray(games)) return [];
  return games
    .filter((g) => g.rules === 'chess' && g.pgn && (!g.initial_setup || g.initial_setup.startsWith(START)))
    .flatMap((g): OutsideGame[] => {
      const w = g.white?.username ?? '';
      const b = g.black?.username ?? '';
      const là = name.toLowerCase();
      if (w.toLowerCase() !== là && b.toLowerCase() !== là) return [];
      const winner = g.white?.result === 'win' ? 'w' : g.black?.result === 'win' ? 'b' : 'draw';
      const lý = (winner === 'w' ? g.black?.result : g.white?.result) ?? '';
      const theoNgày = g.time_control?.includes('/');
      const [phút, thêm] = (g.time_control ?? '').split('+').map(Number);
      return [
        {
          id: `cc:${g.uuid ?? g.url ?? g.end_time}`,
          pgn: g.pgn!,
          side: w.toLowerCase() === là ? 'w' : 'b',
          names: { w, b },
          ratings: { ...(isElo(g.white?.rating) && { w: g.white.rating }), ...(isElo(g.black?.rating) && { b: g.black.rating }) },
          winner,
          reason: CC_REASON[lý] ?? null,
          pace: theoNgày ? 'theo ngày' : paceOf(phút || 0, thêm || 0),
          endedAt: (g.end_time ?? 0) * 1000,
        },
      ];
    })
    .sort((a, b) => b.endedAt - a.endedAt);
}

const LI_REASON: Record<string, EndReason> = {
  mate: 'checkmate',
  resign: 'resign',
  outoftime: 'timeout',
  timeout: 'timeout',
  stalemate: 'stalemate',
  insufficientMaterialClaim: 'insufficient',
};

interface LiSide {
  user?: { name?: string };
  rating?: number;
  aiLevel?: number;
}
interface LiGame {
  id?: string;
  variant?: string;
  status?: string;
  winner?: 'white' | 'black';
  pgn?: string;
  moves?: string;
  lastMoveAt?: number;
  createdAt?: number;
  clock?: { initial?: number; increment?: number };
  players?: { white?: LiSide; black?: LiSide };
}

/** Ván của Lichess: mỗi dòng một ván (NDJSON), mới nhất trước. */
export function fromLichess(text: string, name: string): OutsideGame[] {
  const tên = (s?: LiSide) => s?.user?.name ?? (s?.aiLevel ? `Stockfish cấp ${s.aiLevel}` : 'Khách');
  return text
    .split('\n')
    .flatMap((dòng): LiGame[] => {
      try {
        return dòng.trim() ? [JSON.parse(dòng) as LiGame] : [];
      } catch {
        return []; // dòng cuối bị cắt giữa chừng
      }
    })
    .filter((g) => g.variant === 'standard' && g.pgn && g.moves)
    .flatMap((g): OutsideGame[] => {
      const { white, black } = g.players ?? {};
      const là = name.toLowerCase();
      const side = white?.user?.name?.toLowerCase() === là ? 'w' : black?.user?.name?.toLowerCase() === là ? 'b' : null;
      if (!side) return [];
      return [
        {
          id: `li:${g.id}`,
          pgn: g.pgn!,
          side,
          names: { w: tên(white), b: tên(black) },
          ratings: { ...(isElo(white?.rating) && { w: white.rating }), ...(isElo(black?.rating) && { b: black.rating }) },
          winner: g.winner === 'white' ? 'w' : g.winner === 'black' ? 'b' : 'draw',
          reason: LI_REASON[g.status ?? ''] ?? null,
          pace: g.clock ? paceOf(g.clock.initial ?? 0, g.clock.increment ?? 0) : 'theo ngày',
          endedAt: g.lastMoveAt ?? g.createdAt ?? 0,
        },
      ];
    });
}

/* ---------------- Hỏi hai trang ---------------- */

/** `none`: trang đó không có người này. */
export class OutsideError extends Error {
  readonly none: boolean;
  constructor(message: string, none = false) {
    super(message);
    this.none = none;
  }
}

/**
 * chess.com thỉnh thoảng từ chối lượt hỏi đầu rồi trả lời bình thường ngay sau đó (đo 31/12/2026 trên
 * Chrome và Edge thật), nên không nối được thì tự hỏi lại sau ngần này ms trước khi báo lỗi.
 */
const RETRY_MS = [900, 2500, 4000];

async function ask(url: string, site: Site, name: string, accept?: string): Promise<Response> {
  const trang = SITE_NAME[site];
  let r: Response | null = null;
  for (let lần = 0; !r; lần++) {
    try {
      // Hỏi theo cách thường của trình duyệt: chỉ lộ tên miền latbai.vn, không kèm cookie
      r = await fetch(url, { signal: AbortSignal.timeout(20_000), ...(accept && { headers: { accept } }) });
    } catch (e) {
      const hếtGiờ = (e as Error).name === 'TimeoutError';
      if (hếtGiờ || lần >= RETRY_MS.length) throw new OutsideError(`${trang} chưa trả lời. Kiểm tra mạng rồi thử lại, hoặc dán ván vào ô bên dưới.`);
      await new Promise((ok) => setTimeout(ok, RETRY_MS[lần]));
    }
  }
  if (r.ok) return r;
  if (r.status === 404 || r.status === 410) throw new OutsideError(`${trang} không có ai tên "${name}". Xem lại tên trong trang cá nhân của bạn.`, true);
  if (r.status === 429) throw new OutsideError(`${trang} đang nhận quá nhiều lượt hỏi. Đợi một phút rồi thử lại.`);
  throw new OutsideError(`${trang} đang trục trặc (mã ${r.status}). Thử lại sau, hoặc dán ván vào ô bên dưới.`);
}

/** Các ván gần đây của một người, mới nhất trước. Ném lỗi thì lời lỗi là câu cho người dùng đọc. */
export async function recentOutside(site: Site, name: string): Promise<OutsideGame[]> {
  if (site === 'lichess') {
    const q = `max=${MAX_GAMES}&pgnInJson=true&clocks=false&evals=false&opening=false&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence`;
    const r = await ask(`https://lichess.org/api/games/user/${encodeURIComponent(name)}?${q}`, site, name, 'application/x-ndjson');
    // Lichess có lúc trả về nhiều hơn số đã xin
    return fromLichess(await body(r.text(), site), name).slice(0, MAX_GAMES);
  }
  const gốc = `https://api.chess.com/pub/player/${encodeURIComponent(name.toLowerCase())}/games`;
  const { archives } = await body(ask(`${gốc}/archives`, site, name).then((r) => r.json() as Promise<{ archives?: unknown }>), site);
  // Tự ghép địa chỉ từ năm/tháng, không mở thẳng địa chỉ trong dữ liệu nhận về
  const tháng = (Array.isArray(archives) ? archives : []).flatMap((u) => /\/(\d{4}\/\d{2})$/.exec(String(u))?.[1] ?? []);
  const ván: OutsideGame[] = [];
  // Hỏi lần lượt: chess.com chặn khi hỏi nhiều thứ cùng lúc
  for (const t of tháng.reverse().slice(0, MONTHS)) {
    ván.push(...fromChessCom(await body(ask(`${gốc}/${t}`, site, name).then((r) => r.json()), site), name));
    if (ván.length >= MAX_GAMES) break;
  }
  return ván.slice(0, MAX_GAMES);
}

/** Đứt mạng lúc đang tải dở, hay trang trả về thứ không đọc được: cũng là một câu cho người dùng. */
async function body<T>(p: Promise<T>, site: Site): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof OutsideError) throw e;
    throw new OutsideError(`Đang lấy ván từ ${SITE_NAME[site]} thì bị ngắt. Thử lại nhé.`);
  }
}
