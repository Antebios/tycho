import { installFolderSizeAutomation } from "../state/folderSizeAutomation";
import {
  For,
  JSX,
  Show,
  createEffect,
  createSignal,
  onMount,
  onCleanup,
} from "solid-js";
import { ActivityBar } from "./ActivityBar";
import { Header } from "./Header";
import { MainToolbar } from "./MainToolbar";
import { WorkspaceDisplayToolbar } from "./WorkspaceDisplayToolbar";
import { ProductIcon } from "./ProductIcon";
import { CommandPalette } from "./CommandPalette";
import { KeyboardShortcutsDialog } from "./KeyboardShortcutsDialog";
import { AboutDialog } from "./AboutDialog";
import { UserManualDialog } from "./UserManualDialog";
import { Panel } from "./Panel";
import { PanelResizeHandle } from "./PanelResizeHandle";
import { SettingsDialog } from "./SettingsDialog";
import { TabActionsMenu, TabGroupDialog } from "./TabGroupUi";
import { SelectByPatternDialog } from "./SelectByPatternDialog";
import { TransferToDialog } from "./TransferToDialog";
import { ExecutableApprovalDialog } from "./ExecutableApprovalDialog";
import { ManageProfilesView } from "./ManageProfilesView";
import { StatusBar } from "./StatusBar";
import { ToastContainer } from "./ToastContainer";
import { HorizontalTabStrip } from "./HorizontalTabStrip";
import { panelStore } from "../state/panelStore";
import { settingsStore } from "../state/settingsStore";
import { dragState } from "../state/dragState";
import { viewRegistry } from "./views";
import { directoryTabsStore } from "../state/directoryTabsStore";
import { paneStore } from "../state/paneStore";
import { explorerStore, fileListNavigation } from "../state/explorerStore";
import { typeAheadState } from "../state/typeAheadState";
import { registerDefaultCommands } from "../state/registerDefaultCommands";
import { commandRegistry } from "../state/commandRegistry";
import { activityHistoryStore } from "../state/activityHistoryStore";
import { appearanceStore } from "../state/appearanceStore";
import { extensionStore } from "../state/extensionStore";
import { iconThemeStore } from "../state/iconThemeStore";
import { personalLuaStore } from "../state/personalLuaStore";
import { packagedLuaStore } from "../state/packagedLuaStore";
import { toastStore } from "../state/toastStore";
import { windowPlatformStore } from "../state/windowPlatformStore";
import { workspaceStore } from "../state/workspaceStore";
import {
  buildHotkeyFromKey,
  consumeReservedHotkeyMigrationWarning,
} from "../utils/explorerFavoritesHelpers";
import { scheduleStartupSplashCompletion } from "../utils/startupSplash";
import { isTauriRuntime } from "../utils/tauri";
import { fitSideDockWidths } from "../state/panelStoreHelpers";
import type {
  ModuleDock,
  ModuleId,
  PanelConfig,
  ViewId,
} from "../state/panelStore";
import type { PersonalLuaNotificationEvent } from "../../types/tauri.types";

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
  const [rightOverflowOpen, setRightOverflowOpen] = createSignal(false);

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
    onCleanup(scheduleStartupSplashCompletion());
  });

  // -------------------------------------------------------------------------
  // MVP2 Phase 2: menu bar / command palette / main toolbar all read from a
  // single shared command registry — register the default command set once.
  // -------------------------------------------------------------------------
  onMount(() => {
    registerDefaultCommands();
    onCleanup(installFolderSizeAutomation());
  });

  // -------------------------------------------------------------------------
  // Global tab keyboard shortcuts — active regardless of which element has focus
  // -------------------------------------------------------------------------
  onMount(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Hover type-ahead find (see typeAheadState.ts): buffers printable
      // characters typed while the mouse hovers a file lister pane, and
      // resets the buffer on Escape or any of the panes' existing
      // navigation/action shortcuts firing (so a shortcut never partially
      // "consumes" a character as part of the type-ahead search).
      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      const isNavShortcutKey =
        e.key === "Escape" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Home" ||
        e.key === "End" ||
        e.key === "Enter" ||
        e.key === "Delete" ||
        e.key === "F2" ||
        e.key === "Tab";

      if (!isTypingTarget && isNavShortcutKey) {
        typeAheadState.reset();
      } else if (
        !isTypingTarget &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.length === 1 &&
        typeAheadState.state.hoveredPane
      ) {
        typeAheadState.append(e.key);
      }

      // Directory Hotlist (§18): Ctrl+Alt+<key> jumps to an assigned favorite.
      // Ctrl+Alt+B is reserved for toggling the Secondary Side Bar.
      if (e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey) {
        const hotkey = buildHotkeyFromKey(e.key);
        if (hotkey) {
          const favorite = workspaceStore.state.favorites.find(
            (f) => f.hotkey === hotkey,
          );
          if (favorite) {
            e.preventDefault();
            if (
              paneStore.state.orientation !== "single" &&
              paneStore.state.focusedPane === "secondary"
            ) {
              const tabs = paneStore.getSecondaryTabs();
              const newTab = tabs.openTab(favorite.path, {
                explorerSourceId: "favorites",
              });
              tabs.activateTab(newTab.id);
              paneStore.navigateSecondary(favorite.path);
            } else {
              const newTab = directoryTabsStore.openTab(favorite.path, {
                explorerSourceId: "favorites",
              });
              directoryTabsStore.activateTab(newTab.id);
              fileListNavigation.navigate(favorite.path);
            }
            return;
          }
        }
      }

      if (!e.ctrlKey && !e.metaKey) return;

      // Any Ctrl/Cmd-combo shortcut (copy/cut/paste/close-tab/etc.) also
      // cancels an in-progress type-ahead search.
      typeAheadState.reset();

      const key = e.key.toLowerCase();

      // Ctrl+L: edit the focused pane's path from anywhere in the window.
      // Inside the file lister the pane's own handler owns it; text fields
      // (including the terminal, where Ctrl+L clears the screen) and open
      // dialogs keep the key.
      if (
        key === "l" &&
        !e.shiftKey &&
        !e.altKey &&
        !isTypingTarget &&
        !target?.closest(".file-list-container, [role='dialog'], [aria-modal='true']")
      ) {
        if (commandRegistry.execute("go.toPath")) e.preventDefault();
        return;
      }

      if (e.ctrlKey && e.altKey && !e.shiftKey && key === "b") {
        e.preventDefault();
        commandRegistry.execute("view.toggleRightPanel");
        return;
      }

      if (key === "," && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        commandRegistry.execute("view.openSettings");
        return;
      }

      if (e.code === "Backquote" && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        commandRegistry.execute("view.toggleTerminal");
        return;
      }

      if (key === "o" && e.shiftKey && !e.altKey) {
        e.preventDefault();
        commandRegistry.execute("view.focusOtherPane");
        return;
      }

      if (key === "z") {
        // Ctrl+Z / Ctrl+Shift+Z: undo/redo the most recent reversible file
        // operation (MVP2 Phase 4, §3) — a single global stack shared by
        // all panes' file operations.
        e.preventDefault();
        if (e.shiftKey) {
          void activityHistoryStore.redo();
        } else {
          void activityHistoryStore.undo();
        }
        return;
      }

      if (key === "y" && !e.shiftKey) {
        // Ctrl+Y: common alternate redo shortcut (Windows convention).
        e.preventDefault();
        void activityHistoryStore.redo();
        return;
      }

      if (key === "w") {
        // Ctrl+W: Close the active tab of the focused pane. Same reasoning as
        // Ctrl+T below — tab shortcuts follow focus, not the primary pane.
        if (
          paneStore.state.orientation !== "single" &&
          paneStore.state.focusedPane === "secondary"
        ) {
          const secondaryTabs = paneStore.getSecondaryTabs();
          const secondaryTabId = secondaryTabs.state.activeTabId;
          if (!secondaryTabId) return;
          e.preventDefault();
          paneStore.closeTab("secondary", secondaryTabId);
          return;
        }

        const tabId = directoryTabsStore.state.activeTabId;
        if (!tabId) return;
        e.preventDefault();
        paneStore.closeTab("primary", tabId);
        return;
      }

      if (key === "t" && e.shiftKey) {
        e.preventDefault();
        const pane =
          paneStore.state.orientation !== "single" &&
          paneStore.state.focusedPane === "secondary"
            ? "secondary"
            : "primary";
        paneStore.reopenClosedTab(pane);
        return;
      }

      if (key === "n") {
        // Ctrl+N / Ctrl+Shift+N: New File / New Folder in the active pane.
        // Dispatched through the registry so the palette and the File menu,
        // which already advertise these shortcuts, stay the single source of
        // truth — and so each command's `when` guard is respected. Ctrl+N used
        // to be swallowed by the new-tab shortcut below, which meant the
        // advertised binding silently did something else entirely.
        e.preventDefault();
        commandRegistry.execute(e.shiftKey ? "file.newFolder" : "file.newFile");
        return;
      }

      if (key === "h" && !e.shiftKey) {
        e.preventDefault();
        commandRegistry.execute("view.fileLister.toggleHiddenItems");
        return;
      }

      if (key === "t") {
        // Ctrl+T: Open a new tab (duplicate of the current directory) in the
        // pane that currently has focus. Routing through `focusedPane` is what
        // stops a Ctrl+T pressed inside the split pane from silently adding a
        // tab to the primary pane's strip instead.
        if (
          paneStore.state.orientation !== "single" &&
          paneStore.state.focusedPane === "secondary"
        ) {
          const secondaryTabs = paneStore.getSecondaryTabs();
          const path =
            paneStore.state.secondaryPath ??
            secondaryTabs.state.tabs.find(
              (t) => t.id === secondaryTabs.state.activeTabId,
            )?.path;
          if (!path) return;
          e.preventDefault();
          const newTab = secondaryTabs.openTab(path);
          secondaryTabs.activateTab(newTab.id);
          return;
        }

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
        const secondaryFocused =
          paneStore.state.orientation !== "single" &&
          paneStore.state.focusedPane === "secondary";
        const store = secondaryFocused
          ? paneStore.getSecondaryTabs()
          : directoryTabsStore;
        const tabs = store.state.tabs;
        if (tabs.length <= 1) return;
        e.preventDefault();
        const currentIdx = tabs.findIndex(
          (t) => t.id === store.state.activeTabId,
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
          // Matches a tab click: the secondary pane follows its active tab.
          store.activateTab(nextTab.id);
          if (!secondaryFocused) fileListNavigation.navigate(nextTab.path);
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

  // The side panel is narrower than the bottom bar, so once modules assigned
  // to "right" grow beyond a handful, the tab strip collapses the rest
  // behind a compact "+N" overflow tab (per the dense-power-user mockup),
  // rather than requiring horizontal scrolling to discover them. The active
  // module always stays visible even if it would otherwise be collapsed.
  const RIGHT_TABS_VISIBLE_MAX = 3;
  const orderedRightModules = () => {
    const active = activeRight();
    const modules = rightModules();
    if (!active) return modules;
    return [active, ...modules.filter((id) => id !== active)];
  };
  const visibleRightTabs = () =>
    orderedRightModules().slice(0, RIGHT_TABS_VISIBLE_MAX);
  const overflowRightTabs = () =>
    orderedRightModules().slice(RIGHT_TABS_VISIBLE_MAX);

  const activeLeft = () => activeModuleForDock("left");
  const activeRight = () => activeModuleForDock("right");
  const activeBottom = () => activeModuleForDock("bottom");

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
  const fittedSideDocks = () =>
    fitSideDockWidths(
      viewportWidth() - ACTIVITY_BAR_WIDTH,
      leftDockClosed() ? 0 : left().size,
      rightDockClosed() ? 0 : right().size,
    );
  // A dock squeezed out by a narrow window renders closed; its stored state is unchanged.
  const leftClosed = () => leftDockClosed() || fittedSideDocks().left === 0;
  const rightClosed = () => rightDockClosed() || fittedSideDocks().right === 0;

  const closedDockSize = (isClosed: boolean, openSize: number) =>
    isClosed ? (dragState.isActive() ? 10 : 0) : openSize;

  const style = () => ({
    "--left-width": `${closedDockSize(leftClosed(), fittedSideDocks().left)}px`,
    "--right-width": `${closedDockSize(rightClosed(), fittedSideDocks().right)}px`,
    "--bottom-height": `${closedDockSize(bottomClosed(), bottom().size)}px`,
    "--main-toolbar-height":
      settingsStore.state.mainToolbarConfig.enabled &&
      settingsStore.state.mainToolbarPlacement === "separate"
      ? "32px"
      : "0px",
  });

  return (
    <main class="workspace-shell" style={style()}>
      <Header
        compactToolbar={
          settingsStore.state.mainToolbarPlacement === "titlebar" &&
          settingsStore.state.mainToolbarConfig.enabled ? (
            <MainToolbar compact />
          ) : undefined
        }
        onPanelToggle={(panel) =>
          panelStore.toggleCollapse(panelIdFromHeaderToggle(panel))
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
            onToggleCollapse={() => panelStore.toggleCollapse("left-sidebar")}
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
        <Panel
          panel={center()}
          hideHeader={!settingsStore.state.workspaceToolbarConfig.enabled}
          headerContent={<WorkspaceDisplayToolbar />}
        >
          {renderView(center().activeView)}
        </Panel>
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
            onToggleCollapse={() => panelStore.toggleCollapse("right-sidebar")}
            onDockChange={(dockSide) => moveActiveModule("right", dockSide)}
            headerContent={
              <HorizontalTabStrip
                class="bottom-tabs in-header side-tabs"
                ariaLabel="Side panel modules"
                activeKey={activeRight()}
                viewportClass="side-tabs-scroll"
                trailingContent={
                  <Show when={overflowRightTabs().length > 0}>
                    <div class="side-tabs-overflow">
                      <button
                        class="bottom-tab side-tabs-overflow-btn"
                        title="More side panel modules"
                        aria-label="More side panel modules"
                        aria-haspopup="true"
                        aria-expanded={rightOverflowOpen()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setRightOverflowOpen((open) => !open);
                        }}
                      >
                        +{overflowRightTabs().length}
                      </button>
                      <Show when={rightOverflowOpen()}>
                        <div
                          class="context-menu-overlay"
                          onClick={() => setRightOverflowOpen(false)}
                          onContextMenu={(e) => e.preventDefault()}
                        />
                        <div
                          class="side-tabs-overflow-menu"
                          role="menu"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <For each={overflowRightTabs()}>
                            {(moduleId) => (
                              <button
                                class="side-tabs-overflow-item"
                                role="menuitem"
                                onClick={() => {
                                  panelStore.setActiveDockModule(
                                    "right",
                                    moduleId,
                                  );
                                  setRightOverflowOpen(false);
                                }}
                              >
                                {moduleTitles[moduleId]}
                              </button>
                            )}
                          </For>
                        </div>
                      </Show>
                    </div>
                  </Show>
                }
              >
                <For each={visibleRightTabs()}>
                  {(moduleId) => (
                    <button
                      class={`bottom-tab ${activeRight() === moduleId ? "is-active" : ""}`}
                      role="tab"
                      aria-selected={activeRight() === moduleId}
                      draggable
                      title={`Drag to move ${moduleTitles[moduleId]} to another dock`}
                      onClick={() =>
                        panelStore.setActiveDockModule("right", moduleId)
                      }
                      onContextMenu={(e) =>
                        handleBottomTabContextMenu(e, moduleId)
                      }
                      onDragStart={(e) =>
                        handlePanelHeaderDragStart(e, moduleId)
                      }
                      onDragEnd={handlePanelHeaderDragEnd}
                    >
                      {moduleTitles[moduleId]}
                    </button>
                  )}
                </For>
              </HorizontalTabStrip>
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
              <HorizontalTabStrip
                class="bottom-tabs in-header"
                ariaLabel="Bottom modules"
                activeKey={activeBottom()}
              >
                <For each={bottomModules()}>
                  {(moduleId) => (
                    <button
                      class={`bottom-tab ${activeBottom() === moduleId ? "is-active" : ""}`}
                      role="tab"
                      aria-selected={activeBottom() === moduleId}
                      draggable
                      title={`Drag to move ${moduleTitles[moduleId]} to another dock`}
                      onClick={() =>
                        panelStore.setActiveDockModule("bottom", moduleId)
                      }
                      onContextMenu={(e) =>
                        handleBottomTabContextMenu(e, moduleId)
                      }
                      onDragStart={(e) =>
                        handlePanelHeaderDragStart(e, moduleId)
                      }
                      onDragEnd={handlePanelHeaderDragEnd}
                    >
                      {moduleTitles[moduleId]}
                    </button>
                  )}
                </For>
              </HorizontalTabStrip>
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
      <TabActionsMenu />
      <TabGroupDialog />
      <SelectByPatternDialog />
      <TransferToDialog />
      <ExecutableApprovalDialog />
      <ManageProfilesView />
      <ToastContainer />
      <CommandPalette />
      <UserManualDialog />
      <KeyboardShortcutsDialog />
      <AboutDialog />
    </main>
  );
}
