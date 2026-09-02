import { describe, expect, it } from "vitest";
import {
  beginDirectoryLoad,
  invalidateDirectoryLoad,
  isCurrentDirectoryLoad,
} from "../../src/mainview/state/directoryLoadCoordinator";

describe("directoryLoadCoordinator", () => {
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
