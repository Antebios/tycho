import { invoke } from "@tauri-apps/api/core";
import type { OpenWithOptions } from "../../types/tauri.types";

export function getOpenWithOptions(path: string): Promise<OpenWithOptions> {
  return invoke<OpenWithOptions>("get_open_with_options", { path });
}

export function openWithApplication(
  path: string,
  applicationId: string,
): Promise<void> {
  return invoke<void>("open_with_application", { path, applicationId });
}

export function openWithDefaultApplication(path: string): Promise<void> {
  return invoke<void>("open_with_application", { path, applicationId: null });
}
