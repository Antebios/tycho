import { describe, expect, it } from "vitest";
import {
  createDefaultWorkspaceSnapshot,
  normalizeWorkspaceSnapshot,
  WORKSPACE_STATE_VERSION,
} from "../../src/mainview/utils/workspaceStoreHelpers";
import { createDefaultListerPresentationState } from "../../src/mainview/utils/listerPresentationHelpers";

describe("createDefaultWorkspaceSnapshot", () => {
  it("returns an empty workspace without a split", () => {
    expect(createDefaultWorkspaceSnapshot()).toEqual({
      version: WORKSPACE_STATE_VERSION,
      tabs: [],
      activeTabId: null,
      selectedPath: null,
      favorites: [],
      recentLocations: [],
      libraries: [],
      hiddenLibraryIds: [],
      libraryPanel: { enabled: false, selectedId: null },
      split: null,
      tabGroups: [],
    });
  });
});

describe("normalizeWorkspaceSnapshot", () => {
  it("migrates pre-panel workspaces without touching their collections", () => {
    const libraries = [{ id: "my", label: "My", members: ["/a/report", "/b/report"] }];
    const migrated = normalizeWorkspaceSnapshot({ version: 8, libraries });
    expect(migrated.libraries).toEqual(libraries);
    expect(migrated.libraryPanel).toEqual({ enabled: false, selectedId: null });
  });

  it("rejects malformed and hidden choices but retains a platform ID pending discovery", () => {
    const panel = (enabled: unknown, selectedId: unknown) =>
      normalizeWorkspaceSnapshot({
        version: WORKSPACE_STATE_VERSION,
        hiddenLibraryIds: ["library:Hidden"],
        libraryPanel: { enabled, selectedId, members: ["/never"] },
      }).libraryPanel;
    expect(panel("true", 123)).toEqual({ enabled: false, selectedId: null });
    expect(panel(true, "library:Hidden")).toEqual({ enabled: true, selectedId: null });
    expect(panel(true, " library:Photos ")).toEqual({ enabled: true, selectedId: "library:Photos" });
  });

  it("falls back to defaults for invalid and future input", () => {
    expect(normalizeWorkspaceSnapshot(null)).toEqual(
      createDefaultWorkspaceSnapshot(),
    );
    expect(
      normalizeWorkspaceSnapshot({ version: WORKSPACE_STATE_VERSION + 1 }),
    ).toEqual(createDefaultWorkspaceSnapshot());
  });

  it("migrates v4 path records and their view state into stable tabs", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      version: 4,
      openPaths: [" /docs ", "/docs", "/src"],
      activePath: "/src",
      selectedPath: "/docs",
      tabViewState: {
        "/src": { sortBy: "size", sortAsc: false, filterText: "readme" },
      },
    });

    expect(snapshot.tabs.map(({ id, path }) => ({ id, path }))).toEqual([
      { id: "tab-1", path: "/docs" },
      { id: "tab-2", path: "/src" },
    ]);
    expect(snapshot.activeTabId).toBe("tab-2");
    expect(snapshot.selectedPath).toBe("/docs");
    expect(snapshot.tabs[1]?.presentation).toMatchObject({
      sortBy: "size",
      sortAsc: false,
      filterText: "readme",
    });
    expect(snapshot.tabs[1]?.explorerSourceId).toBeNull();
  });

  it("uses profile-aware seeds while migrating legacy tabs", () => {
    const snapshot = normalizeWorkspaceSnapshot(
      { version: 4, openPaths: ["/docs"], activePath: "/docs" },
      {
        createTabPresentation: () =>
          createDefaultListerPresentationState({
            viewMode: "grid",
            itemSeparation: "mixed",
          }),
      },
    );

    expect(snapshot.tabs[0]?.presentation).toMatchObject({
      viewMode: "grid",
      itemSeparation: "mixed",
      showHidden: false,
    });
  });

  it("preserves same-path tabs as distinct v5 records", () => {
    const presentation = createDefaultListerPresentationState();
    const snapshot = normalizeWorkspaceSnapshot({
      version: 5,
      tabs: [
        { id: "left", path: "/docs", presentation },
        {
          id: "right",
          path: "/docs",
          presentation: { ...presentation, filterText: "report" },
        },
      ],
      activeTabId: "right",
    });

    expect(snapshot.tabs).toHaveLength(2);
    expect(snapshot.tabs.map((tab) => tab.id)).toEqual(["left", "right"]);
    expect(snapshot.tabs[1]?.presentation.filterText).toBe("report");
    expect(snapshot.activeTabId).toBe("right");
  });

  it("normalizes persisted Explorer sources for primary and split tabs", () => {
    const presentation = createDefaultListerPresentationState();
    const snapshot = normalizeWorkspaceSnapshot({
      version: WORKSPACE_STATE_VERSION,
      tabs: [
        { id: "primary", path: "/docs", presentation, explorerSourceId: " places " },
      ],
      activeTabId: "primary",
      split: {
        orientation: "vertical",
        splitRatio: 0.5,
        focusedPane: "secondary",
        tabs: [
          { id: "recent", path: "/tmp", presentation, explorerSourceId: "recent" },
          { id: "future", path: "/mnt", presentation, explorerSourceId: "volumes" },
        ],
        activeTabId: "future",
      },
    });

    expect(snapshot.tabs[0]?.explorerSourceId).toBe("places");
    expect(snapshot.split?.tabs[0]?.explorerSourceId).toBeNull();
    expect(snapshot.split?.tabs[1]?.explorerSourceId).toBe("volumes");
  });

  it("migrates v5 workspaces without inventing a split", () => {
    const presentation = createDefaultListerPresentationState();
    const snapshot = normalizeWorkspaceSnapshot({
      version: 5,
      tabs: [{ id: "primary", path: "/docs", presentation }],
      activeTabId: "primary",
    });

    expect(snapshot.version).toBe(WORKSPACE_STATE_VERSION);
    expect(snapshot.split).toBeNull();
    expect(snapshot.tabGroups).toEqual([]);
  });

  it("normalizes saved tab groups while migrating v7 workspaces", () => {
    const presentation = createDefaultListerPresentationState();
    const snapshot = normalizeWorkspaceSnapshot({
      version: 7,
      tabGroups: [
        {
          id: "project",
          name: " Project ",
          tabs: [
            {
              path: " /docs ",
              presentation: { ...presentation, filterText: "notes" },
              explorerSourceId: " places ",
            },
          ],
          activeTabIndex: 9,
          createdAt: "2026-09-10T12:00:00.000Z",
          updatedAt: "2026-09-10T12:00:00.000Z",
        },
      ],
    });

    expect(snapshot.version).toBe(WORKSPACE_STATE_VERSION);
    expect(snapshot.tabGroups).toHaveLength(1);
    expect(snapshot.tabGroups[0]).toMatchObject({
      id: "project",
      name: "Project",
      activeTabIndex: 0,
    });
    expect(snapshot.tabGroups[0]?.tabs[0]).toMatchObject({
      path: "/docs",
      explorerSourceId: "places",
      presentation: { filterText: "notes" },
    });
  });

  it("normalizes split workspaces and repairs IDs across both panes", () => {
    const presentation = createDefaultListerPresentationState();
    const snapshot = normalizeWorkspaceSnapshot({
      version: WORKSPACE_STATE_VERSION,
      tabs: [{ id: "shared", path: "/primary", presentation }],
      activeTabId: "shared",
      split: {
        orientation: "horizontal",
        splitRatio: 9,
        focusedPane: "secondary",
        tabs: [
          { id: "shared", path: "/secondary-a", presentation },
          { id: "secondary", path: "/secondary-b", presentation },
        ],
        activeTabId: "missing",
      },
    });

    expect(snapshot.split).toMatchObject({
      orientation: "horizontal",
      splitRatio: 0.85,
      focusedPane: "secondary",
      activeTabId: "tab-1",
    });
    expect(snapshot.split?.tabs.map((tab) => tab.id)).toEqual([
      "tab-1",
      "secondary",
    ]);
  });

  it("drops malformed or empty split records", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      version: WORKSPACE_STATE_VERSION,
      split: {
        orientation: "diagonal",
        tabs: [],
      },
    });

    expect(snapshot.split).toBeNull();
  });

  it("repairs duplicate and blank IDs without removing tabs", () => {
    const presentation = createDefaultListerPresentationState();
    const snapshot = normalizeWorkspaceSnapshot({
      version: 5,
      tabs: [
        { id: "tab-1", path: "/a", presentation },
        { id: "tab-1", path: "/b", presentation },
        { id: " ", path: "/c", presentation },
      ],
      activeTabId: "missing",
    });

    expect(snapshot.tabs.map((tab) => tab.id)).toEqual([
      "tab-1",
      "tab-2",
      "tab-3",
    ]);
    expect(snapshot.activeTabId).toBe("tab-1");
    expect(snapshot.selectedPath).toBe("/a");
  });

  it("ignores malformed tabs and normalizes presentation defensively", () => {
    const snapshot = normalizeWorkspaceSnapshot({
      version: 5,
      tabs: [
        null,
        { id: "bad", path: " " },
        {
          id: "valid",
          path: " /docs ",
          presentation: { sortAsc: "no", showHidden: true },
        },
      ],
      activeTabId: "valid",
      selectedPath: " ",
    });

    expect(snapshot.tabs).toHaveLength(1);
    expect(snapshot.tabs[0]).toMatchObject({ id: "valid", path: "/docs" });
    expect(snapshot.tabs[0]?.presentation).toMatchObject({
      sortAsc: true,
      showHidden: true,
    });
    expect(snapshot.selectedPath).toBe("/docs");
  });
});
