import { describe, expect, it } from "vitest";
import {
  createDefaultSettingsSnapshot,
  getViewModeForPath,
  normalizeSettingsSnapshot,
  setViewModeForPath,
} from "../../src/mainview/utils/settingsStoreHelpers";

describe("createDefaultSettingsSnapshot", () => {
  it("defaults to compact density and an empty view-mode map", () => {
    expect(createDefaultSettingsSnapshot()).toEqual({
      version: 2,
      density: "compact",
      viewModeByPath: {},
      showPathActionButtons: true,
      showSplitCloseButton: false,
    });
  });
});

describe("normalizeSettingsSnapshot", () => {
  it("falls back to defaults for non-object input", () => {
    expect(normalizeSettingsSnapshot(null)).toEqual(
      createDefaultSettingsSnapshot(),
    );
    expect(normalizeSettingsSnapshot(undefined)).toEqual(
      createDefaultSettingsSnapshot(),
    );
    expect(normalizeSettingsSnapshot("garbage")).toEqual(
      createDefaultSettingsSnapshot(),
    );
  });

  it("rejects an invalid density and falls back to compact", () => {
    const result = normalizeSettingsSnapshot({ density: "ultra-dense" });
    expect(result.density).toBe("compact");
  });

  it("accepts a valid density", () => {
    const result = normalizeSettingsSnapshot({ density: "spacious" });
    expect(result.density).toBe("spacious");
  });

  it("drops non-view-mode entries and keeps valid ones from viewModeByPath", () => {
    const result = normalizeSettingsSnapshot({
      density: "comfortable",
      viewModeByPath: {
        "/home/docs": "icon",
        "/home/bad": "not-a-mode",
        "  ": "grid",
        "/home/tree": "tree",
      },
    });

    expect(result).toEqual({
      version: 2,
      density: "comfortable",
      viewModeByPath: {
        "/home/docs": "icon",
        "/home/tree": "tree",
      },
      showPathActionButtons: true,
      showSplitCloseButton: false,
    });
  });

  it("ignores a non-object viewModeByPath", () => {
    const result = normalizeSettingsSnapshot({ viewModeByPath: ["nope"] });
    expect(result.viewModeByPath).toEqual({});
  });
});

describe("setViewModeForPath / getViewModeForPath", () => {
  it("sets and retrieves a view mode for a given path", () => {
    const base = createDefaultSettingsSnapshot();
    const next = setViewModeForPath(base, "/home/docs", "grid");
    expect(getViewModeForPath(next, "/home/docs")).toBe("grid");
    // original snapshot is untouched (pure function)
    expect(getViewModeForPath(base, "/home/docs")).toBe("list");
  });

  it("defaults to list for a path with no stored view mode", () => {
    const snapshot = createDefaultSettingsSnapshot();
    expect(getViewModeForPath(snapshot, "/never/seen")).toBe("list");
  });

  it("defaults to list when path is null", () => {
    const snapshot = createDefaultSettingsSnapshot();
    expect(getViewModeForPath(snapshot, null)).toBe("list");
  });
});
