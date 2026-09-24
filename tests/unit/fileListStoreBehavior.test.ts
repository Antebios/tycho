import { describe, expect, it } from "vitest";
import type { FileEntry } from "../../src/types/tauri.types";
import {
  sortEntries,
  filterAndSortEntries,
  getNextSelectionIndex,
  resolveTypeAheadMatch,
  computeRangeSelection,
  computeToggleSelection,
  reconcileFileEntries,
} from "../../src/mainview/utils/fileListStoreHelpers";

const ENTRIES_FIXTURE: FileEntry[] = [
  {
    name: "beta.txt",
    path: "/tmp/beta.txt",
    isDirectory: false,
    size: 10,
    modified: 20,
  },
  {
    name: "alpha.txt",
    path: "/tmp/alpha.txt",
    isDirectory: false,
    size: 30,
    modified: 10,
  },
  {
    // Same lowercase value as alpha.txt to verify stable ordering for ties.
    name: "Alpha.txt",
    path: "/tmp/Alpha.txt",
    isDirectory: false,
    size: 15,
    modified: 40,
  },
];

describe("reconcileFileEntries", () => {
  it("reuses unchanged entries while following authoritative order", () => {
    const current = ENTRIES_FIXTURE.slice(0, 2);
    const incoming = [
      { ...current[1] },
      { ...current[0] },
      {
        ...current[0],
        name: "new.txt",
        path: "/tmp/new.txt",
      },
    ];

    const reconciled = reconcileFileEntries(current, incoming);

    expect(reconciled.map((entry) => entry.path)).toEqual([
      "/tmp/alpha.txt",
      "/tmp/beta.txt",
      "/tmp/new.txt",
    ]);
    expect(reconciled[0]).toBe(current[1]);
    expect(reconciled[1]).toBe(current[0]);
    expect(reconciled[2]).toBe(incoming[2]);
  });

  it("replaces an entry when authoritative metadata changes", () => {
    const current = ENTRIES_FIXTURE.slice(0, 1);
    const incoming = [{ ...current[0], modified: current[0].modified + 1 }];

    const reconciled = reconcileFileEntries(current, incoming);

    expect(reconciled[0]).toBe(incoming[0]);
    expect(reconciled[0]).not.toBe(current[0]);
  });
});

// UT-STORE-001
describe("fileListStore sort direction and stability", () => {
  it("sorts ascending by default and preserves stable tie order", () => {
    const names = sortEntries(ENTRIES_FIXTURE, "name", true).map(
      (entry) => entry.name,
    );
    expect(names).toEqual(["alpha.txt", "Alpha.txt", "beta.txt"]);
  });

  it("toggles to descending and keeps tie order stable", () => {
    const names = sortEntries(ENTRIES_FIXTURE, "name", false).map(
      (entry) => entry.name,
    );
    expect(names).toEqual(["beta.txt", "alpha.txt", "Alpha.txt"]);
  });
});

// UT-STORE-002
describe("fileListStore filtering and predictable selection", () => {
  it("applies case-insensitive regex filtering", () => {
    const names = filterAndSortEntries(
      ENTRIES_FIXTURE,
      "^alpha",
      "name",
      true,
    ).map((entry) => entry.name);
    expect(names).toEqual(["alpha.txt", "Alpha.txt"]);
  });

  it("returns full list when regex is invalid", () => {
    const names = filterAndSortEntries(ENTRIES_FIXTURE, "[", "name", true).map(
      (entry) => entry.name,
    );
    expect(names).toHaveLength(3);
  });

  it("keeps a deterministic order after filtering", () => {
    const names = filterAndSortEntries(
      ENTRIES_FIXTURE,
      "alpha",
      "name",
      true,
    ).map((entry) => entry.name);
    expect(names).toEqual(["alpha.txt", "Alpha.txt"]);
  });
});

// UT-STORE-002B
describe("fileListStore filter options (mode/case/whole-word/invert)", () => {
  it("plain mode treats regex metacharacters literally", () => {
    const entries: FileEntry[] = [
      { name: "a.txt", path: "/a.txt", isDirectory: false, size: 1, modified: 1 },
      { name: "abtxt", path: "/abtxt", isDirectory: false, size: 1, modified: 1 },
    ];
    const names = filterAndSortEntries(entries, "a.txt", "name", true, {
      mode: "plain",
      caseSensitive: false,
      wholeWord: false,
      invert: false,
    }).map((entry) => entry.name);
    expect(names).toEqual(["a.txt"]);
  });

  it("case-sensitive option restricts matches to exact case", () => {
    const names = filterAndSortEntries(ENTRIES_FIXTURE, "alpha", "name", true, {
      mode: "regex",
      caseSensitive: true,
      wholeWord: false,
      invert: false,
    }).map((entry) => entry.name);
    expect(names).toEqual(["alpha.txt"]);
  });

  it("whole-word option only matches full tokens", () => {
    const entries: FileEntry[] = [
      { name: "cat.txt", path: "/cat.txt", isDirectory: false, size: 1, modified: 1 },
      { name: "category.txt", path: "/category.txt", isDirectory: false, size: 1, modified: 1 },
    ];
    const names = filterAndSortEntries(entries, "cat", "name", true, {
      mode: "regex",
      caseSensitive: false,
      wholeWord: true,
      invert: false,
    }).map((entry) => entry.name);
    expect(names).toEqual(["cat.txt"]);
  });

  it("invert option keeps entries that do not match", () => {
    const names = filterAndSortEntries(ENTRIES_FIXTURE, "^alpha", "name", true, {
      mode: "regex",
      caseSensitive: false,
      wholeWord: false,
      invert: true,
    }).map((entry) => entry.name);
    expect(names).toEqual(["beta.txt"]);
  });
});

// UT-STORE-003
describe("getNextSelectionIndex keyboard boundaries", () => {
  it("returns null for empty entry sets", () => {
    expect(getNextSelectionIndex(null, 0, "ArrowDown")).toBeNull();
  });

  it("starts at first item on ArrowDown when nothing is selected", () => {
    expect(getNextSelectionIndex(null, 3, "ArrowDown")).toBe(0);
  });

  it("starts at last item on ArrowUp when nothing is selected", () => {
    expect(getNextSelectionIndex(null, 3, "ArrowUp")).toBe(2);
  });

  it("clamps ArrowUp at index 0", () => {
    expect(getNextSelectionIndex(0, 3, "ArrowUp")).toBe(0);
  });

  it("clamps ArrowDown at the last index", () => {
    expect(getNextSelectionIndex(2, 3, "ArrowDown")).toBe(2);
  });

  it("maps Home to index 0 and End to last index", () => {
    expect(getNextSelectionIndex(1, 3, "Home")).toBe(0);
    expect(getNextSelectionIndex(1, 3, "End")).toBe(2);
  });
});

// UT-STORE-004
describe("resolveTypeAheadMatch hover type-ahead find", () => {
  const TYPE_AHEAD_ENTRIES: FileEntry[] = [
    { name: "apple.txt", path: "/tmp/apple.txt", isDirectory: false, size: 1, modified: 1 },
    { name: "Banana.txt", path: "/tmp/Banana.txt", isDirectory: false, size: 1, modified: 1 },
    { name: "cherry", path: "/tmp/cherry", isDirectory: true, size: 0, modified: 1 },
    { name: "log.txt", path: "/tmp/log.txt", isDirectory: false, size: 1, modified: 1 },
    { name: "log2.txt", path: "/tmp/log2.txt", isDirectory: false, size: 1, modified: 1 },
  ];

  it("returns null for an empty buffer or empty entry list", () => {
    expect(resolveTypeAheadMatch(TYPE_AHEAD_ENTRIES, "", null)).toBeNull();
    expect(resolveTypeAheadMatch([], "a", null)).toBeNull();
  });

  it("selects the first entry whose name starts with the buffer, case-insensitively", () => {
    expect(resolveTypeAheadMatch(TYPE_AHEAD_ENTRIES, "b", null)).toBe(1);
    expect(resolveTypeAheadMatch(TYPE_AHEAD_ENTRIES, "B", null)).toBe(1);
  });

  it("matches directories the same as files", () => {
    expect(resolveTypeAheadMatch(TYPE_AHEAD_ENTRIES, "cher", null)).toBe(2);
  });

  it("returns null when nothing matches the buffer", () => {
    expect(resolveTypeAheadMatch(TYPE_AHEAD_ENTRIES, "zzz", null)).toBeNull();
  });

  it("advances past the current selection and wraps around when refining a shared prefix", () => {
    // Both "log.txt" (index 3) and "log2.txt" (index 4) start with "log".
    // Starting from log.txt selected, typing "log" again should land on the
    // next match (log2.txt), not stay stuck on the current selection.
    expect(resolveTypeAheadMatch(TYPE_AHEAD_ENTRIES, "log", 3)).toBe(4);
  });

  it("wraps back to the current selection when it is the only remaining match", () => {
    expect(resolveTypeAheadMatch(TYPE_AHEAD_ENTRIES, "log2", 4)).toBe(4);
  });
});

// UT-STORE-006 (PR7: multi-select / range-select)
describe("computeRangeSelection (Shift+click / Shift+Arrow range select)", () => {
  it("computes an ascending inclusive range when anchor is before target", () => {
    expect(computeRangeSelection(1, 4)).toEqual([1, 2, 3, 4]);
  });

  it("computes an ascending inclusive range when anchor is after target (reverse drag)", () => {
    expect(computeRangeSelection(4, 1)).toEqual([1, 2, 3, 4]);
  });

  it("returns a single-element range when anchor equals target", () => {
    expect(computeRangeSelection(2, 2)).toEqual([2]);
  });
});

describe("computeToggleSelection (Ctrl/Cmd+click toggle select)", () => {
  it("adds an unselected index and focuses it", () => {
    const result = computeToggleSelection([1, 3], 2);
    expect(result.indices).toEqual([1, 2, 3]);
    expect(result.focus).toBe(2);
  });

  it("removes a selected index and focuses the last remaining selected row", () => {
    const result = computeToggleSelection([1, 2, 3], 2);
    expect(result.indices).toEqual([1, 3]);
    expect(result.focus).toBe(3);
  });

  it("returns null focus when toggling off the only selected row", () => {
    const result = computeToggleSelection([2], 2);
    expect(result.indices).toEqual([]);
    expect(result.focus).toBeNull();
  });

  it("keeps selection indices sorted ascending regardless of toggle order", () => {
    const result = computeToggleSelection([5, 1], 3);
    expect(result.indices).toEqual([1, 3, 5]);
  });
});
