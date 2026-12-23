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
 * The first animation callback runs before paint. Allow a frame with the
 * shell icons before revealing main, but never block on a hidden renderer.
 */
export function scheduleStartupSplashCompletion(iconsReady?: Promise<void>): () => void {
  if (!isTauriRuntime()) return () => {};
  let completed = false;
  let frameId = 0;
  const complete = () => {
    if (completed) return;
    completed = true;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(fallbackId);
    void finishStartupSplash();
  };
  const fallbackId = window.setTimeout(complete, HIDDEN_RENDERER_FALLBACK_MS);
  const start = () => {
    if (completed) return;
    frameId = window.requestAnimationFrame(() => {
      if (!completed) frameId = window.requestAnimationFrame(complete);
    });
  };
  if (iconsReady) void iconsReady.then(start);
  else start();

  return () => {
    completed = true;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(fallbackId);
  };
}
