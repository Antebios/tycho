import { For, JSX, Show, createSignal, onMount, onCleanup } from "solid-js";
import {
  AiOutlineArrowLeft,
  AiOutlineArrowRight,
  AiOutlineArrowDown,
} from "solid-icons/ai";
import { ActivityBar } from "./ActivityBar";
import { Header } from "./Header";
import { Panel } from "./Panel";
import { PanelResizeHandle } from "./PanelResizeHandle";
import { StatusBar } from "./StatusBar";
import { panelStore } from "../state/panelStore";
import { viewRegistry } from "./views";
import { directoryTabsStore } from "../state/directoryTabsStore";
import { explorerStore, fileListNavigation } from "../state/explorerStore";
import type {
  ModuleDock,
  ModuleId,
  PanelConfig,
  ViewId,
} from "../state/panelStore";

const moduleTitles: Record<ModuleId, string> = {
  "file-tree": "Explorer",
  search: "Search",
  git: "Git",
  details: "Details",
  tasks: "Tasks",
};

function renderView(viewId: ViewId): JSX.Element {
  const ViewComponent = viewRegistry[viewId];
  return ViewComponent ? <ViewComponent /> : null;
}

function renderEmptyDock(message: string): JSX.Element {
  return (
    <div class="panel-placeholder">
      <div class="panel-placeholder-text">{message}</div>
    </div>
  );
}

function panelIdFromHeaderToggle(panel: "left" | "right" | "bottom") {
  if (panel === "left") return "left-sidebar";
  if (panel === "right") return "right-sidebar";
  return "bottom";
}

export function WorkspaceShell(): JSX.Element {
  const [contextMenu, setContextMenu] = createSignal<{
    moduleId: ModuleId;
    x: number;
    y: number;
  } | null>(null);
  const [dragOverDock, setDragOverDock] = createSignal<ModuleDock | null>(null);

  // -------------------------------------------------------------------------
  // Global tab keyboard shortcuts — active regardless of which element has focus
  // -------------------------------------------------------------------------
  onMount(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;

      const key = e.key.toLowerCase();

      if (key === "w") {
        // Ctrl+W: Close active tab
        const tabId = directoryTabsStore.state.activeTabId;
        if (!tabId) return;
        e.preventDefault();
        directoryTabsStore.closeTab(tabId);
        const nextActive = directoryTabsStore.state.tabs.find(
          (t) => t.id === directoryTabsStore.state.activeTabId,
        );
        if (
          nextActive &&
          nextActive.path !== explorerStore.state.selectedPath
        ) {
          fileListNavigation.navigate(nextActive.path);
        }
        return;
      }

      if (key === "n" || key === "t") {
        // Ctrl+N / Ctrl+T: Open new tab (duplicate of current directory)
        const path =
          explorerStore.state.selectedPath ??
          directoryTabsStore.state.tabs.find(
            (t) => t.id === directoryTabsStore.state.activeTabId,
          )?.path;
        if (!path) return;
        e.preventDefault();
        const newTab = directoryTabsStore.openTab(path);
        directoryTabsStore.activateTab(newTab.id);
        fileListNavigation.navigate(path);
        return;
      }

      if (e.key === "Tab") {
        const tabs = directoryTabsStore.state.tabs;
        if (tabs.length <= 1) return;
        e.preventDefault();
        const currentIdx = tabs.findIndex(
          (t) => t.id === directoryTabsStore.state.activeTabId,
        );
        const nextIdx = e.shiftKey
          ? currentIdx <= 0
            ? tabs.length - 1
            : currentIdx - 1
          : currentIdx >= tabs.length - 1
            ? 0
            : currentIdx + 1;
        const nextTab = tabs[nextIdx];
        if (nextTab) {
          directoryTabsStore.activateTab(nextTab.id);
          fileListNavigation.navigate(nextTab.path);
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown, true);
    onCleanup(() =>
      window.removeEventListener("keydown", handleGlobalKeyDown, true),
    );
  });

  const left = () => panelStore.state.panels["left-sidebar"];
  const center = () => panelStore.state.panels.center;
  const right = () => panelStore.state.panels["right-sidebar"];
  const bottom = () => panelStore.state.panels.bottom;

  const modulesInDock = (dock: ModuleDock): ModuleId[] => {
    const entries = Object.entries(panelStore.state.moduleDock) as Array<
      [ModuleId, ModuleDock]
    >;
    return entries
      .filter(([, assignedDock]) => assignedDock === dock)
      .map(([moduleId]) => moduleId);
  };

  const activeModuleForDock = (dock: ModuleDock): ModuleId | undefined => {
    const active = panelStore.state.activeByDock[dock];
    if (active && panelStore.state.moduleDock[active] === dock) {
      return active;
    }

    return modulesInDock(dock)[0];
  };

  const panelForDock = (
    panel: PanelConfig,
    dock: ModuleDock,
    emptyTitle: string,
  ): PanelConfig => {
    const activeModule = activeModuleForDock(dock);
    return {
      ...panel,
      title: activeModule ? moduleTitles[activeModule] : emptyTitle,
      activeView: (activeModule ?? "home") as ViewId,
      dockSide: dock,
    };
  };

  const leftPanel = () => panelForDock(left(), "left", "Primary");
  const rightPanel = () => panelForDock(right(), "right", "Secondary");
  const bottomPanel = () => panelForDock(bottom(), "bottom", "Bottom");

  const moveActiveModule = (fromDock: ModuleDock, toDock: ModuleDock) => {
    const activeModule = activeModuleForDock(fromDock);
    if (!activeModule) {
      return;
    }

    panelStore.moveModule(activeModule, toDock);
  };

  const handleBottomTabContextMenu = (
    event: MouseEvent,
    moduleId: ModuleId,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      moduleId,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const moveModuleTo = (dock: ModuleDock) => {
    const menu = contextMenu();
    if (menu) {
      panelStore.moveModule(menu.moduleId, dock);
      setContextMenu(null);
    }
  };

  const closeContextMenu = () => setContextMenu(null);

  const handleDragOver = (event: DragEvent, dock: ModuleDock) => {
    event.preventDefault();
    event.dataTransfer!.dropEffect = "move";
    setDragOverDock(dock);
  };

  const handleDragLeave = () => {
    setDragOverDock(null);
  };

  const handleDrop = (event: DragEvent, dock: ModuleDock) => {
    event.preventDefault();
    const moduleId = event.dataTransfer?.getData("moduleId");
    if (moduleId && panelStore.state.moduleDock[moduleId as ModuleId]) {
      panelStore.moveModule(moduleId as ModuleId, dock);
    }
    setDragOverDock(null);
  };

  const bottomModules = () =>
    panelStore.state.bottomTabOrder.filter(
      (moduleId) => panelStore.state.moduleDock[moduleId] === "bottom",
    );

  const activeLeft = () => activeModuleForDock("left");
  const activeRight = () => activeModuleForDock("right");
  const activeBottom = () => activeModuleForDock("bottom");

  const style = () => ({
    "--left-width": `${left().visible && !left().collapsed ? left().size : 0}px`,
    "--right-width": `${right().visible && !right().collapsed ? right().size : 0}px`,
    "--bottom-height": `${bottom().visible && !bottom().collapsed ? bottom().size : 0}px`,
  });

  return (
    <main class="workspace-shell" style={style()}>
      <Header
        onPanelToggle={(panel) =>
          panelStore.toggleCollapse(panelIdFromHeaderToggle(panel))
        }
      />

      <ActivityBar />

      <Show when={left().visible}>
        <div
          class="grid-left drop-zone"
          classList={{ "is-drag-over": dragOverDock() === "left" }}
          onDragOver={(e) => handleDragOver(e, "left")}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, "left")}
        >
          <Panel
            panel={leftPanel()}
            moduleId={activeLeft()}
            onHeaderContextMenu={
              activeLeft() ? handleBottomTabContextMenu : undefined
            }
            onToggleCollapse={() => panelStore.toggleCollapse("left-sidebar")}
            onDockChange={(dockSide) => moveActiveModule("left", dockSide)}
          >
            {activeLeft()
              ? renderView(activeLeft() as ModuleId)
              : renderEmptyDock("No modules docked to Primary.")}
          </Panel>
          <Show when={!left().collapsed}>
            <PanelResizeHandle
              axis="x"
              onResize={(delta) =>
                panelStore.setSize("left-sidebar", left().size + delta, false)
              }
              onResizeEnd={() =>
                panelStore.setSize("left-sidebar", left().size)
              }
            />
          </Show>
        </div>
      </Show>

      <div class="grid-center">
        <Panel
          panel={center()}
          onToggleCollapse={() => panelStore.toggleCollapse("center")}
        >
          {renderView(center().activeView)}
        </Panel>
      </div>

      <Show when={right().visible}>
        <div
          class="grid-right drop-zone"
          classList={{ "is-drag-over": dragOverDock() === "right" }}
          onDragOver={(e) => handleDragOver(e, "right")}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, "right")}
        >
          <Show when={!right().collapsed}>
            <PanelResizeHandle
              axis="x"
              onResize={(delta) =>
                panelStore.setSize("right-sidebar", right().size - delta, false)
              }
              onResizeEnd={() =>
                panelStore.setSize("right-sidebar", right().size)
              }
            />
          </Show>
          <Panel
            panel={rightPanel()}
            moduleId={activeRight()}
            onHeaderContextMenu={
              activeRight() ? handleBottomTabContextMenu : undefined
            }
            onToggleCollapse={() => panelStore.toggleCollapse("right-sidebar")}
            onDockChange={(dockSide) => moveActiveModule("right", dockSide)}
          >
            {activeRight()
              ? renderView(activeRight() as ModuleId)
              : renderEmptyDock("No modules docked to Secondary.")}
          </Panel>
        </div>
      </Show>

      <Show when={bottom().visible}>
        <div
          class="grid-bottom drop-zone"
          classList={{ "is-drag-over": dragOverDock() === "bottom" }}
          onDragOver={(e) => handleDragOver(e, "bottom")}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, "bottom")}
        >
          <Show when={!bottom().collapsed}>
            <PanelResizeHandle
              axis="y"
              onResize={(delta) =>
                panelStore.setSize("bottom", bottom().size - delta, false)
              }
              onResizeEnd={() => panelStore.setSize("bottom", bottom().size)}
            />
          </Show>
          <Panel
            panel={bottomPanel()}
            moduleId={activeBottom()}
            onHeaderContextMenu={
              activeBottom() ? handleBottomTabContextMenu : undefined
            }
            onToggleCollapse={() => panelStore.toggleCollapse("bottom")}
            onDockChange={(dockSide) => moveActiveModule("bottom", dockSide)}
            headerContent={
              <div
                class="bottom-tabs in-header"
                role="tablist"
                aria-label="Bottom modules"
              >
                <For each={bottomModules()}>
                  {(moduleId) => (
                    <button
                      class={`bottom-tab ${activeBottom() === moduleId ? "is-active" : ""}`}
                      role="tab"
                      aria-selected={activeBottom() === moduleId}
                      onClick={() =>
                        panelStore.setActiveDockModule("bottom", moduleId)
                      }
                      onContextMenu={(e) =>
                        handleBottomTabContextMenu(e, moduleId)
                      }
                    >
                      {moduleTitles[moduleId]}
                    </button>
                  )}
                </For>
              </div>
            }
          >
            {activeBottom()
              ? renderView(activeBottom() as ModuleId)
              : renderEmptyDock("No modules docked to Bottom.")}
          </Panel>
        </div>
      </Show>

      <div class="grid-status">
        <StatusBar />
      </div>

      <Show when={contextMenu()}>
        {(menu) => (
          <>
            <div
              class="context-menu-overlay"
              onClick={closeContextMenu}
              onContextMenu={(e) => e.preventDefault()}
            />
            <div
              class="context-menu"
              style={{
                left: `${menu().x}px`,
                top: `${menu().y}px`,
              }}
            >
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("left")}
              >
                <span class="context-menu-icon">
                  <AiOutlineArrowLeft size={16} />
                </span>
                Move to Primary (Left)
              </button>
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("right")}
              >
                <span class="context-menu-icon">
                  <AiOutlineArrowRight size={16} />
                </span>
                Move to Secondary (Right)
              </button>
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("bottom")}
              >
                <span class="context-menu-icon">
                  <AiOutlineArrowDown size={16} />
                </span>
                Move to Bottom
              </button>
            </div>
          </>
        )}
      </Show>
    </main>
  );
}
