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

  let removeResizeListeners: (() => void) | null = null;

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
  });

  let containerRef!: HTMLDivElement;
  let tbodyRef!: HTMLTableSectionElement;

  const scrollRowIntoView = (index: number) => {
    const row = tbodyRef?.querySelector<HTMLTableRowElement>(
      `tr[data-row-index="${index}"]`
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
