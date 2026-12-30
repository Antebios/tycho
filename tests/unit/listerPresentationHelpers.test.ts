import { describe, expect, it } from "vitest";
import {
  createListerTreeItems,
  createDefaultListerPresentationState,
  isListerControlLayout,
  isListerControlVisibility,
  isListerItemSeparation,
  isListerTreeGroupId,
  isListerTreeGroupItem,
  normalizeListerPresentationState,
  selectPresentedListerEntries,
} from "../../src/mainview/utils/listerPresentationHelpers";
import type { FileEntry } from "../../src/types/tauri.types";

const ENTRIES: FileEntry[] = [
  { name: "zeta", path: "/zeta", isDirectory: true, hidden: false, size: 0, modified: 1, created: 0, accessed: 0, readonly: false },
  { name: "alpha.txt", path: "/alpha.txt", isDirectory: false, hidden: false, size: 1, modified: 2, created: 0, accessed: 0, readonly: false },
  { name: ".cache", path: "/.cache", isDirectory: true, hidden: true, size: 0, modified: 3, created: 0, accessed: 0, readonly: false },
  { name: "beta.txt", path: "/beta.txt", isDirectory: false, hidden: false, size: 2, modified: 4, created: 0, accessed: 0, readonly: false },
];

describe("lister presentation type guards", () => {
  it("accepts only supported control layouts", () => {
    for (const value of ["clean", "balanced", "section-focus", "inspector"]) {
      expect(isListerControlLayout(value)).toBe(true);
    }
    expect(isListerControlLayout("toolbar")).toBe(false);
  });

  it("accepts only supported control visibility values", () => {
    for (const value of ["minimal", "standard", "expanded"]) {
      expect(isListerControlVisibility(value)).toBe(true);
    }
    expect(isListerControlVisibility("automatic")).toBe(false);
  });

  it("accepts only supported item separation values", () => {
    for (const value of ["sections", "folders-first", "mixed", "files-first"]) {
      expect(isListerItemSeparation(value)).toBe(true);
    }
    expect(isListerItemSeparation("grouped")).toBe(false);
  });
});

describe("createDefaultListerPresentationState", () => {
  it("creates the safe new-tab defaults", () => {
    expect(createDefaultListerPresentationState()).toEqual({
      viewMode: "list",
      sortBy: "name",
      sortAsc: true,
      filterText: "",
      itemSeparation: "sections",
      showHidden: false,
      columns: ["name", "type", "modified", "size"],
      collapsedSections: { directories: false, files: false },
    });
  });

  it("accepts normalized profile seeds", () => {
    expect(
      createDefaultListerPresentationState({
        viewMode: "grid",
        itemSeparation: "files-first",
        columns: ["size", "name", "size"],
      }),
    ).toMatchObject({
      viewMode: "grid",
      itemSeparation: "files-first",
      columns: ["size", "name"],
      showHidden: false,
    });
  });

  it("does not share nested defaults between calls", () => {
    const first = createDefaultListerPresentationState();
    const second = createDefaultListerPresentationState();

    first.columns.push("created");
    first.collapsedSections.directories = true;

    expect(second.columns).toEqual(["name", "type", "modified", "size"]);
    expect(second.collapsedSections).toEqual({
      directories: false,
      files: false,
    });
  });
});

describe("normalizeListerPresentationState", () => {
  it("normalizes a complete valid presentation", () => {
    expect(
      normalizeListerPresentationState({
        viewMode: "tree",
        sortBy: "created",
        sortAsc: false,
        filterText: "docs",
        itemSeparation: "folders-first",
        showHidden: true,
        columns: ["name", "created", "name"],
        collapsedSections: { directories: true, files: false },
      }),
    ).toEqual({
      viewMode: "tree",
      sortBy: "created",
      sortAsc: false,
      filterText: "docs",
      itemSeparation: "folders-first",
      showHidden: true,
      columns: ["name", "created"],
      collapsedSections: { directories: true, files: false },
    });
  });

  it("falls back field-by-field for malformed input", () => {
    expect(
      normalizeListerPresentationState({
        viewMode: "tiles",
        sortBy: "owner",
        sortAsc: "descending",
        filterText: null,
        itemSeparation: "grouped",
        showHidden: "yes",
        columns: [],
        collapsedSections: { directories: "yes", files: 1 },
      }),
    ).toEqual(createDefaultListerPresentationState());
  });

  it("uses a supplied seed without sharing its nested references", () => {
    const seed = createDefaultListerPresentationState({
      viewMode: "icon",
      itemSeparation: "mixed",
      columns: ["name", "attributes"],
    });
    seed.showHidden = true;
    seed.collapsedSections.files = true;

    const normalized = normalizeListerPresentationState({}, seed);
    expect(normalized).toEqual(seed);
    expect(normalized.columns).not.toBe(seed.columns);
    expect(normalized.collapsedSections).not.toBe(seed.collapsedSections);
  });
});

describe("selectPresentedListerEntries", () => {
  const presentation = createDefaultListerPresentationState();

  it("filters hidden entries before deriving visible and total counts", () => {
    const result = selectPresentedListerEntries(ENTRIES, presentation);

    expect(result.flatEntries.map(({ entry }) => entry.name)).toEqual([
      "zeta",
      "alpha.txt",
      "beta.txt",
    ]);
    expect(result.counts).toEqual({
      directories: { visibleCount: 1, totalCount: 1 },
      files: { visibleCount: 2, totalCount: 2 },
    });
  });

  it("shows hidden entries only when the tab presentation enables them", () => {
    const result = selectPresentedListerEntries(
      ENTRIES,
      { ...presentation, showHidden: true },
    );

    expect(result.flatEntries.map(({ entry }) => entry.name)).toEqual([
      ".cache",
      "zeta",
      "alpha.txt",
      "beta.txt",
    ]);
  });

  it("filters before sorting and retains original source indices", () => {
    const result = selectPresentedListerEntries(
      ENTRIES,
      { ...presentation, filterText: "txt", itemSeparation: "mixed" },
    );

    expect(result.flatEntries).toMatchObject([
      { entry: { name: "alpha.txt" }, sourceIndex: 1 },
      { entry: { name: "beta.txt" }, sourceIndex: 3 },
    ]);
    expect(result.counts).toEqual({
      directories: { visibleCount: 0, totalCount: 1 },
      files: { visibleCount: 2, totalCount: 2 },
    });
  });

  it.each([
    ["sections", ["zeta", "alpha.txt", "beta.txt"]],
    ["folders-first", ["zeta", "alpha.txt", "beta.txt"]],
    ["files-first", ["alpha.txt", "beta.txt", "zeta"]],
    ["mixed", ["alpha.txt", "beta.txt", "zeta"]],
  ] as const)("arranges %s without leaking native directory order", (itemSeparation, names) => {
    const result = selectPresentedListerEntries(
      ENTRIES,
      { ...presentation, itemSeparation },
    );

    expect(result.flatEntries.map(({ entry }) => entry.name)).toEqual(names);
    for (const section of result.sections) {
      section.entries.forEach((item, index) => {
        expect(result.flatEntries[section.startIndex + index]).toBe(item);
      });
    }
    expect(result.sections.map((section) => section.kind)).toEqual(
      itemSeparation === "sections" ? ["directories", "files"] : ["items"],
    );
  });

  it("uses the native hidden flag instead of inferring it from the file name", () => {
    const result = selectPresentedListerEntries(
      [
        { ...ENTRIES[0], name: ".visible-by-platform", hidden: false },
        { ...ENTRIES[1], name: "hidden-by-platform", hidden: true },
      ],
      presentation,
    );

    expect(result.flatEntries.map(({ entry }) => entry.name)).toEqual([
      ".visible-by-platform",
    ]);
  });
});

describe("createListerTreeItems", () => {
  it("creates deterministic presentation-only groups without reordering entries", () => {
    const items = createListerTreeItems("/workspace", ENTRIES.slice(0, 3));
    const groups = items.filter(isListerTreeGroupItem);
    const entries = items
      .filter((item) => !isListerTreeGroupItem(item))
      .map((item) => item.entry.name);

    expect(groups).toEqual([
      {
        type: "group",
        id: "__tycho_tree_group__:%2Fworkspace:directories",
        parentPath: "/workspace",
        group: "directories",
        label: "Directories",
        count: 2,
      },
      {
        type: "group",
        id: "__tycho_tree_group__:%2Fworkspace:files",
        parentPath: "/workspace",
        group: "files",
        label: "Files",
        count: 1,
      },
    ]);
    expect(entries).toEqual(["zeta", ".cache", "alpha.txt"]);
    expect(items.flatMap((item) => item.type === "entry" ? [item.entryIndex] : [])).toEqual([0, 2, 1]);
  });

  it("keeps synthetic IDs distinct from entry paths and identifies only group items", () => {
    const items = createListerTreeItems("/workspace", ENTRIES.slice(0, 2));

    expect(isListerTreeGroupId("/workspace/zeta")).toBe(false);
    expect(isListerTreeGroupId(items[0].id)).toBe(true);
    expect(isListerTreeGroupItem(items[0])).toBe(true);
    expect(isListerTreeGroupItem(items[1])).toBe(false);
  });
});
