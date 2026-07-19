import { Show, For, createEffect, createSignal, onCleanup, untrack } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { paneStore } from "../../state/paneStore";
import { tabDragState, resolveTabDropPreview } from "../../state/tabDragState";
import { typeAheadState } from "../../state/typeAheadState";
import {
  formatSize,
  formatModified,
  getNextSelectionIndex,
  resolveTypeAheadMatch,
  type SortBy,
} from "../../state/fileListStore";
import { settingsStore, type ViewMode } from "../../state/settingsStore";
import {
  buildBreadcrumbSegments,
  inferFileType,
} from "../../utils/fileListViewHelpers";
import {
  createColumnLayoutController,
  COLUMN_LABELS,
  DEFAULT_COLUMN_WIDTHS,
  type ColumnKey,
} from "../../utils/columnLayoutController";
import { isTauriRuntime } from "../../utils/tauri";
import type { DirectoryListing, FileEntry } from "../../../types/tauri.types";

/**
 * Secondary pane rendered when the workspace content area is split
 * (horizontal or vertical). Fully independent navigation, sort, filter,
 * view-mode switching, back/forward history, AND its own tab strip —
 * separate from the primary pane — using its own path and
 * fileListStore/directoryTabs controllers (see
 * paneStore.getSecondaryController() / getSecondaryTabs()).
 *
 * Deliberately mirrors FileListView's chrome (tab strip, then breadcrumb +
 * nav buttons + view-mode toggles [+ optional Copy/Edit Path]) so both
 * panes look and behave identically — the only secondary-only addition is
 * the (opt-in, off by default) "close split" button. The List-mode table
 * also mirrors the primary pane's sortable/resizable/reorderable columns
 * (see ../../utils/columnLayoutController.ts), rather than a stripped-down
 * fixed-width table.
 *
 * Scope note: mutation actions (create/rename/delete/paste, drag & drop)
 * are intentionally left to the primary pane for this pass — the secondary
 * pane is a fully independent *navigation* surface. Its tabs are session-only
 * (not persisted to the workspace snapshot across app restarts), unlike the
 * primary pane's tabs.
 */
export function SplitPaneView() {
  const controller = paneStore.getSecondaryController();
  const { state, actions, filteredAndSortedEntries } = controller;
  const tabs = paneStore.getSecondaryTabs();

  const columnLayout = createColumnLayoutController({
    // Slightly narrower defaults than the primary pane, since a split pane
    // typically has less horizontal room to work with.
    defaultWidths: {
      ...DEFAULT_COLUMN_WIDTHS,
      name: 240,
      modified: 170,
    },
  });
  const {
    columnOrder,
    columnWidths,
    draggingColumn,
    columnDropPreview,
    columnDragGhost,
    setColumnHeaderRef,
    beginResize,
    handleColumnMouseDown,
    consumeSortClickSuppression,
  } = columnLayout;
  onCleanup(() => columnLayout.dispose());

  const handleSort = (column: SortBy) => {
    if (consumeSortClickSuppression()) {
      return;
    }
    if (state.sortBy === column) {
      actions.toggleSortDir();
    } else {
      actions.setSortBy(column);
    }
  };

  const sortArrow = (column: SortBy) =>
    state.sortBy === column ? (
      <span class="file-list-sort-arrow">
        {state.sortAsc ? "↑" : "↓"}
      </span>
    ) : null;

  const renderEntryCell = (column: ColumnKey, entry: FileEntry) => {
    switch (column) {
      case "name":
        return (
          <td class="file-list-cell file-list-cell-name">
            <span class="file-list-icon">
              {entry.isDirectory ? "📁" : "📄"}
            </span>
            <span class="file-list-name">{entry.name}</span>
          </td>
        );
      case "type":
        return (
          <td class="file-list-cell file-list-cell-type">
            {entry.isDirectory ? "Folder" : inferFileType(entry.name)}
          </td>
        );
      case "modified":
        return (
          <td class="file-list-cell file-list-cell-modified">
            {formatModified(entry.modified)}
          </td>
        );
      case "size":
        return (
          <td class="file-list-cell file-list-cell-size">
            {entry.isDirectory ? "—" : formatSize(entry.size)}
          </td>
        );
      default:
        return null;
    }
  };

  const [isPathEditMode, setIsPathEditMode] = createSignal(false);
  const [pathDraft, setPathDraft] = createSignal("");
  const [copyState, setCopyState] = createSignal<"idle" | "copied" | "error">(
    "idle",
  );
  const [tabContextMenu, setTabContextMenu] = createSignal<{
    x: number;
    y: number;
    entry: FileEntry;
  } | null>(null);
  const [tabStripContextMenu, setTabStripContextMenu] = createSignal<{
    x: number;
    y: number;
    tabId: string;
  } | null>(null);
  const [draggingTabId, setDraggingTabId] = createSignal<string | null>(null);
  const [tabDropPreview, setTabDropPreview] = createSignal<
    ReturnType<typeof resolveTabDropPreview>
  >(null);
  const [tabDragGhost, setTabDragGhost] = createSignal<{
    label: string;
    x: number;
    y: number;
    width: number;
  } | null>(null);
  const tabRefs: Record<string, HTMLButtonElement> = {};

  let copyStateTimeout: number | undefined;

  const currentPath = () => paneStore.state.secondaryPath ?? "";

  const breadcrumbSegments = () => {
    const path = currentPath();
    return path ? buildBreadcrumbSegments(path) : [];
  };

  /** Per-tab view mode (see directoryTabsStore) — independent of the primary pane. */
  const activeViewMode = (): ViewMode => tabs.getActiveViewMode();

  const setActiveViewMode = (mode: ViewMode) => {
    const activeTabId = tabs.state.activeTabId;
    if (activeTabId) tabs.setTabViewMode(activeTabId, mode);
  };

  const loadDirectory = (path: string) => {
    if (!isTauriRuntime()) {
      actions.setEntries([]);
      return;
    }
    actions.setLoading(true);
    invoke<DirectoryListing>("list_directory", { path })
      .then((result) => actions.setEntries(result.entries))
      .catch((err) => actions.setError(String(err)));
  };

  createEffect(() => {
    const path = currentPath();
    // Reset any in-progress path-edit draft whenever the resolved path
    // changes (via Enter/breadcrumb navigation OR switching tabs) so the
    // input always reflects the active tab's real path instead of stale
    // text left over from editing a different tab.
    setPathDraft("");
    if (!path) {
      actions.setEntries([]);
      return;
    }
    // untrack: restoreTabViewState reads state.filterText/sortBy/sortAsc to
    // decide whether anything changed. Without untrack(), this effect would
    // (re-)subscribe to those fields too and re-fire on every filter
    // keystroke, clobbering the just-typed filter text back to whatever was
    // last persisted (see FileListView.tsx's matching effect for the same
    // fix on the primary pane).
    untrack(() => actions.restoreTabViewState(path));
    loadDirectory(path);
  });

  const handleRowClick = (index: number, _entry: FileEntry) => {
    actions.selectEntry(index);
  };

  const handleRowDblClick = (entry: FileEntry) => {
    if (entry.isDirectory) {
      actions.setFilterText("");
      paneStore.navigateSecondary(entry.path);
    }
  };

  const handleRowContextMenu = (e: MouseEvent, entry: FileEntry) => {
    if (!entry.isDirectory) return;
    e.preventDefault();
    setTabContextMenu({ x: e.clientX, y: e.clientY, entry });
  };

  const openEntryInNewTab = (entry: FileEntry) => {
    const newTab = tabs.openTab(entry.path);
    tabs.activateTab(newTab.id);
    setTabContextMenu(null);
  };

  const handleBreadcrumbClick = (path: string) => {
    paneStore.navigateSecondary(path);
  };

  /** Back/forward/reload — see directoryTabsStore for the per-tab history model. */
  const canGoBack = () => tabs.canGoBack();
  const canGoForward = () => tabs.canGoForward();

  const goBack = () => {
    const path = tabs.goBack();
    if (path !== null) paneStore.navigateSecondary(path, { recordHistory: false });
  };

  const goForward = () => {
    const path = tabs.goForward();
    if (path !== null) paneStore.navigateSecondary(path, { recordHistory: false });
  };

  const reload = () => {
    const path = currentPath();
    if (path) loadDirectory(path);
  };

  const setCopyFeedback = (next: "idle" | "copied" | "error") => {
    setCopyState(next);
    if (copyStateTimeout !== undefined) {
      window.clearTimeout(copyStateTimeout);
    }
    if (next !== "idle") {
      copyStateTimeout = window.setTimeout(() => setCopyState("idle"), 1400);
    }
  };

  const copyPathToClipboard = async () => {
    const path = currentPath();
    if (!path) return;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(path);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = path;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopyFeedback("copied");
    } catch {
      setCopyFeedback("error");
    }
  };

  const enterPathEditMode = () => {
    const path = currentPath();
    if (!path) return;
    setPathDraft(path);
    setIsPathEditMode(true);
  };

  const exitPathEditMode = () => {
    setIsPathEditMode(false);
  };

  const applyPathDraft = () => {
    const nextPath = pathDraft().trim();
    setIsPathEditMode(false);
    if (!nextPath || nextPath === currentPath()) return;
    actions.setFilterText("");
    paneStore.navigateSecondary(nextPath);
  };

  const handleBreadcrumbAreaClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    if (
      target.closest(".file-list-breadcrumb-segment") ||
      target.closest(".file-list-breadcrumb-action") ||
      target.closest(".file-list-breadcrumb-input") ||
      target.closest(".pane-nav-buttons") ||
      target.closest(".viewmode-selector")
    ) {
      return;
    }
    enterPathEditMode();
  };

  let breadcrumbInputRef: HTMLInputElement | undefined;
  let tbodyRef!: HTMLTableSectionElement;

  const scrollRowIntoView = (index: number) => {
    const row = tbodyRef?.querySelector<HTMLTableRowElement>(
      `tr[data-row-index="${index}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  };

  /**
   * Arrow/Home/End/Enter/Escape row navigation, mirroring FileListView.tsx's
   * `handleContainerKeyDown` for parity between the primary and secondary
   * panes. Mutation shortcuts (copy/cut/paste/rename/delete) are
   * intentionally NOT duplicated here — see the module doc comment: the
   * secondary pane is a navigation-only surface.
   */
  const handleContainerKeyDown = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === "INPUT") return;

    const entries = filteredAndSortedEntries();
    const current = state.selectedIndex;

    if (entries.length === 0) return;

    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        const next = getNextSelectionIndex(current, entries.length, "ArrowDown");
        if (next !== null) {
          actions.selectEntry(next);
          scrollRowIntoView(next);
        }
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        const prev = getNextSelectionIndex(current, entries.length, "ArrowUp");
        if (prev !== null) {
          actions.selectEntry(prev);
          scrollRowIntoView(prev);
        }
        break;
      }
      case "Home": {
        e.preventDefault();
        const home = getNextSelectionIndex(current, entries.length, "Home");
        if (home !== null) {
          actions.selectEntry(home);
          scrollRowIntoView(home);
        }
        break;
      }
      case "End": {
        e.preventDefault();
        const end = getNextSelectionIndex(current, entries.length, "End");
        if (end !== null) {
          actions.selectEntry(end);
          scrollRowIntoView(end);
        }
        break;
      }
      case "Enter": {
        if (current !== null) {
          e.preventDefault();
          const entry = entries[current];
          if (entry?.isDirectory) {
            actions.setFilterText("");
            paneStore.navigateSecondary(entry.path);
          }
        }
        break;
      }
      case "Escape": {
        actions.selectEntry(null);
        break;
      }
    }
  };

  // Hover type-ahead find: mirrors the primary pane's effect in
  // FileListView.tsx — reacts to buffered characters while this pane is
  // the hovered one, selects the first matching visible entry, and
  // scrolls it into view.
  createEffect(() => {
    void typeAheadState.state.version;
    if (typeAheadState.state.hoveredPane !== "secondary") return;
    const buffer = typeAheadState.state.buffer;
    if (!buffer) return;
    const entries = filteredAndSortedEntries();
    const match = resolveTypeAheadMatch(entries, buffer, state.selectedIndex);
    if (match !== null) {
      actions.selectEntry(match);
      scrollRowIntoView(match);
    }
  });

  createEffect(() => {
    if (isPathEditMode() && breadcrumbInputRef) {
      breadcrumbInputRef.focus();
      breadcrumbInputRef.select();
    }
  });

  const handleTabClick = (tabId: string) => {
    if (suppressNextTabClick) {
      suppressNextTabClick = false;
      return;
    }
    tabs.activateTab(tabId);
  };

  const handleTabClose = (tabId: string, e: MouseEvent) => {
    e.stopPropagation();
    if (tabs.state.tabs.length === 1) {
      // Closing the last tab in the split pane closes the split entirely —
      // a secondary pane with zero tabs doesn't make sense.
      paneStore.closeSplit();
      return;
    }
    tabs.closeTab(tabId);
  };

  const handleTabStripContextMenu = (tabId: string, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setTabContextMenu(null);
    setTabStripContextMenu({ tabId, x: e.clientX, y: e.clientY });
  };

  /** Moves a tab to the primary pane via the tab-strip context menu (appends to the end — no drop-position gesture here). */
  const moveTabToPrimaryPane = (tabId: string) => {
    paneStore.moveTabAcrossPanes(tabId, "secondary", "primary", null, "after");
    setTabStripContextMenu(null);
  };

  let dragStartX = 0;
  let isDragThresholdMet = false;
  let suppressNextTabClick = false;

  const handleTabMouseDown = (tabId: string, event: MouseEvent) => {
    if (tabs.state.tabs.length === 0) return;
    if ((event.target as HTMLElement).closest(".file-list-tab-close")) return;

    dragStartX = event.clientX;
    isDragThresholdMet = false;
    setDraggingTabId(tabId);
    tabDragState.start({ tabId, sourcePane: "secondary" });

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const distance = Math.abs(moveEvent.clientX - dragStartX);
      if (distance > 5 && !isDragThresholdMet) {
        isDragThresholdMet = true;
      }

      if (!isDragThresholdMet) {
        return;
      }

      const preview = resolveTabDropPreview(
        moveEvent.clientX,
        moveEvent.clientY,
        tabId,
      );
      setTabDropPreview(preview);
      tabDragState.setPreview(preview);
      setTabDragGhost({
        label: tabs.state.tabs.find((tab) => tab.id === tabId)?.label ?? "Tab",
        x: moveEvent.clientX + 14,
        y: moveEvent.clientY + 10,
        width: tabRefs[tabId]?.getBoundingClientRect().width ?? 160,
      });
    };

    const handleMouseUp = () => {
      if (isDragThresholdMet) {
        suppressNextTabClick = true;
        const preview = tabDropPreview();
        if (preview) {
          if (preview.pane === "secondary") {
            if (preview.targetTabId) {
              tabs.reorderTabsWithPosition(
                tabId,
                preview.targetTabId,
                preview.position,
              );
            }
          } else {
            paneStore.moveTabAcrossPanes(
              tabId,
              "secondary",
              preview.pane,
              preview.targetTabId,
              preview.position,
            );
          }
        }
        window.setTimeout(() => {
          suppressNextTabClick = false;
        }, 0);
      }

      setDraggingTabId(null);
      setTabDropPreview(null);
      setTabDragGhost(null);
      tabDragState.end();
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const openNewTabAtCurrentPath = () => {
    const path = currentPath();
    const newTab = tabs.openTab(path || "/");
    tabs.activateTab(newTab.id);
  };

  return (
    <section
      class="pane split-pane"
      data-pane="secondary"
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
      onClick={() => {
        setTabContextMenu(null);
        setTabStripContextMenu(null);
      }}
      onMouseDown={() => {
        paneStore.setFocusedPane("secondary");
        typeAheadState.reset();
      }}
      onMouseEnter={() => typeAheadState.setHoveredPane("secondary")}
      onMouseLeave={() =>
        typeAheadState.state.hoveredPane === "secondary" &&
        typeAheadState.setHoveredPane(null)
      }
    >
      <Show when={tabContextMenu() !== null}>
        <ul
          class="tree-context-menu"
          role="menu"
          style={{
            left: `${tabContextMenu()!.x}px`,
            top: `${tabContextMenu()!.y}px`,
          }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => openEntryInNewTab(tabContextMenu()!.entry)}
          >
            Open in New Tab
          </li>
        </ul>
      </Show>

      <Show when={tabStripContextMenu() !== null}>
        <ul
          class="tree-context-menu"
          role="menu"
          style={{
            left: `${tabStripContextMenu()!.x}px`,
            top: `${tabStripContextMenu()!.y}px`,
          }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() =>
              moveTabToPrimaryPane(tabStripContextMenu()!.tabId)
            }
          >
            Move to Primary Pane
          </li>
        </ul>
      </Show>

      <Show when={tabs.state.tabs.length > 0}>
        <div
          class="file-list-tabs split-pane-tabs"
          classList={{
            "is-cross-pane-drop-target":
              tabDragState.current()?.sourcePane === "primary" &&
              tabDropPreview()?.pane === "secondary",
          }}
          role="tablist"
          aria-label="Split pane open directories"
        >
          <For each={tabs.state.tabs}>
            {(tab) => {
              const isActive = () => tabs.state.activeTabId === tab.id;
              // Unlike the primary pane, the secondary pane's last tab still
              // shows its close button — closing it closes the whole split.
              const canClose = () => true;
              const isDragging = () => draggingTabId() === tab.id;
              const isDropBefore = () =>
                tabDropPreview()?.pane === "secondary" &&
                tabDropPreview()?.targetTabId === tab.id &&
                tabDropPreview()?.position === "before";
              const isDropAfter = () =>
                tabDropPreview()?.pane === "secondary" &&
                tabDropPreview()?.targetTabId === tab.id &&
                tabDropPreview()?.position === "after";
              return (
                <button
                  ref={(el) => {
                    tabRefs[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive()}
                  data-tab-id={tab.id}
                  class={`file-list-tab${isActive() ? " is-active" : ""}${isDragging() ? " is-dragging" : ""}${isDropBefore() ? " is-drop-before" : ""}${isDropAfter() ? " is-drop-after" : ""}`}
                  onClick={() => handleTabClick(tab.id)}
                  onMouseDown={(event) => handleTabMouseDown(tab.id, event)}
                  onContextMenu={(event) =>
                    handleTabStripContextMenu(tab.id, event)
                  }
                  title={tab.path}
                >
                  <span class="file-list-tab-label" draggable={false}>
                    {tab.label}
                  </span>
                  <Show when={canClose()}>
                    <span
                      class="file-list-tab-close"
                      role="button"
                      draggable={false}
                      aria-label={`Close ${tab.label} tab`}
                      onClick={(event) => handleTabClose(tab.id, event)}
                    >
                      ×
                    </span>
                  </Show>
                </button>
              );
            }}
          </For>
          <button
            type="button"
            class="split-pane-tab-add"
            title="New tab"
            onClick={openNewTabAtCurrentPath}
          >
            +
          </button>
        </div>
      </Show>

      <Show when={tabDragGhost() !== null}>
        <div
          class="file-list-tab-drag-ghost"
          aria-hidden="true"
          style={{
            left: `${tabDragGhost()!.x}px`,
            top: `${tabDragGhost()!.y}px`,
            width: `${Math.max(130, tabDragGhost()!.width)}px`,
          }}
        >
          {tabDragGhost()!.label}
        </div>
      </Show>

      <Show when={breadcrumbSegments().length > 0}>
        <nav
          class="file-list-breadcrumb"
          aria-label="Split pane current directory path"
          onClick={handleBreadcrumbAreaClick}
        >
          <div
            class="pane-nav-buttons"
            role="group"
            aria-label="Navigation history"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              class="pane-nav-btn"
              disabled={!canGoBack()}
              title="Back"
              aria-label="Back"
              onClick={goBack}
            >
              ‹
            </button>
            <button
              type="button"
              class="pane-nav-btn"
              disabled={!canGoForward()}
              title="Forward"
              aria-label="Forward"
              onClick={goForward}
            >
              ›
            </button>
            <button
              type="button"
              class="pane-nav-btn"
              title="Reload"
              aria-label="Reload"
              onClick={reload}
            >
              ⟳
            </button>
          </div>

          <Show
            when={!isPathEditMode()}
            fallback={
              <input
                ref={(el) => {
                  breadcrumbInputRef = el;
                }}
                type="text"
                class="file-list-breadcrumb-input"
                value={pathDraft()}
                onInput={(e) =>
                  setPathDraft((e.target as HTMLInputElement).value)
                }
                onFocus={(e) => e.currentTarget.select()}
                onBlur={exitPathEditMode}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applyPathDraft();
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    exitPathEditMode();
                  }
                }}
                aria-label="Edit current path"
              />
            }
          >
            <div class="file-list-breadcrumb-trail">
              <For each={breadcrumbSegments()}>
                {(segment, index) => {
                  const isLast = () =>
                    index() === breadcrumbSegments().length - 1;
                  return (
                    <>
                      <button
                        type="button"
                        class={`file-list-breadcrumb-segment${isLast() ? " is-current" : ""}`}
                        disabled={isLast()}
                        onClick={() => handleBreadcrumbClick(segment.path)}
                        title={segment.path}
                        aria-label={`Navigate to ${segment.path}`}
                      >
                        {segment.label}
                      </button>
                      <Show when={!isLast()}>
                        <span class="file-list-breadcrumb-sep" aria-hidden="true">
                          /
                        </span>
                      </Show>
                    </>
                  );
                }}
              </For>
            </div>
          </Show>

          <div
            class="viewmode-selector"
            role="group"
            aria-label="Split pane content view mode"
            onClick={(e) => e.stopPropagation()}
          >
            <For
              each={
                [
                  { value: "list", label: "List" },
                  { value: "tree", label: "Tree" },
                  { value: "icon", label: "Icon" },
                  { value: "grid", label: "Grid" },
                ] as { value: ViewMode; label: string }[]
              }
            >
              {(mode) => (
                <button
                  type="button"
                  class="viewmode-btn"
                  classList={{ "is-active": activeViewMode() === mode.value }}
                  title={`${mode.label} view`}
                  onClick={() => setActiveViewMode(mode.value)}
                >
                  {mode.label}
                </button>
              )}
            </For>
          </div>

          <Show when={settingsStore.state.showPathActionButtons}>
            <div class="file-list-breadcrumb-actions">
              <button
                type="button"
                class="file-list-breadcrumb-action"
                onClick={() => void copyPathToClipboard()}
                title="Copy full path"
              >
                {copyState() === "copied"
                  ? "Copied"
                  : copyState() === "error"
                    ? "Copy failed"
                    : "Copy Path"}
              </button>
              <button
                type="button"
                class="file-list-breadcrumb-action"
                onClick={enterPathEditMode}
                title="Edit full path"
              >
                Edit Path
              </button>
            </div>
          </Show>

          <Show when={settingsStore.state.showSplitCloseButton}>
            <button
              type="button"
              class="split-pane-close-btn"
              title="Close split"
              onClick={() => paneStore.closeSplit()}
            >
              ✕
            </button>
          </Show>
        </nav>
      </Show>

      <Show when={state.isLoading}>
        <div class="file-list-loading">
          <div class="file-list-spinner" />
          <div class="file-list-loading-text">Loading...</div>
        </div>
      </Show>

      <Show when={state.loadError}>
        <div class="file-list-error">
          <div class="file-list-error-icon">⚠️</div>
          <div class="file-list-error-title">Failed to load directory</div>
          <div class="file-list-error-message">{state.loadError}</div>
        </div>
      </Show>

      <Show
        when={
          !state.isLoading &&
          !state.loadError &&
          filteredAndSortedEntries().length === 0
        }
      >
        <div class="file-list-empty">
          <div class="file-list-empty-icon">
            {state.entries.length === 0 ? "📁" : "🔍"}
          </div>
          <div class="file-list-empty-title">
            {state.entries.length === 0 ? "No files" : "No matches"}
          </div>
          <div class="file-list-empty-hint">
            {state.entries.length === 0
              ? currentPath()
                ? isTauriRuntime()
                  ? "This directory is empty"
                  : "File listing only available in Tauri desktop app"
                : "Enter a path above to browse"
              : `No files match the filter pattern "${state.filterText}"`}
          </div>
        </div>
      </Show>

      <Show
        when={
          !state.isLoading &&
          !state.loadError &&
          filteredAndSortedEntries().length > 0
        }
      >
        <Show when={activeViewMode() === "icon"}>
          <div class="icon-canvas-wrap">
            <div class="icon-canvas">
              <For each={filteredAndSortedEntries()}>
                {(entry, index) => (
                  <div
                    class={`icon-item${
                      state.selectedIndex === index() ? " selected" : ""
                    }${entry.isDirectory ? " is-directory" : ""}`}
                    data-row-index={index()}
                    onClick={() => handleRowClick(index(), entry)}
                    onDblClick={() => handleRowDblClick(entry)}
                    onContextMenu={(e) => handleRowContextMenu(e, entry)}
                  >
                    <div
                      class={`file-glyph${entry.isDirectory ? " folder" : ""}`}
                    >
                      {entry.isDirectory ? "📁" : "📄"}
                    </div>
                    <div class="item-name" title={entry.name}>
                      {entry.name}
                    </div>
                    <div class="item-meta">
                      {entry.isDirectory ? "—" : formatSize(entry.size)}
                    </div>
                  </div>
                )}
              </For>
            </div>
          </div>
        </Show>

        <Show when={activeViewMode() === "grid"}>
          <div class="grid-canvas-wrap">
            <div class="grid-canvas">
              <For each={filteredAndSortedEntries()}>
                {(entry, index) => (
                  <div
                    class={`grid-card${
                      state.selectedIndex === index() ? " selected" : ""
                    }${entry.isDirectory ? " is-directory" : ""}`}
                    data-row-index={index()}
                    onClick={() => handleRowClick(index(), entry)}
                    onDblClick={() => handleRowDblClick(entry)}
                    onContextMenu={(e) => handleRowContextMenu(e, entry)}
                  >
                    <div
                      class={`grid-thumb${entry.isDirectory ? " folder" : ""}`}
                    >
                      {entry.isDirectory ? "📁" : "📄"}
                    </div>
                    <div class="card-title" title={entry.name}>
                      {entry.name}
                    </div>
                    <div class="card-meta">
                      {entry.isDirectory ? "Folder" : formatSize(entry.size)}
                      {" · "}
                      {formatModified(entry.modified)}
                    </div>
                  </div>
                )}
              </For>
            </div>
          </div>
        </Show>

        <Show when={activeViewMode() === "tree"}>
          <div class="content-tree-wrap">
            <For each={filteredAndSortedEntries()}>
              {(entry, index) => (
                <div
                  class={`content-tree-row${
                    state.selectedIndex === index() ? " selected" : ""
                  }`}
                  data-row-index={index()}
                  onClick={() => handleRowClick(index(), entry)}
                  onDblClick={() => handleRowDblClick(entry)}
                  onContextMenu={(e) => handleRowContextMenu(e, entry)}
                >
                  <span class="content-tree-twisty">
                    {entry.isDirectory ? "▸" : ""}
                  </span>
                  <span
                    class={`content-tree-icon${
                      entry.isDirectory ? " folder" : ""
                    }`}
                  >
                    {entry.isDirectory ? "📁" : "📄"}
                  </span>
                  <span class="content-tree-name">{entry.name}</span>
                </div>
              )}
            </For>
          </div>
        </Show>

        <Show when={activeViewMode() === "list"}>
          <div class="file-list-table-wrap">
            <table class="file-list-table">
              <colgroup>
                <For each={columnOrder()}>
                  {(column) => (
                    <col style={{ width: `${columnWidths()[column]}px` }} />
                  )}
                </For>
              </colgroup>
              <thead>
                <tr class="file-list-header-row">
                  <For each={columnOrder()}>
                    {(column) => {
                      const isDragging = () => draggingColumn() === column;
                      const isDropBefore = () =>
                        columnDropPreview()?.target === column &&
                        columnDropPreview()?.position === "before";
                      const isDropAfter = () =>
                        columnDropPreview()?.target === column &&
                        columnDropPreview()?.position === "after";
                      return (
                        <th
                          ref={(el) => setColumnHeaderRef(column, el)}
                          class={`file-list-column file-list-column-${column}${isDragging() ? " is-dragging" : ""}${isDropBefore() ? " is-drop-before" : ""}${isDropAfter() ? " is-drop-after" : ""}`}
                          onMouseDown={(event) =>
                            handleColumnMouseDown(column, event)
                          }
                        >
                          <button
                            type="button"
                            class={`file-list-column-btn${column === "size" ? " file-list-column-btn-size" : ""}`}
                            onClick={() => handleSort(column)}
                          >
                            <span class="file-list-column-label">
                              {COLUMN_LABELS[column]}
                            </span>
                            {sortArrow(column)}
                          </button>
                          <div
                            class="file-list-resize-handle"
                            role="separator"
                            aria-orientation="vertical"
                            onMouseDown={(event) => beginResize(column, event)}
                          />
                        </th>
                      );
                    }}
                  </For>
                </tr>
              </thead>
              <tbody ref={tbodyRef}>
                <For each={filteredAndSortedEntries()}>
                  {(entry, index) => (
                    <tr
                      class={`file-list-row${
                        state.selectedIndex === index() ? " selected" : ""
                      }${entry.isDirectory ? " is-directory" : ""}`}
                      data-row-index={index()}
                      onClick={() => handleRowClick(index(), entry)}
                      onDblClick={() => handleRowDblClick(entry)}
                      onContextMenu={(e) => handleRowContextMenu(e, entry)}
                    >
                      <For each={columnOrder()}>
                        {(column) => renderEntryCell(column, entry)}
                      </For>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>

          <Show when={columnDragGhost() !== null}>
            <div
              class="file-list-column-drag-ghost"
              style={{
                left: `${columnDragGhost()!.x}px`,
                top: `${columnDragGhost()!.y}px`,
                width: `${Math.max(120, columnDragGhost()!.width)}px`,
              }}
            >
              {columnDragGhost()!.label}
            </div>
          </Show>
        </Show>


        <div class="file-list-footer">
          {filteredAndSortedEntries().length} item
          {filteredAndSortedEntries().length !== 1 ? "s" : ""}
          {state.selectedIndex !== null ? " · 1 selected" : ""}
        </div>
      </Show>
    </section>
  );
}
