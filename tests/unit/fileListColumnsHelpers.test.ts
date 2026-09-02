import { describe, expect, it } from "vitest";
import {
  ALL_COLUMN_KEYS,
  createDefaultFileListColumns,
  moveFileListColumn,
  normalizeFileListColumns,
  toggleFileListColumn,
} from "../../src/mainview/utils/fileListColumnsHelpers";

describe("fileListColumnsHelpers", () => {
  describe("createDefaultFileListColumns", () => {
    it("returns the MVP1 baseline four columns", () => {
      expect(createDefaultFileListColumns()).toEqual([
        "name",
        "type",
        "modified",
        "size",
      ]);
    });

    it("returns a fresh array each call (no shared mutable reference)", () => {
      const a = createDefaultFileListColumns();
      const b = createDefaultFileListColumns();
      expect(a).not.toBe(b);
    });
  });

  describe("ALL_COLUMN_KEYS", () => {
    it("includes the 4 baseline + 3 optional columns", () => {
      expect(ALL_COLUMN_KEYS).toEqual([
        "name",
        "type",
        "modified",
        "size",
        "created",
        "accessed",
        "attributes",
      ]);
    });
  });

  describe("normalizeFileListColumns", () => {
    it("falls back to defaults for non-array input", () => {
      expect(normalizeFileListColumns(undefined)).toEqual(
        createDefaultFileListColumns(),
      );
      expect(normalizeFileListColumns(null)).toEqual(
        createDefaultFileListColumns(),
      );
      expect(normalizeFileListColumns("name")).toEqual(
        createDefaultFileListColumns(),
      );
      expect(normalizeFileListColumns({ name: true })).toEqual(
        createDefaultFileListColumns(),
      );
    });

    it("falls back to defaults for an empty array", () => {
      expect(normalizeFileListColumns([])).toEqual(
        createDefaultFileListColumns(),
      );
    });

    it("filters out invalid/unknown entries", () => {
      expect(normalizeFileListColumns(["name", "bogus", 42, null, "size"])).toEqual([
        "name",
        "size",
      ]);
    });

    it("falls back to defaults when all entries are invalid", () => {
      expect(normalizeFileListColumns(["bogus", 1, {}])).toEqual(
        createDefaultFileListColumns(),
      );
    });

    it("dedupes repeated valid entries, keeping first occurrence order", () => {
      expect(normalizeFileListColumns(["size", "name", "size", "name"])).toEqual([
        "size",
        "name",
      ]);
    });

    it("preserves a valid custom order including optional columns", () => {
      expect(
        normalizeFileListColumns(["created", "name", "attributes"]),
      ).toEqual(["created", "name", "attributes"]);
    });
  });

  describe("toggleFileListColumn", () => {
    it("restores a hidden column in its canonical position", () => {
      expect(toggleFileListColumn(["name", "size"], "created")).toEqual([
        "name",
        "size",
        "created",
      ]);
    });

    it("restores Name before the remaining visible columns", () => {
      expect(
        toggleFileListColumn(["type", "modified", "size"], "name"),
      ).toEqual(["name", "type", "modified", "size"]);
    });

    it("preserves the relative order of columns that remain visible", () => {
      expect(toggleFileListColumn(["size", "type"], "name")).toEqual([
        "name",
        "size",
        "type",
      ]);
    });

    it("removes a visible column", () => {
      expect(toggleFileListColumn(["name", "type", "size"], "type")).toEqual([
        "name",
        "size",
      ]);
    });

    it("refuses to remove the last remaining column", () => {
      expect(toggleFileListColumn(["name"], "name")).toEqual(["name"]);
    });

    it("does not mutate the input array", () => {
      const input = ["name", "size"];
      const result = toggleFileListColumn(input, "created");
      expect(input).toEqual(["name", "size"]);
      expect(result).not.toBe(input);
    });
  });

  describe("moveFileListColumn", () => {
    it("moves a column up (earlier) by one position", () => {
      expect(moveFileListColumn(["name", "type", "size"], "size", "up")).toEqual([
        "name",
        "size",
        "type",
      ]);
    });

    it("moves a column down (later) by one position", () => {
      expect(
        moveFileListColumn(["name", "type", "size"], "name", "down"),
      ).toEqual(["type", "name", "size"]);
    });

    it("is a no-op moving the first column up", () => {
      expect(moveFileListColumn(["name", "type"], "name", "up")).toEqual([
        "name",
        "type",
      ]);
    });

    it("is a no-op moving the last column down", () => {
      expect(moveFileListColumn(["name", "type"], "type", "down")).toEqual([
        "name",
        "type",
      ]);
    });

    it("is a no-op for a column not present in the list", () => {
      expect(moveFileListColumn(["name", "type"], "size", "up")).toEqual([
        "name",
        "type",
      ]);
    });
  });
});
