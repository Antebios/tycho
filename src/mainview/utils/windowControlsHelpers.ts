import type { WindowPlatformInfo } from "../../types/tauri.types";
import type { WindowControlsMode } from "./settingsStoreHelpers";

export function shouldShowCustomWindowControls(
  platform: WindowPlatformInfo | null,
  mode: WindowControlsMode,
): boolean {
  if (platform?.platform === "macos") return false;
  if (platform?.platform !== "linux") return true;
  if (mode === "show") return true;
  if (mode === "hide") return false;
  return !platform.tiledCompositor;
}
