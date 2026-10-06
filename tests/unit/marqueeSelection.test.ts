import { describe, expect, it } from "vitest";
import {
  combineMarqueeSelection,
  consumeMarqueeClick,
  isFileDragStart,
  marqueeModeFor,
} from "../../src/mainview/utils/marqueeSelection";

const modifiers = (keys: Partial<Record<"ctrlKey" | "metaKey" | "shiftKey", boolean>>) => ({
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  ...keys,
});

describe("marqueeModeFor", () => {
  it("replaces without modifiers, adds with Shift, toggles with Ctrl/Cmd", () => {
    expect(marqueeModeFor(modifiers({}))).toBe("replace");
    expect(marqueeModeFor(modifiers({ shiftKey: true }))).toBe("add");
    expect(marqueeModeFor(modifiers({ ctrlKey: true }))).toBe("toggle");
    expect(marqueeModeFor(modifiers({ metaKey: true, shiftKey: true }))).toBe("toggle");
  });
});

describe("combineMarqueeSelection", () => {
  it("replaces the baseline with sorted hits", () => {
    expect(combineMarqueeSelection([7], [3, 1, 2], "replace")).toEqual([1, 2, 3]);
  });

  it("adds hits to the baseline without duplicates", () => {
    expect(combineMarqueeSelection([5, 1], [1, 2], "add")).toEqual([1, 2, 5]);
  });

  it("toggles hits against the baseline", () => {
    expect(combineMarqueeSelection([1, 2, 5], [2, 3], "toggle")).toEqual([1, 3, 5]);
  });
});

describe("isFileDragStart", () => {
  const buildRow = () => {
    const row = document.createElement("tr");
    row.setAttribute("data-file-entry", "");
    const nameCell = document.createElement("td");
    const handle = document.createElement("span");
    handle.setAttribute("data-file-drag-handle", "");
    const name = document.createElement("span");
    handle.append(name);
    nameCell.append(handle);
    const sizeCell = document.createElement("td");
    row.append(nameCell, sizeCell);
    return { row, nameCell, name, sizeCell };
  };

  it("only starts a drag from the icon/name handle by default", () => {
    const { name, nameCell, sizeCell } = buildRow();
    expect(isFileDragStart(name, false)).toBe(true);
    expect(isFileDragStart(nameCell, false)).toBe(false);
    expect(isFileDragStart(sizeCell, false)).toBe(false);
  });

  it("starts a drag from anywhere on the row in whole-row mode", () => {
    const { sizeCell } = buildRow();
    expect(isFileDragStart(sizeCell, true)).toBe(true);
    expect(isFileDragStart(document.createElement("div"), true)).toBe(false);
  });

  it("ignores non-element targets", () => {
    expect(isFileDragStart(null, false)).toBe(false);
  });
});

describe("consumeMarqueeClick", () => {
  it("is false when no marquee gesture just ended", () => {
    expect(consumeMarqueeClick()).toBe(false);
  });
});
