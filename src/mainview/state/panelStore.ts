import { createStore } from "solid-js/store";
import {
  clampPanelSize,
  computeMoveModule,
  createDefaultPanelState,
  mergeStoredPanelState,
  modulePanelId,
  type DockSide,
  type ModuleDock,
  type ModuleId,
  type PanelConfig,
  type PanelId,
  type PanelState,
  type ViewId,
} from "./panelStoreHelpers";

export type { DockSide, ModuleDock, ModuleId, PanelConfig, PanelId, ViewId };

const STORAGE_KEY = "tycho:panel-state";

function readStoredState(): PanelState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createDefaultPanelState();
  }

  try {
    return mergeStoredPanelState(JSON.parse(raw));
  } catch {
    return createDefaultPanelState();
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
    } else {
      setState("activeByDock", dock, moduleId);
      setState("panels", panelId, "visible", true);
      setState("panels", panelId, "collapsed", false);
    }
    persist();
  },
  closeModule(moduleId: ModuleId) {
    const dock = state.moduleDock[moduleId];
    const panelId = modulePanelId(dock);
    const panel = state.panels[panelId];
    if (
      state.activeByDock[dock] !== moduleId ||
      !panel.visible ||
      panel.collapsed
    ) {
      return;
    }
    setState("panels", panelId, "visible", false);
    persist();
  },
  moveModule(moduleId: ModuleId, dock: ModuleDock) {
    const next = computeMoveModule(state, moduleId, dock);
    if (next === state) {
      return;
    }
    // Apply via fine-grained path setters (rather than a single
    // whole-object setState call) so that Solid's store preserves
    // referential stability for unrelated panels/docks — a single
    // `setState(next)` call with a freshly-spread top-level object was
    // observed to cause components subscribed to *unrelated* parts of the
    // store (e.g. `panels.center`) to spuriously re-run/remount whenever
    // any other dock's module changed.
    setState("moduleDock", next.moduleDock);
    setState("activeByDock", next.activeByDock);
    setState("bottomTabOrder", next.bottomTabOrder);
    setState("panels", next.panels);
    persist();
  },
  setActiveDockModule(dock: ModuleDock, moduleId: ModuleId) {
    if (state.moduleDock[moduleId] !== dock) {
      return;
    }
    const panelId = modulePanelId(dock);
    setState("activeByDock", dock, moduleId);
    setState("panels", panelId, "visible", true);
    setState("panels", panelId, "collapsed", false);
    persist();
  },
  toggleVisible(panelId: PanelId) {
    setState("panels", panelId, "visible", (value) => !value);
    persist();
  },
  toggleCollapse(panelId: PanelId) {
    const panel = state.panels[panelId];
    // A dock hidden through the Activity Bar is also "closed", so reopen it fully.
    if (!panel.visible || panel.collapsed) {
      setState("panels", panelId, "visible", true);
      setState("panels", panelId, "collapsed", false);
    } else {
      setState("panels", panelId, "collapsed", true);
    }
    persist();
  },
  setSize(panelId: PanelId, size: number, shouldPersist = true) {
    setState("panels", panelId, "size", clampPanelSize(size));
    if (shouldPersist) {
      persist();
    }
  },
  setDock(panelId: PanelId, dockSide: DockSide) {
    setState("panels", panelId, "dockSide", dockSide);
    persist();
  },
  setActiveView(panelId: PanelId, viewId: ViewId) {
    if (viewId !== "file-list") {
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
