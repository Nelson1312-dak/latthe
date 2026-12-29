// Kiểm tra trang thật sau khi deploy (npm run deploy tự gọi; chạy tay: npm run check:live).
//
// Có mặt vì một lỗi thật: bản deploy tự động từ GitHub từng đè lên bản đúng, làm link chia
// sẻ ván trả 404 và mất header bảo mật suốt nhiều ngày mà không ai biết. Ở đây đọc đúng
// vercel.json vừa đưa lên rồi thử từng đường dẫn và từng header trên latbai.vn.

import { existsSync, readFileSync } from 'node:fs';

const SITE = process.argv[2] ?? 'https://latbai.vn';
const cấu = JSON.parse(readFileSync('vercel.json', 'utf8'));
const lỗi = [];

/** Vercel cần vài giây để tên miền trỏ sang bản mới; hỏi lại vài lần trước khi kết luận. */
async function lấy(path) {
  const r = await fetch(SITE + path, { redirect: 'follow', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(15_000) });
  return { status: r.status, headers: r.headers, text: await r.text() };
}

// Bản đang chạy có phải bản vừa build không (so tên file JS có mã băm)
if (existsSync('dist/index.html')) {
  const js = (h) => /\/assets\/index-[\w-]+\.js/.exec(h)?.[0];
  const mong = js(readFileSync('dist/index.html', 'utf8'));
  let thấy;
  for (let i = 0; i < 8; i++) {
    thấy = js((await lấy('/')).text);
    if (thấy === mong) break;
    await new Promise((r) => setTimeout(r, 2500));
  }
  if (thấy !== mong) lỗi.push(`trang chủ đang chạy ${thấy}, bản vừa build là ${mong}`);
}

const chủ = await lấy('/');
for (const { key, value } of cấu.headers?.[0]?.headers ?? []) {
  if (chủ.headers.get(key) !== value) lỗi.push(`thiếu hoặc sai header ${key}`);
}

const đường = new Set(['/van/thu-duong-dan', '/sitemap.xml', '/sw.js']);
for (const r of cấu.rewrites ?? []) if (!r.source.includes(':')) đường.add(r.source);
for (const m of (await lấy('/sitemap.xml')).text.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)) đường.add(m[1] || '/');

const ds = [...đường];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let p = ds.pop(); p; p = ds.pop()) {
      const r = await lấy(p).catch((e) => ({ status: e.message }));
      if (r.status !== 200) lỗi.push(`${p} trả ${r.status}`);
    }
  }),
);

// /api nằm ở máy chủ ở nhà: máy tắt không phải lỗi của bản deploy, chỉ báo
if (cấu.rewrites?.some((r) => r.source.startsWith('/api'))) {
  const r = await lấy('/api/me').catch((e) => ({ status: e.message }));
  if (r.status !== 200) console.warn(`△ /api/me trả ${r.status}: máy chủ ở nhà có thể đang tắt (docs/VAN-HANH.md)`);
}

if (lỗi.length) {
  console.error(`✗ Trang thật ${SITE} chưa đúng:`);
  for (const l of lỗi) console.error('  -', l);
  process.exitCode = 1;
} else console.log(`✓ ${SITE}: đúng bản vừa build, đủ header, ${đường.size} đường dẫn đều mở được`);
