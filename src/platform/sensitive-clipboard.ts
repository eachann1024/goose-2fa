import type { PlatformAdapter } from "./types";

const SENSITIVE_CLIPBOARD_TIMEOUT_MS = 60_000;
let clearTimer: ReturnType<typeof setTimeout> | undefined;
let pendingClear: AbortController | undefined;

export async function copySensitiveText(platform: PlatformAdapter, text: string): Promise<void> {
  await platform.copyText(text);
  if (!text || !platform.clearClipboardTextIfUnchanged) return;

  clearTimeout(clearTimer);
  pendingClear?.abort();
  const controller = new AbortController();
  pendingClear = controller;
  // 关闭分享面板或数据管理后，清理仍然有效。
  clearTimer = setTimeout(async () => {
    try {
      await platform.clearClipboardTextIfUnchanged?.(text, controller.signal);
    } catch {
      // 延迟清理失败时不打扰用户。
    } finally {
      if (pendingClear === controller) pendingClear = undefined;
    }
  }, SENSITIVE_CLIPBOARD_TIMEOUT_MS);
}
