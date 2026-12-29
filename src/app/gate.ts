// Hộp mời đăng nhập, bật lên khi người chơi tự bấm "Đăng nhập để lưu ván này" lúc hết ván.
//
// Trước 28/12/2026 hộp này chặn ngay cú bấm Chơi đầu tiên: 30 ngày có 166 lượt vào mà chỉ
// 4 ván được bắt đầu. Giờ ai cũng vào ván luôn; đã có một ván đáng lưu rồi mới mời.

export interface Gate {
  title: string;
  text: string;
  /** Nhãn của lối không đăng nhập; null là bắt buộc đăng nhập (ví dụ đấu online). */
  guest: string | null;
  /** Việc làm tiếp sau khi đăng nhập xong, hoặc khi chọn chơi luôn. */
  then: () => void;
}

let gate: Gate | null = null;

export const currentGate = (): Gate | null => gate;

export function closeGate(): void {
  gate = null;
}

export function openGate(g: Gate): void {
  gate = g;
}
