// Những thứ của màn Chơi nhớ trong trình duyệt này: ván với máy đang đánh dở, và cấp máy
// cùng bên cầm quân đã chọn lần trước. Không gửi đi đâu; ván xong thì xoá.

const GAME_KEY = 'van-dang-do';
const CHOICE_KEY = 'doi-thu';
/** Ván bỏ dở quá lâu thì thôi, mở ra gặp lại chỉ thấy lạ. */
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

export function saveGameInProgress(state: unknown): void {
  try {
    localStorage.setItem(GAME_KEY, JSON.stringify({ at: Date.now(), state }));
  } catch {
    /* chế độ riêng tư: tải lại trang thì mất ván, như trước */
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(GAME_KEY);
  } catch {
    /* bỏ qua */
  }
}

export function loadSavedGame<T>(now = Date.now()): T | null {
  try {
    const raw = JSON.parse(localStorage.getItem(GAME_KEY) ?? 'null') as { at?: unknown; state?: T } | null;
    if (!raw || typeof raw.at !== 'number' || !raw.state || now - raw.at > MAX_AGE_MS) return null;
    return raw.state;
  } catch {
    return null;
  }
}

export interface BotChoice {
  level: number;
  pick: 'w' | 'b' | 'r';
}

export function saveBotChoice(c: BotChoice): void {
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify(c));
  } catch {
    /* bỏ qua */
  }
}

export function loadBotChoice(): BotChoice | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? 'null') as Partial<BotChoice> | null;
    if (!c || !Number.isInteger(c.level) || c.level! < 1 || c.level! > 8) return null;
    if (c.pick !== 'w' && c.pick !== 'b' && c.pick !== 'r') return null;
    return { level: c.level!, pick: c.pick };
  } catch {
    return null;
  }
}
