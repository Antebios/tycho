import { describe, expect, it } from "vitest";
import { computeDockTabOverflow } from "../../src/mainview/utils/dockTabOverflow";

describe("computeDockTabOverflow", () => {
  it("keeps every tab when they all fit", () => {
    expect(computeDockTabOverflow([50, 50, 50], 150, 30, 0)).toEqual([]);
  });

  it("moves trailing tabs to the menu, reserving room for the More button", () => {
    // 200 - 30 = 170: the first three (150) fit, the fourth does not.
    expect(computeDockTabOverflow([50, 50, 50, 50, 50], 200, 30, 0)).toEqual([3, 4]);
  });

  it("keeps the active tab visible in place of the first hidden tab", () => {
    expect(computeDockTabOverflow([50, 50, 50, 50, 50], 200, 30, 4)).toEqual([2, 3]);
  });

  it("does not let a later narrow tab jump ahead of a hidden wide one", () => {
    expect(computeDockTabOverflow([50, 120, 20], 150, 30, 0)).toEqual([1, 2]);
  });

  it("shows only the active tab when nothing else fits", () => {
    expect(computeDockTabOverflow([80, 80, 80], 100, 30, 1)).toEqual([0, 2]);
  });

  it("handles a missing active tab", () => {
    expect(computeDockTabOverflow([50, 50, 50], 120, 30, -1)).toEqual([1, 2]);
  });
});
