import { describe, expect, it } from "vitest";
import {
  compileSelectionPattern,
  invertSelection,
  selectByPattern,
  selectSameExtension,
} from "../../src/mainview/utils/selectionTools";

const entries = [
  { name: "src", isDirectory: true },
  { name: "docs", isDirectory: true },
  { name: "a.txt", isDirectory: false },
  { name: "B.TXT", isDirectory: false },
  { name: "notes.md", isDirectory: false },
  { name: "Makefile", isDirectory: false },
];

describe("invertSelection", () => {
  it("selects everything that was not selected", () => {
    expect(invertSelection(5, [0, 2])).toEqual([1, 3, 4]);
    expect(invertSelection(3, [])).toEqual([0, 1, 2]);
    expect(invertSelection(0, [])).toEqual([]);
  });
});

describe("selectSameExtension", () => {
  it("adds files with a selected extension, case-insensitively", () => {
    expect(selectSameExtension(entries, [2])).toEqual([2, 3]);
  });

  it("adds folders when a folder is selected", () => {
    expect(selectSameExtension(entries, [0, 4])).toEqual([0, 1, 4]);
  });

  it("matches extensionless files with each other", () => {
    expect(selectSameExtension(entries, [5])).toEqual([5]);
  });
});

describe("selectByPattern", () => {
  it("matches globs against whole names, case-insensitively", () => {
    expect(selectByPattern(entries, "*.txt", [])).toEqual([2, 3]);
    expect(selectByPattern(entries, "?.txt", [])).toEqual([2, 3]);
    expect(selectByPattern(entries, "make*", [])).toEqual([5]);
  });

  it("accepts several patterns separated by semicolons", () => {
    expect(selectByPattern(entries, "*.md; src", [])).toEqual([0, 4]);
  });

  it("adds to an existing selection", () => {
    expect(selectByPattern(entries, "*.md", [1])).toEqual([1, 4]);
  });

  it("treats regex characters literally and rejects empty input", () => {
    expect(compileSelectionPattern("a.txt")?.("aXtxt")).toBe(false);
    expect(selectByPattern(entries, " ; ", [])).toBeNull();
  });
});
