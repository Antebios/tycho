import { createStore } from "solid-js/store";

export type DockSide = "left" | "center" | "right" | "bottom";

export type PanelId = "left-sidebar" | "center" | "right-sidebar" | "bottom";

export type ViewId = "file-tree" | "search" | "git" | "details" | "home" | "tasks";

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
}

const STORAGE_KEY = "tycho:panel-state";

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
      activeView: "home",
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
};

function readStoredState(): PanelState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return defaultState;
  }

  try {
    const parsed = JSON.parse(raw) as PanelState;
    if (!parsed?.panels?.center) {
      return defaultState;
    }

    return {
      panels: {
        ...defaultState.panels,
        ...parsed.panels,
      },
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
    setState("panels", panelId, "activeView", viewId);
    persist();
  },
};
