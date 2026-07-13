import { createStore } from "solid-js/store";
import {
  clampPanelSize,
  computeMoveModule,
  computeOpenModule,
  computeSetActiveDockModule,
  computeToggleModule,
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
    setState(computeOpenModule(state, moduleId));
    persist();
  },
  toggleModule(moduleId: ModuleId) {
    setState(computeToggleModule(state, moduleId));
    persist();
  },
  moveModule(moduleId: ModuleId, dock: ModuleDock) {
    const next = computeMoveModule(state, moduleId, dock);
    if (next === state) {
      return;
    }
    setState(next);
    persist();
  },
  setActiveDockModule(dock: ModuleDock, moduleId: ModuleId) {
    const next = computeSetActiveDockModule(state, dock, moduleId);
    if (next === state) {
      return;
    }
    setState(next);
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
