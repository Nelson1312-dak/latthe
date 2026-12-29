// Bộ quân "Chữ cái": mỗi quân là một vòng tròn có chữ, như bàn cờ chữ trong sách
// và bàn tập của người mới (K Q R B N P; quân Đen viết thường k q r b n p, đúng cách
// ghi FEN). Không có hình quân: người học nhìn chữ là nhớ ký hiệu dùng trong sổ nước đi.
//
// Chạy: node scripts/build-letter-pieces.mjs
// Ra: public/pieces/sets/chu.svg (sprite 12 <symbol>) và chu.preview.svg (ô chọn trong Cài đặt).
// Tự vẽ, không lấy của ai; giấy phép theo mã nguồn của Lật Cờ (GPL-3).

import { readFileSync, writeFileSync } from 'node:fs';

const OUT = 'public/pieces/sets';
// Nét chữ đã tách sẵn từ IBM Plex Sans 600 (scripts/letter-glyphs.py): cỡ 100, tâm ở (0, 0)
const GLYPHS = JSON.parse(readFileSync('scripts/letter-glyphs.json', 'utf8'));
const LETTER = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: 'P' };

// Quân Trắng: đĩa trắng ngà, viền và chữ gần đen. Quân Đen: đĩa xám than, chữ trắng ngà,
// viền sáng mảnh để vẫn thấy trên bàn tối. Chữ Tốt nhỏ hơn một chút (quân yếu, nhiều con).
const STYLE = {
  w: { fill: '#f3f1ea', stroke: '#1a1917', ink: '#1a1917' },
  // Đĩa Đen tối hơn nền bàn Trắng đen (#2a2926): đặc, không trông như quân bóng mờ
  b: { fill: '#141311', stroke: '#8d8a83', ink: '#f3f1ea' },
};

// Canh theo khung chữ thì bụng q, p nằm cao còn bụng b, k tụt xuống: bù một nửa cho cả hàng
// quân Đen trông thẳng (đơn vị của viewBox 50)
const NUDGE = { p: 1, q: 1, b: -1, k: -1 };

function symbol(side, kind) {
  const s = STYLE[side];
  const ch = side === 'w' ? LETTER[kind] : LETTER[kind].toLowerCase();
  const size = kind === 'p' ? 18 : 20;
  return (
    `<symbol id="${side}${kind}" viewBox="0 0 50 50">` +
    `<circle cx="25" cy="25" r="16.5" fill="${s.fill}" stroke="${s.stroke}" stroke-width="1.6"/>` +
    `<path transform="translate(25 ${25 + (NUDGE[ch] ?? 0)}) scale(${size / 100})" fill="${s.ink}" d="${GLYPHS[ch]}"/></symbol>`
  );
}

const symbols = ['w', 'b'].flatMap((side) => Object.keys(LETTER).map((k) => symbol(side, k))).join('');
// Logo (Mã) giữ nguyên dù đổi bộ quân: lấy đúng symbol brand-n của bộ mặc định
const merida = readFileSync(`${OUT}/merida.svg`, 'utf8');
const brand = merida.match(/<symbol id="brand-n"[\s\S]*?<\/symbol>/)[0];
// Hình quân cho giao diện (ảnh máy, ô chọn bên, quân đã ăn): vòng chữ thu còn 16px thì
// không đọc được, nên kèm 12 quân hình của merida dưới id "ui-wk"… (src/ui/components
// pieceGlyph dùng khi đang chọn bộ Chữ cái). Chỉ một sprite nằm trong trang mỗi lúc, nên
// id bên trong của merida (wk-a…) không đụng ai.
const ui = merida
  .match(/<symbol id="[wb][kqrbnp]"[\s\S]*?<\/symbol>/g)
  .map((s) => s.replace(/^<symbol id="([wb][kqrbnp])"/, '<symbol id="ui-$1"'))
  .join('');

writeFileSync(
  `${OUT}/chu.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden">${symbols}${ui}${brand}</svg>\n`,
);
// Ô xem trước: Mã Trắng và Vua Đen cạnh nhau, như các bộ khác
writeFileSync(
  `${OUT}/chu.preview.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40" width="80" height="40"><defs>` +
    symbols.match(/<symbol id="(wn|bk)"[\s\S]*?<\/symbol>/g).join('') +
    `</defs><use href="#wn" x="0" y="0" width="40" height="40"/><use href="#bk" x="40" y="0" width="40" height="40"/></svg>\n`,
);
console.log('chu.svg, chu.preview.svg');
