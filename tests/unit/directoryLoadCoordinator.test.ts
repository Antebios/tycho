import { describe, expect, it, vi } from "vitest";
import {
  beginDirectoryLoad,
  createDirectoryReader,
  invalidateDirectoryLoad,
  isCurrentDirectoryLoad,
} from "../../src/mainview/state/directoryLoadCoordinator";

describe("directoryLoadCoordinator", () => {
  it("shares simultaneous reads but never reuses a stale or rejected listing", async () => {
    const fetch = vi.fn(async (path: string) => ({ path, entries: [] }));
    const read = createDirectoryReader(fetch);
    const first = read("/same");
    expect(read("/same")).toBe(first);
    const refresh = Symbol();
    const updated = read("/same", refresh);
    expect(updated).not.toBe(first);
    expect(read("/same", refresh)).toBe(updated);
    await Promise.all([first, updated]);
    fetch.mockRejectedValueOnce(new Error("unavailable"));
    await expect(read("/same")).rejects.toThrow("unavailable");
    await expect(read("/same")).resolves.toMatchObject({ path: "/same" });
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it("keeps generations independent per controller", () => {
    const primary = {};
    const secondary = {};

    const primaryGeneration = beginDirectoryLoad(primary);
    const secondaryGeneration = beginDirectoryLoad(secondary);

    expect(isCurrentDirectoryLoad(primary, primaryGeneration)).toBe(true);
    expect(isCurrentDirectoryLoad(secondary, secondaryGeneration)).toBe(true);
  });

  it("invalidates an older request when a new load begins", () => {
    const controller = {};
    const first = beginDirectoryLoad(controller);
    const second = beginDirectoryLoad(controller);

    expect(isCurrentDirectoryLoad(controller, first)).toBe(false);
    expect(isCurrentDirectoryLoad(controller, second)).toBe(true);
  });

  it("invalidates pending loads when a pane is cleared", () => {
    const controller = {};
    const pending = beginDirectoryLoad(controller);

    invalidateDirectoryLoad(controller);

    expect(isCurrentDirectoryLoad(controller, pending)).toBe(false);
  });
});
