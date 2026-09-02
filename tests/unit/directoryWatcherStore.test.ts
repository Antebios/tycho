import { describe, expect, it, vi } from "vitest";
import {
  createDirectoryWatcherCoordinator,
  getVisibleDirectoryWatchPaths,
} from "../../src/mainview/state/directoryWatcherStore";

describe("directoryWatcherStore", () => {
  it("returns only unique visible physical directories", () => {
    expect(
      getVisibleDirectoryWatchPaths({
        primaryPath: "/work",
        secondaryPath: "/work",
        splitVisible: true,
      }),
    ).toEqual(["/work"]);
    expect(
      getVisibleDirectoryWatchPaths({
        primaryPath: "/work",
        secondaryPath: "/other",
        splitVisible: false,
      }),
    ).toEqual(["/work"]);
  });

  it("excludes Trash and library virtual locations", () => {
    expect(
      getVisibleDirectoryWatchPaths({
        primaryPath: "tycho://trash",
        secondaryPath: "tycho://library/example",
        splitVisible: true,
      }),
    ).toEqual([]);
  });

  it("serializes watch-set reconciliation in request order", async () => {
    const resolutions: Array<() => void> = [];
    const invoke = vi.fn(
      () =>
        new Promise<{ unavailablePaths: string[] }>((resolve) => {
          resolutions.push(() => resolve({ unavailablePaths: [] }));
        }),
    );
    const coordinator = createDirectoryWatcherCoordinator(invoke);

    const first = coordinator.sync(["/first"]);
    const second = coordinator.sync(["/second", "/second"]);

    await vi.waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    expect(invoke).toHaveBeenNthCalledWith(1, "sync_directory_watches", {
      paths: ["/first"],
    });

    resolutions[0]();
    await first;
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledTimes(2));
    expect(invoke).toHaveBeenNthCalledWith(2, "sync_directory_watches", {
      paths: ["/second"],
    });

    resolutions[1]();
    await second;
  });

  it("continues synchronization after a rejected request", async () => {
    const invoke = vi
      .fn()
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce({ unavailablePaths: [] });
    const coordinator = createDirectoryWatcherCoordinator(invoke);

    await expect(coordinator.sync(["/first"])).rejects.toThrow("unavailable");
    await expect(coordinator.sync(["/second"])).resolves.toEqual({
      unavailablePaths: [],
    });
  });
});
