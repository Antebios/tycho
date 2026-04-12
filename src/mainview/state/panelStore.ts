import { createStore } from "solid-js/store";

export type DockSide = "left" | "center" | "right" | "bottom";
export type ModuleDock = Exclude<DockSide, "center">;

export type PanelId = "left-sidebar" | "center" | "right-sidebar" | "bottom";

export type ViewId =
  | "file-tree"
  | "search"
  | "git"
  | "details"
  | "home"
  | "tasks"
  | "file-list";
export type ModuleId = Exclude<ViewId, "home" | "file-list">;

export interface PanelConfig {
  id: PanelId;
  title: string;
  dockSide: DockSide;
  visible: boolean;
  collapsed: boolean;
  size: number;
  activeView: ViewId;
}

interface PanelState {
  panels: Record<PanelId, PanelConfig>;
  moduleDock: Record<ModuleId, ModuleDock>;
  activeByDock: Record<ModuleDock, ModuleId | null>;
  bottomTabOrder: ModuleId[];
}

const STORAGE_KEY = "tycho:panel-state";
const moduleIds: ModuleId[] = [
  "file-tree",
  "search",
  "git",
  "details",
  "tasks",
];

function isModuleDock(value: unknown): value is ModuleDock {
  return value === "left" || value === "right" || value === "bottom";
}

function modulePanelId(dock: ModuleDock): PanelId {
  if (dock === "left") return "left-sidebar";
  if (dock === "right") return "right-sidebar";
  return "bottom";
}

const defaultState: PanelState = {
  panels: {
    "left-sidebar": {
      id: "left-sidebar",
      title: "Explorer",
      dockSide: "left",
      visible: true,
      collapsed: false,
      size: 280,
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
      collapsed: false,
      size: 320,
      activeView: "details",
    },
    bottom: {
      id: "bottom",
      title: "Tasks",
      dockSide: "bottom",
      visible: true,
      collapsed: false,
      size: 220,
      activeView: "tasks",
    },
  },
  moduleDock: {
    "file-tree": "right",
    search: "right",
    git: "right",
    details: "right",
    tasks: "bottom",
  },
  activeByDock: {
    left: null,
    right: "file-tree",
    bottom: "tasks",
  },
  bottomTabOrder: ["tasks"],
};

function readStoredState(): PanelState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return defaultState;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PanelState>;
    if (!parsed?.panels?.center) {
      return defaultState;
    }

    const mergedModuleDock: Record<ModuleId, ModuleDock> = {
      ...defaultState.moduleDock,
    };

    for (const moduleId of moduleIds) {
      const dock = parsed.moduleDock?.[moduleId];
      if (isModuleDock(dock)) {
        mergedModuleDock[moduleId] = dock;
      }
    }

    const modulesInDock = (dock: ModuleDock) =>
      moduleIds.filter((moduleId) => mergedModuleDock[moduleId] === dock);

    const mergedActiveByDock: Record<ModuleDock, ModuleId | null> = {
      ...defaultState.activeByDock,
    };

    (Object.keys(mergedActiveByDock) as ModuleDock[]).forEach((dock) => {
      const active = parsed.activeByDock?.[dock];
      const assignedToDock = active && mergedModuleDock[active] === dock;
      mergedActiveByDock[dock] = assignedToDock
        ? active
        : (modulesInDock(dock)[0] ?? null);
    });

    const parsedBottomOrder = Array.isArray(parsed.bottomTabOrder)
      ? parsed.bottomTabOrder.filter((moduleId): moduleId is ModuleId =>
          moduleIds.includes(moduleId as ModuleId),
        )
      : [];

    const bottomModules = modulesInDock("bottom");
    const orderedBottomTabs = [
      ...parsedBottomOrder.filter((moduleId) =>
        bottomModules.includes(moduleId),
      ),
      ...bottomModules.filter(
        (moduleId) => !parsedBottomOrder.includes(moduleId),
      ),
    ];

    return {
      panels: {
        ...defaultState.panels,
        ...parsed.panels,
        // Center panel activeView is app-controlled, not user-persisted.
        // Always use the current default so stale localStorage never shows
        // an outdated view (e.g. "home" instead of "file-list").
        center: {
          ...(parsed.panels?.center ?? defaultState.panels.center),
          activeView: defaultState.panels.center.activeView,
        },
      },
      moduleDock: mergedModuleDock,
      activeByDock: mergedActiveByDock,
      bottomTabOrder: orderedBottomTabs,
    };
  } catch {
    return defaultState;
  }
}

const [state, setState] = createStore<PanelState>(readStoredState());

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export const panelStore = {
  state,
  openModule(moduleId: ModuleId) {
    const dock = state.moduleDock[moduleId];
    const panelId = modulePanelId(dock);
    setState("activeByDock", dock, moduleId);
    setState("panels", panelId, "visible", true);
    setState("panels", panelId, "collapsed", false);
    persist();
  },
  toggleModule(moduleId: ModuleId) {
    const dock = state.moduleDock[moduleId];
    const panelId = modulePanelId(dock);
    const isActiveInDock = state.activeByDock[dock] === moduleId;
    const panel = state.panels[panelId];

    if (isActiveInDock && panel.visible && !panel.collapsed) {
      setState("panels", panelId, "visible", false);
      persist();
      return;
    }

    setState("activeByDock", dock, moduleId);
    setState("panels", panelId, "visible", true);
    setState("panels", panelId, "collapsed", false);
    persist();
  },
  moveModule(moduleId: ModuleId, dock: ModuleDock) {
    const fromDock = state.moduleDock[moduleId];
    if (fromDock === dock) {
      return;
    }

    setState("moduleDock", moduleId, dock);

    const modulesForDock = (targetDock: ModuleDock) =>
      moduleIds.filter((id) => {
        if (id === moduleId) {
          return dock === targetDock;
        }

        return state.moduleDock[id] === targetDock;
      });

    const fromModules = modulesForDock(fromDock);
    const toModules = modulesForDock(dock);

    setState("activeByDock", fromDock, fromModules[0] ?? null);
    setState("activeByDock", dock, moduleId);

    setState("bottomTabOrder", (current) => {
      const withoutModule = current.filter((id) => id !== moduleId);
      if (dock !== "bottom") {
        return withoutModule;
      }

      return [...withoutModule, moduleId];
    });

    setState("bottomTabOrder", (current) =>
      current.filter((id) => toModules.includes(id)),
    );

    const panelId = modulePanelId(dock);
    setState("panels", panelId, "visible", true);
    setState("panels", panelId, "collapsed", false);
    persist();
  },
  setActiveDockModule(dock: ModuleDock, moduleId: ModuleId) {
    if (state.moduleDock[moduleId] !== dock) {
      return;
    }

    setState("activeByDock", dock, moduleId);
    const panelId = modulePanelId(dock);
    setState("panels", panelId, "visible", true);
    setState("panels", panelId, "collapsed", false);
    persist();
  },
  toggleVisible(panelId: PanelId) {
    setState("panels", panelId, "visible", (value) => !value);
    persist();
  },
  toggleCollapse(panelId: PanelId) {
    setState("panels", panelId, "collapsed", (value) => !value);
    persist();
  },
  setSize(panelId: PanelId, size: number, shouldPersist = true) {
    const clamped = Math.max(180, Math.min(size, 640));
    setState("panels", panelId, "size", clamped);
    if (shouldPersist) {
      persist();
    }
  },
  setDock(panelId: PanelId, dockSide: DockSide) {
    setState("panels", panelId, "dockSide", dockSide);
    persist();
  },
  setActiveView(panelId: PanelId, viewId: ViewId) {
    if (viewId !== "home" && viewId !== "file-list") {
      const dock = state.moduleDock[viewId as ModuleId];
      const dockPanelId = modulePanelId(dock);
      setState("activeByDock", dock, viewId as ModuleId);
      setState("panels", dockPanelId, "visible", true);
      setState("panels", dockPanelId, "collapsed", false);
      persist();
      return;
    }

    setState("panels", panelId, "activeView", viewId);
    persist();
  },
};
