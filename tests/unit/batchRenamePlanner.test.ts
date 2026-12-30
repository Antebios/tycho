import { describe, expect, it } from "vitest";
import type { FileEntry } from "../../src/types/tauri.types";
import {
  createBatchRenamePlan,
  DEFAULT_BATCH_RENAME_OPTIONS,
  getBatchRenameChangedParts,
  type BatchRenameOptions,
} from "../../src/mainview/utils/batchRenamePlanner";

function entry(name: string, isDirectory = false): FileEntry {
  return {
    name,
    path: `/work/${name}`,
    isDirectory,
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

  it("inserts text before the final file extension", () => {
    const result = plan(["forecast.era5.nc", "readme", ".env", "draft."], {
      insertion: {
        text: "_processed",
        position: "beforeExtension",
      },
    });

    expect(result.items.map((item) => item.nextName)).toEqual([
      "forecast.era5_processed.nc",
      "readme_processed",
      ".env_processed",
      "draft._processed",
    ]);
  });

  it("supports beginning and end insertion positions", () => {
    const prefix = plan(["report.txt"], {
      insertion: { text: "final_", position: "prefix" },
    });
    const suffix = plan(["report.txt"], {
      insertion: { text: "_backup", position: "suffix" },
    });

    expect(prefix.items[0]?.nextName).toBe("final_report.txt");
    expect(suffix.items[0]?.nextName).toBe("report.txt_backup");
  });

  it("appends before-extension text to directory names", () => {
    const directory = entry("archive.2026", true);
    const result = createBatchRenamePlan([directory], [directory], {
      ...DEFAULT_BATCH_RENAME_OPTIONS,
      insertion: { text: "_old", position: "beforeExtension" },
    });

    expect(result.items[0]?.nextName).toBe("archive.2026_old");
  });

  it("applies insertion after case conversion and before numbering", () => {
    const result = plan(["draft report.txt"], {
      caseTransform: "title",
      insertion: { text: "_FINAL", position: "beforeExtension" },
      numbering: {
        enabled: true,
        start: 7,
        padding: 2,
        position: "suffix",
        separator: "-",
      },
    });

    expect(result.items[0]?.nextName).toBe("Draft Report_FINAL.txt-07");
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

  it("blocks insertions that target an occupied sibling name", () => {
    const selected = [entry("report.txt")];
    const result = createBatchRenamePlan(
      selected,
      [...selected, entry("report_old.txt")],
      {
        ...DEFAULT_BATCH_RENAME_OPTIONS,
        insertion: { text: "_old", position: "beforeExtension" },
      },
    );

    expect(result.errors).toEqual([
      "“report_old.txt” already exists in this folder.",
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

describe("getBatchRenameChangedParts", () => {
  it("isolates inserted text before an extension", () => {
    expect(
      getBatchRenameChangedParts("report.nc", "report_processed.nc"),
    ).toEqual({ prefix: "report", changed: "_processed", suffix: ".nc" });
  });

  it("returns unchanged names without a highlighted range", () => {
    expect(getBatchRenameChangedParts("report.nc", "report.nc")).toEqual({
      prefix: "report.nc",
      changed: "",
      suffix: "",
    });
  });
});
