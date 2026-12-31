// Dữ liệu giả của chess.com và Lichess cho các script kiểm tra: không script nào được hỏi hai trang thật
// (họ chặn trình duyệt tự động, và mỗi lần hỏi ra một kết quả khác).
//
//   await giảTrangNgoài(page)          mọi tên đều có ván, trừ tên có chữ "khong-co" (404)
//   for (const [tên, làm] of BƯỚC) …   đi lần lượt các màn: danh sách ván → bảng chấm → luyện nước sai

export const TÊN_THỬ = 'co-thu-moi';

const VÁN_NHIỀU_LỖI =
  '1. e4 {[%clk 0:09:58]} e5 2. Bc4 Nc6 3. Qh5 Nf6 4. d3 Nxh5 5. Nf3 d6 6. Bg5 Qxg5 7. Nxg5 Bg4 8. f3 Nd4 9. Kd2 Nxf3+ 10. gxf3 Bxf3 11. Nxf3 Be7 12. Nc3 Nf4 13. h4 O-O 14. Rag1 g6 15. h5 Kg7 16. hxg6 hxg6 17. Nxe5 dxe5 18. Rh7+ Kxh7 0-1';

const ván = (i, trắng, đen, kqTrắng, kqĐen, nước, giờ) => ({
  uuid: `gia-${i}`,
  rules: 'chess',
  time_control: giờ,
  end_time: Math.floor(Date.now() / 1000) - i * 7000 - 600,
  white: { username: trắng, rating: 549 + i, result: kqTrắng },
  black: { username: đen, rating: 585 - i, result: kqĐen },
  pgn: `[White "${trắng}"]\n[Black "${đen}"]\n[WhiteElo "${549 + i}"]\n[BlackElo "${585 - i}"]\n\n${nước}`,
});

const VÁN = () => [
  ván(0, TÊN_THỬ, 'binh_minh2011', 'resigned', 'win', VÁN_NHIỀU_LỖI, '600'),
  ván(1, 'NguyenHoangLongDaiCa', TÊN_THỬ, 'win', 'checkmated', '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0', '180+2'),
  ván(2, TÊN_THỬ, 'an', 'agreed', 'agreed', '1. d4 d5 2. c4 e6 1/2-1/2', '1/86400'),
  ...[3, 4, 5, 6, 7].map((i) => ván(i, TÊN_THỬ, `ban${i}`, i % 2 ? 'win' : 'timeout', i % 2 ? 'resigned' : 'win', '1. d4 d5 2. c4 e6 3. Nc3 Nf6', '300')),
];

const LICHESS = () =>
  JSON.stringify({
    id: 'gia1', variant: 'standard', status: 'mate', winner: 'white', lastMoveAt: Date.now() - 600_000,
    clock: { initial: 300, increment: 3 },
    players: { white: { user: { name: TÊN_THỬ }, rating: 1200 }, black: { aiLevel: 3 } },
    moves: 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#',
    pgn: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0',
  });

/** `hỏngTrước`: số lượt hỏi chess.com đầu tiên bị rớt, để thử việc tự hỏi lại. */
export async function giảTrangNgoài(page, { hỏngTrước = 0 } = {}) {
  const hỏi = [];
  const trả = (r, body, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body });
  await page.route('https://api.chess.com/**', (r) => {
    const url = r.request().url();
    hỏi.push(url);
    if (hỏi.length <= hỏngTrước) return r.abort('failed');
    if (url.includes('khong-co')) return trả(r, '{}', 404);
    if (url.endsWith('/archives')) return trả(r, JSON.stringify({ archives: [`https://api.chess.com/pub/player/${TÊN_THỬ}/games/2026/12`] }));
    return trả(r, JSON.stringify({ games: VÁN().reverse() }));
  });
  await page.route('https://lichess.org/**', (r) => {
    hỏi.push(r.request().url());
    return trả(r, LICHESS());
  });
  return hỏi;
}

export async function điQuân(page, uci) {
  // Vừa đổi cỡ cửa sổ thì bàn cờ còn đang đo lại: đợi nó đứng yên
  let o = await page.locator('#board').boundingBox();
  for (let cũ = null; JSON.stringify(cũ) !== JSON.stringify(o); ) {
    cũ = o;
    await page.waitForTimeout(150);
    o = await page.locator('#board').boundingBox();
  }
  for (const s of [uci.slice(0, 2), uci.slice(2, 4)]) {
    await page.mouse.click(o.x + ('abcdefgh'.indexOf(s[0]) + 0.5) * (o.width / 8), o.y + (8 - Number(s[1]) + 0.5) * (o.height / 8));
  }
}

const nút = (page, name) => page.getByRole('button', { name, exact: true });

/** Bước sau nối tiếp bước trước, cùng một trang đang mở (đổi địa chỉ sau dấu # không tải lại trang). */
export const BƯỚC = [
  [
    'danh-sach',
    async (page, base) => {
      await page.goto(`${base}/#/xem-lai`, { waitUntil: 'networkidle' });
      await page.locator('[name=ten]').fill(TÊN_THỬ);
      await page.locator('[name=ten]').press('Enter');
      await page.locator('[data-out-game]').first().waitFor();
    },
  ],
  [
    'bang-cham',
    async (page) => {
      await page.locator('[data-out-game]').first().click();
      await page.locator('[data-drill]').waitFor({ timeout: 60000 });
    },
  ],
  [
    'luyen',
    async (page) => {
      await page.locator('[data-drill]').click();
      await page.locator('.drill-words .pz-task').waitFor();
      await page.evaluate(() => scrollTo(0, 0));
    },
  ],
  [
    'goi-y',
    async (page) => {
      await nút(page, 'Gợi ý').click();
      await page.locator('.drill-words', { hasText: 'Hãy nhìn con' }).waitFor();
    },
  ],
  [
    'luyen-hong',
    async (page) => {
      await điQuân(page, 'd2d3');
      await page.locator('.drill-words .is-wrong').waitFor();
    },
  ],
  [
    'luyen-dung',
    async (page) => {
      await nút(page, 'Thử lại').click();
      await điQuân(page, 'h5f7');
      await page.locator('.drill-words .is-right').waitFor();
    },
  ],
  [
    'luyen-xong',
    async (page) => {
      for (let i = 0; i < 9 && !(await page.locator('.drill-row').count()); i++) {
        const đápÁn = nút(page, 'Xem đáp án');
        if (await đápÁn.count()) await đápÁn.click();
        await page.locator('.puzzle-bar .btn-primary').click();
      }
      await page.locator('.drill-row').first().waitFor();
    },
  ],
];
