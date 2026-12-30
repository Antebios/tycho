import { createSignal } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type { WindowPlatformInfo } from "../../types/tauri.types";
import { isTauriRuntime } from "../utils/tauri";

const [platformInfo, setPlatformInfo] =
  createSignal<WindowPlatformInfo | null>(null);
let initialization: Promise<void> | null = null;

function hasNativeTauriMetadata(): boolean {
  if (!isTauriRuntime()) return false;
  const internals = (
    window as Window & {
      __TAURI_INTERNALS__?: { metadata?: unknown };
    }
  ).__TAURI_INTERNALS__;
  return Boolean(internals?.metadata);
}

export const windowPlatformStore = {
  get info() {
    return platformInfo();
  },

  initialize() {
    if (!hasNativeTauriMetadata() || initialization) return;
    initialization = invoke<WindowPlatformInfo>("get_window_platform_info")
      .then((info) => {
        setPlatformInfo(info);
      })
      .catch((error: unknown) => {
        console.error("Could not detect the window platform:", error);
        initialization = null;
      });
  },
};
