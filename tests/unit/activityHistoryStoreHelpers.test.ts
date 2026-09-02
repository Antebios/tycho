import { describe, expect, it, vi } from "vitest";
import {
  addActivityEntry,
  clampActivityHistoryRetention,
  disableEntryUndo,
  filterActivityEntries,
  findNextRedoable,
  findNextUndoable,
  markEntryRedone,
  markEntryUndone,
  type ActivityEntry,
} from "../../src/mainview/utils/activityHistoryStoreHelpers";

function entry(overrides: Partial<ActivityEntry> = {}): ActivityEntry {
  return {
    id: "e1",
    timestamp: 0,
    message: "Did something",
    variant: "success",
    undone: false,
    redoInvalidated: false,
    ...overrides,
  };
}

describe("addActivityEntry", () => {
  it("adds the new entry at the front of the list", () => {
    const list = [entry({ id: "old" })];
    const next = addActivityEntry(
      list,
      { id: "new", timestamp: 1, message: "New thing", variant: "success" },
      50,
    );
    expect(next.map((e) => e.id)).toEqual(["new", "old"]);
  });

  it("invalidates redo capability of currently-undone entries", () => {
    const list = [entry({ id: "undone-one", undone: true, redo: vi.fn() })];
    const next = addActivityEntry(
      list,
      { id: "new", timestamp: 1, message: "New thing", variant: "success" },
      50,
    );
    const oldEntry = next.find((e) => e.id === "undone-one")!;
    expect(oldEntry.redoInvalidated).toBe(true);
  });

  it("trims to the retention cap, dropping the oldest entries", () => {
    const list = [entry({ id: "a" }), entry({ id: "b" })];
    const next = addActivityEntry(
      list,
      { id: "c", timestamp: 1, message: "C", variant: "success" },
      2,
    );
    expect(next.map((e) => e.id)).toEqual(["c", "a"]);
  });
});

describe("findNextUndoable / findNextRedoable", () => {
  it("finds the most recent non-undone entry with an undo closure", () => {
    const list = [
      entry({ id: "no-undo" }),
      entry({ id: "undoable", undo: vi.fn() }),
    ];
    expect(findNextUndoable(list)?.id).toBe("undoable");
  });

  it("returns null when nothing is undoable", () => {
    expect(findNextUndoable([entry()])).toBeNull();
  });

  it("finds the most recently undone, non-invalidated entry with a redo closure", () => {
    const list = [
      entry({ id: "a", undone: true, redo: vi.fn() }),
      entry({ id: "b", undone: true, redoInvalidated: true, redo: vi.fn() }),
    ];
    expect(findNextRedoable(list)?.id).toBe("a");
  });

  it("returns null when nothing is redoable", () => {
    expect(findNextRedoable([entry({ undone: true, redoInvalidated: true, redo: vi.fn() })])).toBeNull();
    expect(findNextRedoable([entry({ undone: false, redo: vi.fn() })])).toBeNull();
  });
});

describe("markEntryUndone / markEntryRedone", () => {
  it("marks the target entry undone without affecting others", () => {
    const list = [entry({ id: "a" }), entry({ id: "b" })];
    const next = markEntryUndone(list, "a");
    expect(next.find((e) => e.id === "a")!.undone).toBe(true);
    expect(next.find((e) => e.id === "b")!.undone).toBe(false);
  });

  it("marks the target entry redone (undone => false)", () => {
    const list = [entry({ id: "a", undone: true })];
    const next = markEntryRedone(list, "a");
    expect(next.find((e) => e.id === "a")!.undone).toBe(false);
  });
});

describe("disableEntryUndo", () => {
  it("removes the undo closure from the target entry only", () => {
    const list = [
      entry({ id: "a", undo: vi.fn() }),
      entry({ id: "b", undo: vi.fn() }),
    ];
    const next = disableEntryUndo(list, "a");
    expect(next.find((e) => e.id === "a")!.undo).toBeUndefined();
    expect(next.find((e) => e.id === "b")!.undo).toBeDefined();
  });
});

describe("filterActivityEntries", () => {
  const list = [
    entry({ id: "a", message: "Deleted notes.txt" }),
    entry({ id: "b", message: "Renamed foo to bar" }),
  ];

  it("returns the full list for a blank query", () => {
    expect(filterActivityEntries(list, "  ")).toEqual(list);
  });

  it("filters case-insensitively by message substring", () => {
    expect(filterActivityEntries(list, "DELETED").map((e) => e.id)).toEqual(["a"]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterActivityEntries(list, "nonexistent")).toEqual([]);
  });
});

describe("clampActivityHistoryRetention", () => {
  it("clamps below the minimum up to the minimum", () => {
    expect(clampActivityHistoryRetention(1)).toBe(5);
  });

  it("clamps above the maximum down to the maximum", () => {
    expect(clampActivityHistoryRetention(10000)).toBe(500);
  });

  it("rounds fractional values", () => {
    expect(clampActivityHistoryRetention(50.6)).toBe(51);
  });

  it("falls back to the default for non-finite input", () => {
    expect(clampActivityHistoryRetention(NaN)).toBe(50);
  });
});
