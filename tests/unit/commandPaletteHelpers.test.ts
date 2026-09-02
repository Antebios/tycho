import { describe, expect, it } from "vitest";
import {
  filterAndRankCommands,
  fuzzyScoreMatch,
} from "../../src/mainview/utils/commandPaletteHelpers";
import type { Command } from "../../src/mainview/utils/commandRegistryHelpers";

function makeCommand(overrides: Partial<Command> = {}): Command {
  return {
    id: "file.copy",
    label: "Copy",
    category: "File",
    handler: () => {},
    ...overrides,
  };
}

describe("commandPaletteHelpers", () => {
  describe("fuzzyScoreMatch", () => {
    it("returns 0 for an empty query (matches everything)", () => {
      expect(fuzzyScoreMatch("", "New File")).toBe(0);
    });

    it("matches a subsequence regardless of case", () => {
      expect(fuzzyScoreMatch("nf", "New File")).not.toBeNull();
    });

    it("returns null when the query isn't a subsequence", () => {
      expect(fuzzyScoreMatch("xyz", "New File")).toBeNull();
    });

    it("scores a contiguous, word-start match higher than a scattered one", () => {
      const wordStart = fuzzyScoreMatch("copy", "Copy Selected");
      const scattered = fuzzyScoreMatch("cyd", "Copy Selected");
      expect(wordStart).not.toBeNull();
      expect(scattered).not.toBeNull();
      expect(wordStart!).toBeGreaterThan(scattered!);
    });
  });

  describe("filterAndRankCommands", () => {
    const commands = [
      makeCommand({ id: "file.newFile", label: "New File", category: "File" }),
      makeCommand({
        id: "file.newFolder",
        label: "New Folder",
        category: "File",
      }),
      makeCommand({ id: "edit.rename", label: "Rename", category: "Edit" }),
    ];

    it("returns all commands unfiltered for an empty query", () => {
      expect(filterAndRankCommands(commands, "")).toEqual(commands);
    });

    it("filters out commands that don't match the query", () => {
      const result = filterAndRankCommands(commands, "rename");
      expect(result.map((c) => c.id)).toEqual(["edit.rename"]);
    });

    it("ranks label matches over category-only matches", () => {
      const result = filterAndRankCommands(commands, "file");
      // "File" matches both new-file/new-folder's category and is also a
      // substring of "New File"'s label — label match should win the tie.
      expect(result[0].id).toBe("file.newFile");
    });

    it("returns an empty list when nothing matches", () => {
      expect(filterAndRankCommands(commands, "zzz")).toEqual([]);
    });
  });
});
