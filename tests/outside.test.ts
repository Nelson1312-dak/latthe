// Lấy ván theo tên từ chess.com, Lichess: đọc tên, đọc dữ liệu hai trang, và khi chúng trục trặc.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fromChessCom, fromLichess, MAX_GAMES, OutsideError, readName, recentOutside } from '../src/app/outside.ts';
import { readGame } from '../src/analysis/pgnImport.ts';
import { contentSecurityPolicy } from '../scripts/security-headers.mjs';

const PGN = '[White "an"]\n[Black "Binh_99"]\n[Result "0-1"]\n\n1. e4 {[%clk 0:09:58]} e5 2. Qh5 Nc6 0-1';
const cc = (thêm: object = {}) => ({
  uuid: 'a1',
  rules: 'chess',
  time_control: '600',
  end_time: 1_798_700_000,
  pgn: PGN,
  white: { username: 'an', rating: 549, result: 'resigned' },
  black: { username: 'Binh_99', rating: 585, result: 'win' },
  ...thêm,
});

describe('readName', () => {
  it('tên trần, có @, có khoảng trắng thừa', () => {
    expect(readName('  Binh_99 ', 'chesscom')).toEqual({ site: 'chesscom', name: 'Binh_99' });
    expect(readName('@an-1', 'lichess')).toEqual({ site: 'lichess', name: 'an-1' });
  });

  it('dán link trang cá nhân thì tự nhận ra trang nào', () => {
    expect(readName('https://www.chess.com/member/binh_99', 'lichess')).toEqual({ site: 'chesscom', name: 'binh_99' });
    expect(readName('https://www.chess.com/vi/member/binh_99?x=1', 'lichess')).toEqual({ site: 'chesscom', name: 'binh_99' });
    expect(readName('https://lichess.org/@/An_1/all', 'chesscom')).toEqual({ site: 'lichess', name: 'An_1' });
  });

  it('không phải tên thì nói rõ, không gửi đi', () => {
    expect(() => readName('', 'chesscom')).toThrow(/Gõ tên/);
    expect(() => readName('https://www.chess.com/game/live/123', 'chesscom')).toThrow(/không phải trang cá nhân/);
    for (const x of ['Nguyễn An', 'a/../b', 'an?x=1', '1. e4 e5', '<b>']) expect(() => readName(x, 'chesscom'), x).toThrow(/Tên chỉ gồm/);
  });
});

describe('fromChessCom', () => {
  it('đúng bên, đúng kết quả, đúng lý do; tên không phân biệt hoa thường', () => {
    const [g] = fromChessCom({ games: [cc()] }, 'BINH_99');
    expect(g).toMatchObject({ side: 'b', winner: 'b', reason: 'resign', pace: '10 phút', names: { w: 'an', b: 'Binh_99' }, ratings: { w: 549, b: 585 } });
    expect(readGame(g.pgn).plies).toBe(4);
  });

  it('mới nhất trước; bỏ cờ 960, ván từ thế cờ khác, ván không có nước đi, ván của người khác', () => {
    const games = [
      cc({ uuid: 'cũ', end_time: 1 }),
      cc({ uuid: 'mới', end_time: 9 }),
      cc({ uuid: '960', rules: 'chess960' }),
      cc({ uuid: 'thế khác', initial_setup: '4k3/8/8/8/8/8/8/4K2R w K - 0 1' }),
      cc({ uuid: 'trống', pgn: undefined }),
      cc({ uuid: 'người khác', white: { username: 'x' }, black: { username: 'y' } }),
    ];
    expect(fromChessCom({ games }, 'an').map((g) => g.id)).toEqual(['cc:mới', 'cc:cũ']);
  });

  it('hòa, bỏ ván, cờ theo ngày, cờ có cộng giây', () => {
    const hòa = { white: { username: 'an', result: 'repetition' }, black: { username: 'b', result: 'repetition' }, time_control: '1/259200' };
    expect(fromChessCom({ games: [cc(hòa)] }, 'an')[0]).toMatchObject({ winner: 'draw', reason: 'threefold', pace: 'theo ngày', ratings: {} });
    const bỏ = { white: { username: 'an', result: 'abandoned' }, time_control: '180+2' };
    expect(fromChessCom({ games: [cc(bỏ)] }, 'an')[0]).toMatchObject({ winner: 'b', reason: null, pace: '3+2' });
    expect(fromChessCom({ games: [cc({ time_control: '30' })] }, 'an')[0].pace).toBe('30 giây');
  });

  it('dữ liệu lạ thì coi như không có ván', () => {
    for (const x of [null, {}, { games: 'x' }, { games: [{}] }]) expect(fromChessCom(x, 'an')).toEqual([]);
  });
});

const li = (thêm: object = {}) =>
  JSON.stringify({
    id: 'q1', variant: 'standard', status: 'mate', winner: 'white', pgn: '1. e4 e5', moves: 'e4 e5', lastMoveAt: 5,
    clock: { initial: 300, increment: 3 },
    players: { white: { user: { name: 'An_1' }, rating: 1200 }, black: { aiLevel: 3 } },
    ...thêm,
  });

describe('fromLichess', () => {
  it('mỗi dòng một ván; đấu với máy của Lichess; dòng cuối bị cắt thì bỏ', () => {
    const ván = fromLichess(`${li()}\n${li({ id: 'q2', variant: 'atomic' })}\n{"id":"q3","var`, 'an_1');
    expect(ván).toHaveLength(1);
    expect(ván[0]).toMatchObject({ id: 'li:q1', side: 'w', winner: 'w', reason: 'checkmate', pace: '5+3', names: { w: 'An_1', b: 'Stockfish cấp 3' }, ratings: { w: 1200 } });
  });

  it('hòa thì không có bên thắng', () => {
    expect(fromLichess(li({ winner: undefined, status: 'draw' }), 'an_1')[0]).toMatchObject({ winner: 'draw', reason: null });
  });
});

describe('recentOutside', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const trả = (...rs: (() => Response)[]) => {
    const f = vi.fn(async (_url: string, _o?: RequestInit) => (rs.length > 1 ? rs.shift()! : rs[0])());
    vi.stubGlobal('fetch', f);
    return f;
  };
  const json = (x: unknown) => () => new Response(JSON.stringify(x));

  it('lấy tháng mới nhất trước, thiếu ván thì lùi thêm tháng, không mở địa chỉ lạ trong dữ liệu', async () => {
    const f = trả(
      json({ archives: ['https://api.chess.com/pub/player/an/games/2026/11', 'https://xau.example/games/2026/12'] }),
      json({ games: [cc({ uuid: 't12' })] }),
      json({ games: [cc({ uuid: 't11' })] }),
    );
    expect((await recentOutside('chesscom', 'An')).map((g) => g.id)).toEqual(['cc:t12', 'cc:t11']);
    expect(f.mock.calls.map((c) => c[0])).toEqual([
      'https://api.chess.com/pub/player/an/games/archives',
      'https://api.chess.com/pub/player/an/games/2026/12',
      'https://api.chess.com/pub/player/an/games/2026/11',
    ]);
  });

  it('không giấu trang nguồn: chess.com chặn những lượt hỏi như vậy', async () => {
    const f = trả(json({ archives: [] }));
    await recentOutside('chesscom', 'an');
    expect(f.mock.calls[0][1]).not.toHaveProperty('referrerPolicy');
  });

  it('trang kia trả thừa ván thì chỉ giữ những ván mới nhất', async () => {
    trả(() => new Response(Array.from({ length: 50 }, (_, i) => li({ id: `g${i}`, lastMoveAt: 1000 - i })).join('\n')));
    const ván = await recentOutside('lichess', 'an_1');
    expect(ván).toHaveLength(MAX_GAMES);
    expect(ván[0].id).toBe('li:g0');
  });

  it('bị từ chối thoáng qua thì tự hỏi lại', async () => {
    vi.useFakeTimers();
    const hỏng = () => {
      throw new TypeError('Failed to fetch');
    };
    const f = trả(hỏng, hỏng, () => new Response(li()));
    const p = recentOutside('lichess', 'an_1');
    await vi.runAllTimersAsync();
    expect(await p).toHaveLength(1);
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('hỏng hẳn thì báo và chỉ lối dán ván', async () => {
    vi.useFakeTimers();
    trả(() => {
      throw new TypeError('Failed to fetch');
    });
    const p = recentOutside('chesscom', 'an').catch((e: Error) => e);
    await vi.runAllTimersAsync();
    expect(String(await p)).toMatch(/chess\.com chưa trả lời.*dán ván/);
  });

  it('không có người đó, quá nhiều lượt, trang hỏng, trả về thứ không đọc được', async () => {
    trả(() => new Response('{}', { status: 404 }));
    const e = await recentOutside('chesscom', 'an').catch((x: OutsideError) => x);
    expect(e).toMatchObject({ none: true, message: expect.stringMatching(/không có ai tên "an"/) });
    trả(() => new Response('', { status: 429 }));
    await expect(recentOutside('lichess', 'an')).rejects.toThrow(/Đợi một phút/);
    trả(() => new Response('', { status: 503 }));
    await expect(recentOutside('lichess', 'an')).rejects.toThrow(/503/);
    trả(() => new Response('<html>'));
    await expect(recentOutside('chesscom', 'an')).rejects.toThrow(/Thử lại/);
  });
});

it('CSP cho phép hỏi đúng hai trang này', () => {
  const connect = contentSecurityPolicy().split('; ').find((d) => d.startsWith('connect-src'))!;
  expect(connect.split(' ')).toEqual(expect.arrayContaining(['https://api.chess.com', 'https://lichess.org']));
  expect(connect).not.toMatch(/\*/);
});
