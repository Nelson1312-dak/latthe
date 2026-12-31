// Nước đi trong câu văn: người mới đọc "Mã f3", không phải "Nf3".
import { describe, expect, it } from 'vitest';
import { movesVi, swapRoles } from '../src/analysis/words.ts';

describe('movesVi', () => {
  it.each([
    ['Nước cần đi là Nf3.', 'Nước cần đi là Mã f3.'],
    ['Bạn bỏ lỡ nước Nxh8: Xe ở h8 đang không ai bảo vệ.', 'Bạn bỏ lỡ nước Mã ăn h8: Xe ở h8 đang không ai bảo vệ.'],
    ['Thay vào đó Qg4+ giữ được thế cờ.', 'Thay vào đó Hậu g4 giữ được thế cờ.'],
    ['Nước cần đi là O-O.', 'Nước cần đi là nhập thành gần.'],
    ['Đi Mã Nbd2 rồi Rfe1.', 'Đi Mã d2 rồi Xe e1.'],
    ['Nước cần đi là dxe8=Q+.', 'Nước cần đi là Tốt ăn e8 phong Hậu.'],
  ])('%s', (vào, ra) => expect(movesVi(vào)).toBe(ra));

  it('không đụng nước Tốt, tên ô và chữ thường', () => {
    for (const s of ['Nước cần đi là e4.', 'Mã đen vừa nhảy vào d4.', 'Hãy nhìn con Xe.', 'Bạn đi trước.']) expect(movesVi(s)).toBe(s);
  });
});

describe('swapRoles', () => {
  it('nước của đối thủ: "bạn" là họ, "đối thủ" là mình', () => {
    expect(swapRoles('Bạn bỏ lỡ nước Nxh8. Đối thủ ăn được mà bạn không ăn lại được.', 'đối thủ', 'bạn')).toBe(
      'Đối thủ bỏ lỡ nước Nxh8. Bạn ăn được mà đối thủ không ăn lại được.',
    );
  });
  it('chấm cả hai bên thì gọi theo màu quân', () => {
    expect(swapRoles('Sau nước này đối thủ có đường chiếu hết.', 'Đen', 'Trắng')).toBe('Sau nước này Trắng có đường chiếu hết.');
  });
});
