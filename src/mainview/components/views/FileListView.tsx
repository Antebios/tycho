import { Show, For, createEffect, createSignal, onCleanup } from "solid-js";
import type { JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import {
  fileListStore,
  fileListActions,
  filteredAndSortedEntries,
  formatSize,
  formatModified,
  type SortBy,
} from "../../state/fileListStore";
import { explorerStore, fileListNavigation } from "../../state/explorerStore";
import { directoryTabsStore } from "../../state/directoryTabsStore";
import { isTauriRuntime } from "../../utils/tauri";
import type { DirectoryListing, FileEntry } from "../../../types/tauri.types";
import "./FileListView.css";

function inferFileType(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  if (!ext) return "File";
  const typeMap: Record<string, string> = {
    txt: "Text",
    md: "Markdown",
    json: "JSON",
    js: "JS",
    ts: "TypeScript",
    tsx: "TSX",
    jsx: "JSX",
    css: "CSS",
    html: "HTML",
    png: "Image",
    jpg: "Image",
    jpeg: "Image",
    gif: "Image",
    svg: "Image",
    pdf: "PDF",
    zip: "Archive",
    tar: "Archive",
    gz: "Archive",
  };
  return typeMap[ext] || ext.toUpperCase();
}

type BreadcrumbSegment = {
  label: string;
  path: string;
};

function buildBreadcrumbSegments(path: string): BreadcrumbSegment[] {
  const usesBackslash = path.includes("\\");
  const normalize = (value: string) => value.replace(/\\/g, "/");
  const denormalize = (value: string) =>
    usesBackslash ? value.replace(/\//g, "\\") : value;

  const normalized = normalize(path).replace(/\/+$/, "");
  if (!normalized) return [];

  const segments: BreadcrumbSegment[] = [];

  // Windows drive path, e.g. C:/Users/Richard
  if (/^[A-Za-z]:\//.test(normalized)) {
    const drive = normalized.slice(0, 2);
    let current = `${drive}/`;
    segments.push({ label: drive, path: denormalize(current) });

    const parts = normalized.slice(3).split("/").filter(Boolean);
    for (const part of parts) {
      current += `${part}/`;
      segments.push({ label: part, path: denormalize(current) });
    }

    return segments;
  }

  // POSIX absolute path, e.g. /home/richard/dev
  if (normalized.startsWith("/")) {
    let current = "/";
    segments.push({ label: "root", path: denormalize(current) });

    const parts = normalized.slice(1).split("/").filter(Boolean);
    for (const part of parts) {
      current = current.endsWith("/")
        ? `${current}${part}`
        : `${current}/${part}`;
      segments.push({ label: part, path: denormalize(current) });
    }

    return segments;
  }

  // Relative fallback path
  let current = "";
  for (const part of normalized.split("/").filter(Boolean)) {
    current = current ? `${current}/${part}` : part;
    segments.push({ label: part, path: denormalize(current) });
  }

  return segments;
}

export function FileListView(): JSX.Element {
  type ColumnKey = "name" | "type" | "modified" | "size";
  const MIN_COLUMN_WIDTH: Record<ColumnKey, number> = {
    name: 160,
    type: 100,
    modified: 140,
    size: 90,
  };

  const [columnWidths, setColumnWidths] = createSignal<
    Record<ColumnKey, number>
  >({
    name: 420,
    type: 170,
    modified: 220,
    size: 110,
  });
  const [isPathEditMode, setIsPathEditMode] = createSignal(false);
  const [pathDraft, setPathDraft] = createSignal("");
  const [copyState, setCopyState] = createSignal<"idle" | "copied" | "error">(
    "idle",
  );
  const [draggingTabId, setDraggingTabId] = createSignal<string | null>(null);
  const [dropTargetTabId, setDropTargetTabId] = createSignal<string | null>(
    null,
  );

  let removeResizeListeners: (() => void) | null = null;
  let copyStateTimeout: number | undefined;

  const beginResize = (column: ColumnKey, event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = columnWidths()[column];

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const handlePointerMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const nextWidth = Math.max(MIN_COLUMN_WIDTH[column], startWidth + delta);
      setColumnWidths((prev) => ({ ...prev, [column]: nextWidth }));
    };

    const handlePointerUp = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handlePointerMove);
      window.removeEventListener("mouseup", handlePointerUp);
      removeResizeListeners = null;
    };

    window.addEventListener("mousemove", handlePointerMove);
    window.addEventListener("mouseup", handlePointerUp);

    removeResizeListeners = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handlePointerMove);
      window.removeEventListener("mouseup", handlePointerUp);
    };
  };

  onCleanup(() => {
    removeResizeListeners?.();
    if (copyStateTimeout !== undefined) {
      window.clearTimeout(copyStateTimeout);
    }
  });

  let containerRef!: HTMLDivElement;
  let tbodyRef!: HTMLTableSectionElement;
  let breadcrumbInputRef: HTMLInputElement | undefined;

  const scrollRowIntoView = (index: number) => {
    const row = tbodyRef?.querySelector<HTMLTableRowElement>(
      `tr[data-row-index="${index}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  };

  const handleRowClick = (index: number) => {
    fileListActions.selectEntry(index);
    containerRef?.focus({ preventScroll: true });
  };

  const handleRowDblClick = (entry: FileEntry) => {
    if (entry.isDirectory) {
      fileListActions.setFilterText("");
      fileListNavigation.navigate(entry.path);
    }
  };

  const handleContainerKeyDown = (e: KeyboardEvent) => {
    // Tab management shortcuts (work even when no entries or input is focused)
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === "w") {
        // Ctrl+W: Close active tab
        e.preventDefault();
        const activeTabId = directoryTabsStore.state.activeTabId;
        if (activeTabId) {
          directoryTabsStore.closeTab(activeTabId);
          const nextActiveTab = directoryTabsStore.state.tabs.find(
            (tab) => tab.id === directoryTabsStore.state.activeTabId,
          );
          if (
            nextActiveTab &&
            nextActiveTab.path !== explorerStore.state.selectedPath
          ) {
            fileListNavigation.navigate(nextActiveTab.path);
          }
        }
        return;
      }

      if (e.key.toLowerCase() === "n" || e.key.toLowerCase() === "t") {
        // Ctrl+N or Ctrl+T: Open new tab (duplicate current directory)
        e.preventDefault();
        const path =
          explorerStore.state.selectedPath ||
          directoryTabsStore.state.tabs.find(
            (tab) => tab.id === directoryTabsStore.state.activeTabId,
          )?.path;

        if (!path) return;

        const nextTab = directoryTabsStore.openTab(path);
        directoryTabsStore.activateTab(nextTab.id);
        fileListNavigation.navigate(path);
        return;
      }

      if (e.key === "Tab") {
        // Ctrl+Tab: Next tab
        // Ctrl+Shift+Tab: Previous tab
        e.preventDefault();
        const tabs = directoryTabsStore.state.tabs;
        if (tabs.length <= 1) return;

        const currentIndex = tabs.findIndex(
          (tab) => tab.id === directoryTabsStore.state.activeTabId,
        );
        if (currentIndex === -1) return;

        let nextIndex: number;
        if (e.shiftKey) {
          // Previous tab
          nextIndex = currentIndex === 0 ? tabs.length - 1 : currentIndex - 1;
        } else {
          // Next tab
          nextIndex = currentIndex === tabs.length - 1 ? 0 : currentIndex + 1;
        }

        const nextTab = tabs[nextIndex];
        if (nextTab) {
          directoryTabsStore.activateTab(nextTab.id);
          fileListNavigation.navigate(nextTab.path);
        }
        return;
      }
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
      e.preventDefault();
      if (isPathEditMode() && breadcrumbInputRef) {
        breadcrumbInputRef.focus();
        breadcrumbInputRef.select();
        return;
      }
      enterPathEditMode();
      return;
    }

    // Don't intercept when focus is inside the search input
    if ((e.target as HTMLElement).tagName === "INPUT") return;

    const entries = filteredAndSortedEntries();
    if (entries.length === 0) return;

    const current = fileListStore.selectedIndex;

    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        const next =
          current === null ? 0 : Math.min(current + 1, entries.length - 1);
        fileListActions.selectEntry(next);
        scrollRowIntoView(next);
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        const prev =
          current === null ? entries.length - 1 : Math.max(current - 1, 0);
        fileListActions.selectEntry(prev);
        scrollRowIntoView(prev);
        break;
      }
      case "Home": {
        e.preventDefault();
        fileListActions.selectEntry(0);
        scrollRowIntoView(0);
        break;
      }
      case "End": {
        e.preventDefault();
        const last = entries.length - 1;
        fileListActions.selectEntry(last);
        scrollRowIntoView(last);
        break;
      }
      case "Enter": {
        if (current !== null) {
          e.preventDefault();
          const entry = entries[current];
          if (entry?.isDirectory) {
            fileListActions.setFilterText("");
            fileListNavigation.navigate(entry.path);
          }
        }
        break;
      }
      case "Escape": {
        fileListActions.selectEntry(null);
        break;
      }
    }
  };

  // Reactive auto-load: re-runs whenever explorerStore.state.selectedPath changes.
  // Runs unconditionally so the effect is always tracked reactively. IPC is only
  // invoked when running inside Tauri; the web build shows an empty/hint state.
  // Avoid async/await inside createEffect — use .then/.catch so Solid tracks the
  // synchronous reactive read before any suspension point.
  createEffect(() => {
    const path = explorerStore.state.selectedPath;
    if (!path || !isTauriRuntime()) {
      fileListActions.setEntries([]);
      return;
    }
    fileListActions.setLoading(true);
    invoke<DirectoryListing>("list_directory", { path })
      .then((result) => fileListActions.setEntries(result.entries))
      .catch((err) => fileListActions.setError(String(err)));
  });

  // Keep tabs synchronized with whichever directory is currently active.
  createEffect(() => {
    const path = explorerStore.state.selectedPath;
    if (!path) return;
    directoryTabsStore.ensureTab(path);
  });

  const handleSort = (column: SortBy) => {
    if (fileListStore.sortBy === column) {
      fileListActions.toggleSortDir();
    } else {
      fileListActions.setSortBy(column);
    }
  };

  const sortArrow = (column: SortBy) =>
    fileListStore.sortBy === column ? (
      <span class="file-list-sort-arrow">
        {fileListStore.sortAsc ? "↑" : "↓"}
      </span>
    ) : null;

  const currentPath = () => explorerStore.state.selectedPath ?? "";

  const breadcrumbSegments = () => {
    const path = currentPath();
    return path ? buildBreadcrumbSegments(path) : [];
  };

  const handleBreadcrumbClick = (path: string) => {
    fileListNavigation.navigate(path);
  };

  const handleTabClick = (tabId: string) => {
    const tab = directoryTabsStore.state.tabs.find((item) => item.id === tabId);
    if (!tab) return;
    directoryTabsStore.activateTab(tabId);
    fileListNavigation.navigate(tab.path);
  };

  const handleTabClose = (tabId: string, event: MouseEvent) => {
    event.stopPropagation();
    directoryTabsStore.closeTab(tabId);
    const nextActiveTab = directoryTabsStore.state.tabs.find(
      (tab) => tab.id === directoryTabsStore.state.activeTabId,
    );
    if (
      nextActiveTab &&
      nextActiveTab.path !== explorerStore.state.selectedPath
    ) {
      fileListNavigation.navigate(nextActiveTab.path);
    }
  };

  let dragStartX = 0;
  let isDragThresholdMet = false;

  const handleTabMouseDown = (tabId: string, event: MouseEvent) => {
    if (directoryTabsStore.state.tabs.length <= 1) return;
    if ((event.target as HTMLElement).closest(".file-list-tab-close")) return;

    dragStartX = event.clientX;
    isDragThresholdMet = false;
    setDraggingTabId(tabId);

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const distance = Math.abs(moveEvent.clientX - dragStartX);
      if (distance > 5 && !isDragThresholdMet) {
        isDragThresholdMet = true;
      }
    };

    const handleMouseUp = () => {
      setDraggingTabId(null);
      setDropTargetTabId(null);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const handleTabMouseEnter = (tabId: string) => {
    if (!draggingTabId() || !isDragThresholdMet) {
      setDropTargetTabId(null);
      return;
    }
    if (draggingTabId() !== tabId) {
      setDropTargetTabId(tabId);
    }
  };

  const handleTabMouseLeave = () => {
    setDropTargetTabId(null);
  };

  const handleTabMouseUp = (targetTabId: string) => {
    const sourceTabId = draggingTabId();
    if (!sourceTabId || sourceTabId === targetTabId) {
      setDraggingTabId(null);
      setDropTargetTabId(null);
      return;
    }

    if (isDragThresholdMet) {
      directoryTabsStore.reorderTabs(sourceTabId, targetTabId);
    }
    setDraggingTabId(null);
    setDropTargetTabId(null);
  };

  const setCopyFeedback = (state: "idle" | "copied" | "error") => {
    setCopyState(state);
    if (copyStateTimeout !== undefined) {
      window.clearTimeout(copyStateTimeout);
    }
    if (state !== "idle") {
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
    fileListActions.setFilterText("");
    fileListNavigation.navigate(nextPath);
  };

  const handleBreadcrumbAreaClick: JSX.EventHandler<HTMLElement, MouseEvent> = (
    event,
  ) => {
    const target = event.target as HTMLElement;
    if (
      target.closest(".file-list-breadcrumb-segment") ||
      target.closest(".file-list-breadcrumb-action") ||
      target.closest(".file-list-breadcrumb-input")
    ) {
      return;
    }
    enterPathEditMode();
  };

  createEffect(() => {
    if (isPathEditMode() && breadcrumbInputRef) {
      breadcrumbInputRef.focus();
      breadcrumbInputRef.select();
    }
  });

  return (
    <div
      ref={containerRef}
      class="file-list-container"
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
    >
      <div class="file-list-search-bar">
        <input
          type="text"
          class="file-list-search-input"
          placeholder="Filter by regex (e.g., '^.*\\.ts$' for TypeScript files)"
          value={fileListStore.filterText}
          onInput={(e) =>
            fileListActions.setFilterText((e.target as HTMLInputElement).value)
          }
        />
        {fileListStore.filterText && (
          <button
            type="button"
            class="file-list-search-clear"
            title="Clear search"
            onClick={() => fileListActions.setFilterText("")}
          >
            ✕
          </button>
        )}
      </div>

      <Show when={directoryTabsStore.state.tabs.length > 0}>
        <div
          class="file-list-tabs"
          role="tablist"
          aria-label="Open directories"
        >
          <For each={directoryTabsStore.state.tabs}>
            {(tab) => {
              const isActive = () =>
                directoryTabsStore.state.activeTabId === tab.id;
              const canClose = () => directoryTabsStore.state.tabs.length > 1;
              const isDragging = () => draggingTabId() === tab.id;
              const isDropTarget = () => dropTargetTabId() === tab.id;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive()}
                  class={`file-list-tab${isActive() ? " is-active" : ""}${isDragging() ? " is-dragging" : ""}${isDropTarget() ? " is-drop-target" : ""}`}
                  onClick={() => handleTabClick(tab.id)}
                  onMouseDown={(event) => handleTabMouseDown(tab.id, event)}
                  onMouseEnter={() => handleTabMouseEnter(tab.id)}
                  onMouseLeave={handleTabMouseLeave}
                  onMouseUp={() => handleTabMouseUp(tab.id)}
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
        </div>
      </Show>

      <Show when={breadcrumbSegments().length > 0}>
        <nav
          class="file-list-breadcrumb"
          aria-label="Current directory path"
          onClick={handleBreadcrumbAreaClick}
        >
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
                      >
                        {segment.label}
                      </button>
                      <Show when={!isLast()}>
                        <span
                          class="file-list-breadcrumb-sep"
                          aria-hidden="true"
                        >
                          /
                        </span>
                      </Show>
                    </>
                  );
                }}
              </For>
            </div>
          </Show>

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
        </nav>
      </Show>

      <Show when={fileListStore.isLoading}>
        <div class="file-list-loading">
          <div class="file-list-spinner" />
          <div class="file-list-loading-text">Loading...</div>
        </div>
      </Show>

      <Show when={fileListStore.loadError}>
        <div class="file-list-error">
          <div class="file-list-error-icon">⚠️</div>
          <div class="file-list-error-title">Failed to load directory</div>
          <div class="file-list-error-message">{fileListStore.loadError}</div>
        </div>
      </Show>

      <Show
        when={
          !fileListStore.isLoading &&
          !fileListStore.loadError &&
          fileListStore.entries.length === 0
        }
      >
        <div class="file-list-empty">
          <div class="file-list-empty-icon">📁</div>
          <div class="file-list-empty-title">No files</div>
          <div class="file-list-empty-hint">
            {explorerStore.state.selectedPath
              ? isTauriRuntime()
                ? "This directory is empty"
                : "File listing only available in Tauri desktop app"
              : "Select a directory to view files"}
          </div>
        </div>
      </Show>

      <Show
        when={
          !fileListStore.isLoading &&
          !fileListStore.loadError &&
          fileListStore.entries.length > 0 &&
          filteredAndSortedEntries().length === 0
        }
      >
        <div class="file-list-empty">
          <div class="file-list-empty-icon">🔍</div>
          <div class="file-list-empty-title">No matches</div>
          <div class="file-list-empty-hint">
            No files match the filter pattern "{fileListStore.filterText}"
          </div>
        </div>
      </Show>

      <Show
        when={
          !fileListStore.isLoading &&
          !fileListStore.loadError &&
          fileListStore.entries.length > 0 &&
          filteredAndSortedEntries().length > 0
        }
      >
        <div class="file-list-table-wrap">
          <table class="file-list-table">
            <colgroup>
              <col style={{ width: `${columnWidths().name}px` }} />
              <col style={{ width: `${columnWidths().type}px` }} />
              <col style={{ width: `${columnWidths().modified}px` }} />
              <col style={{ width: `${columnWidths().size}px` }} />
            </colgroup>
            <thead>
              <tr class="file-list-header-row">
                <th class="file-list-column file-list-column-name">
                  <button
                    type="button"
                    class="file-list-column-btn"
                    onClick={() => handleSort("name")}
                  >
                    <span class="file-list-column-label">Name</span>
                    {sortArrow("name")}
                  </button>
                  <div
                    class="file-list-resize-handle"
                    role="separator"
                    aria-orientation="vertical"
                    onMouseDown={(event) => beginResize("name", event)}
                  />
                </th>
                <th class="file-list-column file-list-column-type">
                  <button
                    type="button"
                    class="file-list-column-btn"
                    onClick={() => handleSort("type")}
                  >
                    <span class="file-list-column-label">Type</span>
                    {sortArrow("type")}
                  </button>
                  <div
                    class="file-list-resize-handle"
                    role="separator"
                    aria-orientation="vertical"
                    onMouseDown={(event) => beginResize("type", event)}
                  />
                </th>
                <th class="file-list-column file-list-column-modified">
                  <button
                    type="button"
                    class="file-list-column-btn"
                    onClick={() => handleSort("modified")}
                  >
                    <span class="file-list-column-label">Modified</span>
                    {sortArrow("modified")}
                  </button>
                  <div
                    class="file-list-resize-handle"
                    role="separator"
                    aria-orientation="vertical"
                    onMouseDown={(event) => beginResize("modified", event)}
                  />
                </th>
                <th class="file-list-column file-list-column-size">
                  <button
                    type="button"
                    class="file-list-column-btn file-list-column-btn-size"
                    onClick={() => handleSort("size")}
                  >
                    <span class="file-list-column-label">Size</span>
                    {sortArrow("size")}
                  </button>
                  <div
                    class="file-list-resize-handle"
                    role="separator"
                    aria-orientation="vertical"
                    onMouseDown={(event) => beginResize("size", event)}
                  />
                </th>
              </tr>
            </thead>
            <tbody ref={tbodyRef}>
              <For each={filteredAndSortedEntries()}>
                {(entry, index) => (
                  <tr
                    data-row-index={index()}
                    aria-selected={fileListStore.selectedIndex === index()}
                    class={`file-list-row${
                      fileListStore.selectedIndex === index() ? " selected" : ""
                    }${entry.isDirectory ? " is-directory" : ""}`}
                    onClick={() => handleRowClick(index())}
                    onDblClick={() => handleRowDblClick(entry)}
                  >
                    <td class="file-list-cell file-list-cell-name">
                      <span class="file-list-icon">
                        {entry.isDirectory ? "📁" : "📄"}
                      </span>
                      <span class="file-list-name">{entry.name}</span>
                    </td>
                    <td class="file-list-cell file-list-cell-type">
                      {entry.isDirectory ? "Folder" : inferFileType(entry.name)}
                    </td>
                    <td class="file-list-cell file-list-cell-modified">
                      {formatModified(entry.modified)}
                    </td>
                    <td class="file-list-cell file-list-cell-size">
                      {entry.isDirectory ? "—" : formatSize(entry.size)}
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
        <div class="file-list-footer">
          {filteredAndSortedEntries().length} item
          {filteredAndSortedEntries().length !== 1 ? "s" : ""}
          {fileListStore.selectedIndex !== null ? " · 1 selected" : ""}
        </div>
      </Show>
    </div>
  );
}
