import {
  reportFrontendDiagnostic,
  type FrontendDiagnosticEvent,
} from "../state/diagnosticsCommands";
import { isTauriRuntime } from "./tauri";

export function reportRuntimeDiagnostic(event: FrontendDiagnosticEvent): void {
  if (!isTauriRuntime()) return;
  void reportFrontendDiagnostic(event).catch(() => undefined);
}

export function installRuntimeDiagnostics(): () => void {
  if (typeof window === "undefined") return () => undefined;

  const handleError = () => reportRuntimeDiagnostic("unhandledError");
  const handleUnhandledRejection = () =>
    reportRuntimeDiagnostic("unhandledRejection");

  window.addEventListener("error", handleError);
  window.addEventListener("unhandledrejection", handleUnhandledRejection);

  return () => {
    window.removeEventListener("error", handleError);
    window.removeEventListener("unhandledrejection", handleUnhandledRejection);
  };
}
