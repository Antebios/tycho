import { describe, expect, it } from "vitest";
import {
  countComparison,
  differenceNames,
  newerNames,
} from "../../src/mainview/state/folderComparisonStore";
import type { ComparedEntry } from "../../src/types/tauri.types";

const entries: ComparedEntry[] = [
  { name: "same.txt", status: "identical", isDirectory: false, newer: null },
  { name: "left-newer.txt", status: "different", isDirectory: false, newer: "left" },
  { name: "right-newer.txt", status: "different", isDirectory: false, newer: "right" },
  { name: "resized.txt", status: "different", isDirectory: false, newer: null },
  { name: "only-left.txt", status: "leftOnly", isDirectory: false, newer: null },
  { name: "only-left-folder", status: "leftOnly", isDirectory: true, newer: null },
  { name: "only-right.txt", status: "rightOnly", isDirectory: false, newer: null },
];

describe("Compare Folders results (Alpha UX R22)", () => {
  it("counts each state", () => {
    expect(countComparison(entries)).toEqual({ different: 3, leftOnly: 2, rightOnly: 1, identical: 1 });
  });

  it("selects differences and the items only on each side", () => {
    expect(differenceNames(entries)).toEqual({
      left: ["left-newer.txt", "right-newer.txt", "resized.txt", "only-left.txt", "only-left-folder"],
      right: ["left-newer.txt", "right-newer.txt", "resized.txt", "only-right.txt"],
    });
  });

  it("copies newer files and files only on the source side, never folders", () => {
    expect(newerNames(entries, "left")).toEqual(["left-newer.txt", "only-left.txt"]);
    expect(newerNames(entries, "right")).toEqual(["right-newer.txt", "only-right.txt"]);
  });
});
