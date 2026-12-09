import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function safeListen<T>(
  event: string,
  handler: (payload: T) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<T>(event, (e) => handler(e.payload));
}

export function windowMinimize() {
  if (!isTauriRuntime()) return;
  getCurrentWindow().minimize().catch(() => {});
}

export function windowToggleMaximize() {
  if (!isTauriRuntime()) return;
  getCurrentWindow().toggleMaximize().catch(() => {});
}

export function windowClose() {
  if (!isTauriRuntime()) return;
  getCurrentWindow().close().catch(() => {});
}

export async function isWindowMaximized(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  try {
    return await getCurrentWindow().isMaximized();
  } catch {
    return false;
  }
}
