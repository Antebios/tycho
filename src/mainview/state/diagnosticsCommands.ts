import { invoke } from "@tauri-apps/api/core";
import type { DiagnosticsInfo } from "../../types/tauri.types";

export type FrontendDiagnosticEvent =
  | "unhandledError"
  | "unhandledRejection"
  | "startupFailure";

export function reportFrontendDiagnostic(
  event: FrontendDiagnosticEvent,
): Promise<void> {
  return invoke("report_frontend_diagnostic", { event });
}

export function getDiagnosticsInfo(): Promise<DiagnosticsInfo> {
  return invoke<DiagnosticsInfo>("get_diagnostics_info");
}

export function openLogsFolder(): Promise<void> {
  return invoke("open_logs_folder");
}
