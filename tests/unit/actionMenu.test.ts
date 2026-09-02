import { describe, expect, it } from "vitest";
import {
  clampMenuPosition,
  establishMenuLayout,
} from "../../src/mainview/components/ActionMenu";

describe("clampMenuPosition", () => {
  it("moves the initial menu upward when it extends below the viewport", () => {
    expect(
      clampMenuPosition(
        { x: 94, y: 100 },
        { width: 200, height: 620 },
        { width: 560, height: 655 },
      ),
    ).toEqual({ x: 94, y: 35 });
  });

  it("keeps a menu inside the top-left viewport boundary", () => {
    expect(
      clampMenuPosition(
        { x: -10, y: -5 },
        { width: 160, height: 80 },
        { width: 560, height: 655 },
      ),
    ).toEqual({ x: 0, y: 0 });
  });
});

describe("establishMenuLayout", () => {
  it("locks the initial width and remaining viewport height for later actions", () => {
    expect(
      establishMenuLayout(
        { x: 76, y: 226 },
        { width: 681, height: 541 },
        { width: 768, height: 775 },
      ),
    ).toEqual({
      position: { x: 76, y: 226 },
      width: 681,
      maxHeight: 541,
    });
  });
});
