import { describe, expect, it } from "vitest";
import {
  createDefaultWorkspaceSnapshot,
  normalizeWorkspaceSnapshot,
  WORKSPACE_STATE_VERSION,
  DEFAULT_TAB_VIEW_STATE,
} from "../../src/mainview/utils/workspaceStoreHelpers";

describe("createDefaultWorkspaceSnapshot", () => {
  it("returns the expected empty workspace snapshot", () => {
    expect(createDefaultWorkspaceSnapshot()).toEqual({
      version: WORKSPACE_STATE_VERSION,
      openPaths: [],
      activePath: null,
      selectedPath: null,
      tabViewState: {},
    });
  });
});

describe("normalizeWorkspaceSnapshot", () => {
  it("falls back to defaults for invalid input", () => {
    expect(normalizeWorkspaceSnapshot(null)).toEqual(
      createDefaultWorkspaceSnapshot(),
    );
  });

  it("trims and de-duplicates open paths", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: [" /docs ", "/docs", "", " /src "],
      activePath: "/src",
      selectedPath: "/docs",
    });

    expect(snapshot.openPaths).toEqual(["/docs", "/src"]);
    expect(snapshot.activePath).toBe("/src");
    expect(snapshot.selectedPath).toBe("/docs");
  });

  it("falls back active path to the first open path when missing or invalid", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: ["/docs", "/src"],
      activePath: "/missing",
      selectedPath: null,
    });

    expect(snapshot.activePath).toBe("/docs");
    expect(snapshot.selectedPath).toBe("/docs");
  });

  it("falls back selected path to the active path", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: ["/docs"],
      activePath: "/docs",
      selectedPath: "   ",
    });

    expect(snapshot.selectedPath).toBe("/docs");
  });

  it("migrates unversioned legacy snapshots to the current version", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: ["/docs"],
      activePath: "/docs",
      selectedPath: "/docs",
    });

    expect(snapshot.version).toBe(WORKSPACE_STATE_VERSION);
  });

  it("migrates v1 snapshots to the current version", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      version: 1,
      openPaths: ["/docs"],
      activePath: "/docs",
      selectedPath: "/docs",
      tabViewState: {
        "/docs": { sortBy: "size", sortAsc: false, filterText: "readme" },
      },
    });

    expect(snapshot.version).toBe(WORKSPACE_STATE_VERSION);
    expect(snapshot.tabViewState["/docs"]).toEqual({
      sortBy: "size",
      sortAsc: false,
      filterText: "readme",
    });
  });

  it("falls back to defaults for unsupported future snapshot versions", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      version: WORKSPACE_STATE_VERSION + 1,
      openPaths: ["/docs"],
      activePath: "/docs",
      selectedPath: "/docs",
      tabViewState: {
        "/docs": { sortBy: "size", sortAsc: false, filterText: "readme" },
      },
    });

    expect(snapshot).toEqual(createDefaultWorkspaceSnapshot());
  });

  it("includes an empty tabViewState when none is stored", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: ["/docs"],
      activePath: "/docs",
      selectedPath: "/docs",
    });

    expect(snapshot.tabViewState).toEqual({});
  });

  it("normalizes valid tab view state entries", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: ["/docs"],
      activePath: "/docs",
      selectedPath: "/docs",
      tabViewState: {
        "/docs": { sortBy: "size", sortAsc: false, filterText: "readme" },
        "  /src  ": { sortBy: "modified", sortAsc: true, filterText: "" },
      },
    });

    expect(snapshot.tabViewState["/docs"]).toEqual({
      sortBy: "size",
      sortAsc: false,
      filterText: "readme",
    });
    expect(snapshot.tabViewState["/src"]).toEqual({
      sortBy: "modified",
      sortAsc: true,
      filterText: "",
    });
  });

  it("falls back tab view state fields to defaults when malformed", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: ["/docs"],
      activePath: "/docs",
      selectedPath: "/docs",
      tabViewState: {
        "/docs": { sortBy: 42, sortAsc: "yes", filterText: null },
      },
    });

    expect(snapshot.tabViewState["/docs"]).toEqual(DEFAULT_TAB_VIEW_STATE);
  });

  it("ignores tabViewState entries with blank keys", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      openPaths: [],
      activePath: null,
      selectedPath: null,
      tabViewState: {
        "   ": { sortBy: "name", sortAsc: true, filterText: "" },
      },
    });

    expect(Object.keys(snapshot.tabViewState)).toHaveLength(0);
  });
});
