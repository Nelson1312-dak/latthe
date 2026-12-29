// Nhận ra trình duyệt nhúng: sai chiều nào cũng phiền (bắt người dùng Chrome đi mở Chrome).
import { describe, expect, it } from 'vitest';
import { inAppBrowser } from '../src/app/in-app.ts';

const A = 'Mozilla/5.0 (Linux; Android 13; SM-A536E Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';
const I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';

describe('trình duyệt trong ứng dụng', () => {
  it.each([
    [`${A} Zalo android/12100652 ZaloTheme/light ZaloLanguage/vi`, 'Zalo'],
    [`${I} Mobile/15E148 Zalo iOS/645 ZaloTheme/light ZaloLanguage/vn`, 'Zalo'],
    [`${A} [FB_IAB/Orca-Android;FBAV/480.0.0.0;]`, 'Messenger'],
    [`${I} Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.0;]`, 'Facebook'],
    [A, 'ứng dụng này'],
  ])('%s', (ua, app) => expect(inAppBrowser(ua)).toBe(app));

  it.each([
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    `${I} Version/17.5 Mobile/15E148 Safari/604.1`,
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  ])('trình duyệt thường: %s', (ua) => expect(inAppBrowser(ua)).toBeNull());
});
