import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openingNameVi } from '../src/analysis/openingNames.ts';

describe('tên khai cuộc tiếng Việt', () => {
  it.each([
    ['Sicilian Defense: Najdorf Variation, English Attack', 'Phòng thủ Sicilia: biến Najdorf'],
    ["Queen's Gambit Declined: Exchange Variation", 'Gambit Hậu từ chối: biến Đổi quân'],
    ["King's Gambit Accepted", 'Gambit Vua tiếp nhận'],
    ['Italian Game: Blackburne-Kostić Gambit', 'Khai cuộc Ý: Gambit Blackburne-Kostić'],
    ['Ruy Lopez: Closed', 'Khai cuộc Tây Ban Nha: biến Đóng'],
    ['Pirc Defense: Austrian Attack', 'Phòng thủ Pirc: Tấn công Áo'],
    ['Owen Defense', 'Phòng thủ Owen'],
    ["Queen's Indian Defense, with e3, Bb4+ Line", 'Phòng thủ Ấn Độ của Hậu'],
    ['Ruy Lopez: Main Line', 'Khai cuộc Tây Ban Nha: nhánh chính'],
  ])('%s', (en, vi) => expect(openingNameVi(en)).toBe(vi));

  it('mọi tên trong kho đều ra chữ, không còn từ tiếng Anh ở họ khai cuộc', () => {
    const kho = JSON.parse(readFileSync('public/data/openings.json', 'utf8')) as Record<string, [string, string]>;
    const còn = new Set<string>();
    for (const [, en] of Object.values(kho)) {
      const họ = openingNameVi(en).split(': ')[0];
      if (!họ || /\b(Defense|Opening|Game|Attack|System|Accepted|Declined)\b/.test(họ)) còn.add(en);
    }
    expect([...còn]).toEqual([]);
  });
});
