import type { FileEntry } from "../../../../types/tauri.types";
import type { ViewMode } from "../../../state/settingsStore";
import type { ListerTreeItem } from "../../../utils/listerPresentationHelpers";

/** One row of a pane's flattened, expansion-aware Tree view. */
export type PaneTreeRow =
  | (Extract<ListerTreeItem, { type: "group" }> & { depth: number })
  | (Extract<ListerTreeItem, { type: "entry" }> & {
      depth: number;
      /** Index into the pane's top-level entries, or -1 for nested rows. */
      topLevelIndex: number;
    });

export interface PaneTreeSelection {
  selectEntry: (index: number) => void;
  clearSelection: () => void;
  moveCursor: (index: number) => void;
  toggleCursorSelection: () => void;
}

export interface PaneTreeKeyboardOptions {
  viewMode: () => ViewMode;
  rows: () => PaneTreeRow[];
  selectedIndex: () => number | null;
  selection: PaneTreeSelection;
  cursorPath: () => string | null;
  setCursorPath: (path: string | null) => void;
  highlightedPath: () => string | null;
  setHighlightedPath: (path: string | null) => void;
  isExpanded: (path: string) => boolean;
  toggleExpand: (entry: FileEntry) => void;
  openEntry: (entry: FileEntry) => void;
  scrollRowIntoView: (path: string) => void;
  announce: (message: string) => void;
  /** The secondary pane is nested in the primary pane's DOM, so it stops propagation. */
  isolateEvents: boolean;
  /** Commander keymap: plain Up/Down move only the cursor, as Ctrl does. */
  cursorOnly?: () => boolean;
}

/** First entry row at or after `startIndex` in `direction`, skipping group headers. */
export function findTreeEntryRowIndex(
  rows: PaneTreeRow[],
  startIndex: number,
  direction: 1 | -1,
): number | null {
  for (let index = startIndex; index >= 0 && index < rows.length; index += direction) {
    if (rows[index]?.type === "entry") return index;
  }
  return null;
}

/**
 * Keyboard model for a pane's Tree view. Top-level rows use the pane's
 * index-based selection; nested rows use a single highlighted path. A
 * keyboard cursor path (Ctrl+Arrow) moves focus without changing selection.
 */
export function createPaneTreeKeyboard(options: PaneTreeKeyboardOptions) {
  const handled = (event: KeyboardEvent) => {
    event.preventDefault();
    if (options.isolateEvents) event.stopPropagation();
  };

  /** Index of the active row: the cursor row, else the nested highlight, else the selection. */
  const activeRowIndex = (rows: PaneTreeRow[]): number | null => {
    const cursorPath = options.cursorPath();
    if (cursorPath !== null) {
      const index = rows.findIndex((row) => row.type === "entry" && row.entry.path === cursorPath);
      if (index >= 0) return index;
    }
    const highlighted = options.highlightedPath();
    if (highlighted !== null) {
      const index = rows.findIndex((row) => row.type === "entry" && row.entry.path === highlighted);
      return index >= 0 ? index : null;
    }
    const selected = options.selectedIndex();
    if (selected === null) return null;
    const index = rows.findIndex((row) => row.type === "entry" && row.topLevelIndex === selected);
    return index >= 0 ? index : null;
  };

  const selectRowAt = (rows: PaneTreeRow[], index: number) => {
    const row = rows[index];
    if (!row || row.type === "group") return;
    options.setCursorPath(null);
    if (row.topLevelIndex >= 0) {
      options.setHighlightedPath(null);
      options.selection.selectEntry(row.topLevelIndex);
    } else {
      options.selection.clearSelection();
      options.setHighlightedPath(row.entry.path);
    }
    options.scrollRowIntoView(row.entry.path);
    options.announce(`Selected ${row.entry.name}`);
  };

  const moveCursorTo = (rows: PaneTreeRow[], index: number) => {
    const row = rows[index];
    if (!row || row.type === "group") return;
    options.setCursorPath(row.entry.path);
    if (row.topLevelIndex >= 0) options.selection.moveCursor(row.topLevelIndex);
    options.scrollRowIntoView(row.entry.path);
    options.announce(`Cursor on ${row.entry.name}`);
  };

  /** The active row when it is an entry, in Tree view only. */
  const activeEntry = () => {
    if (options.viewMode() !== "tree") return null;
    const rows = options.rows();
    const index = activeRowIndex(rows);
    const row = index === null ? undefined : rows[index];
    return row?.type === "entry" ? row : null;
  };

  /** Enter: opens the active row, nested or not. Returns false outside Tree view. */
  const openActive = (): boolean => {
    const row = activeEntry();
    if (!row) return false;
    options.openEntry(row.entry);
    return true;
  };

  /** Ctrl+Space: toggles the active row. Returns false outside Tree view. */
  const toggleActive = (): boolean => {
    const row = activeEntry();
    if (!row) return false;
    if (row.topLevelIndex >= 0) {
      options.setHighlightedPath(null);
      options.selection.moveCursor(row.topLevelIndex);
      options.selection.toggleCursorSelection();
    } else if (options.highlightedPath() === row.entry.path) {
      options.setHighlightedPath(null);
    } else {
      // Nested rows support only a single highlight, as with clicks.
      options.selection.clearSelection();
      options.setHighlightedPath(row.entry.path);
    }
    return true;
  };

  /** Moves only the cursor to the next entry row. Returns false outside Tree view. */
  const moveCursorBy = (direction: 1 | -1): boolean => {
    if (options.viewMode() !== "tree") return false;
    const rows = options.rows();
    const activeIndex = activeRowIndex(rows);
    const startIndex =
      activeIndex === null ? (direction === 1 ? 0 : rows.length - 1) : activeIndex + direction;
    const nextIndex = findTreeEntryRowIndex(rows, startIndex, direction);
    if (nextIndex !== null) moveCursorTo(rows, nextIndex);
    return true;
  };

  /** Up/Down move through the flattened rows; Right/Left expand/collapse a folder. */
  const handleArrowKey = (event: KeyboardEvent): boolean => {
    if (
      options.viewMode() !== "tree" ||
      event.altKey ||
      !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)
    ) {
      return false;
    }
    const rows = options.rows();
    if (rows.length === 0) return true;
    handled(event);
    const activeIndex = activeRowIndex(rows);

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const startIndex =
        activeIndex === null ? (direction === 1 ? 0 : rows.length - 1) : activeIndex + direction;
      const nextIndex = findTreeEntryRowIndex(rows, startIndex, direction);
      if (nextIndex === null) return true;
      if (event.ctrlKey || event.metaKey || options.cursorOnly?.()) moveCursorTo(rows, nextIndex);
      else selectRowAt(rows, nextIndex);
      return true;
    }

    const row = activeIndex === null ? undefined : rows[activeIndex];
    if (row?.type === "entry" && row.entry.isDirectory) {
      const expanded = options.isExpanded(row.entry.path);
      if ((event.key === "ArrowRight" && !expanded) || (event.key === "ArrowLeft" && expanded)) {
        options.toggleExpand(row.entry);
      }
    }
    return true;
  };

  return {
    restoreNestedSelection(paths: ReadonlySet<string>, cursor: string | null) {
      if (options.viewMode() !== "tree") return false;
      const rows = options.rows();
      const nested = rows.find((row) =>
        row.type === "entry" && row.topLevelIndex < 0 && paths.has(row.entry.path),
      );
      const highlighted = nested?.type === "entry" ? nested.entry.path : null;
      options.setHighlightedPath(highlighted);
      options.setCursorPath(rows.some((row) =>
        row.type === "entry" && row.topLevelIndex < 0 && row.entry.path === cursor,
      ) ? cursor : null);
      return highlighted !== null;
    },
    activeRowIndex,
    selectRowAt,
    moveCursorTo,
    openActive,
    toggleActive,
    moveCursorBy,
    activeEntry: (): FileEntry | null => activeEntry()?.entry ?? null,
    handleArrowKey,
  };
}
