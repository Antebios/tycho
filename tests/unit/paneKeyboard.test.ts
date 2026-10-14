import { describe, expect, it } from "vitest";
import {
  nextCursorIndex,
  parentDirectory,
  resolvePaneKey,
  type PaneKeyEvent,
} from "../../src/mainview/utils/paneKeyboard";

const key = (
  name: string,
  modifiers: Partial<Omit<PaneKeyEvent, "key">> = {},
): PaneKeyEvent => ({
  key: name,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...modifiers,
});

describe("nextCursorIndex", () => {
  it("moves by one and clamps at the ends", () => {
    expect(nextCursorIndex(3, 10, "ArrowDown", 5)).toBe(4);
    expect(nextCursorIndex(9, 10, "ArrowDown", 5)).toBe(9);
    expect(nextCursorIndex(0, 10, "ArrowUp", 5)).toBe(0);
  });

  it("pages by the step and clamps", () => {
    expect(nextCursorIndex(2, 30, "PageDown", 8)).toBe(10);
    expect(nextCursorIndex(25, 30, "PageDown", 8)).toBe(29);
    expect(nextCursorIndex(5, 30, "PageUp", 8)).toBe(0);
    expect(nextCursorIndex(null, 30, "PageDown", 8)).toBe(8);
  });

  it("returns null for an empty list", () => {
    expect(nextCursorIndex(null, 0, "End", 5)).toBeNull();
  });
});

describe("resolvePaneKey", () => {
  it("maps plain, Shift, and Ctrl movement to select, extend, and cursor", () => {
    expect(resolvePaneKey(key("ArrowDown"), 1, 5, 3)).toEqual({
      kind: "move",
      index: 2,
      mode: "select",
    });
    expect(resolvePaneKey(key("End", { shiftKey: true }), 1, 5, 3)).toEqual({
      kind: "move",
      index: 4,
      mode: "extend",
    });
    expect(resolvePaneKey(key("PageDown", { ctrlKey: true }), 0, 5, 3)).toEqual({
      kind: "move",
      index: 3,
      mode: "cursor",
    });
  });

  it("maps navigation keys", () => {
    expect(resolvePaneKey(key("Backspace"), null, 0, 1)).toEqual({ kind: "parent" });
    expect(resolvePaneKey(key("ArrowUp", { altKey: true }), 2, 5, 1)).toEqual({
      kind: "parent",
    });
    expect(resolvePaneKey(key("ArrowLeft", { altKey: true }), 2, 5, 1)).toEqual({
      kind: "back",
    });
    expect(resolvePaneKey(key("ArrowRight", { altKey: true }), 2, 5, 1)).toEqual({
      kind: "forward",
    });
  });

  it("opens and toggles only with a cursor item", () => {
    expect(resolvePaneKey(key("Enter"), 2, 5, 1)).toEqual({ kind: "open" });
    expect(resolvePaneKey(key("Enter"), null, 5, 1)).toBeNull();
    expect(resolvePaneKey(key(" ", { ctrlKey: true }), 2, 5, 1)).toEqual({
      kind: "toggleCursor",
    });
    expect(resolvePaneKey(key(" "), 2, 5, 1)).toBeNull();
  });

  it("ignores other modifier combinations and keys", () => {
    expect(resolvePaneKey(key("ArrowDown", { altKey: true }), 1, 5, 1)).toBeNull();
    expect(resolvePaneKey(key("Backspace", { ctrlKey: true }), 1, 5, 1)).toBeNull();
    expect(resolvePaneKey(key("a"), 1, 5, 1)).toBeNull();
  });
});

describe("parentDirectory", () => {
  it("handles POSIX paths", () => {
    expect(parentDirectory("/home/user/dev")).toBe("/home/user");
    expect(parentDirectory("/home/")).toBe("/");
    expect(parentDirectory("/")).toBeNull();
  });

  it("handles Windows drive paths", () => {
    expect(parentDirectory("C:\\Users\\me")).toBe("C:\\Users");
    expect(parentDirectory("C:\\Users")).toBe("C:\\");
    expect(parentDirectory("C:\\")).toBeNull();
    expect(parentDirectory("D:/data")).toBe("D:/");
  });

  it("handles UNC shares", () => {
    expect(parentDirectory("\\\\server\\share\\a\\b")).toBe("\\\\server\\share\\a");
    expect(parentDirectory("\\\\server\\share\\a")).toBe("\\\\server\\share");
    expect(parentDirectory("\\\\server\\share")).toBeNull();
  });

  it("has no parent for virtual locations", () => {
    expect(parentDirectory("tycho://trash")).toBeNull();
    expect(parentDirectory("tycho://library/docs")).toBeNull();
  });
});
