// Vẽ ảnh chia sẻ riêng (1200×630) cho mỗi trang đọc có bàn cờ: dán link lên Facebook,
// Zalo thì hiện đúng thế cờ của trang đó thay vì ảnh chung của app.
// Chạy sau khi đã sinh trang (npm run seo / lessons / puzzle-pages tự gọi).
//
// Ảnh = tên mục + tiêu đề (h1) + bàn cờ đầu tiên trên trang. Trang nào trỏ og:image
// tới /og/… thì vẽ; nội dung không đổi thì không vẽ lại (so mã băm trong
// scripts/seo/og-hash.json), nên chạy lại rất nhanh.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { Chess } from 'chess.js';
import { boardSvg } from '../src/board/Board.ts';
import type { Square } from '../shared/fen.ts';

const HASHES = 'scripts/seo/og-hash.json';
const hashes: Record<string, string> = existsSync(HASHES) ? JSON.parse(readFileSync(HASHES, 'utf8')) : {};
const sprite = readFileSync('public/pieces/sets/merida.svg', 'utf8');
// Bộ quân đổi (ví dụ sửa màu một quân) thì vẽ lại mọi ảnh
const bộQuân = createHash('sha1').update(sprite).digest('hex').slice(0, 8);
// fonts.css trỏ /fonts/… (gốc trang web); vẽ từ file trên đĩa thì đổi sang đường dẫn file
const fonts = readFileSync('public/fonts/fonts.css', 'utf8').replaceAll("url('/fonts/", `url('${pathToFileURL(resolve('public/fonts')).href}/`);

function pages(dir = 'public'): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const d = join(dir, e.name);
    const f = join(d, 'index.html');
    if (existsSync(f)) out.push(f);
    out.push(...pages(d));
  }
  return out;
}

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();

interface Job {
  file: string;
  out: string;
  kicker: string;
  title: string;
  board: string;
  hash: string;
}

const jobs: Job[] = [];
const cầnCó = new Set<string>();
for (const f of pages()) {
  const html = readFileSync(f, 'utf8');
  const m = /<meta property="og:image" content="https:\/\/latbai\.vn(\/og\/[^"]+\.jpg)">/.exec(html);
  if (!m) continue;
  const out = `public${m[1]}`;
  cầnCó.add(out);
  // Trang có thể chọn bàn cờ cho ảnh bằng <figure data-og>; không thì lấy bàn đầu tiên
  const từ = Math.max(0, html.indexOf('<figure data-og>'));
  const board = /<svg class="board"[\s\S]*?<\/svg>/.exec(html.slice(từ))?.[0];
  if (!board) throw new Error(`${f}: trỏ ảnh riêng mà không có bàn cờ`);
  let title = text(/<h1>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '');
  // Tên mục: mắt xích cuối của dòng "Lật Cờ · Bài tập cờ vua"
  const crumbs = [...(/<p class="crumb">([\s\S]*?)<\/p>/.exec(html)?.[1] ?? '').matchAll(/<a [^>]*>([^<]*)<\/a>/g)].map((x) => x[1]);
  const kicker = crumbs.length > 1 ? text(crumbs.at(-1)!) : '';
  // "Bài tập cờ vua" + "Bài tập đòn đôi": bỏ chữ lặp ở tiêu đề
  if (kicker.startsWith('Bài tập') && title.startsWith('Bài tập ')) title = title.slice(8, 9).toUpperCase() + title.slice(9);
  const hash = createHash('sha1').update(`v6|${bộQuân}|${kicker}|${title}|${board}`).digest('hex').slice(0, 16);
  if (hashes[out] === hash && existsSync(out)) continue;
  jobs.push({ file: f, out, kicker, title, board, hash });
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function card(j: Job): string {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<style>${fonts}
  :root { --sq-light: #ebecd0; --sq-dark: #739552; --coord-light: #ebecd0; --coord-dark: #739552; --mark-move: rgb(255 255 51 / 0.42);
    --mark-legal: rgb(0 0 0 / 0.2); --mark-check: #cf4034; --arrow-coach: #5fa36a;
    --brush-g: #9fcf3f; --brush-r: #eb6150; --brush-b: #52b0dc; --brush-y: #ffaa00;
    --cls-blunder: #dd5a4e; --on-badge: #1a1917; }
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; background: #262421; color: #fff; font-family: 'IBM Plex Sans', sans-serif; display: flex; align-items: center; gap: 56px; padding: 40px 64px 40px 40px; overflow: hidden; }
  .board-box { width: 550px; height: 550px; flex: none; }
  .board { width: 100%; height: 100%; display: block; }
  .board .coord { font-family: system-ui, sans-serif; font-size: 13px; }
  .side { display: flex; flex-direction: column; height: 100%; justify-content: space-between; padding: 8px 0; }
  .brand { display: flex; align-items: center; gap: 14px; font-size: 34px; font-weight: 600; }
  .brand svg { width: 52px; height: 52px; }
  .kicker { font-size: 28px; color: #a7a5a3; font-weight: 500; margin-bottom: 14px; }
  h1 { font-size: ${j.title.length > 34 ? 54 : 64}px; line-height: 1.12; font-weight: 600; text-wrap: balance; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
  .site { font-size: 28px; color: #c9c8c6; }
</style></head><body>
<div aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">${sprite}</div>
<div class="board-box">${j.board}</div>
<div class="side">
  <div class="brand"><svg viewBox="0 0 40 40"><use href="#brand-n"/></svg>Lật Cờ</div>
  <div>${j.kicker ? `<p class="kicker">${esc(j.kicker)}</p>` : ''}<h1>${esc(j.title)}</h1></div>
  <p class="site">latbai.vn</p>
</div>
</body></html>`;
}

// ---------------------------------------------------------------- ảnh chung public/og.png
// Trang chủ và các trang không có bàn cờ riêng dùng ảnh này. Nó phải nói được điểm
// khác của Lật Cờ trong một cái liếc: đánh xong, máy chỉ đúng nước hỏng và nói
// bằng tiếng Việt vì sao hỏng. Nên ảnh là một lần chấm thật, không phải khẩu hiệu.
//
// Thế cờ: Khai cuộc Ý, Đen đi 4…h6?? — Stockfish (độ sâu 20): trước nước 0.00, sau
// nước +6.4 cho Trắng (5.Nxf7 bắt đôi Hậu d8 và Xe h8); nước nên đi 4…d5 (0.00).
// Câu "vì sao" rút từ câu mẫu đòn đôi trong shared/advisor/templates.ts, bỏ toạ độ
// (bàn nhìn từ phía Đen, không có toạ độ, nhắc d8/h8 thì người xem phải tự lật bàn).
const HOME = (() => {
  const c = new Chess();
  for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'h6']) c.move(m);
  return boardSvg({
    fen: c.fen(),
    orientation: 'b',
    lastMove: ['h7', 'h6'] as [Square, Square],
    badge: { square: 'h6', cls: 'blunder' },
    arrows: [{ from: 'g5', to: 'f7', brush: 'r' }],
    coordinates: false,
    label: 'Đen vừa đi h6, Mã trắng g5 sắp nhảy vào f7',
  });
})();

function homeCard(): string {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<style>${fonts}
  :root { --sq-light: #ebecd0; --sq-dark: #739552; --coord-light: #ebecd0; --coord-dark: #739552; --mark-move: rgb(255 255 51 / 0.42);
    --brush-r: #eb6150; --cls-blunder: #dd5a4e; --on-badge: #1a1917; }
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; background: #262421; color: #fff; font-family: 'IBM Plex Sans', sans-serif; display: flex; align-items: center; gap: 52px; padding: 40px 56px 40px 40px; overflow: hidden; }
  .board-box { width: 550px; height: 550px; flex: none; }
  .board { width: 100%; height: 100%; display: block; }
  .side { display: flex; flex-direction: column; height: 100%; justify-content: space-between; padding: 6px 0; }
  .brand { display: flex; align-items: center; gap: 14px; font-size: 32px; font-weight: 600; }
  .brand svg { width: 48px; height: 48px; }
  /* Thẻ chia sẻ hiện ~500px ngang (tỉ lệ 0,42): chữ nào cũng ≥ 28px để còn ≥ 12px */
  h1 { font-size: 50px; line-height: 1.12; font-weight: 600; text-wrap: balance; }
  .rv { display: grid; gap: 12px; }
  .rv-head { display: flex; align-items: center; gap: 12px; font-size: 30px; }
  .rv-head .no { color: #c9c8c6; font-variant-numeric: tabular-nums; }
  .tag { background: var(--cls-blunder); color: var(--on-badge); font-weight: 700; font-size: 28px; padding: 0 8px; border-radius: 3px; }
  .rv-head b { color: var(--cls-blunder); font-weight: 600; }
  .why { font-family: 'IBM Plex Serif', serif; font-size: 32px; line-height: 1.35; color: #fff; }
  .why b { font-family: 'IBM Plex Sans', sans-serif; font-weight: 600; }
  .site { font-size: 28px; color: #a7a5a3; }
</style></head><body>
<div aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">${sprite}</div>
<div class="board-box">${HOME}</div>
<div class="side">
  <div class="brand"><svg viewBox="0 0 40 40"><use href="#brand-n"/></svg>Lật Cờ</div>
  <h1>Đánh xong biết ngay mình hỏng ở đâu</h1>
  <div class="rv">
    <p class="rv-head"><span class="tag">??</span><span class="no">4…h6</span><b>Sai nghiêm trọng</b></p>
    <p class="why">Mã đối thủ nhảy vào f7, cùng lúc nhắm Hậu và Xe. Nên đi <b>d5</b>.</p>
  </div>
  <p class="site">latbai.vn</p>
</div>
</body></html>`;
}
const homeHash = createHash('sha1').update(`home-v1|${bộQuân}|${homeCard()}`).digest('hex').slice(0, 16);
const cầnVẽNhà = hashes['public/og.png'] !== homeHash || !existsSync('public/og.png');

if (jobs.length || cầnVẽNhà) {
  mkdirSync('public/og', { recursive: true });
  const tmp = 'public/og/_ve.html';
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    for (const j of jobs) {
      // Mở bằng file thật cạnh public/fonts để trình duyệt nạp được phông Plex
      writeFileSync(tmp, card(j));
      await p.goto(pathToFileURL(resolve(tmp)).href, { waitUntil: 'load' });
      await p.evaluate(() => document.fonts.ready);
      const plex = await p.evaluate(() => document.fonts.check("600 64px 'IBM Plex Sans'", 'Chiếu'));
      if (!plex) throw new Error('chưa nạp được phông IBM Plex Sans');
      await p.screenshot({ path: j.out, type: 'jpeg', quality: 86 });
      hashes[j.out] = j.hash;
      console.log(`og: ${j.out}`);
    }
    if (cầnVẽNhà) {
      writeFileSync(tmp, homeCard());
      await p.goto(pathToFileURL(resolve(tmp)).href, { waitUntil: 'load' });
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({ path: 'public/og.png', type: 'png' });
      hashes['public/og.png'] = homeHash;
      console.log('og: public/og.png');
    }
  } finally {
    await browser.close();
    rmSync(tmp, { force: true });
  }
}

// Ảnh của trang đã xoá thì xoá theo
for (const f of existsSync('public/og') ? readdirSync('public/og') : []) {
  const p = `public/og/${f}`;
  if (!cầnCó.has(p)) {
    rmSync(p);
    delete hashes[p];
    console.log(`og: xoá ${p}`);
  }
}
writeFileSync(HASHES, JSON.stringify(Object.fromEntries(Object.entries(hashes).sort()), null, 1) + '\n');
console.log(`og: ${cầnCó.size} ảnh (${jobs.length} vẽ mới)`);
