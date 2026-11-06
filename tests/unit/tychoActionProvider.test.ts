import { describe, expect, it } from "vitest";
import {
  createGeneratedExtractFolderName,
  createTychoRowActions,
} from "../../src/mainview/utils/tychoActionProvider";

describe("createTychoRowActions", () => {
  it("calculates a collision-safe generated extraction folder", () => {
    expect(createGeneratedExtractFolderName("Archive.zip", ["Archive", "Archive (1)"]))
      .toBe("Archive (2)");
    expect(createGeneratedExtractFolderName("bundle.ZIP", [])).toBe("bundle");
  });

  it("keeps common file actions in their established order", () => {
    expect(
      createTychoRowActions({
        selectionCount: 1,
        isDirectory: false,
        isTrashed: false,
        canPaste: false,
      }).map((action) => action.id),
    ).toEqual([
      "tycho.open-with",
      "tycho.copy",
      "tycho.cut",
      "tycho.rename",
      "tycho.delete",
      "tycho.permanent-delete",
      "tycho.copy-path",
      "tycho.copy-relative-path",
      "tycho.copy-as-name",
      "tycho.row-actions-end",
    ]);
  });

  it("offers directory paste and bulk rename without enabling single-item actions", () => {
    const actions = createTychoRowActions({
      selectionCount: 2,
      isDirectory: true,
      isTrashed: false,
      canPaste: true,
    });

    expect(actions.find((action) => action.id === "tycho.paste-into-folder"))
      .toMatchObject({ enabled: true });
    expect(actions.find((action) => action.id === "tycho.rename"))
      .toMatchObject({ enabled: false });
    expect(actions.find((action) => action.id === "tycho.batch-rename"))
      .toMatchObject({ enabled: true });
    expect(actions.some((action) => action.id === "tycho.open-in-new-tab"))
      .toBe(false);
    expect(actions.find((action) => action.id === "tycho.calculate-size"))
      .toMatchObject({ title: "Calculate Folder Sizes" });
  });

  it("offers a named Quick Access toggle only for one directory", () => {
    const singleDirectory = createTychoRowActions({
      selectionCount: 1,
      isDirectory: true,
      isTrashed: false,
      canPaste: false,
      quickAccessLabel: "Quick Access",
    });
    expect(singleDirectory.find((action) => action.id === "tycho.add-to-quick-access"))
      .toMatchObject({ title: "Add to Quick Access" });

    const pinnedDirectory = createTychoRowActions({
      selectionCount: 1,
      isDirectory: true,
      isTrashed: false,
      canPaste: false,
      quickAccessLabel: "Quick Access",
      isInQuickAccess: true,
    });
    expect(pinnedDirectory.find((action) => action.id === "tycho.remove-from-quick-access"))
      .toMatchObject({ title: "Remove from Quick Access" });

    const multipleDirectories = createTychoRowActions({
      selectionCount: 2,
      isDirectory: true,
      isTrashed: false,
      canPaste: false,
      quickAccessLabel: "Quick Access",
    });
    expect(multipleDirectories.some((action) => action.id.endsWith("quick-access")))
      .toBe(false);
  });

  it("limits Trash rows to Restore", () => {
    expect(
      createTychoRowActions({
        selectionCount: 1,
        isDirectory: false,
        isTrashed: true,
        canPaste: true,
      }),
    ).toMatchObject([{ id: "tycho.restore", title: "Restore" }]);
  });

  it("offers archive actions only for their supported selections", () => {
    const extractable = createTychoRowActions({
      selectionCount: 1,
      isDirectory: false,
      isTrashed: false,
      canPaste: false,
      canExtractZip: true,
      canCompress: true,
      generatedExtractFolderName: "sample (1)",
    }).map((action) => action.id);
    expect(extractable).toContain("tycho.extract-here");
    expect(extractable).toContain("tycho.extract-to-picker");
    expect(extractable).toContain("tycho.extract-to-generated");
    expect(extractable).toContain("tycho.compress-to-zip");

    expect(
      createTychoRowActions({
        selectionCount: 1,
        isDirectory: false,
        isTrashed: false,
        canPaste: false,
        canExtractZip: true,
        generatedExtractFolderName: "sample (1)",
      }).find((action) => action.id === "tycho.extract-to-generated")?.title,
    ).toBe("Extract to sample (1)/");

    const ordinary = createTychoRowActions({
      selectionCount: 1,
      isDirectory: false,
      isTrashed: false,
      canPaste: false,
    }).map((action) => action.id);
    expect(ordinary).not.toContain("tycho.extract-here");
    expect(ordinary).not.toContain("tycho.compress-to-zip");
  });
});