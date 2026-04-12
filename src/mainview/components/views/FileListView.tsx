import { Show, For, createEffect } from "solid-js";
import type { JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import {
  fileListStore,
  fileListActions,
  sortedEntries,
  formatSize,
  formatModified,
  type SortBy,
} from "../../state/fileListStore";
import { explorerStore } from "../../state/explorerStore";
import { isTauriRuntime } from "../../utils/tauri";
import type { DirectoryListing } from "../../../types/tauri.types";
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
    <div class="file-list-container">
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
          fileListStore.entries.length > 0
        }
      >
        <div class="file-list-table-wrap">
          <table class="file-list-table">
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
                </th>
              </tr>
            </thead>
            <tbody>
              <For each={sortedEntries()}>
                {(entry, index) => (
                  <tr
                    class={`file-list-row${
                      fileListStore.selectedIndex === index() ? " selected" : ""
                    }${entry.isDirectory ? " is-directory" : ""}`}
                    onClick={() => fileListActions.selectEntry(index())}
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
          {sortedEntries().length} item
          {sortedEntries().length !== 1 ? "s" : ""}
        </div>
      </Show>
    </div>
  );
}
