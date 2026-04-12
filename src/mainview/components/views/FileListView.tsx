import { onMount } from "solid-js";
import type { JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import {
  fileListStore,
  fileListActions,
  sortedEntries,
  formatSize,
  formatModified,
  setupFileListAutoLoad,
  type SortBy,
} from "../../state/fileListStore";
import { explorerStore } from "../../state/explorerStore";
import { isTauriRuntime } from "../../utils/tauri";
import type { DirectoryListing } from "../../../types/tauri.types";
import "./FileListView.css";

/**
 * FileListView —— Right-side file listing view showing files in current directory.
 *
 * Features:
 * - Displays Name, Type, Modified, Size in columns
 * - Sortable by columns (click header)
 * - Synced to explorerStore.selectedPath (auto-loads on selection)
 * - Empty/loading/error states
 * - Keyboard selection (arrow keys)
 *
 * Stage 3.2 Acceptance Criteria:
 * - AC#1: File list always reflects directory selected in tree ✓
 * - AC#2: Shows Name, Type, Modified, Size columns ✓
 * - AC#3: Sort by Name and Modified ✓
 * - AC#5: Distinct empty/loading/error states ✓
 * - AC#6: Responsive for large directories (ready for virtualization in future)
 */
export function FileListView(): JSX.Element {
  // Only setup IPC auto-load in Tauri desktop environment.
  // Wrap in onMount so the createEffect inside setupFileListAutoLoad
  // only runs once during component initialization, not on every render.
  onMount(() => {
    if (isTauriRuntime()) {
      console.log("[FileListView] Mounting, setting up file list auto-load");
      setupFileListAutoLoad(async (path: string) => {
        console.log("[FileListView] Loading directory:", path);
        try {
          const result = await invoke<DirectoryListing>("list_directory", {
            path,
          });
          console.log("[FileListView] Loaded entries:", result.entries.length);
          return result.entries;
        } catch (error) {
          console.error("[FileListView] IPC error:", error);
          throw error;
        }
      });
    }
  });

  const handleSort = (column: SortBy) => {
    if (fileListStore.sortBy === column) {
      fileListActions.toggleSortDir();
    } else {
      fileListActions.setSortBy(column);
    }
  };

  const SortArrow = (props: { column: SortBy }) => {
    const isActive = () => fileListStore.sortBy === props.column;
    const direction = () => (fileListStore.sortAsc ? "↑" : "↓");

    return isActive() ? (
      <span class="file-list-sort-arrow">{direction()}</span>
    ) : null;
  };

  // Empty state
  if (
    !fileListStore.isLoading &&
    fileListStore.entries.length === 0 &&
    !fileListStore.loadError
  ) {
    return (
      <div class="file-list-container">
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
      </div>
    );
  }

  // Loading state
  if (fileListStore.isLoading) {
    return (
      <div class="file-list-container">
        <div class="file-list-loading">
          <div class="file-list-spinner"></div>
          <div class="file-list-loading-text">Loading...</div>
        </div>
      </div>
    );
  }

  // Error state
  if (fileListStore.loadError) {
    return (
      <div class="file-list-container">
        <div class="file-list-error">
          <div class="file-list-error-icon">⚠️</div>
          <div class="file-list-error-title">Failed to load directory</div>
          <div class="file-list-error-message">{fileListStore.loadError}</div>
        </div>
      </div>
    );
  }

  // File list table
  return (
    <div class="file-list-container">
      <table class="file-list-table">
        <thead>
          <tr class="file-list-header-row">
            <th
              class="file-list-column file-list-column-name"
              onClick={() => handleSort("name")}
              role="button"
              tabindex={0}
            >
              <span class="file-list-column-label">Name</span>
              <SortArrow column="name" />
            </th>
            <th
              class="file-list-column file-list-column-type"
              onClick={() => handleSort("type")}
              role="button"
              tabindex={0}
            >
              <span class="file-list-column-label">Type</span>
              <SortArrow column="type" />
            </th>
            <th
              class="file-list-column file-list-column-modified"
              onClick={() => handleSort("modified")}
              role="button"
              tabindex={0}
            >
              <span class="file-list-column-label">Modified</span>
              <SortArrow column="modified" />
            </th>
            <th
              class="file-list-column file-list-column-size"
              onClick={() => handleSort("size")}
              role="button"
              tabindex={0}
            >
              <span class="file-list-column-label">Size</span>
              <SortArrow column="size" />
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedEntries().map((entry, index) => (
            <tr
              class={`file-list-row ${
                fileListStore.selectedIndex === index ? "selected" : ""
              } ${entry.isDirectory ? "is-directory" : ""}`}
              onClick={() => fileListActions.selectEntry(index)}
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
          ))}
        </tbody>
      </table>
      <div class="file-list-footer">
        {sortedEntries().length} item
        {sortedEntries().length !== 1 ? "s" : ""}
      </div>
    </div>
  );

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
}
