// Mũi tên phải đi theo đúng cách quân cờ đi.
import { afterEach, describe, expect, it } from 'vitest';
import { arrowPath, arrowShape, arrowSizeFor, setDiscPieces } from '../src/board/Board.ts';

/** Tách chuỗi polyline thành các điểm, làm tròn cho dễ so. */
const pts = (s: string | null) =>
  s === null ? null : s.split(' ').map((p) => p.split(',').map((n) => Math.round(Number(n))));

describe('đường mũi tên', () => {
  it('Xe đi thẳng: hai điểm', () => {
    expect(pts(arrowPath('a1', 'a8', 'w', 16))).toHaveLength(2);
  });

  it('Tượng đi chéo: hai điểm', () => {
    expect(pts(arrowPath('c1', 'h6', 'w', 16))).toHaveLength(2);
  });

  it('Mã đi chữ L: ba điểm, có chỗ gấp khúc', () => {
    const p = pts(arrowPath('g1', 'f3', 'w', 16))!;
    expect(p).toHaveLength(3);
  });

  it('Mã nhảy xa theo chiều ngang thì rẽ ngang trước', () => {
    // b1 -> d2: lệch 2 ô ngang, 1 ô dọc. Chỗ gấp phải cùng hàng với ô xuất phát.
    const [bắtĐầu, gấp] = pts(arrowPath('b1', 'd2', 'w', 16))!;
    expect(gấp[1]).toBe(bắtĐầu[1]); // cùng y, tức là đi ngang trước
  });

  it('Mã nhảy xa theo chiều dọc thì đi dọc trước', () => {
    // g1 -> f3: lệch 1 ô ngang, 2 ô dọc. Chỗ gấp phải cùng cột với ô xuất phát.
    const [bắtĐầu, gấp] = pts(arrowPath('g1', 'f3', 'w', 16))!;
    expect(gấp[0]).toBe(bắtĐầu[0]); // cùng x, tức là đi dọc trước
  });

  it('cả tám nước của Mã đều gấp khúc', () => {
    const từ = 'd4';
    const tới = ['e6', 'f5', 'f3', 'e2', 'c2', 'b3', 'b5', 'c6'] as const;
    for (const t of tới) {
      expect(pts(arrowPath(từ, t, 'w', 16)), `d4->${t}`).toHaveLength(3);
    }
  });

  it('nước KHÔNG phải của Mã thì vẽ thẳng', () => {
    // Những ô quanh d4 mà Mã không tới được
    for (const t of ['d5', 'e5', 'd8', 'a1', 'h8', 'a4'] as const) {
      expect(pts(arrowPath('d4', t, 'w', 16)), `d4->${t}`).toHaveLength(2);
    }
  });

  it('lật bàn cờ thì mũi tên Mã vẫn gấp khúc, chỉ đổi chiều', () => {
    const trắng = pts(arrowPath('g1', 'f3', 'w', 16))!;
    const đen = pts(arrowPath('g1', 'f3', 'b', 16))!;
    expect(đen).toHaveLength(3);
    // Nhìn từ phía Đen thì mọi thứ lộn ngược
    expect(đen[0][0]).toBeCloseTo(400 - trắng[0][0], 0);
  });

  it('hai ô trùng nhau thì không có mũi tên', () => {
    expect(arrowPath('e4', 'e4', 'w', 16)).toBeNull();
  });

  it('mũi tên dừng trước tâm ô đích để chừa chỗ cho đầu nhọn', () => {
    const p = pts(arrowPath('a1', 'a8', 'w', 20))!;
    const cuối = p[p.length - 1];
    // Tâm a8 ở y = 25 trong hệ toạ độ bàn cờ; điểm cuối phải thấp hơn thế 20
    expect(cuối[1]).toBe(45);
  });
});

describe('hình mũi tên', () => {
  const dài = (s: string) => {
    const p = s.split(' ').map((q) => q.split(',').map(Number));
    let d = 0;
    for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    return d;
  };

  it('mũi tên một ô vẫn có thân rõ ràng, không chỉ còn cái đầu (lỗi "đèn bàn")', () => {
    const s = arrowShape('d5', 'd4', 'w')!;
    // Cạnh ô là 50: thân phải dài ít nhất 0,3 ô
    expect(dài(s.shaft)).toBeGreaterThan(15);
  });

  it('đầu mũi tên có kích thước cố định, không to theo độ dài mũi tên', () => {
    const ngắn = arrowShape('e2', 'e3', 'w')!;
    const xa = arrowShape('e2', 'e8', 'w')!;
    const rộng = (h: string) => {
      const [a, , c] = h.split(' ').map((q) => q.split(',').map(Number));
      return Math.hypot(a[0] - c[0], a[1] - c[1]);
    };
    expect(rộng(ngắn.head)).toBeCloseTo(rộng(xa.head), 5);
  });

  it('mũi tên Mã: đầu nhọn theo hướng đoạn cuối', () => {
    const s = arrowShape('g1', 'f3', 'w')!;
    const [, tip] = s.head.split(' ').map((q) => q.split(',').map(Number));
    // f3 ở cột 5, hàng thứ 3 từ dưới: tâm (275, 275). Mũi nhọn dừng sát tâm, cùng hàng.
    expect(tip[1]).toBeCloseTo(275, 0);
    expect(tip[0]).toBeGreaterThan(275);
  });
});

describe('mũi tên trên bộ quân Chữ cái', () => {
  afterEach(() => setDiscPieces(false));
  it('dừng ở mép đĩa khi ô đích có quân, và không bị lộn ngược khi hai quân sát nhau', () => {
    setDiscPieces(true);
    const size = arrowSizeFor({ width: 7, headLen: 16, headWidth: 20, startGap: 10, tipGap: 5 }, true, true);
    // e4 -> e5: tâm ô đích ở y = 175; đĩa bán kính 16,5
    const s = arrowShape('e4', 'e5', 'w', size)!;
    const [chân1, mũi] = s.head.split(' ').map((p) => p.split(',').map(Number));
    expect(mũi[1]).toBeGreaterThanOrEqual(175 + 16);
    expect(chân1[1]).toBeGreaterThan(mũi[1]);
    const [đầu, cuối] = s.shaft.split(' ').map((p) => p.split(',').map(Number));
    expect(đầu[1]).toBeGreaterThan(cuối[1]);
  });
});
