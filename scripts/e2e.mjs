// Thử đầu-cuối bằng trình duyệt thật.
// Chạy: node scripts/e2e.mjs [địa-chỉ]    (mặc định http://localhost:5173)
//
// Đi hết đường chính của người dùng: vào sảnh → chơi với máy → xem lại ván →
// ôn tập → đấu online hai người. Chạy được với cả bản dev lẫn bản mở ra
// internet (`npm run public`); chỗ nào cần đăng nhập giả thì tự bỏ qua nếu
// server không cho (bản công khai không có đăng nhập giả).

import { chromium } from 'playwright';
import { BƯỚC, giảTrangNgoài, TÊN_THỬ, điQuân } from './mock-outside.mjs';

const GỐC = process.argv[2] ?? 'http://localhost:5173';
const kq = [];
const ghi = (tên, ok, thêm = '') => {
  kq.push({ tên, ok });
  console.log(`${ok ? 'OK  ' : 'HỎNG'}  ${tên}${thêm ? ` — ${thêm}` : ''}`);
};

const b = await chromium.launch();
const lỗiJS = [];

async function mở(tên) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 860 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => lỗiJS.push(`${tên}: ${e.message.slice(0, 140)}`));
  await p.goto(`${GỐC}/#/`, { waitUntil: 'networkidle', timeout: 60000 });
  const có = await p.evaluate(async (g) => {
    const r = await fetch(`${g}/api/me`, { credentials: 'same-origin' }).catch(() => null);
    return r?.ok ? (await r.json()).devAuth : false;
  }, GỐC);
  if (có) {
    await p.evaluate(
      (n) =>
        fetch('/api/auth/dev', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: n }),
        }),
      tên,
    );
    await p.reload({ waitUntil: 'networkidle' });
  }
  return { ctx, p, đăngNhập: có };
}

const ô = async (p, sq) => {
  const r = await p.locator('#board svg').boundingBox();
  const f = sq.charCodeAt(0) - 97;
  const h = Number(sq[1]) - 1;
  const lật = await p.evaluate(() => document.querySelector('.game-board .player')?.textContent?.includes('') ?? false);
  void lật;
  return { x: r.x + (f + 0.5) * (r.width / 8), y: r.y + (7 - h + 0.5) * (r.height / 8) };
};
const kéo = async (p, từ, tới) => {
  const a = await ô(p, từ);
  const c = await ô(p, tới);
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.mouse.move(c.x, c.y, { steps: 6 });
  await p.mouse.up();
};

/* Xem lại ván dài trên máy tính: tua nước thì thẻ "vì sao" phải đứng yên trong màn, đọc sổ thì sổ vẫn chạy theo */
async function xemLạiVánDài() {
  const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  p.on('pageerror', (e) => lỗiJS.push(`ván dài: ${e.message.slice(0, 140)}`));
  await p.goto(`${GỐC}/#/xem-lai`, { waitUntil: 'networkidle' });
  await p.locator('[name=pgn]').fill('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Nxc3 9. bxc3 Bxc3 10. Qb3 Bxa1 11. Bxf7+ Kf8 12. Bg5 Ne7 13. Ne5 Bxd4 14. Bg6 d5 15. Qf3+ Bf5 16. Bxf5 Bxe5 17. Be6+ Bf6 18. Bxf6 gxf6');
  await p.locator('.rv-focus .rv-move').first().waitFor({ timeout: 60000 });
  // Sổ nước dài không được kéo cả trang dài theo (chữ ẩn từng thoát khung cuộn), trên máy tính lẫn điện thoại
  const dư = async () => p.evaluate(() => Math.round(document.documentElement.scrollHeight - Math.max(innerHeight, document.querySelector('.app').getBoundingClientRect().bottom + scrollY)));
  const dưMáy = await dư();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  const dưĐiệnThoại = await dư();
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.waitForTimeout(400);
  ghi('xem lại ván dài: cuối trang không có khoảng trống thừa', dưMáy <= 2 && dưĐiệnThoại <= 2, `máy tính ${dưMáy}px, điện thoại ${dưĐiệnThoại}px`);
  // Nước nào cũng có diễn giải; nước hỏng có gợi ý, bấm gợi ý thì mũi tên trên bàn chỉ đúng nước đó
  const thẻNước = await p.evaluate(async () => {
    const trống = [];
    let hai = 0;
    for (let i = 1; i <= 36; i++) {
      document.querySelector(`.move[data-ply="${i}"]`).click();
      if ((document.querySelector('.rv-card .rv-why')?.textContent ?? '').length < 8) trống.push(i);
      if (/bị chiếu hết/.test(document.querySelector('.rv-opt:nth-of-type(n+2)')?.textContent ?? '') && !/bị chiếu hết/.test(document.querySelector('.rv-opt').textContent)) trống.push(`${i}: khuyên nước bị chiếu hết`);
      if (!hai && document.querySelectorAll('[data-best]').length > 1) hai = i;
    }
    document.querySelector(`.move[data-ply="${hai}"]`).click();
    const tên = () => document.querySelector('.game-board svg.board').innerHTML;
    const trước = tên();
    const kia = [...document.querySelectorAll('[data-best]')].find((e) => e.getAttribute('aria-pressed') !== 'true');
    kia.click();
    return { trống, hai, đổi: trước !== tên(), chọn: document.querySelector(`[data-best="${kia.dataset.best}"]`).getAttribute('aria-pressed'), tô: document.querySelectorAll('.rv-card mark').length };
  });
  ghi('xem lại ván: nước nào cũng có diễn giải, bấm nước gợi ý thì bàn cờ chỉ nước đó', !thẻNước.trống.length && thẻNước.hai > 0 && thẻNước.đổi && thẻNước.chọn === 'true', JSON.stringify(thẻNước));
  // Điện thoại: nút đủ to, ghi chú không gãy dòng, và bấm nước gợi ý thì bàn cờ (mũi tên) vẫn còn trong màn
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  // Cuộn vừa đủ để thấy hết danh sách, như ngón tay người dùng (thanh mục ở đáy cao 68px)
  await p.evaluate(() => scrollTo(0, scrollY + document.querySelector('.rv-best').getBoundingClientRect().bottom - (innerHeight - 72)));
  await p.locator('.rv-opt').last().click();
  await p.waitForTimeout(300);
  const dt = await p.evaluate(() => {
    const bàn = document.querySelector('.game-board svg.board').getBoundingClientRect();
    const đầu = document.querySelector('header, .topbar')?.getBoundingClientRect().bottom ?? 0;
    return {
      thấyBàn: Math.round((100 * (bàn.bottom - Math.max(bàn.top, đầu, 0))) / bàn.height),
      thấp: [...document.querySelectorAll('.rv-chip, .rv-opt')].filter((e) => e.getBoundingClientRect().height < 43.5).length,
      gãy: [...document.querySelectorAll('.rv-opt .rv-note')].filter((e) => e.getBoundingClientRect().height > 24).length,
    };
  });
  ghi('điện thoại, xem lại ván: bấm nước gợi ý mà vẫn thấy bàn cờ, nút đủ to', dt.thấyBàn >= 60 && !dt.thấp && !dt.gãy, JSON.stringify(dt));
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.waitForTimeout(400);
  // Bấm bằng chuột ở đúng toạ độ: locator.click() tự cuộn cột trước khi bấm, người dùng thì không
  const bấm = async (tên) => {
    const h = await p.locator(`button[title="${tên}"]`).boundingBox();
    await p.mouse.click(h.x + h.width / 2, h.y + h.height / 2);
  };
  await bấm('Tới nước mới nhất');
  for (let i = 0; i < 6; i++) await bấm('Lùi một nước');
  const nước = await p.locator('.move.is-current').getAttribute('data-ply');
  const thẻ = await p.evaluate(() => document.querySelector('.rv-focus .rv-move').getBoundingClientRect().top - document.querySelector('.game-side').getBoundingClientRect().top);
  await p.locator('.game-side').evaluate((e) => (e.scrollTop = 9999));
  await p.locator('.move[data-ply="20"]').click();
  for (let i = 0; i < 10; i++) await bấm('Tiến một nước');
  const sổ = await p.evaluate(() => document.querySelector('.move-bar').getBoundingClientRect().top - document.querySelector('.move.is-current').getBoundingClientRect().bottom);
  ghi('xem lại ván dài: tua nước không cuộn mất thẻ giải thích, đọc sổ thì sổ chạy theo', nước === '30' && thẻ >= 0 && thẻ < 600 && sổ >= -2, `nước ${nước}, thẻ ${Math.round(thẻ)}px, sổ ${Math.round(sổ)}px`);
}

/* 7. Người lạ lần đầu vào: đi quân là chơi, tải lại không mất ván, hết ván đăng nhập thì ván được lưu */
async function khách() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => lỗiJS.push(`khách: ${e.message.slice(0, 140)}`));
  // Server thử không có Google: giả là có, để lời mời đăng nhập hiện như trên trang thật
  await p.route('**/api/me', async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    const res = await r.fetch();
    await r.fulfill({ response: res, json: { ...(await res.json()), googleClientId: 'thu' } });
  });
  const sốNước = () => p.evaluate(() => document.querySelectorAll('.move-list .move:not(.move-empty)').length);
  await p.goto(`${GỐC}/#/`, { waitUntil: 'networkidle' });
  const mặt = await p.evaluate(() => `${document.getElementById('piece-sprite')?.dataset.set} ${document.documentElement.dataset.board}`);
  ghi('khách: người mới thấy quân hình, không phải quân chữ', mặt === 'merida green', mặt);
  // Chạm thử bàn Trắng đen rồi quay về Xanh lá: phải có lại quân hình, không kẹt quân chữ
  await p.locator('button[title="Cài đặt"]:visible').first().click();
  const đổiBàn = async (id) => {
    await p.locator(`[data-set-board="${id}"]`).click();
    await p.waitForTimeout(500);
    return p.evaluate(() => `${document.getElementById('piece-sprite')?.dataset.set} ${document.documentElement.dataset.board}`);
  };
  const đen = await đổiBàn('mono');
  const xanh = await đổiBàn('green');
  ghi('cài đặt: thử bàn Trắng đen rồi quay về thì có lại quân hình', đen === 'chu mono' && xanh === 'merida green', `${đen} → ${xanh}`);
  await p.keyboard.press('Escape');
  // Dán ván chess.com: dán hỏng thì báo và giữ chữ, dán đúng thì chấm và nói đúng ai bị phạt
  await p.goto(`${GỐC}/#/xem-lai`);
  await p.locator('[name=pgn]').fill('1. e4 e5 2. Ke5');
  const báo = await p.locator('.notice-danger').innerText();
  const giữ = await p.locator('[name=pgn]').inputValue();
  await p.locator('[name=pgn]').fill('[White "an"]\n[Black "<b>binh</b>"]\n[Result "0-1"]\n[Termination "binh won by resignation"]\n\n1. e4 e5 $1 2. Qh5 Nc6 3. Qxe5+ $4 Nxe5 0-1');
  // Dán là tự chấm, không phải bấm gì
  await p.locator('.move[data-ply="5"]').click({ timeout: 30000 });
  const lời = await p.locator('.rv-focus').innerText();
  const đầu = await p.locator('.play-head').innerText();
  ghi(
    'dán ván chess.com: báo chỗ hỏng, chấm được, nói đúng bên bị phạt',
    /Nước 2\. Ke5/.test(báo) && giữ.includes('Ke5') && /Đen thắng · đầu hàng/.test(đầu) && /Đen có thể đáp/.test(lời) && (await p.locator('.player-name b').count()) === 0,
    `${báo} | ${lời.replace(/\s+/g, ' ').slice(0, 160)}`,
  );
  // Đổi bên đang xem: lỗi, độ chính xác và bàn cờ đều theo bên đó
  const xem = async (tên) => {
    await p.locator('.rv-view').getByRole('button', { name: tên }).click();
    return p.evaluate(() => `${document.querySelectorAll('.rv-chip').length} ${document.querySelector('.rv-acc-main span').textContent.split(' ').pop()} ${document.querySelector('.game-board .player-name').textContent}`);
  };
  const trắng = await xem('Trắng');
  const đenLà = await xem('Đen');
  ghi('chấm ván: đổi xem lỗi của Trắng, của Đen', trắng === '1 Trắng <b>binh</b>' && đenLà === '0 Đen an', `${trắng} | ${đenLà}`);
  // Bấm lại tab Chấm ván khi đang ở bảng chấm thì về ô dán
  await p.locator('.nav-item', { hasText: 'Chấm ván' }).click();
  await p.locator('[name=pgn]').waitFor();
  // Ô còn chữ hỏng, dán cả ván mới vào là thay hẳn, hai ván không dính vào nhau
  const trống = (await p.locator('[name=pgn]').inputValue()) === '';
  await p.locator('[name=pgn]').fill('1. e4 e5 2. Ke5');
  await p.locator('[name=pgn]').evaluate((ô) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', '1. d4 d5 2. c4 e6 3. Nc3 Nf6');
    ô.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  await p.locator('.move[data-ply="6"]').waitFor({ timeout: 30000 });
  const mới = await p.locator('.move[data-ply="1"]').innerText();
  ghi('chấm ván: dán ván mới thay hẳn ván cũ', trống && /d4/.test(mới), `trống ${trống}, nước đầu ${mới.trim()}`);
  // Điện thoại: chấm xong phải quay lại được ô dán, bằng nút hoặc bằng cách đi vòng qua màn khác
  await p.getByRole('button', { name: 'Chấm ván khác' }).click({ timeout: 30000 });
  const lại = await p.locator('[name=pgn]').inputValue();
  await p.goto(`${GỐC}/#/xem-lai?game=999999999`);
  await p.locator('.notice-danger').waitFor();
  await p.goto(`${GỐC}/#/hoc`);
  await p.goto(`${GỐC}/#/xem-lai`);
  ghi('dán ván: chấm xong quay lại được ô dán', lại === '' && (await p.locator('[name=pgn]').count()) === 1);
  await p.goto(`${GỐC}/#/`);
  await p.locator('[data-pick="b"]').waitFor();
  // Cầm Đen: vuốt trên bàn để cuộn trang thì không được tự vào ván, chạm một cái thì vào
  const vàoVán = () => p.locator('.game-bar').count();
  await p.locator('[data-pick="b"]').click();
  await kéo(p, 'e6', 'e3');
  const vuốt = await vàoVán();
  const chạm = await ô(p, 'e5');
  await p.mouse.click(chạm.x, chạm.y);
  await p.waitForTimeout(300);
  ghi('khách cầm Đen: vuốt bàn không vào ván, chạm bàn thì vào', vuốt === 0 && (await vàoVán()) === 1);
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'networkidle' });
  // Bàn cờ phải đứng yên suốt lượt máy nghĩ (từng nhảy 5px mỗi lượt trên điện thoại)
  await p.evaluate(() => {
    window.đỉnh = new Set();
    const đo = () => {
      const s = document.querySelector('#board svg');
      if (s) window.đỉnh.add(Math.round(s.getBoundingClientRect().top + scrollY));
      requestAnimationFrame(đo);
    };
    đo();
  });
  await kéo(p, 'e2', 'e4');
  const đáp = await p.waitForFunction(() => document.querySelectorAll('.move-list .move:not(.move-empty)').length >= 2, null, { timeout: 15000 }).then(() => true).catch(() => false);
  ghi('khách: đi thẳng nước đầu là vào ván, không bị hỏi đăng nhập', đáp && (await p.locator('.gate').count()) === 0);
  const đỉnh = await p.evaluate(() => [...window.đỉnh]);
  ghi('điện thoại: bàn cờ không nhảy từ lúc trước ván tới khi máy đáp', đỉnh.length === 1, đỉnh.join(', '));
  const trước = await sốNước();
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForTimeout(500);
  ghi('khách: tải lại trang vẫn còn ván đang đánh', trước >= 2 && (await sốNước()) === trước, `${trước} nước`);
  if (await p.evaluate(async () => (await (await fetch('/api/me')).json()).devAuth)) {
    await p.locator('.game-bar [data-act="resign"]').click();
    await p.locator('.game-bar [data-act="resign"]').click();
    const mời = p.locator('[data-save-login]');
    await mời.waitFor({ timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(700);
    ghi('khách: hết ván có lời mời đăng nhập để lưu và nút thử cấp thấp hơn', (await mời.count()) === 1 && (await p.locator('[data-try-level="2"]').count()) === 1);
    await p.locator('[data-end-close]').click();
    await p.evaluate(() => (location.hash = '#/tai-khoan'));
    await p.locator('#dev-name').fill(`E2E-khach-${Date.now() % 1e6}`);
    await p.getByRole('button', { name: 'Vào thử' }).click();
    const lưu = await p.waitForFunction(async () => (await (await fetch('/api/games', { credentials: 'same-origin' })).json()).games?.length === 1, null, { timeout: 10000, polling: 500 }).then(() => true).catch(() => false);
    ghi('khách: đăng nhập xong thì ván vừa đánh được lưu, đúng một lần', lưu);
  }
  await ctx.close();
}

/* 8. Lớp học cờ: thầy tạo lớp, giao bài; học sinh vào bằng mã, làm bài; thầy thấy kết quả */
async function lớpHọc() {
  const T = await mở(`E2E-thay-${Date.now() % 1e6}`);
  if (T.đăngNhập) {
    await T.p.goto(`${GỐC}/#/lop`);
    await T.p.locator('[data-class-form="new"] input').fill('Lớp thử');
    await T.p.getByRole('button', { name: 'Tạo lớp' }).click();
    const mã = (await T.p.locator('.class-code-text').first().textContent({ timeout: 8000 })).trim();
    await T.p.locator('[data-class-form="task"] select[name=theme]').selectOption('fork');
    await T.p.getByRole('button', { name: 'Giao bài' }).click();
    await T.p.locator('[data-class-ask="task"]').waitFor({ timeout: 8000 });

    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    // Máy đã lưu quân chữ (người lớn trong nhà dùng): bài của lớp mượn quân hình, xong thì trả lại
    await ctx.addInitScript(() => localStorage.getItem('prefs') ?? localStorage.setItem('prefs', '{"board":"mono","pieces":"chu"}'));
    const h = await ctx.newPage();
    h.on('pageerror', (e) => lỗiJS.push(`học sinh: ${e.message.slice(0, 140)}`));
    let lượtGọi = 0;
    h.on('request', (r) => new URL(r.url()).pathname.startsWith('/api/') && lượtGọi++);
    // Link thật trong lời mời: /vao-lop/?ma=... phải tự chuyển vào app và điền sẵn mã
    await h.goto(`${GỐC}/vao-lop/?ma=${mã}`, { waitUntil: 'networkidle' });
    ghi('lớp học: link mời mở đúng ô vào lớp, điền sẵn mã', (await h.locator('input[name=code]').inputValue()) === mã, new URL(h.url()).hash);
    await h.locator('input[name=name]').fill('Bin');
    await h.getByRole('button', { name: 'Vào lớp' }).click();
    const bài = h.getByRole('link', { name: 'Làm bài' });
    await bài.waitFor({ timeout: 8000 });
    ghi('lớp học: học sinh vào bằng mã, thấy bài được giao, không cần tài khoản', true);
    const tải = h.waitForResponse((r) => /\/api\/student\/tasks\/\d+$/.test(r.url()) && r.request().method() === 'GET');
    await bài.click();
    const { puzzles } = await (await tải).json();
    // Đi đúng lời giải bài đầu bằng cách kéo quân thật; các bài sau bấm Xem lời giải (tính là sai)
    await h.locator('#board svg').waitFor();
    await h.waitForTimeout(400);
    const mặtBàn = () =>
      h.evaluate(() => `${document.getElementById('piece-sprite')?.dataset.set} ${document.documentElement.dataset.board}`);
    const trongBài = await mặtBàn();
    const đen = puzzles[0].fen.split(' ')[1] === 'w'; // nước đầu là của đối phương
    const lật = (sq) => (đen ? String.fromCharCode(201 - sq.charCodeAt(0)) + (9 - Number(sq[1])) : sq);
    for (const m of puzzles[0].moves.filter((_, i) => i % 2 === 1)) {
      await kéo(h, lật(m.slice(0, 2)), lật(m.slice(2, 4)));
      await h.waitForTimeout(700);
    }
    const đúng = await h.locator('.task-done.is-right').waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
    ghi('lớp học: giải đúng bài đầu trên bàn cờ', đúng);
    // Tải lại giữa chừng: vẫn ở bài của lớp, đi tiếp bài thứ hai
    await h.reload({ waitUntil: 'networkidle' });
    await h.locator('#board svg').waitFor();
    // Mạng chậm, một lượt gửi bị rớt, mà em bấm liên tục: không lỗi, không mất bài
    let lượtGửi = 0;
    await h.route('**/api/student/tasks/*', async (r) => {
      if (r.request().method() !== 'POST') return r.continue();
      if (++lượtGửi === 2) return r.abort();
      await new Promise((x) => setTimeout(x, 700));
      await r.continue().catch(() => {});
    });
    for (let i = 1; i < puzzles.length; i++) {
      await h.getByRole('button', { name: 'Xem lời giải' }).click();
      await h.getByRole('button', { name: i === puzzles.length - 1 ? 'Xem kết quả' : 'Bài tiếp theo' }).click();
      await h.waitForTimeout(250);
    }
    ghi('lớp học: làm hết bài thì báo xong', await h.getByText('đúng 1/5 bài ngay lần đầu').waitFor({ timeout: 5000 }).then(() => true).catch(() => false));
    const đãGửi = await h.evaluate(async () => (await (await fetch('/api/student')).json()).student.tasks[0].done);
    ghi('lớp học: bấm nhanh, mạng chậm và rớt một lượt vẫn gửi đủ 5 bài', đãGửi === 5, `${đãGửi}/5`);
    // ngrok miễn phí chỉ cho 20.000 lượt gọi mỗi tháng: một em làm một lượt bài phải gọn
    ghi('lớp học: vào lớp và làm hết 5 bài tốn ít lượt gọi máy chủ', lượtGọi <= 20, `${lượtGọi} lượt`);
    await h.getByRole('link', { name: 'Về lớp' }).click();
    await h.goto(`${GỐC}/#/on-tap`, { waitUntil: 'networkidle' });
    const ngoàiLớp = await mặtBàn();
    ghi('lớp học: bài của lớp dùng quân hình, ra ngoài thì về quân đã cài', trongBài === 'merida green' && ngoàiLớp === 'chu mono', `${trongBài} / ${ngoàiLớp}`);
    await h.goto(`${GỐC}/#/vao-lop`);
    await h.getByRole('button', { name: 'Ra khỏi lớp trên máy này' }).click();
    await h.getByRole('button', { name: 'Ở lại' }).click();
    ghi('lớp học: ra khỏi lớp có hỏi lại, bấm Ở lại thì vẫn trong lớp', await h.getByText('đúng 1/5').isVisible());
    await T.p.reload({ waitUntil: 'networkidle' });
    const ôKQ = (await T.p.locator('.class-table tbody td').first().textContent({ timeout: 8000 })).trim();
    ghi('lớp học: thầy thấy đúng kết quả của em', ôKQ === '1/5', ôKQ);
    await ctx.close();
  }
  await T.ctx.close();
}

// Hai phần này không dính gì tới tài khoản và ván của các phần dưới: chạy cùng lúc cho nhanh
/* 9. Lấy ván theo tên từ chess.com, Lichess (dữ liệu giả) → chấm → luyện nước sai → về lại bảng chấm */
async function lấyVán() {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  p.on('pageerror', (e) => lỗiJS.push(`lấy ván: ${e.message.slice(0, 140)}`));
  const gửiVề = [];
  p.on('request', (r) => r.url().startsWith(GỐC) && r.url().includes('/api/') && gửiVề.push(`${r.url()} ${r.postData() ?? ''}`));
  const hỏi = await giảTrangNgoài(p, { hỏngTrước: 1 });
  const bước = Object.fromEntries(BƯỚC);
  await p.goto(`${GỐC}/#/xem-lai`, { waitUntil: 'networkidle' });
  const chưaGõ = hỏi.length;
  await p.locator('[name=ten]').fill('khong-co-ai');
  await p.locator('[name=ten]').press('Enter');
  const báo = await p.locator('.notice-danger').innerText({ timeout: 15000 });
  ghi('lấy ván: chưa gõ tên thì không hỏi trang ngoài; rớt một lượt thì tự hỏi lại; tên không có thì nói rõ', chưaGõ === 0 && hỏi.length === 2 && /không có ai tên/.test(báo), báo);

  await bước['danh-sach'](p, GỐC);
  const hàng = p.locator('[data-out-game]');
  const đầu = (await hàng.first().innerText()).replace(/\s+/g, ' ');
  const ít = await hàng.count();
  await p.locator('[data-out-more]').click();
  ghi('lấy ván: gõ tên hiện ván gần đây, đúng thắng thua của mình', ít === 6 && (await hàng.count()) === 8 && /binh_minh2011.*Thua · đầu hàng/.test(đầu), đầu);

  await bước['bang-cham'](p);
  const bên = await p.evaluate(() => `${document.querySelector('.rv-view .is-active, .rv-view [aria-pressed="true"]')?.textContent.trim()} ${[...document.querySelectorAll('.game-board .player-name')].at(-1)?.textContent}`);
  ghi('lấy ván: bấm là chấm, mở sẵn bên của mình', bên === `Trắng ${TÊN_THỬ}`, bên);

  await bước.luyen(p);
  await bước['luyen-hong'](p);
  const phạt = (await p.locator('.drill-words').innerText()).replace(/\s+/g, ' ');
  const lộ = /f7|chiếu hết sau/.test(phạt);
  await bước['luyen-dung'](p);
  const giỏi = (await p.locator('.drill-words').innerText()).replace(/\s+/g, ' ');
  ghi('luyện nước sai: đi hỏng thì thấy bị phạt mà không lộ đáp án, đi đúng thì khen', /Đối thủ có thể đáp .*h5/.test(phạt) && !lộ && /Đúng rồi.*f7/.test(giỏi), `${phạt} | ${giỏi.slice(0, 80)}`);
  await bước['luyen-xong'](p);
  const điểm = await p.locator('.prose').innerText();
  await p.getByText('Về bảng chấm').last().click();
  ghi('luyện nước sai: xong thì về lại bảng chấm, không phải chấm lại', /lần đầu 0\//.test(điểm) && (await p.locator('.rv-card, .rv-focus').first().waitFor({ timeout: 3000 }).then(() => true, () => false)), điểm);

  // Mở lại màn: ván đã chấm có điểm trong danh sách; tải lại trang thì nhớ tên; quên tên là thôi hỏi
  await p.getByRole('button', { name: 'Chấm ván khác' }).click();
  const thấyVán = await hàng.first().evaluate((e) => e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().bottom <= innerHeight);
  ghi('chấm ván khác: về đúng chỗ ván vừa chấm, không rơi xuống cuối trang', thấyVán);
  const cóĐiểm = /\d\d\.\d/.test(await hàng.first().innerText());
  await p.reload({ waitUntil: 'networkidle' });
  const nhớ = await hàng.first().waitFor({ timeout: 15000 }).then(() => true, () => false);
  await p.locator('[data-out-change]').click();
  await p.locator('[data-out-forget]').click();
  const lúcQuên = hỏi.length;
  await p.reload({ waitUntil: 'networkidle' });
  ghi('lấy ván: ván đã chấm hiện điểm; nhớ tên lần sau; quên tên thì thôi hỏi', cóĐiểm && nhớ && hỏi.length === lúcQuên && (await hàng.count()) === 0, `điểm ${cóĐiểm}, nhớ ${nhớ}`);
  await p.goto(`${GỐC}/#/luyen`);
  await p.reload({ waitUntil: 'networkidle' });
  ghi('luyện nước sai: mở thẳng địa chỉ khi chưa chấm ván thì về màn Chấm ván', (await p.locator('[name=ten]').count()) === 1);
  // Không dò "e4" trơ trọi: mã ngẫu nhiên của lượt "đang mở trang" có thể chứa đúng hai ký tự đó
  const lộTên = gửiVề.find((x) => /co-thu-moi|khong-co|binh_minh|pgn|Nc6|e2e4/i.test(x));
  ghi('lấy ván: tên và ván không gửi về máy chủ của mình', !lộTên, lộTên ?? `${gửiVề.length} lượt gọi`);

  // Từ ván vừa đánh với máy: luyện xong quay lại, ván đó vẫn còn nguyên trên bàn
  await p.goto(`${GỐC}/#/choi`, { waitUntil: 'networkidle' });
  await p.locator('[data-level="1"]').click();
  await p.locator('[data-pick="w"]').click();
  await p.locator('.qs-play').first().click();
  for (const uci of ['f2f3', 'g2g4', 'e1f2']) {
    await p.waitForTimeout(1500);
    await điQuân(p, uci);
  }
  await p.waitForTimeout(1500);
  // Máy có thể đã chiếu hết ngay ở nước 2 (Hậu h4), khi đó không còn nút đầu hàng
  const chịuThua = p.locator('.game-bar [data-act="resign"]');
  for (let i = 0; i < 2 && (await chịuThua.count()); i++) await chịuThua.click({ timeout: 3000 }).catch(() => {});
  // Hộp kết quả hiện sau nước cuối một nhịp
  await p.locator('.end-dialog').waitFor({ timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(800); // app bỏ qua cú bấm lúc hộp chưa hiện hẳn
  await p.keyboard.press('Escape');
  const cóNút = await p.locator('[data-drill]').waitFor({ timeout: 40000 }).then(() => true, () => false);
  if (cóNút) {
    const nước = () => p.evaluate(() => document.querySelectorAll('.move-list .move:not(.move-empty)').length);
    const trước = await nước();
    await p.locator('[data-drill]').click();
    await p.locator('.drill-words').waitFor();
    await p.locator('a:visible', { hasText: /bảng chấm/i }).first().click();
    await p.locator('[data-drill]').waitFor({ timeout: 8000 }).catch(() => {});
    ghi('luyện nước sai: từ ván với máy, quay lại vẫn còn ván đó', trước > 0 && (await nước()) === trước, `${trước} nước`);
  } else ghi('luyện nước sai: từ ván với máy, quay lại vẫn còn ván đó', false, 'không thấy nút luyện');
}

const songSong = Promise.all([khách(), lớpHọc(), xemLạiVánDài(), lấyVán()]);
songSong.catch(() => {}); // lỗi được ném lại ở chỗ await cuối

/* 1. Sảnh là bàn cờ, chơi được ngay */
const A = await mở('E2E-A');
await A.p.waitForSelector('#board svg', { timeout: 30000 });
ghi('sảnh hiện bàn cờ ngay', (await A.p.locator('#board svg').count()) === 1);

await A.p.locator('[data-level="1"]').click();
await A.p.getByRole('button', { name: 'Chơi', exact: true }).click();
await A.p.waitForTimeout(400);
await kéo(A.p, 'e2', 'e4');
await A.p.waitForTimeout(3000);
const sốNước = await A.p.evaluate(() => document.querySelectorAll('.move-list .move:not(.move-empty)').length);
ghi('chơi với máy: mình đi, máy đáp', sốNước >= 2, `${sốNước} nước`);
ghi('tên khai cuộc hiện lúc đang đánh', (await A.p.locator('.opening-line').count()) > 0);

/* 2. Xem lại ván (cần đăng nhập để có ván đã lưu) */
if (A.đăngNhập) {
  const id = await A.p.evaluate(async () => {
    await fetch('/api/games', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mode: 'bot',
        level: 1,
        playerSide: 'w',
        winner: 'b',
        reason: 'checkmate',
        pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#',
      }),
    });
    const g = await (await fetch('/api/games', { credentials: 'same-origin' })).json();
    return g.games[0].id;
  });
  await A.p.goto(`${GỐC}/#/xem-lai?game=${id}`, { waitUntil: 'networkidle' });
  const chấmXong = await A.p
    .waitForFunction(() => /chính xác/i.test(document.body.innerText), null, { timeout: 120000 })
    .then(() => true)
    .catch(() => false);
  ghi('xem lại: engine chấm xong cả ván', chấmXong);
}

/* 3. Ôn tập */
await A.p.goto(`${GỐC}/#/on-tap`, { waitUntil: 'networkidle' });
const cóBài = await A.p
  .waitForSelector('#board svg', { timeout: 30000 })
  .then(() => true)
  .catch(() => false);
ghi('ôn tập: lấy được bài tập', cóBài);

/* 4. Đấu online hai người (cần đăng nhập giả) */
if (A.đăngNhập) {
  const B = await mở('E2E-B');
  // Đấu với người giờ là một chế độ của tab Chơi (link cũ #/ban tự chuyển về đó).
  // Chế độ này luôn giữ một luồng mở tới server, nên không chờ "mạng rảnh" được.
  for (const x of [A, B]) {
    await x.p.goto(`${GỐC}/#/ban`, { waitUntil: 'load' });
    await x.p.reload({ waitUntil: 'load' });
    await x.p.getByRole('button', { name: 'Tìm trận', exact: true }).waitFor({ timeout: 20000 });
  }
  ghi('link cũ #/ban mở đúng chế độ Với người', (await A.p.locator('.mode-tab.is-active').textContent())?.includes('Với người') ?? false);
  await A.p.getByRole('button', { name: 'Tìm trận', exact: true }).click();
  await B.p.getByRole('button', { name: 'Tìm trận', exact: true }).click();
  const ghép = await A.p
    .waitForSelector('.clock', { timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  ghi('đấu online: ghép được hai người', ghép);

  if (ghép) {
    const st = await A.p.evaluate(async () => (await (await fetch('/api/live/status', { credentials: 'same-origin' })).json()).state);
    const trắng = st.youAre === 'w' ? A : B;
    await kéo(trắng.p, 'e2', 'e4');
    await A.p.waitForTimeout(1200);
    const sau = await A.p.evaluate(async () => (await (await fetch('/api/live/status', { credentials: 'same-origin' })).json()).state);
    ghi('đấu online: đi được một nước', sau.history.length === 1, sau.history.join(' '));

    const chặn = await A.p.evaluate(async () => {
      const r = await fetch('/api/advisor/explain', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ facts: { ben: 'Trắng', nuocDaDi: '1.e4', xepLoai: 'Tốt', nuocTotHon: [], dongChinh: [], the: [] } }),
      });
      return r.status;
    });
    ghi('đang trong ván online thì server chặn lời bình', chặn === 403, `HTTP ${chặn}`);
    const aiVàoNhầm = await A.p.locator('.ai-alert').count();
    ghi('hai người cùng chờ thì ghép với nhau, không ghép AI', aiVàoNhầm === 0);
    // Kết thúc ván cho gọn: B đầu hàng qua API
    await B.p.evaluate(() => fetch('/api/live/act', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{"what":"resign"}' }));
  }
  await B.ctx.close();

  /* 5. Một mình tìm trận: sau 5 giây AI vào thay, báo rõ là AI */
  await A.p.goto(`${GỐC}/#/choi`, { waitUntil: 'load' });
  await A.p.reload({ waitUntil: 'load' });
  await A.p.waitForTimeout(1500);
  // Ván trước vừa xong: hộp thoại hết ván đang mở; đóng đi rồi về sảnh
  if (await A.p.locator('[data-end-close]').count()) await A.p.locator('[data-end-close]').click();
  const vềSảnh = A.p.getByRole('button', { name: 'Về sảnh' });
  if (await vềSảnh.count()) await vềSảnh.first().click();
  await A.p.getByRole('button', { name: 'Tìm trận', exact: true }).click();
  const aiVào = await A.p
    .waitForSelector('.ai-alert', { timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  ghi('một mình tìm trận: AI vào thay sau 5 giây, có báo "đang đấu với AI"', aiVào);
  if (aiVào) await A.p.evaluate(() => fetch('/api/live/act', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{"what":"resign"}' }));
}

/* 6. Chia sẻ ván: tạo link, người khác mở được */
{
  const share = await A.p.evaluate(async () => {
    const r = await fetch('/api/share', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        pgn: '1. e4 e5',
        review: {
          moves: [
            ['e4', 'e2e4', 'w'],
            ['e5', 'e7e5', 'b'],
          ].map(([san, uci, side], i) => ({
            ply: i + 1, san, uci, side, fenBefore: '', fenAfter: '',
            scoreBefore: { cp: 20 }, scoreAfter: { cp: 20 }, best: [{ uci, san, score: { cp: 20 } }], cls: 'book', accuracy: 100,
          })),
          accuracy: { w: 100, b: 100 },
          opening: null,
        },
        meta: { white: 'A', black: 'B', result: '1-0', label: 'Thử', side: 'w' },
      }),
    });
    return r.ok ? (await r.json()).id : null;
  });
  if (!share) ghi('chia sẻ ván: tạo được link', false);
  else {
    const C = await b.newContext();
    const c = await C.newPage();
    c.on('pageerror', (e) => lỗiJS.push(`xem link: ${e.message.slice(0, 140)}`));
    await c.goto(`${GỐC}/van/${share}`, { waitUntil: 'load' });
    const thấy = await c.waitForSelector('.share-banner', { timeout: 20000 }).then(() => true).catch(() => false);
    ghi('chia sẻ ván: người khác mở link xem được', thấy);
    await C.close();
  }
}

await songSong;
ghi('không có lỗi JS nào', lỗiJS.length === 0, lỗiJS.join(' | '));
await b.close();

const hỏng = kq.filter((k) => !k.ok);
console.log(`\n${kq.length - hỏng.length}/${kq.length} mục đạt.`);
process.exit(hỏng.length ? 1 : 0);
