// Trình duyệt nằm trong ứng dụng khác (bấm link trong Zalo, Messenger...). Google không hỗ trợ
// đăng nhập ở đó (developers.google.com/identity/gsi/web/guides/supported-browsers), và cookie
// cũng tách riêng với Chrome, Safari của máy.

const APPS: [RegExp, string][] = [
  [/Zalo/i, 'Zalo'],
  [/MessengerForiOS|Orca-Android/i, 'Messenger'],
  [/FBAN|FBAV|FB_IAB/, 'Facebook'],
  [/Instagram/, 'Instagram'],
  [/BytedanceWebview|musical_ly|TikTok/i, 'TikTok'],
  [/; wv\)/, 'ứng dụng này'],
];

/** Tên ứng dụng đang nhúng trang, hoặc null nếu là trình duyệt thường. */
export function inAppBrowser(ua: string = navigator.userAgent): string | null {
  return APPS.find(([re]) => re.test(ua))?.[1] ?? null;
}
