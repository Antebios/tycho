import { describe, expect, it } from "vitest";
import type { FileEntry } from "../../src/types/tauri.types";
import {
  createBatchRenamePlan,
  DEFAULT_BATCH_RENAME_OPTIONS,
  type BatchRenameOptions,
} from "../../src/mainview/utils/batchRenamePlanner";

function entry(name: string): FileEntry {
  return {
    name,
    path: `/work/${name}`,
    isDirectory: false,
    hidden: false,
    size: 1,
    modified: 0,
    created: 0,
    accessed: 0,
    readonly: false,
  };
}

function plan(
  names: string[],
  patch: Partial<BatchRenameOptions>,
  siblings: FileEntry[] = names.map(entry),
) {
  return createBatchRenamePlan(names.map(entry), siblings, {
    ...DEFAULT_BATCH_RENAME_OPTIONS,
    ...patch,
    numbering: {
      ...DEFAULT_BATCH_RENAME_OPTIONS.numbering,
      ...patch.numbering,
    },
  });
}

describe("createBatchRenamePlan", () => {
  it("applies plain find and replace", () => {
    const result = plan(["draft-one.txt", "draft-two.txt"], {
      find: "draft",
      replace: "final",
    });

    expect(result.items.map((item) => item.nextName)).toEqual([
      "final-one.txt",
      "final-two.txt",
    ]);
    expect(result.errors).toEqual([]);
  });

  it("supports regex capture groups", () => {
    const result = plan(["photo-2025.png"], {
      find: "(photo)-(\\d+)",
      replace: "$2-$1",
      useRegex: true,
    });

    expect(result.items[0]?.nextName).toBe("2025-photo.png");
    expect(result.errors).toEqual([]);
  });

  it("reports invalid regular expressions before execution", () => {
    const result = plan(["one.txt"], { find: "[", useRegex: true });
    expect(result.errors).toEqual(["The regular expression is invalid."]);
  });

  it("applies title case and padded sequential suffixes", () => {
    const result = plan(["alpha file", "beta file"], {
      caseTransform: "title",
      numbering: { enabled: true, start: 7, padding: 3, position: "suffix" },
    });

    expect(result.items.map((item) => item.nextName)).toEqual([
      "Alpha File007",
      "Beta File008",
    ]);
  });

  it("inserts a separator between the name and sequential number", () => {
    const result = plan(["alpha", "beta"], {
      numbering: {
        enabled: true,
        start: 1,
        padding: 2,
        position: "suffix",
        separator: " - ",
      },
    });

    expect(result.items.map((item) => item.nextName)).toEqual([
      "alpha - 01",
      "beta - 02",
    ]);
  });

  it("blocks duplicate resulting names", () => {
    const result = plan(["one.txt", "two.md"], {
      find: ".*",
      replace: "result",
      useRegex: true,
    });
    expect(result.errors).toContain(
      "“resultresult” is produced more than once.",
    );
  });

  it("blocks targets occupied by an unselected sibling", () => {
    const selected = [entry("draft.txt")];
    const result = createBatchRenamePlan(
      selected,
      [...selected, entry("final.txt")],
      {
        ...DEFAULT_BATCH_RENAME_OPTIONS,
        find: "draft",
        replace: "final",
      },
    );

    expect(result.errors).toEqual([
      "“final.txt” already exists in this folder.",
    ]);
  });

  it("blocks targets that are another selected source name", () => {
    const result = plan(["first.txt", "second.txt"], {
      find: "first",
      replace: "second",
    });

    expect(result.errors).toContain(
      "“second.txt” is currently used by another selected item.",
    );
  });
});
