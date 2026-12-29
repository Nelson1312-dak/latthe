// Chép chữ vào bộ nhớ tạm. API mới hay bị từ chối trong trình duyệt nhúng (Zalo, Messenger),
// nên thử tiếp cách cũ bằng ô chữ ẩn; cách này chỉ chạy được ngay trong lúc người dùng bấm.

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyOldWay(text);
  }
}

function copyOldWay(text: string): boolean {
  const ô = document.createElement('textarea');
  ô.value = text;
  ô.readOnly = true; // khỏi bật bàn phím trên điện thoại
  ô.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  const trước = document.activeElement as HTMLElement | null;
  document.body.append(ô);
  ô.select();
  ô.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    /* không chép được */
  }
  ô.remove();
  trước?.focus?.();
  return ok;
}
