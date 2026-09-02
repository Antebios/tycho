import { afterEach, describe, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));

import {
  installRuntimeDiagnostics,
  reportRuntimeDiagnostic,
} from "../../src/mainview/utils/diagnostics";

function setTauriRuntime(enabled: boolean) {
  if (enabled) {
    Object.assign(window, { __TAURI_INTERNALS__: {} });
  } else {
    delete (window as Window & { __TAURI_INTERNALS__?: unknown })
      .__TAURI_INTERNALS__;
  }
}

afterEach(() => {
  invoke.mockReset();
  setTauriRuntime(false);
});

describe("runtime diagnostics", () => {
  it("does not report browser-mode failures", () => {
    reportRuntimeDiagnostic("unhandledError");

    expect(invoke).not.toHaveBeenCalled();
  });

  it("forwards only the allowlisted event code", () => {
    setTauriRuntime(true);
    invoke.mockResolvedValue(undefined);

    reportRuntimeDiagnostic("startupFailure");

    expect(invoke).toHaveBeenCalledWith("report_frontend_diagnostic", {
      event: "startupFailure",
    });
  });

  it("reports global failures and removes both listeners", () => {
    setTauriRuntime(true);
    invoke.mockResolvedValue(undefined);
    const dispose = installRuntimeDiagnostics();

    window.dispatchEvent(new Event("error"));
    window.dispatchEvent(new Event("unhandledrejection"));
    expect(invoke).toHaveBeenNthCalledWith(1, "report_frontend_diagnostic", {
      event: "unhandledError",
    });
    expect(invoke).toHaveBeenNthCalledWith(2, "report_frontend_diagnostic", {
      event: "unhandledRejection",
    });

    dispose();
    window.dispatchEvent(new Event("error"));
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("absorbs diagnostics IPC failures", async () => {
    setTauriRuntime(true);
    invoke.mockRejectedValue(new Error("unavailable"));

    expect(() => reportRuntimeDiagnostic("unhandledError")).not.toThrow();
    await Promise.resolve();
  });
});
