// Pure, framework-free state-transition logic for the panel-docking system.
// Extracted out of panelStore.ts so it can be unit tested directly in
// Vitest: solid-js's createStore dev instrumentation does not initialize
// correctly when a store module is imported inside a Vitest test file (its
// `DEV.registerGraph` hook is undefined), so any logic that needs test
// coverage must live here as plain functions operating on plain objects.

export type DockSide = "left" | "center" | "right" | "bottom";
export type ModuleDock = Exclude<DockSide, "center">;
export type Sidebar = "left" | "right";
export type SidebarFit = "last" | "both" | "folders";

export type PanelId = "left-sidebar" | "center" | "right-sidebar" | "bottom";

export type ViewId =
  | "file-tree"
  | "search"
  | "git"
  | "details"
  | "preview"
  | "tasks"
  | "history"
  | "help"
  | "library"
  | "file-list";
export type ModuleId = Exclude<ViewId, "file-list">;

export interface PanelConfig {
  id: PanelId;
  title: string;
  dockSide: DockSide;
  visible: boolean;
  collapsed: boolean;
  size: number;
  activeView: ViewId;
}

export interface PanelState {
  panels: Record<PanelId, PanelConfig>;
  moduleDock: Record<ModuleId, ModuleDock>;
  activeByDock: Record<ModuleDock, ModuleId | null>;
  bottomTabOrder: ModuleId[];
  preferredSide: Sidebar | null;
}

export const MIN_PANEL_SIZE = 180;
export const MAX_PANEL_SIZE = 640;

export const MODULE_IDS: ModuleId[] = [
  "file-tree",
  "search",
  "git",
  "details",
  "preview",
  "tasks",
  "history",
  "help",
  "library",
];

export function isModuleDock(value: unknown): value is ModuleDock {
  return value === "left" || value === "right" || value === "bottom";
}

export function modulePanelId(dock: ModuleDock): PanelId {
  if (dock === "left") return "left-sidebar";
  if (dock === "right") return "right-sidebar";
  return "bottom";
}

export function clampPanelSize(size: number): number {
  return Math.max(MIN_PANEL_SIZE, Math.min(size, MAX_PANEL_SIZE));
}

export const MIN_CENTER_WIDTH = 420;

/** A null ratio means that the two lists don't share the horizontal budget. */
export function fitWorkspaceDocks(
  availableWidth: number,
  left: number,
  right: number,
  options: { ratio: number | null; divider: number; mode: SidebarFit; preferred: Sidebar | null },
): { left: number; right: number } {
  const { ratio, divider, mode, preferred } = options;
  const center = ratio === null
    ? MIN_CENTER_WIDTH
    : Math.ceil(320 / Math.min(ratio, 1 - ratio)) + divider;
  const budget = availableWidth - center;
  if (mode === "both") {
    const minimum = (Number(left > 0) + Number(right > 0)) * MIN_PANEL_SIZE;
    return fitSideDockWidths(availableWidth, left, right, Math.min(center, availableWidth - minimum));
  }
  if (budget >= 2 * MIN_PANEL_SIZE) return fitSideDockWidths(availableWidth, left, right, center);
  // The default Explorer is not a user request to squeeze a newly split workspace.
  const keepOne = mode === "last" && preferred !== null;
  const limit = !keepOne && budget < MIN_PANEL_SIZE ? 0 : Math.max(budget, MIN_PANEL_SIZE);
  return right && (!left || preferred === "right")
    ? { left: 0, right: Math.min(right, limit) }
    : { left: Math.min(left, limit), right: 0 };
}

/**
 * Rendered side-dock widths that keep the center at least `center`
 * wide. Shrinks Secondary, then Primary, toward `MIN_PANEL_SIZE`; only when
 * both minimums still do not fit does it hide Secondary, then Primary. A
 * closed dock is passed as 0. Stored sizes are never changed.
 */
export function fitSideDockWidths(
  availableWidth: number,
  left: number,
  right: number,
  center = MIN_CENTER_WIDTH,
): { left: number; right: number } {
  const budget = Math.max(0, availableWidth - center);
  let fittedLeft = left;
  let fittedRight = right;
  let overflow = fittedLeft + fittedRight - budget;
  if (overflow <= 0) return { left, right };

  if (fittedRight > 0) {
    const shrink = Math.min(overflow, Math.max(0, fittedRight - MIN_PANEL_SIZE));
    fittedRight -= shrink;
    overflow -= shrink;
  }
  if (overflow > 0 && fittedLeft > 0) {
    const shrink = Math.min(overflow, Math.max(0, fittedLeft - MIN_PANEL_SIZE));
    fittedLeft -= shrink;
    overflow -= shrink;
  }
  if (overflow > 0 && fittedRight > 0) {
    overflow -= fittedRight;
    fittedRight = 0;
    if (overflow < 0 && fittedLeft > 0) {
      fittedLeft = Math.min(left, fittedLeft - overflow);
      overflow = 0;
    }
  }
  if (overflow > 0 && fittedLeft > 0) {
    fittedLeft = 0;
  }
  return { left: fittedLeft, right: fittedRight };
}

// Returns a fresh deep copy each call so callers (including tests) can never
// accidentally share/mutate a single default instance. Mirrors VS Code:
// Explorer on the left; Secondary and the bottom panel start collapsed, so
// the terminal shell is not spawned until the panel is first shown.
export function createDefaultPanelState(): PanelState {
  return {
    panels: {
      "left-sidebar": {
        id: "left-sidebar",
        title: "Explorer",
        dockSide: "left",
        visible: true,
        collapsed: false,
        size: 260,
        activeView: "file-tree",
      },
      center: {
        id: "center",
        title: "Workspace",
        dockSide: "center",
        visible: true,
        collapsed: false,
        size: 0,
        activeView: "file-list",
      },
      "right-sidebar": {
        id: "right-sidebar",
        title: "Details",
        dockSide: "right",
        visible: true,
        collapsed: true,
        size: 320,
        activeView: "details",
      },
      bottom: {
        id: "bottom",
        title: "Terminal",
        dockSide: "bottom",
        visible: true,
        collapsed: true,
        size: 220,
        activeView: "tasks",
      },
    },
    moduleDock: {
      "file-tree": "left",
      search: "left",
      git: "right",
      details: "right",
      preview: "right",
      tasks: "bottom",
      history: "bottom",
      help: "right",
      library: "right",
    },
    activeByDock: {
      left: "file-tree",
      right: "details",
      bottom: "tasks",
    },
    bottomTabOrder: ["tasks", "history"],
    preferredSide: null,
  };
}

// Merge a JSON-parsed (and possibly stale/partial/malformed) persisted blob
// with the current defaults, self-healing anything that no longer matches
// the current shape (e.g. modules that no longer exist, stale active
// pointers, duplicate/missing bottom tabs).
export function mergeStoredPanelState(parsed: unknown): PanelState {
  const defaults = createDefaultPanelState();
  const candidate = parsed as Partial<PanelState> | null | undefined;

  if (!candidate?.panels?.center) {
    return defaults;
  }

  const mergedModuleDock: Record<ModuleId, ModuleDock> = {
    ...defaults.moduleDock,
  };
  for (const moduleId of MODULE_IDS) {
    const dock = candidate.moduleDock?.[moduleId];
    if (isModuleDock(dock)) {
      mergedModuleDock[moduleId] = dock;
    }
  }

  const modulesInDock = (dock: ModuleDock) =>
    MODULE_IDS.filter((moduleId) => mergedModuleDock[moduleId] === dock);

  const mergedActiveByDock: Record<ModuleDock, ModuleId | null> = {
    ...defaults.activeByDock,
  };
  (Object.keys(mergedActiveByDock) as ModuleDock[]).forEach((dock) => {
    const active = candidate.activeByDock?.[dock];
    const assignedToDock = active && mergedModuleDock[active] === dock;
    mergedActiveByDock[dock] = assignedToDock
      ? (active as ModuleId)
      : (modulesInDock(dock)[0] ?? null);
  });

  const parsedBottomOrder = Array.isArray(candidate.bottomTabOrder)
    ? candidate.bottomTabOrder.filter((moduleId): moduleId is ModuleId =>
        MODULE_IDS.includes(moduleId as ModuleId),
      )
    : [];

  const bottomModules = modulesInDock("bottom");
  const orderedBottomTabs = [
    ...parsedBottomOrder.filter((moduleId) => bottomModules.includes(moduleId)),
    ...bottomModules.filter((moduleId) => !parsedBottomOrder.includes(moduleId)),
  ];

  return {
    panels: {
      ...defaults.panels,
      ...candidate.panels,
      // Center panel activeView is app-controlled, not user-persisted.
      // Always use the current default so a stale localStorage value never
      // shows an outdated view.
      center: {
        ...(candidate.panels?.center ?? defaults.panels.center),
        activeView: defaults.panels.center.activeView,
      },
    },
    moduleDock: mergedModuleDock,
    activeByDock: mergedActiveByDock,
    bottomTabOrder: orderedBottomTabs,
    preferredSide: candidate.preferredSide === "right" || candidate.preferredSide === "left"
      ? candidate.preferredSide : null,
  };
}

function modulesForDock(
  state: PanelState,
  targetDock: ModuleDock,
  movingModuleId?: ModuleId,
  movingDestDock?: ModuleDock,
): ModuleId[] {
  return MODULE_IDS.filter((id) => {
    if (id === movingModuleId) {
      return movingDestDock === targetDock;
    }
    return state.moduleDock[id] === targetDock;
  });
}

// Pure reducer: returns the next PanelState after moving `moduleId` to
// `dock`, or the same state instance if it's already docked there (no-op).
export function computeMoveModule(
  state: PanelState,
  moduleId: ModuleId,
  dock: ModuleDock,
): PanelState {
  const fromDock = state.moduleDock[moduleId];
  if (fromDock === dock) {
    return state;
  }

  const moduleDock: Record<ModuleId, ModuleDock> = {
    ...state.moduleDock,
    [moduleId]: dock,
  };

  const fromModules = modulesForDock(state, fromDock, moduleId, dock);

  const activeByDock: Record<ModuleDock, ModuleId | null> = {
    ...state.activeByDock,
    [fromDock]: state.activeByDock[fromDock] === moduleId
      ? fromModules[0] ?? null
      : state.activeByDock[fromDock],
    [dock]: moduleId,
  };

  const bottomModulesAfterMove = modulesForDock(
    state,
    "bottom",
    moduleId,
    dock,
  );
  let bottomTabOrder = state.bottomTabOrder.filter((id) => id !== moduleId);
  if (dock === "bottom") {
    bottomTabOrder = [...bottomTabOrder, moduleId];
  }
  // Self-heal: only ever keep entries that are actually assigned to bottom.
  bottomTabOrder = bottomTabOrder.filter((id) =>
    bottomModulesAfterMove.includes(id),
  );

  const panelId = modulePanelId(dock);

  return {
    moduleDock,
    activeByDock,
    bottomTabOrder,
    preferredSide: dock === "bottom" ? state.preferredSide : dock,
    panels: {
      ...state.panels,
      [panelId]: {
        ...state.panels[panelId],
        visible: true,
        collapsed: false,
      },
    },
  };
}

// Pure reducer for toggleModule: opens+activates the module, or (if it's
// already the active, visible, expanded module in its dock) hides its panel.
export function computeToggleModule(
  state: PanelState,
  moduleId: ModuleId,
): PanelState {
  const dock = state.moduleDock[moduleId];
  const panelId = modulePanelId(dock);
  const isActiveInDock = state.activeByDock[dock] === moduleId;
  const panel = state.panels[panelId];

  if (isActiveInDock && panel.visible && !panel.collapsed) {
    return {
      ...state,
      panels: {
        ...state.panels,
        [panelId]: { ...panel, visible: false },
      },
    };
  }

  return computeOpenModule(state, moduleId);
}

// Pure reducer for openModule: always ensures the module is active and its
// panel visible/expanded, regardless of prior state.
export function computeOpenModule(
  state: PanelState,
  moduleId: ModuleId,
): PanelState {
  const dock = state.moduleDock[moduleId];
  const panelId = modulePanelId(dock);
  return {
    ...state,
    preferredSide: dock === "bottom" ? state.preferredSide : dock,
    activeByDock: { ...state.activeByDock, [dock]: moduleId },
    panels: {
      ...state.panels,
      [panelId]: { ...state.panels[panelId], visible: true, collapsed: false },
    },
  };
}

// Pure reducer for setActiveDockModule: no-ops if the module isn't currently
// assigned to that dock.
export function computeSetActiveDockModule(
  state: PanelState,
  dock: ModuleDock,
  moduleId: ModuleId,
): PanelState {
  if (state.moduleDock[moduleId] !== dock) {
    return state;
  }

  return computeOpenModule(state, moduleId);
}
