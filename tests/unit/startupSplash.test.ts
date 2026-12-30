import { afterEach, describe, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));

import {
  finishStartupSplash,
  scheduleStartupSplashCompletion,
} from "../../src/mainview/utils/startupSplash";

function setTauriRuntime(enabled: boolean) {
  if (enabled) {
    Object.assign(window, { __TAURI_INTERNALS__: {} });
  } else {
    delete (window as Window & { __TAURI_INTERNALS__?: unknown })
      .__TAURI_INTERNALS__;
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  invoke.mockReset();
  setTauriRuntime(false);
});

describe("finishStartupSplash", () => {
  it("does nothing outside Tauri", async () => {
    await finishStartupSplash();

    expect(invoke).not.toHaveBeenCalled();
  });

  it("notifies the native runtime after the shell is ready", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValue(undefined);

    await finishStartupSplash();

    expect(invoke).toHaveBeenCalledWith("finish_startup_splash");
  });

  it("absorbs unavailable native command failures", async () => {
    setTauriRuntime(true);
    invoke.mockRejectedValue(new Error("Unsupported invoke command"));
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(finishStartupSplash()).resolves.toBeUndefined();
    expect(consoleWarn).toHaveBeenCalledWith(
      "Tycho could not complete the startup splash transition.",
      expect.any(Error),
    );
  });
});

describe("scheduleStartupSplashCompletion", () => {
  it("does not schedule native work when the shell starts in a browser", async () => {
    vi.useFakeTimers();
    setTauriRuntime(false);
    scheduleStartupSplashCompletion();
    setTauriRuntime(true);
    await vi.runAllTimersAsync();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("gives the shell a paint opportunity before revealing the window", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValue(undefined);
    let frameCallback: FrameRequestCallback | undefined;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frameCallback = callback;
      return 1;
    });

    scheduleStartupSplashCompletion();
    frameCallback?.(0);
    expect(invoke).not.toHaveBeenCalled();
    frameCallback?.(16);
    await Promise.resolve();

    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("does not let a pending icon load block startup beyond the hidden-window fallback", async () => {
    vi.useFakeTimers();
    setTauriRuntime(true);
    invoke.mockResolvedValue(undefined);
    let ready!: () => void;
    const icons = new Promise<void>((resolve) => { ready = resolve; });
    scheduleStartupSplashCompletion(icons);
    await vi.advanceTimersByTimeAsync(250);
    expect(invoke).toHaveBeenCalledTimes(1);
    ready();
    await vi.runAllTimersAsync();
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("falls back once when a hidden renderer suspends animation frames", async () => {
    vi.useFakeTimers();
    setTauriRuntime(true);
    invoke.mockResolvedValue(undefined);
    let frameCallback: FrameRequestCallback | undefined;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frameCallback = callback;
      return 1;
    });

    scheduleStartupSplashCompletion();
    await vi.runAllTimersAsync();
    frameCallback?.(0);
    await Promise.resolve();

    expect(invoke).toHaveBeenCalledTimes(1);
  });
});
