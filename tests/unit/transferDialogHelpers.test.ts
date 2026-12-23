import { describe, expect, it } from "vitest";
import {
  archiveDecisions,
  canOverwrite,
  stageDecision,
  summarizeTransferSources,
} from "../../src/mainview/utils/transferDialogHelpers";
import type { ArchiveConflict } from "../../src/types/tauri.types";

function pair(relativePath: string, directory = false): ArchiveConflict {
  return {
    relativePath, sourcePath: `/a.zip/${relativePath}`, targetPath: `/${relativePath}`,
    sourceSize: null, targetSize: null, sourceModified: null, targetModified: null,
    sourceIsDir: directory, targetIsDir: directory, sameFile: false,
  };
}

describe("transfer conflict review", () => {
  it("repeats only on explicit opt-in and stops before a protected entry", () => {
    const pairs = [pair("a"), pair("b"), { ...pair("c"), sameFile: true }];
    expect(stageDecision(pairs, 0, "skip", false).next).toBe(1);
    expect(stageDecision(pairs, 0, "skip", true).next).toBe(3);
    expect(stageDecision(pairs, 0, "overwrite", true).next).toBe(2);
    expect(canOverwrite({ ...pair("file"), sourceIsDir: true })).toBe(false);
  });

  it("stages descendants only for merged folders and never extends Merge to child files", () => {
    const pairs = [pair("docs", true), pair("docs/a"), pair("docs/b"), pair("docs-other")];
    const keep = stageDecision(pairs, 0, "autoRename", false);
    expect(keep.next).toBe(3);
    expect(archiveDecisions(keep.decisions)).toEqual([{ relativePath: "docs", policy: "keepBoth" }]);
    const merge = stageDecision(pairs, 0, "overwrite", true);
    expect(merge.next).toBe(1);
    expect(archiveDecisions(merge.decisions)).toEqual([{ relativePath: "docs", policy: "replace" }]);
  });
});

describe("summarizeTransferSources", () => {
  it("totals file sizes and caps the named chips", () => {
    const summary = summarizeTransferSources(
      [
        { name: "a.txt", isDirectory: false, size: 1024 },
        { name: "b.txt", isDirectory: false, size: 1024 },
        { name: "c.txt", isDirectory: false, size: 1024 },
      ],
      2,
    );
    expect(summary).toEqual({ shownNames: ["a.txt", "b.txt"], hiddenCount: 1, sizeLabel: "3.0 KB" });
  });

  it("counts calculated folder sizes and notes folders without one", () => {
    expect(
      summarizeTransferSources([
        { name: "a.txt", isDirectory: false, size: 2048 },
        { name: "src", isDirectory: true, size: 1024 },
        { name: "docs", isDirectory: true },
      ]).sizeLabel,
    ).toBe("3.0 KB + 1 folder");
    expect(
      summarizeTransferSources([
        { name: "src", isDirectory: true },
        { name: "docs", isDirectory: true },
      ]).sizeLabel,
    ).toBe("2 folders, size not calculated");
  });
});
