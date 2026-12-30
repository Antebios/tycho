import { describe, expect, it } from "vitest";
import {
  clampPanelSize,
  computeMoveModule,
  computeOpenModule,
  computeSetActiveDockModule,
  computeToggleModule,
  createDefaultPanelState,
  fitSideDockWidths,
  fitWorkspaceDocks,
  isModuleDock,
  mergeStoredPanelState,
  modulePanelId,
  type PanelState,
} from "../../src/mainview/state/panelStoreHelpers";

// UT-STORE-PANEL
describe("modulePanelId", () => {
  it("maps each ModuleDock to its PanelId", () => {
    expect(modulePanelId("left")).toBe("left-sidebar");
    expect(modulePanelId("right")).toBe("right-sidebar");
    expect(modulePanelId("bottom")).toBe("bottom");
  });
});

describe("isModuleDock", () => {
  it("accepts left/right/bottom", () => {
    expect(isModuleDock("left")).toBe(true);
    expect(isModuleDock("right")).toBe(true);
    expect(isModuleDock("bottom")).toBe(true);
  });

  it("rejects center and other values", () => {
    expect(isModuleDock("center")).toBe(false);
    expect(isModuleDock("top")).toBe(false);
    expect(isModuleDock(undefined)).toBe(false);
    expect(isModuleDock(null)).toBe(false);
  });
});

describe("clampPanelSize", () => {
  it("clamps below the minimum", () => {
    expect(clampPanelSize(10)).toBe(180);
  });

  it("clamps above the maximum", () => {
    expect(clampPanelSize(9999)).toBe(640);
  });

  it("passes through in-range values", () => {
    expect(clampPanelSize(300)).toBe(300);
  });

  it("is inclusive of the bounds", () => {
    expect(clampPanelSize(180)).toBe(180);
    expect(clampPanelSize(640)).toBe(640);
  });
});

describe("createDefaultPanelState", () => {
  it("uses the VS Code layout: Explorer left, Secondary and bottom collapsed", () => {
    const state = createDefaultPanelState();
    expect(state.moduleDock).toEqual({
      "file-tree": "left",
      search: "left",
      git: "right",
      details: "right",
      preview: "right",
      tasks: "bottom",
      history: "bottom",
      help: "right",
      library: "right",
    });
    expect(state.activeByDock).toEqual({
      left: "file-tree",
      right: "details",
      bottom: "tasks",
    });
    expect(state.bottomTabOrder).toEqual(["tasks", "history"]);
    expect(state.panels["left-sidebar"]).toMatchObject({
      size: 260,
      visible: true,
      collapsed: false,
    });
    expect(state.panels["right-sidebar"].collapsed).toBe(true);
    expect(state.panels.bottom.collapsed).toBe(true);
  });
});

describe("fitSideDockWidths", () => {
  it("keeps stored widths when the center has at least 420 px", () => {
    expect(fitSideDockWidths(1488, 260, 320)).toEqual({ left: 260, right: 320 });
  });

  it("shrinks Secondary first, toward its minimum", () => {
    expect(fitSideDockWidths(900, 260, 320)).toEqual({ left: 260, right: 220 });
  });

  it("then shrinks Primary toward its minimum", () => {
    expect(fitSideDockWidths(800, 260, 320)).toEqual({ left: 200, right: 180 });
  });

  it("hides Secondary when both minimums do not fit, giving Primary the space back", () => {
    expect(fitSideDockWidths(700, 260, 320)).toEqual({ left: 260, right: 0 });
  });

  it("hides Primary last", () => {
    expect(fitSideDockWidths(500, 260, 0)).toEqual({ left: 0, right: 0 });
  });

  it("leaves closed docks closed", () => {
    expect(fitSideDockWidths(700, 0, 320)).toEqual({ left: 0, right: 280 });
  });
});

describe("adaptive workspace", () => {
  const split = { ratio: 0.5, divider: 34, mode: "last", preferred: "left" } as const;

  it("fits both sides when possible, then keeps the most recently opened one", () => {
    expect(fitWorkspaceDocks(1488, 260, 320, split)).toEqual({ left: 260, right: 320 });
    expect(fitWorkspaceDocks(1100, 260, 320, split)).toEqual({ left: 246, right: 180 });
    expect(fitWorkspaceDocks(912, 260, 320, split)).toEqual({ left: 238, right: 0 });
    expect(fitWorkspaceDocks(912, 260, 320, { ...split, preferred: "right" })).toEqual({ left: 0, right: 238 });
    expect(fitWorkspaceDocks(912, 260, 0, { ...split, divider: 6 }).left).toBe(260);
  });

  it("budgets the smaller pane and restores the stored widths on widening", () => {
    expect(fitWorkspaceDocks(1488, 260, 320, { ...split, ratio: 0.25 }).left).toBe(180);
    expect(fitWorkspaceDocks(1488, 260, 320, split).right).toBe(320);
  });

  it("honors the selected narrow-window policy without reopening closed docks", () => {
    expect(fitWorkspaceDocks(672, 260, 0, { ...split, preferred: null })).toEqual({ left: 0, right: 0 });
    expect(fitWorkspaceDocks(672, 260, 320, split)).toEqual({ left: 180, right: 0 });
    expect(fitWorkspaceDocks(672, 0, 320, split)).toEqual({ left: 0, right: 180 });
    expect(fitWorkspaceDocks(672, 260, 320, { ...split, mode: "both" })).toEqual({ left: 180, right: 180 });
    expect(fitWorkspaceDocks(672, 0, 320, { ...split, mode: "both" })).toEqual({ left: 0, right: 180 });
    expect(fitWorkspaceDocks(672, 260, 320, { ...split, mode: "folders" })).toEqual({ left: 0, right: 0 });
  });

  it("keeps the existing single/stacked fitting rule", () => {
    expect(fitWorkspaceDocks(900, 260, 320, { ...split, ratio: null })).toEqual({
      left: 260, right: 220,
    });
  });
});

describe("computeMoveModule", () => {
  it("keeps an active Preview when moving an inactive Library out of Secondary", () => {
    const state = computeOpenModule(createDefaultPanelState(), "preview");
    const next = computeMoveModule(state, "library", "bottom");
    expect(next.activeByDock.right).toBe("preview");
    expect(mergeStoredPanelState(next).activeByDock.bottom).toBe("library");
  });

  it("returns the same state instance for a same-dock move (no-op)", () => {
    const state = createDefaultPanelState();
    const next = computeMoveModule(state, "file-tree", "left");
    expect(next).toBe(state);
  });

  it("updates moduleDock for the moved module", () => {
    const state = createDefaultPanelState();
    const next = computeMoveModule(state, "file-tree", "right");
    expect(next.moduleDock["file-tree"]).toBe("right");
  });

  it("makes the destination panel visible and expanded", () => {
    const state = createDefaultPanelState();
    state.panels["right-sidebar"].visible = false;

    const next = computeMoveModule(state, "file-tree", "right");

    expect(next.panels["right-sidebar"].visible).toBe(true);
    expect(next.panels["right-sidebar"].collapsed).toBe(false);
  });

  it("sets the moved module as active in its new dock", () => {
    const state = createDefaultPanelState();
    const next = computeMoveModule(state, "details", "left");
    expect(next.activeByDock.left).toBe("details");
  });

  it("reassigns the source dock's active module to a remaining module", () => {
    const state = createDefaultPanelState();
    expect(state.activeByDock.left).toBe("file-tree");

    const next = computeMoveModule(state, "file-tree", "right");

    expect(next.activeByDock.left).toBe("search");
  });

  it("clears the source dock's active module when it becomes empty", () => {
    const state = computeMoveModule(
      createDefaultPanelState(),
      "history",
      "right",
    );
    const next = computeMoveModule(state, "tasks", "left");
    expect(next.activeByDock.bottom).toBeNull();
  });

  it("adds the module to bottomTabOrder when moved into the bottom dock", () => {
    const state = createDefaultPanelState();
    expect(state.bottomTabOrder).toEqual(["tasks", "history"]);

    const next = computeMoveModule(state, "git", "bottom");

    expect(next.bottomTabOrder).toEqual(["tasks", "history", "git"]);
  });

  it("removes the module from bottomTabOrder when moved out of the bottom dock", () => {
    const state = createDefaultPanelState();
    const next = computeMoveModule(state, "tasks", "right");
    expect(next.bottomTabOrder).toEqual(["history"]);
  });

  it("keeps bottomTabOrder consistent across a move-in then move-out sequence", () => {
    const state = createDefaultPanelState();
    const afterMoveIn = computeMoveModule(state, "git", "bottom");
    expect(afterMoveIn.bottomTabOrder).toEqual(["tasks", "history", "git"]);

    const afterMoveOut = computeMoveModule(afterMoveIn, "tasks", "right");
    expect(afterMoveOut.bottomTabOrder).toEqual(["history", "git"]);
  });

  it("does not mutate the input state", () => {
    const state = createDefaultPanelState();
    const snapshot = JSON.parse(JSON.stringify(state)) as PanelState;
    computeMoveModule(state, "file-tree", "right");
    expect(state).toEqual(snapshot);
  });
});

describe("computeToggleModule", () => {
  it("activates and reveals a module that is not currently active", () => {
    const state = createDefaultPanelState();
    const next = computeToggleModule(state, "git");
    expect(next.activeByDock.right).toBe("git");
    expect(next.panels["right-sidebar"].visible).toBe(true);
  });

  it("hides the panel when toggling the already-active, visible, expanded module", () => {
    const state = createDefaultPanelState();
    const next = computeToggleModule(state, "file-tree");
    expect(next.panels["left-sidebar"].visible).toBe(false);
  });

  it("reopens and re-activates a hidden module when toggled again", () => {
    const state = createDefaultPanelState();
    const hidden = computeToggleModule(state, "file-tree");
    const reopened = computeToggleModule(hidden, "file-tree");
    expect(reopened.panels["left-sidebar"].visible).toBe(true);
    expect(reopened.activeByDock.left).toBe("file-tree");
  });
});

describe("computeOpenModule", () => {
  it("activates the module and reveals/expands its panel", () => {
    const state = createDefaultPanelState();
    state.panels["right-sidebar"].visible = false;
    state.panels["right-sidebar"].collapsed = true;

    const next = computeOpenModule(state, "git");

    expect(next.activeByDock.right).toBe("git");
    expect(next.panels["right-sidebar"].visible).toBe(true);
    expect(next.panels["right-sidebar"].collapsed).toBe(false);
  });
});

describe("computeSetActiveDockModule", () => {
  it("switches the active module within a dock", () => {
    const state = createDefaultPanelState();
    const next = computeSetActiveDockModule(state, "right", "git");
    expect(next.activeByDock.right).toBe("git");
  });

  it("returns the same state instance if the module is not assigned to that dock", () => {
    const state = createDefaultPanelState();
    // "tasks" defaults to "bottom", not "left"
    const next = computeSetActiveDockModule(state, "left", "tasks");
    expect(next).toBe(state);
  });
});

describe("mergeStoredPanelState", () => {
  it("returns defaults when given null/undefined", () => {
    expect(mergeStoredPanelState(null)).toEqual(createDefaultPanelState());
    expect(mergeStoredPanelState(undefined)).toEqual(createDefaultPanelState());
  });

  it("returns defaults when the parsed blob has no panels.center", () => {
    expect(mergeStoredPanelState({ foo: "bar" })).toEqual(
      createDefaultPanelState(),
    );
  });

  it("preserves a valid persisted moduleDock assignment", () => {
    const persisted = {
      panels: createDefaultPanelState().panels,
      moduleDock: { "file-tree": "right" },
      activeByDock: { right: "file-tree" },
      bottomTabOrder: [],
    };
    const merged = mergeStoredPanelState(persisted);
    expect(merged.moduleDock["file-tree"]).toBe("right");
    expect(merged.activeByDock.right).toBe("file-tree");
  });

  it("adds Help to a persisted layout created before the module existed", () => {
    const defaults = createDefaultPanelState();
    const persistedModuleDock = { ...defaults.moduleDock } as Record<string, string>;
    delete persistedModuleDock.help;

    const merged = mergeStoredPanelState({
      panels: defaults.panels,
      moduleDock: persistedModuleDock,
      activeByDock: defaults.activeByDock,
      bottomTabOrder: defaults.bottomTabOrder,
    });

    expect(merged.moduleDock.help).toBe("right");
    expect(merged.activeByDock.right).toBe("details");
  });

  it("ignores an invalid moduleDock value and falls back to default", () => {
    const persisted = {
      panels: createDefaultPanelState().panels,
      moduleDock: { "file-tree": "not-a-real-dock" },
    };
    const merged = mergeStoredPanelState(persisted);
    expect(merged.moduleDock["file-tree"]).toBe("left");
  });

  it("resets an activeByDock pointer that no longer matches its moduleDock", () => {
    const persisted = {
      panels: createDefaultPanelState().panels,
      moduleDock: { "file-tree": "right" },
      // stale: file-tree is no longer docked to "left"
      activeByDock: { left: "file-tree" },
    };
    const merged = mergeStoredPanelState(persisted);
    expect(merged.activeByDock.left).not.toBe("file-tree");
  });

  it("always forces the center panel's activeView back to file-list", () => {
    const defaults = createDefaultPanelState();
    const persisted = {
      panels: {
        ...defaults.panels,
        // Simulates a stale/removed ViewId lingering in localStorage from
        // an older app version (e.g. the since-removed "home" view).
        center: { ...defaults.panels.center, activeView: "stale-view" },
      },
    };
    const merged = mergeStoredPanelState(persisted);
    expect(merged.panels.center.activeView).toBe("file-list");
  });

  it("filters out unknown module ids from bottomTabOrder", () => {
    const persisted = {
      panels: createDefaultPanelState().panels,
      bottomTabOrder: ["tasks", "not-a-real-module"],
    };
    const merged = mergeStoredPanelState(persisted);
    expect(merged.bottomTabOrder).toEqual(["tasks", "history"]);
  });
});
