import { describe, expect, it } from "vitest";
import type { FileEntry } from "../../src/types/tauri.types";
import {
  sortEntries,
  filterAndSortEntries,
  getNextSelectionIndex,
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
