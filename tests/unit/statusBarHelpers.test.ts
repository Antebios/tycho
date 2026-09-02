import { describe, expect, it } from "vitest";
import {
  computeSelectionSummary,
  formatSortLabel,
  formatStatusBarSize,
} from "../../src/mainview/utils/statusBarHelpers";
import type { FileEntry } from "../../src/types/tauri.types";

function makeEntry(overrides: Partial<FileEntry> = {}): FileEntry {
  return {
    name: "file.txt",
    path: "/file.txt",
    isDirectory: false,
    hidden: false,
    size: 100,
    modified: 0,
    ...overrides,
  };
}

describe("computeSelectionSummary", () => {
  it("returns zero selection when nothing is selected", () => {
    const entries = [makeEntry(), makeEntry()];
    expect(computeSelectionSummary(entries, [])).toEqual({
      selectedCount: 0,
      totalCount: 2,
      selectedSize: 0,
    });
  });

  it("sums the size of selected files, ignoring directories", () => {
    const entries = [
      makeEntry({ size: 100 }),
      makeEntry({ isDirectory: true, size: 4096 }),
      makeEntry({ size: 250 }),
    ];
    expect(computeSelectionSummary(entries, [0, 1, 2])).toEqual({
      selectedCount: 3,
      totalCount: 3,
      selectedSize: 350,
    });
  });

  it("ignores out-of-range indices", () => {
    const entries = [makeEntry({ size: 100 })];
    expect(computeSelectionSummary(entries, [0, 5])).toEqual({
      selectedCount: 2,
      totalCount: 1,
      selectedSize: 100,
    });
  });
});

describe("formatSortLabel", () => {
  it("formats ascending sort", () => {
    expect(formatSortLabel("name", true)).toBe("Name \u2191");
  });

  it("formats descending sort", () => {
    expect(formatSortLabel("size", false)).toBe("Size \u2193");
  });

  it("formats each sort-by option", () => {
    expect(formatSortLabel("modified", true)).toBe("Modified \u2191");
    expect(formatSortLabel("type", true)).toBe("Type \u2191");
  });
});

describe("formatStatusBarSize", () => {
  it("formats zero/negative bytes as 0 B", () => {
    expect(formatStatusBarSize(0)).toBe("0 B");
    expect(formatStatusBarSize(-5)).toBe("0 B");
  });

  it("formats bytes without decimal", () => {
    expect(formatStatusBarSize(512)).toBe("512 B");
  });

  it("formats KB/MB/GB with one decimal", () => {
    expect(formatStatusBarSize(2048)).toBe("2.0 KB");
    expect(formatStatusBarSize(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatStatusBarSize(3 * 1024 * 1024 * 1024)).toBe("3.0 GB");
  });
});
