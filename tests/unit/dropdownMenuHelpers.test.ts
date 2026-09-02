import { describe, expect, it } from "vitest";
import {
  clampHighlightIndex,
  moveHighlightIndex,
} from "../../src/mainview/utils/dropdownMenuHelpers";

describe("dropdownMenuHelpers", () => {
  describe("moveHighlightIndex", () => {
    it("returns null when the list is empty", () => {
      expect(moveHighlightIndex(0, null, 1)).toBeNull();
      expect(moveHighlightIndex(0, 0, -1)).toBeNull();
    });

    it("selects the first item when moving forward from no highlight", () => {
      expect(moveHighlightIndex(3, null, 1)).toBe(0);
    });

    it("selects the last item when moving backward from no highlight", () => {
      expect(moveHighlightIndex(3, null, -1)).toBe(2);
    });

    it("moves forward by one", () => {
      expect(moveHighlightIndex(3, 0, 1)).toBe(1);
    });

    it("moves backward by one", () => {
      expect(moveHighlightIndex(3, 1, -1)).toBe(0);
    });

    it("wraps forward past the end", () => {
      expect(moveHighlightIndex(3, 2, 1)).toBe(0);
    });

    it("wraps backward past the start", () => {
      expect(moveHighlightIndex(3, 0, -1)).toBe(2);
    });
  });

  describe("clampHighlightIndex", () => {
    it("returns null when the list is empty", () => {
      expect(clampHighlightIndex(0, 5)).toBeNull();
    });

    it("returns 0 when there is no current highlight", () => {
      expect(clampHighlightIndex(4, null)).toBe(0);
    });

    it("leaves an in-range index unchanged", () => {
      expect(clampHighlightIndex(4, 2)).toBe(2);
    });

    it("clamps a too-high index down to the last valid index", () => {
      expect(clampHighlightIndex(4, 10)).toBe(3);
    });

    it("clamps a negative index up to 0", () => {
      expect(clampHighlightIndex(4, -3)).toBe(0);
    });
  });
});
