import { batch, createSignal } from "solid-js";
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
  type Sidebar,
  type ViewId,
} from "./panelStoreHelpers";

export type { DockSide, ModuleDock, ModuleId, PanelConfig, PanelId, ViewId };

const STORAGE_KEY = "tycho:panel-state";
let hasLibraryDock = false;

function readStoredState(): PanelState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createDefaultPanelState();
  }

  try {
    const parsed = JSON.parse(raw);
    hasLibraryDock = !!parsed?.moduleDock?.library;
    return mergeStoredPanelState(parsed);
  } catch {
    return createDefaultPanelState();
  }
}

const [state, setState] = createStore<PanelState>(readStoredState());

const [tucked, setTucked] = createStore({ left: false, right: false });
const [revealedSide, setRevealedSide] = createSignal<Sidebar>();

function prefer(dock: DockSide) {
  if (dock === "left" || dock === "right") {
    setState("preferredSide", dock);
    setRevealedSide(dock);
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export const panelStore = {
  state,
  revealedSide,
  clearReveal: () => setRevealedSide(undefined),
  setTucked,
  restoreLegacyLibrary(enabled: boolean) {
    if (hasLibraryDock) return;
    hasLibraryDock = true;
    const right = state.panels["right-sidebar"];
    if (enabled && (!right.visible || right.collapsed)) {
      panelStore.openModule("library");
    } else if (enabled) {
      prefer("right");
      persist();
    }
  },
  isTucked(moduleId: ModuleId) {
    const dock = state.moduleDock[moduleId];
    return dock !== "bottom" && tucked[dock] && state.activeByDock[dock] === moduleId;
  },
  isModuleOpen(moduleId: ModuleId): boolean {
    const dock = state.moduleDock[moduleId];
    return state.activeByDock[dock] === moduleId && panelStore.isDockOpen(modulePanelId(dock));
  },
  isDockOpen(panelId: PanelId) {
    const panel = state.panels[panelId];
    const dock = panel.dockSide;
    if (dock === "left" || dock === "right") {
      if (tucked[dock]) return false;
    }
    return panel.visible && !panel.collapsed;
  },
  activeModule(dock: ModuleDock) {
    return state.activeByDock[dock];
  },
  openModule(moduleId: ModuleId) {
    const dock = state.moduleDock[moduleId];
    const panelId = modulePanelId(dock);
    batch(() => {
      prefer(dock);
      setState("activeByDock", dock, moduleId);
      setState("panels", panelId, { visible: true, collapsed: false });
    });
    persist();
  },
  toggleModule(moduleId: ModuleId) {
    if (panelStore.isModuleOpen(moduleId)) panelStore.closeModule(moduleId);
    else panelStore.openModule(moduleId);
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
    batch(() => {
      prefer(dock);
      setState("moduleDock", next.moduleDock);
      setState("activeByDock", next.activeByDock);
      setState("bottomTabOrder", next.bottomTabOrder);
      setState("panels", next.panels);
    });
    persist();
  },
  setActiveDockModule(dock: ModuleDock, moduleId: ModuleId) {
    if (state.moduleDock[moduleId] !== dock) {
      return;
    }
    panelStore.openModule(moduleId);
  },
  toggleVisible(panelId: PanelId) {
    setState("panels", panelId, "visible", (value) => !value);
    persist();
  },
  collapseSide(dock: Sidebar) {
    const panelId = modulePanelId(dock);
    const panel = state.panels[panelId];
    if (panel.visible && !panel.collapsed) {
      setState("panels", panelId, "collapsed", true);
      persist();
    }
  },
  toggleCollapse(panelId: PanelId) {
    const panel = state.panels[panelId];
    const dock = panel.dockSide;
    // A dock hidden through the Activity Bar is also "closed", so reopen it fully.
    if (!panelStore.isDockOpen(panelId)) {
      prefer(dock);
      setState("panels", panelId, { visible: true, collapsed: false });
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
      panelStore.openModule(viewId);
      return;
    }

    setState("panels", panelId, "activeView", viewId);
    persist();
  },
};
