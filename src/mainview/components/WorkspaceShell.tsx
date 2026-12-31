import { installFolderSizeAutomation } from "../state/folderSizeAutomation";
import {
  ErrorBoundary,
  JSX,
  Show,
  createEffect,
  createMemo,
  createSignal,
  lazy,
  on,
  onMount,
  onCleanup,
} from "solid-js";
import { ActivityBar } from "./ActivityBar";
import { Header } from "./Header";
import { MainToolbar } from "./MainToolbar";
import { WorkspaceDisplayToolbar } from "./WorkspaceDisplayToolbar";
import { ProductIcon } from "./ProductIcon";
import { CommandPalette } from "./CommandPalette";
import { QuickPick } from "./QuickPick";
import { KeyboardShortcutsDialog } from "./KeyboardShortcutsDialog";
import { AboutDialog } from "./AboutDialog";
import { UserManualDialog } from "./UserManualDialog";
import { Panel } from "./Panel";
import { PanelResizeHandle } from "./PanelResizeHandle";
import { SettingsDialog } from "./SettingsDialog";
import { ToolbarEditorHost } from "./MainToolbarButtonDialog";
import { editor as toolbarEditor } from "../state/toolbarEditorState";
import { TabActionsMenu, TabGroupDialog } from "./TabGroupUi";
import { SelectByPatternDialog } from "./SelectByPatternDialog";
import { SelectionReviewDialog } from "./SelectionReviewDialog";
import { fileComparisonStore, comparisonLevel, fullComparison } from "../state/fileComparisonStore";
import { compareCraftWorkspace as desktop } from "../state/compareCraftWorkspace";
import { resetComparisonContext } from "../state/comparisonCommands";
import { TransferToDialog } from "./TransferToDialog";
import { ExecutableApprovalDialog } from "./ExecutableApprovalDialog";
import { ManageProfilesView } from "./ManageProfilesView";
import { StatusBar } from "./StatusBar";
import { ToastContainer } from "./ToastContainer";
import { DockTabStrip } from "./DockTabStrip";
import { panelStore } from "../state/panelStore";
import { paneCommandHandlers } from "../state/paneCommandHandlers";
import { paneStore } from "../state/paneStore";
import { settingsStore } from "../state/settingsStore";
import { dragState } from "../state/dragState";
import { viewRegistry } from "./views";
import { registerDefaultCommands } from "../state/registerDefaultCommands";
import { keybindingService } from "../state/keybindingService";
import { functionKeyBarVisible } from "../utils/keybindings/keyboardSettings";
import { FunctionKeyBar } from "./FunctionKeyBar";
import { appearanceStore } from "../state/appearanceStore";
import { extensionStore } from "../state/extensionStore";
import { iconThemeStore } from "../state/iconThemeStore";
import { personalLuaStore } from "../state/personalLuaStore";
import { packagedLuaStore } from "../state/packagedLuaStore";
import { toastStore } from "../state/toastStore";
import { windowPlatformStore } from "../state/windowPlatformStore";
import { workspaceStore } from "../state/workspaceStore";
import { consumeReservedHotkeyMigrationWarning } from "../utils/explorerFavoritesHelpers";
import { scheduleStartupSplashCompletion } from "../utils/startupSplash";
import { isTauriRuntime } from "../utils/tauri";
import { detectDeveloperTools } from "../utils/developerTools";
import { fitWorkspaceDocks } from "../state/panelStoreHelpers";
import type {
  ModuleDock,
  ModuleId,
  PanelConfig,
  ViewId,
} from "../state/panelStore";
import type { PersonalLuaNotificationEvent } from "../../types/tauri.types";

const CompareCraftHost = lazy(() => import("./CompareCraftHost"));
const ComparisonDesktop = lazy(() => import("./ComparisonDesktop"));

const ACTIVITY_BAR_WIDTH = 48;

const moduleTitles: Record<ModuleId, string> = {
  "file-tree": "Explorer",
  search: "Search",
  git: "Git",
  details: "Details",
  preview: "Preview",
  tasks: "Terminal",
  history: "Activity History",
  help: "Help",
  library: "Library",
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

function WorkspaceTabs() {
  let files!: HTMLButtonElement;
  let compare!: HTMLButtonElement;
  function switchTab(event: KeyboardEvent) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const selectDesktop = event.key === "End" || (event.key !== "Home" && !desktop.visible());
    if (selectDesktop) desktop.show();
    else desktop.hide();
    (selectDesktop ? compare : files).focus();
  }
  return (
    <div class="central-tabs">
      <div role="tablist" aria-label="Central workspace" class="flex h-full" onKeyDown={switchTab}>
        <button type="button" role="tab" ref={files} class="bottom-tab" classList={{ "is-active": !desktop.visible() }}
          id="workspace-files-tab" aria-controls="workspace-files" aria-selected={!desktop.visible()}
          tabIndex={desktop.visible() ? -1 : 0} onClick={desktop.hide}>
          <ProductIcon icon="files" />Files
        </button>
        <button type="button" role="tab" ref={compare} class="bottom-tab workspace-compare-tab"
          classList={{ "is-active": desktop.visible() }} id="workspace-compare-tab"
          aria-controls="workspace-compare" aria-selected={desktop.visible()}
          tabIndex={desktop.visible() ? 0 : -1} onClick={() => desktop.show()}>
          <ProductIcon icon="git-compare" />CompareCraft
          <Show when={desktop.dirty()}><span class="workspace-dirty" aria-label="Unsaved changes" title="Unsaved changes" /></Show>
        </button>
      </div>
      <button type="button" class="workspace-tab-close" aria-label="Close CompareCraft workspace"
        title="Close CompareCraft and its temporary sessions" disabled={desktop.saving()} onClick={() => void desktop.close()}>
        <ProductIcon icon="close" />
      </button>
      <Show when={desktop.visible()}>
        <button type="button" class="settings-dialog-secondary-button ml-auto" disabled={fileComparisonStore.busy()}
          onClick={fileComparisonStore.simplified}>Simplified viewer</button>
      </Show>
    </div>
  );
}

export function WorkspaceShell(): JSX.Element {
  const hasWorkspaceTabs = () => fullComparison() && desktop.started();
  createEffect(on(desktop.started, started => {
    if (started) return;
    fileComparisonStore.releaseDesktopPreviews();
    if (document.activeElement === document.body) {
      paneCommandHandlers.handlers()?.focusPane(paneStore.state.focusedPane);
    }
  }, { defer: true }));
  createEffect(on(workspaceStore.getActiveProfileName, resetComparisonContext, { defer: true }));
  createEffect(on(() => comparisonLevel(settingsStore.state.comparison.level), (level, previous) => {
    if (previous !== level) {
      desktop.reset();
      fileComparisonStore.close(false);
    }
  }, { defer: true }));
  onCleanup(resetComparisonContext);
  panelStore.restoreLegacyLibrary(workspaceStore.state.libraryPanel.enabled);
  const [contextMenu, setContextMenu] = createSignal<{
    moduleId: ModuleId;
    x: number;
    y: number;
  } | null>(null);
  const [dragOverDock, setDragOverDock] = createSignal<ModuleDock | null>(null);

  onMount(() => {
    windowPlatformStore.initialize();
    const migrationNoticeKey = "tycho:migration:reserved-secondary-sidebar-hotkey";
    if (
      consumeReservedHotkeyMigrationWarning() &&
      localStorage.getItem(migrationNoticeKey) !== "shown"
    ) {
      toastStore.show({
        message:
          "Ctrl+Alt+B is now reserved for the Secondary Side Bar. A conflicting Favorites shortcut was cleared.",
        variant: "warning",
        durationMs: 8000,
      });
      localStorage.setItem(migrationNoticeKey, "shown");
    }

    let healthTimer: number | undefined;
    let unlistenPersonalLuaNotifications: (() => void) | undefined;
    let disposed = false;
    if (isTauriRuntime()) {
      void import("@tauri-apps/api/event")
        .then(({ listen }) =>
          listen<PersonalLuaNotificationEvent>(
            "personal-lua-notification",
            (event) => {
              toastStore.show({
                message: event.payload.message,
                variant: event.payload.level,
              });
            },
          ),
        )
        .then((unlisten) => {
          if (disposed) unlisten();
          else unlistenPersonalLuaNotifications = unlisten;
        })
        .catch(() => undefined);
    }
    onCleanup(() => {
      disposed = true;
      unlistenPersonalLuaNotifications?.();
      if (healthTimer !== undefined) window.clearInterval(healthTimer);
    });
    void Promise.all([
      personalLuaStore.initialize(),
      packagedLuaStore.initialize(),
    ]).then(() => {
      healthTimer = window.setInterval(() => {
        void personalLuaStore.refreshHealth();
        void packagedLuaStore.refreshHealth();
      }, 2_000);
    });
  });

  // -------------------------------------------------------------------------
  // Sync active density preset onto <html data-density> so CSS custom
  // property overrides in App.css take effect app-wide (explorer tree,
  // panels, file list all consume the same --dpu-row-height/font tokens).
  // -------------------------------------------------------------------------
  createEffect(() => {
    document.documentElement.dataset.density = settingsStore.state.density;
    // Track all persisted appearance fields so profile switches and Settings
    // edits are reflected without component-specific styling logic.
    void settingsStore.state.appearance.source;
    void settingsStore.state.appearance.themeId;
    void settingsStore.state.appearance.uiFontFamily;
    void settingsStore.state.appearance.monospaceFontFamily;
    void settingsStore.state.appearance.radiusPreset;
    appearanceStore.applyCurrent();
  });

  createEffect(() => {
    const source = settingsStore.state.appearance.source;
    void appearanceStore.syncSource(source);
  });

  // -------------------------------------------------------------------------
  // Bridge persisted icon theme selections onto the runtime icon theme store.
  // `initializeIconThemes()` applies the persisted ids once at startup; this
  // effect handles later changes (Settings edits and profile switches, which
  // replace the whole snapshot). The equality guard avoids re-triggering the
  // async theme load when the runtime store already matches — otherwise the
  // effect would fire on the store's own state churn during a swap.
  // -------------------------------------------------------------------------
  createEffect(() => {
    const fileIconThemeId = settingsStore.state.iconTheme.fileIconThemeId;
    if (fileIconThemeId !== iconThemeStore.state.fileThemeId) {
      void iconThemeStore.setFileIconTheme(fileIconThemeId);
    }
  });

  createEffect(() => {
    const productIconThemeId = settingsStore.state.iconTheme.productIconThemeId;
    if (productIconThemeId !== iconThemeStore.state.productThemeId) {
      void iconThemeStore.setProductIconTheme(productIconThemeId);
    }
  });

  onMount(() => {
    void appearanceStore.initialize().then(() => extensionStore.initialize());
    onCleanup(() => void appearanceStore.dispose());
  });

  onMount(() => {
    onCleanup(scheduleStartupSplashCompletion(iconThemeStore.whenReady()));
    window.addEventListener("pagehide", workspaceStore.flushFilter);
    window.addEventListener("blur", workspaceStore.flushFilter);
    onCleanup(() => {
      window.removeEventListener("pagehide", workspaceStore.flushFilter);
      window.removeEventListener("blur", workspaceStore.flushFilter);
      workspaceStore.flushFilter();
    });
  });

  // -------------------------------------------------------------------------
  // MVP2 Phase 2: menu bar / command palette / main toolbar all read from a
  // single shared command registry — register the default command set once.
  // -------------------------------------------------------------------------
  onMount(() => {
    registerDefaultCommands();
    onCleanup(installFolderSizeAutomation());
  });

  // VS Code approvals are per profile, so detection re-runs on profile switches.
  createEffect(
    on(
      () => workspaceStore.getActiveProfileName(),
      () => void detectDeveloperTools(),
    ),
  );

  // Keyboard shortcuts (ADR-030): one service dispatches every binding by
  // context, including the Directory Hotlist and type-ahead.
  onMount(() => onCleanup(keybindingService.install()));

  // Tauri destroys the window after each unprevented close handler. Review
  // both drafts in one handler, including a hidden CompareCraft workspace.
  onMount(() => {
    const bridge = window as Window & { __TAURI_INTERNALS__?: { metadata?: unknown } };
    if (!isTauriRuntime() || !bridge.__TAURI_INTERNALS__?.metadata) return;
    let disposed = false;
    let reviewing = false;
    let unlisten: (() => void) | undefined;
    void import("@tauri-apps/api/window").then(async ({getCurrentWindow}) => {
      if (disposed) return;
      unlisten = await getCurrentWindow().onCloseRequested(async event => {
        if (reviewing) return event.preventDefault();
        reviewing = true;
        try {
          if (!await toolbarEditor.requestExit() || !await desktop.canLeave()) event.preventDefault();
        } finally {
          reviewing = false;
        }
      });
      if (disposed) unlisten();
    }).catch(error => toastStore.show({message:`Cannot protect unsaved changes on quit: ${String(error)}`, variant:"error"}));
    onCleanup(() => { disposed = true; unlisten?.(); });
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
    const active = panelStore.activeModule(dock);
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
      activeView: (activeModule ?? "file-list") as ViewId,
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
    // Safety net: ensure the shared drag flag clears even if a dragend
    // event doesn't fire on the source element (can happen across some
    // Tauri webview / browser combinations).
    dragState.end();
  };

  const handlePanelHeaderDragStart = (event: DragEvent, moduleId: ModuleId) => {
    dragState.start(moduleId, event);
  };

  const handlePanelHeaderDragEnd = () => {
    dragState.end();
  };

  const bottomModules = () =>
    panelStore.state.bottomTabOrder.filter(
      (moduleId) => panelStore.state.moduleDock[moduleId] === "bottom",
    );

  // Right dock doesn't need a persisted custom order (no drag-to-reorder
  // requirement yet) — MODULE_IDS declaration order is stable enough for a
  // predictable, discoverable side-panel tab strip (Explorer/Search/Git/
  // Details/Preview), mirroring the bottom-tabs pattern above.
  const rightModules = () => modulesInDock("right");

  const dockTabLabels = () => settingsStore.state.dockTabLabels;

  const activeLeft = createMemo(() => activeModuleForDock("left"));
  const activeRight = createMemo(() => activeModuleForDock("right"));
  const activeBottom = createMemo(() => activeModuleForDock("bottom"));

  // A dock region is "closed" (zero-width) when hidden or collapsed. While a
  // module drag is in progress we reveal a slim drop target for closed
  // regions so users can redock into a currently hidden/collapsed sidebar
  // or panel, not just ones that are already open.
  const leftDockClosed = () => !left().visible || left().collapsed;
  const rightDockClosed = () => !right().visible || right().collapsed;
  const bottomClosed = () => !bottom().visible || bottom().collapsed;

  const [viewportWidth, setViewportWidth] = createSignal(window.innerWidth);
  onMount(() => {
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    onCleanup(() => window.removeEventListener("resize", handleResize));
  });
  const sidebarFit = () => settingsStore.state.panelVisibility.sidebarFit;
  createEffect(on(
    [viewportWidth, sidebarFit, () => paneStore.state.orientation, () => paneStore.state.splitRatio],
    panelStore.clearReveal,
    { defer: true },
  ));
  const fittedSideDocks = createMemo(() => {
    // Folder priority can tuck both sides. An explicit request wins until the next layout change.
    const revealed = panelStore.revealedSide();
    const showRequested = revealed === "left" ? !leftDockClosed() : revealed === "right" && !rightDockClosed();
    return fitWorkspaceDocks(
      viewportWidth() - ACTIVITY_BAR_WIDTH,
      leftDockClosed() ? 0 : left().size,
      rightDockClosed() ? 0 : right().size,
      {
        ratio: paneStore.state.orientation === "vertical" ? paneStore.state.splitRatio : null,
        divider: settingsStore.state.paneActionBarConfig.enabled ? 34 : 6,
        preferred: panelStore.state.preferredSide,
        mode: sidebarFit() === "folders" && showRequested ? "last" : sidebarFit(),
      },
    );
  });
  const leftClosed = () => !fittedSideDocks().left;
  const rightClosed = () => !fittedSideDocks().right;
  createEffect(() => {
    panelStore.setTucked({
      left: !leftDockClosed() && leftClosed(),
      right: !rightDockClosed() && rightClosed(),
    });
  });

  const closedDockSize = (isClosed: boolean, openSize: number) =>
    isClosed ? (dragState.isActive() ? 10 : 0) : openSize;

  const functionKeyBarShown = () =>
    functionKeyBarVisible(settingsStore.state.functionKeyBar, settingsStore.state.keymap);

  const style = () => ({
    "--left-width": `${closedDockSize(leftClosed(), fittedSideDocks().left)}px`,
    "--right-width": `${closedDockSize(rightClosed(), fittedSideDocks().right)}px`,
    "--bottom-height": `${closedDockSize(bottomClosed(), bottom().size)}px`,
    "--main-toolbar-height":
      settingsStore.state.mainToolbarConfig.enabled &&
      settingsStore.state.mainToolbarPlacement === "separate"
      ? "32px"
      : "0px",
    "--fkey-bar-height": functionKeyBarShown() ? "24px" : "0px",
  });

  return (
    <main class="workspace-shell" style={style()} data-keymap={settingsStore.state.keymap}>
      <Header
        compactToolbar={
          settingsStore.state.mainToolbarPlacement === "titlebar" &&
          settingsStore.state.mainToolbarConfig.enabled ? (
            <MainToolbar compact />
          ) : undefined
        }
      />
      <Show
        when={
          settingsStore.state.mainToolbarPlacement === "separate" &&
          settingsStore.state.mainToolbarConfig.enabled
        }
      >
        <MainToolbar />
      </Show>

      <ActivityBar />

      <div
        class="grid-left drop-zone"
        classList={{
          "is-drag-over": dragOverDock() === "left",
          "is-closed": leftClosed(),
        }}
        onDragOver={(e) => handleDragOver(e, "left")}
        onDragLeave={handleDragLeave}
        onDrop={(e) => handleDrop(e, "left")}
      >
        <Show when={!leftClosed()}>
          <Panel
            panel={leftPanel()}
            moduleId={activeLeft()}
            onHeaderContextMenu={
              activeLeft() ? handleBottomTabContextMenu : undefined
            }
            onHeaderDragStart={handlePanelHeaderDragStart}
            onHeaderDragEnd={handlePanelHeaderDragEnd}
            onToggleCollapse={() => panelStore.collapseSide("left")}
            onDockChange={(dockSide) => moveActiveModule("left", dockSide)}
          >
            {activeLeft()
              ? renderView(activeLeft() as ModuleId)
              : renderEmptyDock("No modules docked to Primary.")}
          </Panel>
          <PanelResizeHandle
            axis="x"
            onResize={(delta) =>
              panelStore.setSize("left-sidebar", left().size + delta, false)
            }
            onResizeEnd={() => panelStore.setSize("left-sidebar", left().size)}
          />
        </Show>
        <Show when={leftClosed() && dragState.isActive()}>
          <div class="dock-drop-hint" aria-hidden="true">
            <ProductIcon icon="arrow-left" />
          </div>
        </Show>
      </div>

      <div class="grid-center">
        <Show when={hasWorkspaceTabs()}><WorkspaceTabs /></Show>
        <div class="central-surfaces">
          <div id="workspace-files" class="central-surface" role={hasWorkspaceTabs() ? "tabpanel" : undefined}
            aria-labelledby={hasWorkspaceTabs() ? "workspace-files-tab" : undefined} inert={desktop.visible()}>
            <Panel
              panel={center()}
              hideHeader={!settingsStore.state.workspaceToolbarConfig.enabled}
              headerContent={<WorkspaceDisplayToolbar />}
            >
              {renderView(center().activeView)}
            </Panel>
          </div>
          <Show when={hasWorkspaceTabs()}>
            <div id="workspace-compare" class="central-surface flex-col" role="tabpanel"
              aria-labelledby="workspace-compare-tab" inert={!desktop.visible()}>
              <ErrorBoundary fallback={<p role="alert">Desktop tools failed to load. Close CompareCraft and retry.</p>}>
                <ComparisonDesktop />
              </ErrorBoundary>
            </div>
          </Show>
        </div>
      </div>

      <div
        class="grid-right drop-zone"
        classList={{
          "is-drag-over": dragOverDock() === "right",
          "is-closed": rightClosed(),
        }}
        onDragOver={(e) => handleDragOver(e, "right")}
        onDragLeave={handleDragLeave}
        onDrop={(e) => handleDrop(e, "right")}
      >
        <Show when={!rightClosed()}>
          <PanelResizeHandle
            axis="x"
            onResize={(delta) =>
              panelStore.setSize("right-sidebar", right().size - delta, false)
            }
            onResizeEnd={() =>
              panelStore.setSize("right-sidebar", right().size)
            }
          />
          <Panel
            panel={rightPanel()}
            moduleId={activeRight()}
            onHeaderContextMenu={
              activeRight() ? handleBottomTabContextMenu : undefined
            }
            onHeaderDragStart={handlePanelHeaderDragStart}
            onHeaderDragEnd={handlePanelHeaderDragEnd}
            onToggleCollapse={() => panelStore.collapseSide("right")}
            onDockChange={(dockSide) => moveActiveModule("right", dockSide)}
            headerContent={
              <DockTabStrip
                class="side-tabs"
                ariaLabel="Side panel modules"
                modules={rightModules()}
                activeModule={activeRight()}
                labels={dockTabLabels()}
                titles={moduleTitles}
                onSelect={(moduleId) =>
                  panelStore.setActiveDockModule("right", moduleId)
                }
                onContextMenu={handleBottomTabContextMenu}
                onDragStart={handlePanelHeaderDragStart}
                onDragEnd={handlePanelHeaderDragEnd}
              />
            }
          >
            {activeRight()
              ? renderView(activeRight() as ModuleId)
              : renderEmptyDock("No modules docked to Secondary.")}
          </Panel>
        </Show>
        <Show when={rightClosed() && dragState.isActive()}>
          <div class="dock-drop-hint" aria-hidden="true">
            <ProductIcon icon="arrow-right" />
          </div>
        </Show>
      </div>

      <div
        class="grid-bottom drop-zone"
        classList={{
          "is-drag-over": dragOverDock() === "bottom",
          "is-closed": bottomClosed(),
        }}
        onDragOver={(e) => handleDragOver(e, "bottom")}
        onDragLeave={handleDragLeave}
        onDrop={(e) => handleDrop(e, "bottom")}
      >
        <Show when={!bottomClosed()}>
          <PanelResizeHandle
            axis="y"
            onResize={(delta) =>
              panelStore.setSize("bottom", bottom().size - delta, false)
            }
            onResizeEnd={() => panelStore.setSize("bottom", bottom().size)}
          />
          <Panel
            panel={bottomPanel()}
            moduleId={activeBottom()}
            onHeaderContextMenu={
              activeBottom() ? handleBottomTabContextMenu : undefined
            }
            onToggleCollapse={() => panelStore.toggleCollapse("bottom")}
            onDockChange={(dockSide) => moveActiveModule("bottom", dockSide)}
            headerContent={
              <DockTabStrip
                ariaLabel="Bottom modules"
                modules={bottomModules()}
                activeModule={activeBottom()}
                labels={dockTabLabels()}
                titles={moduleTitles}
                onSelect={(moduleId) =>
                  panelStore.setActiveDockModule("bottom", moduleId)
                }
                onContextMenu={handleBottomTabContextMenu}
                onDragStart={handlePanelHeaderDragStart}
                onDragEnd={handlePanelHeaderDragEnd}
              />
            }
          >
            {activeBottom()
              ? renderView(activeBottom() as ModuleId)
              : renderEmptyDock("No modules docked to Bottom.")}
          </Panel>
        </Show>
        <Show when={bottomClosed() && dragState.isActive()}>
          <div class="dock-drop-hint" aria-hidden="true">
            <ProductIcon icon="arrow-down" />
          </div>
        </Show>
      </div>

      <div class="grid-fkeys">
        <Show when={functionKeyBarShown()}>
          <FunctionKeyBar />
        </Show>
      </div>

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
                  <ProductIcon icon="arrow-left" />
                </span>
                Move to Primary (Left)
              </button>
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("right")}
              >
                <span class="context-menu-icon">
                  <ProductIcon icon="arrow-right" />
                </span>
                Move to Secondary (Right)
              </button>
              <button
                class="context-menu-item"
                onClick={() => moveModuleTo("bottom")}
              >
                <span class="context-menu-icon">
                  <ProductIcon icon="arrow-down" />
                </span>
                Move to Bottom
              </button>
            </div>
          </>
        )}
      </Show>

      <SettingsDialog />
      <ToolbarEditorHost />
      <TabActionsMenu />
      <TabGroupDialog />
      <SelectByPatternDialog />
      <SelectionReviewDialog />
      <Show when={fileComparisonStore.visibleView()} keyed>
        {view => (
          <ErrorBoundary fallback={() => {
            queueMicrotask(fileComparisonStore.failedMount);
            return null;
          }}>
            <CompareCraftHost home={view === "home"} />
          </ErrorBoundary>
        )}
      </Show>
      <TransferToDialog />
      <ExecutableApprovalDialog />
      <ManageProfilesView />
      <ToastContainer />
      <CommandPalette />
      <QuickPick />
      <UserManualDialog />
      <KeyboardShortcutsDialog />
      <AboutDialog />
    </main>
  );
}
