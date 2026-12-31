// Khối "Ván từ chess.com, Lichess" ở đầu tab Chấm ván: gõ tên là hiện các ván gần đây, bấm ván nào
// chấm ván đó. Việc hỏi hai trang kia nằm ở src/app/outside.ts; ở đây chỉ có giao diện và việc nhớ
// tên trên máy này (localStorage, không gửi về máy chủ Lật Cờ).

import { OutsideError, readName, recentOutside, SITE_NAME, type OutsideGame, type Site } from '../../app/outside.ts';
import { ping } from '../../app/ping.ts';
import { END_TEXT } from '../../../shared/chess.ts';
import { esc, notice, sheet, sideGlyph } from '../components/index.ts';

const NHỚ = 'cham-van-ten-ngoai';
/** Hiện trước ngần này ván: ô dán ván bên dưới vẫn còn gần tay. */
const FIRST = 6;
/** Quay lại màn sau ngần này thì hỏi lại: có thể vừa đánh thêm ván. */
const STALE_MS = 60_000;

const s = {
  site: 'chesscom' as Site,
  /** Chữ trong ô tên. */
  text: '',
  /** Danh sách đang hiện là của ai. */
  of: null as { site: Site; name: string } | null,
  /** Đang mở ô gõ tên dù đã biết là ai (bấm Đổi người chơi). */
  open: false,
  games: [] as OutsideGame[],
  all: false,
  loading: false,
  error: '',
  at: 0,
};
/** Lượt hỏi mới nhất; lượt cũ về trễ thì bỏ. */
let lượt = 0;
let đãĐọcNhớ = false;

function remembered(): { site: Site; name: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(NHỚ) ?? 'null') as { site?: string; name?: string } | null;
    return v?.name && (v.site === 'chesscom' || v.site === 'lichess') ? { site: v.site, name: v.name } : null;
  } catch {
    return null; // chế độ riêng tư, hoặc chữ hỏng
  }
}

function remember(v: { site: Site; name: string } | null): void {
  try {
    if (v) localStorage.setItem(NHỚ, JSON.stringify(v));
    else localStorage.removeItem(NHỚ);
  } catch {
    /* chế độ riêng tư: lần sau gõ lại */
  }
}

/** "vừa xong", "3 giờ", "hôm qua", "5 ngày", lâu hơn một tháng thì ghi ngày. */
export function when(at: string | number): string {
  const t = new Date(at);
  const h = Math.floor((Date.now() - t.getTime()) / 3600_000);
  if (h < 1) return 'vừa xong';
  if (h < 24) return `${h} giờ`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'hôm qua' : d <= 30 ? `${d} ngày` : `${t.getDate()}/${t.getMonth() + 1}/${t.getFullYear()}`;
}

/** Vẽ lại màn thay hết các ô nhập: ai đang gõ dở thì trả con trỏ về đúng chỗ. */
export function keepTyping(rerender: () => void): void {
  const ô = document.activeElement;
  const đangGõ = (ô instanceof HTMLInputElement || ô instanceof HTMLTextAreaElement) && ô.form?.matches('[data-out-form], [data-pgn-form]') ? ô : null;
  const [từ, tới] = [đangGõ?.selectionStart ?? null, đangGõ?.selectionEnd ?? null];
  rerender();
  if (!đangGõ) return;
  const mới = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`form [name="${đangGõ.name}"]`);
  mới?.focus({ preventScroll: true });
  mới?.setSelectionRange(từ, tới);
}

/* ---------------- Vẽ ---------------- */

function row(g: OutsideGame, accuracy: string): string {
  const kq = g.winner === 'draw' ? 'd' : g.winner === g.side ? 'w' : 'l';
  const text = kq === 'd' ? 'Hòa' : kq === 'w' ? 'Thắng' : 'Thua';
  const kia = g.side === 'w' ? 'b' : 'w';
  return `<button class="log-row" data-out-game="${esc(g.id)}">
    ${sideGlyph(g.side)}
    <span class="log-name">${esc(g.names[kia])}${g.ratings[kia] ? ` <span class="log-elo mono">${g.ratings[kia]}</span>` : ''}</span>
    <span class="log-result result-${kq}">${text}${g.reason ? ` · ${END_TEXT[g.reason]}` : ''}</span>
    <span class="log-acc mono"${accuracy ? ' title="Độ chính xác của bạn"' : ''}>${accuracy}</span>
    <span class="log-when">${g.pace ? `${g.pace} · ` : ''}${when(g.endedAt)}</span>
  </button>`;
}

/** Đã biết là ai: ô gõ tên thu lại còn một dòng, nhường chỗ cho danh sách ván. */
const thu = () => s.of !== null && !s.open;

export const outsideTitle = (): string => (thu() ? `Ván trên ${SITE_NAME[s.of!.site]}` : 'Ván từ chess.com, Lichess');

function list(accuracyOf: (g: OutsideGame) => string): string {
  const { name, site } = s.of!;
  const ai = `<b>${esc(name)}</b>`;
  const đầu = `<div class="out-head">
      <p role="status">${s.games.length ? `Bấm ván của ${ai} để chấm.` : s.loading ? `Đang lấy ván của ${ai}…` : `Ván của ${ai}`}</p>
      <button class="link-btn" type="button" data-out-change>Đổi người chơi</button>
    </div>`;
  if (!s.games.length)
    return s.loading || s.error ? đầu : đầu + notice(`Không thấy ván cờ thường nào gần đây của ${name} trên ${SITE_NAME[site]}. Ván có ở nơi khác thì dán vào ô bên dưới.`);
  const hiện = s.all ? s.games : s.games.slice(0, FIRST);
  return `${đầu}${sheet(`<div class="log">${hiện.map((g) => row(g, accuracyOf(g))).join('')}</div>`)}
    ${s.games.length > hiện.length ? `<button class="btn btn-secondary out-more" type="button" data-out-more><span>Xem thêm ${s.games.length - hiện.length} ván</span></button>` : ''}`;
}

/** `accuracyOf`: độ chính xác của ván đã chấm trong lần mở trang này, rỗng nếu chưa. */
export function outsideBlock(accuracyOf: (g: OutsideGame) => string): string {
  const lỗi = s.error ? `<div role="alert">${notice(s.error, 'danger')}</div>` : '';
  if (thu()) return lỗi + list(accuracyOf);
  const nút = (v: Site) =>
    `<button class="seg-item${v === s.site ? ' is-active' : ''}" type="button" data-out-site="${v}" aria-pressed="${v === s.site}">${SITE_NAME[v]}</button>`;
  return `<form class="class-form out-form" data-out-form>
      <div class="seg" role="group" aria-label="Trang bạn chơi">${nút('chesscom')}${nút('lichess')}</div>
      <label>Tên của bạn trên ${SITE_NAME[s.site]}
        <input class="field" name="ten" value="${esc(s.text)}" maxlength="120" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"${s.error ? ' aria-invalid="true"' : ''}>
      </label>
      <button class="btn btn-primary" type="submit"${s.loading ? ' disabled' : ''}><span>${s.loading ? 'Đang lấy…' : 'Lấy ván'}</span></button>
      ${s.of ? `<button class="link-btn" type="button" data-out-forget>Quên tên ${esc(s.of.name)}</button>` : ''}
    </form>
    ${lỗi}`;
}

/* ---------------- Lấy ván ---------------- */

async function load(who: { site: Site; name: string }, rerender: () => void): Promise<void> {
  const my = ++lượt;
  s.loading = true;
  s.error = '';
  s.at = Date.now();
  const cùng = s.of?.site === who.site && s.of.name.toLowerCase() === who.name.toLowerCase();
  keepTyping(rerender);
  try {
    const games = await recentOutside(who.site, who.name);
    if (my !== lượt) return;
    // Viết tên đúng hoa thường như trang kia ghi
    const name = games[0]?.names[games[0].side] ?? who.name;
    Object.assign(s, { games, of: { site: who.site, name }, open: false, all: cùng && s.all, site: who.site, text: name });
    remember(s.of);
  } catch (e) {
    if (my !== lượt) return;
    s.error = (e as Error).message;
    // Tên đã nhớ mà nay không còn (đổi tên, xoá tài khoản): quên luôn, khỏi báo lỗi mỗi lần mở
    if (cùng && e instanceof OutsideError && e.none) {
      Object.assign(s, { of: null, games: [] });
      remember(null);
    }
    // Chưa có ván nào để xem: mở ô tên, bấm "Lấy ván" là thử lại
    if (!s.games.length) s.open = true;
  }
  s.loading = false;
  keepTyping(rerender);
}

/** Màn chọn ván vừa hiện ra: đã nhớ tên thì lấy ván luôn; danh sách để lâu thì hỏi lại. */
export function mountOutside(rerender: () => void): void {
  if (!đãĐọcNhớ) {
    đãĐọcNhớ = true;
    const v = remembered();
    if (!v) return;
    Object.assign(s, { site: v.site, text: v.name, of: v });
    void load(v, rerender);
  } else if (s.of && !s.loading && !s.open && Date.now() - s.at > STALE_MS) void load(s.of, rerender);
}

export function submitOutside(f: HTMLFormElement, rerender: () => void): void {
  s.text = String(new FormData(f).get('ten') ?? '').trim();
  try {
    const who = readName(s.text, s.site);
    // Dán link trang cá nhân: đổi sang đúng trang, trong ô chỉ còn tên
    Object.assign(s, { site: who.site, text: who.name });
    ping('outside_load');
    // Điện thoại: cất bàn phím đi, không thì nó che mất danh sách ván
    if (matchMedia('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur();
    void load(who, rerender);
  } catch (e) {
    s.error = (e as Error).message;
    keepTyping(rerender);
  }
}

export function typeOutside(ô: HTMLInputElement): void {
  s.text = ô.value;
}

/** Trả về ván vừa bấm; `true` là đã xử lý nút khác của khối này; `null` là không phải của khối này. */
export function clickOutside(target: HTMLElement, rerender: () => void): OutsideGame | true | null {
  const ván = target.closest<HTMLElement>('[data-out-game]');
  if (ván) return s.games.find((g) => g.id === ván.dataset.outGame) ?? true;
  const trang = target.closest<HTMLElement>('[data-out-site]');
  if (trang) {
    s.site = trang.dataset.outSite as Site;
    s.error = '';
    rerender();
    document.querySelector<HTMLElement>(`[data-out-site="${s.site}"]`)?.focus({ preventScroll: true });
    return true;
  }
  if (target.closest('[data-out-more]')) {
    s.all = true;
    rerender();
    // Bàn phím đi tiếp từ ván đầu tiên vừa hiện thêm
    document.querySelectorAll<HTMLElement>('[data-out-game]')[FIRST]?.focus({ preventScroll: true });
    return true;
  }
  if (target.closest('[data-out-change]')) {
    lượt++;
    Object.assign(s, { ...s.of, text: s.of?.name ?? '', open: true, loading: false, error: '' });
    rerender();
    document.querySelector<HTMLInputElement>('[data-out-form] [name=ten]')?.select();
    return true;
  }
  if (target.closest('[data-out-forget]')) {
    lượt++;
    remember(null);
    Object.assign(s, { text: '', of: null, games: [], all: false, open: false, loading: false, error: '' });
    rerender();
    document.querySelector<HTMLElement>('[data-out-form] [name=ten]')?.focus({ preventScroll: true });
    return true;
  }
  return null;
}
