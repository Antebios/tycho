import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "./tauri";

const HIDDEN_RENDERER_FALLBACK_MS = 250;

/**
 * Completes native startup once the Solid shell has painted. Web-only use and
 * partial Tauri test doubles deliberately remain no-ops.
 */
export async function finishStartupSplash(): Promise<void> {
  if (!isTauriRuntime()) return;

  await invoke("finish_startup_splash").catch((error: unknown) => {
    console.warn("Tycho could not complete the startup splash transition.", error);
  });
}

/**
 * Prefers the next rendered frame, with a short fallback for platforms that
 * suspend animation frames while the main native window is still hidden.
 */
export function scheduleStartupSplashCompletion(): () => void {
  let completed = false;
  const complete = () => {
    if (completed) return;
    completed = true;
    window.clearTimeout(fallbackId);
    void finishStartupSplash();
  };
  const frameId = window.requestAnimationFrame(complete);
  const fallbackId = window.setTimeout(complete, HIDDEN_RENDERER_FALLBACK_MS);

  return () => {
    completed = true;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(fallbackId);
  };
}
