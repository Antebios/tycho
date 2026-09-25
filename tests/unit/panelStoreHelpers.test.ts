import { describe, expect, it } from "vitest";
import {
  clampPanelSize,
  computeMoveModule,
  computeOpenModule,
  computeSetActiveDockModule,
  computeToggleModule,
  createDefaultPanelState,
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

describe("computeMoveModule", () => {
  it("returns the same state instance for a same-dock move (no-op)", () => {
    const state = createDefaultPanelState();
    const next = computeMoveModule(state, "file-tree", "right");
    expect(next).toBe(state);
  });

  it("updates moduleDock for the moved module", () => {
    const state = createDefaultPanelState();
    const next = computeMoveModule(state, "file-tree", "left");
    expect(next.moduleDock["file-tree"]).toBe("left");
  });

  it("makes the destination panel visible and expanded", () => {
    const state = createDefaultPanelState();
    state.panels["left-sidebar"].visible = false;
    state.panels["left-sidebar"].collapsed = true;

    const next = computeMoveModule(state, "file-tree", "left");

    expect(next.panels["left-sidebar"].visible).toBe(true);
    expect(next.panels["left-sidebar"].collapsed).toBe(false);
  });

  it("sets the moved module as active in its new dock", () => {
    const state = createDefaultPanelState();
    const next = computeMoveModule(state, "search", "left");
    expect(next.activeByDock.left).toBe("search");
  });

  it("reassigns the source dock's active module to a remaining module", () => {
    const state = createDefaultPanelState();
    expect(state.activeByDock.right).toBe("file-tree");

    const next = computeMoveModule(state, "file-tree", "left");

    expect(next.activeByDock.right).not.toBe("file-tree");
    expect(["search", "git", "details"]).toContain(next.activeByDock.right);
  });

  it("clears the source dock's active module when it becomes empty", () => {
    const state = createDefaultPanelState();
    const next = computeMoveModule(state, "tasks", "left");
    expect(next.activeByDock.bottom).toBeNull();
  });

  it("adds the module to bottomTabOrder when moved into the bottom dock", () => {
    const state = createDefaultPanelState();
    expect(state.bottomTabOrder).toEqual(["tasks"]);

    const next = computeMoveModule(state, "git", "bottom");

    expect(next.bottomTabOrder).toEqual(["tasks", "git"]);
  });

  it("removes the module from bottomTabOrder when moved out of the bottom dock", () => {
    const state = createDefaultPanelState();
    const next = computeMoveModule(state, "tasks", "right");
    expect(next.bottomTabOrder).toEqual([]);
  });

  it("keeps bottomTabOrder consistent across a move-in then move-out sequence", () => {
    const state = createDefaultPanelState();
    const afterMoveIn = computeMoveModule(state, "git", "bottom");
    expect(afterMoveIn.bottomTabOrder).toEqual(["tasks", "git"]);

    const afterMoveOut = computeMoveModule(afterMoveIn, "tasks", "right");
    expect(afterMoveOut.bottomTabOrder).toEqual(["git"]);
  });

  it("does not mutate the input state", () => {
    const state = createDefaultPanelState();
    const snapshot = JSON.parse(JSON.stringify(state)) as PanelState;
    computeMoveModule(state, "file-tree", "left");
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
    expect(next.panels["right-sidebar"].visible).toBe(false);
  });

  it("reopens and re-activates a hidden module when toggled again", () => {
    const state = createDefaultPanelState();
    const hidden = computeToggleModule(state, "file-tree");
    const reopened = computeToggleModule(hidden, "file-tree");
    expect(reopened.panels["right-sidebar"].visible).toBe(true);
    expect(reopened.activeByDock.right).toBe("file-tree");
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
      moduleDock: { "file-tree": "left" },
      activeByDock: { left: "file-tree" },
      bottomTabOrder: [],
    };
    const merged = mergeStoredPanelState(persisted);
    expect(merged.moduleDock["file-tree"]).toBe("left");
    expect(merged.activeByDock.left).toBe("file-tree");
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
    expect(merged.activeByDock.right).toBe("file-tree");
  });

  it("ignores an invalid moduleDock value and falls back to default", () => {
    const persisted = {
      panels: createDefaultPanelState().panels,
      moduleDock: { "file-tree": "not-a-real-dock" },
    };
    const merged = mergeStoredPanelState(persisted);
    expect(merged.moduleDock["file-tree"]).toBe("right");
  });

  it("resets an activeByDock pointer that no longer matches its moduleDock", () => {
    const persisted = {
      panels: createDefaultPanelState().panels,
      moduleDock: { "file-tree": "left" },
      // stale: file-tree is no longer docked to "right"
      activeByDock: { right: "file-tree" },
    };
    const merged = mergeStoredPanelState(persisted);
    expect(merged.activeByDock.right).not.toBe("file-tree");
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
    expect(merged.bottomTabOrder).toEqual(["tasks"]);
  });
});
