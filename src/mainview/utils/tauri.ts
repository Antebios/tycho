/**
 * Utilities for Tauri runtime detection and compatibility.
 */

/**
 * Check if code is running in a Tauri desktop context (not web dev server).
 * Use this to conditionally run Tauri-specific code paths (IPC, native APIs, etc).
 */
export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
