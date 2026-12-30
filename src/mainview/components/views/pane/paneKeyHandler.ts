import type { FileEntry } from "../../../../types/tauri.types";
import type { PaneKeyActions } from "../../../state/paneKeyActions";
import { nextCursorIndex, resolvePaneKey } from "../../../utils/paneKeyboard";

export interface PaneKeySelection {
  selectEntry: (index: number) => void;
  selectRange: (index: number) => void;
  moveCursor: (index: number) => void;
  toggleCursorSelection: () => void;
  selectAll: (count: number) => void;
  clearSelection: () => void;
}

/** The pane's Tree view keyboard (see `createPaneTreeKeyboard`). */
export interface PaneTreeKeys {
  handleArrowKey: (event: KeyboardEvent) => boolean;
  openActive: () => boolean;
  toggleActive: () => boolean;
  moveCursorBy: (direction: 1 | -1) => boolean;
  /** The active Tree view row's entry, or `null` outside Tree view. */
  activeEntry: () => FileEntry | null;
  restoreNestedSelection?: (paths: ReadonlySet<string>, cursor: string | null) => boolean;
}

export interface PaneKeyHandlerOptions {
  /** The secondary pane is nested in the primary pane's DOM, so it stops propagation. */
  isolateEvents: boolean;
  /** Marks this pane as focused before path-row actions. */
  focusPane?: () => void;
  /** While true (an operation dialog is open), the pane ignores keys. */
  isModalOpen?: () => boolean;
  openCurrentFolderList: () => void;
  tree?: PaneTreeKeys;
  entries: () => FileEntry[];
  selectedIndex: () => number | null;
  selection: PaneKeySelection;
  /** The pane's selection, including Tree view's nested highlight. */
  getSelectedEntries: () => FileEntry[];
  openEntry: (entry: FileEntry) => void;
  pageStep: () => number;
  scrollRowIntoView: (index: number) => void;
  /** `mark` (Commander keymap): plain arrows move only the cursor. */
  cursorModel?: () => "select" | "mark";
}

/**
 * Keyboard model shared by both file panes. Shortcuts are commands that the
 * keybinding service dispatches (ADR-030); the pane keeps cursor movement
 * and Tree view arrows, and exposes cursor-level `actions` for commands.
 */
export function createPaneKeyHandler(options: PaneKeyHandlerOptions) {
  const cursorEntry = (): FileEntry | undefined => {
    const treeEntry = options.tree?.activeEntry();
    if (treeEntry) return treeEntry;
    const current = options.selectedIndex();
    return current === null ? undefined : options.entries()[current];
  };

  const actions: PaneKeyActions = {
    cursorEntry,
    explicitSelection: options.getSelectedEntries,
    restoreNestedSelection: (paths, cursor) =>
      options.tree?.restoreNestedSelection?.(paths, cursor) ?? false,
    selectedEntries: () => {
      const selected = options.getSelectedEntries();
      if (selected.length > 0 || options.cursorModel?.() !== "mark") return selected;
      const entry = cursorEntry();
      return entry ? [entry] : [];
    },
    openCursor: () => {
      if (options.tree?.openActive()) return;
      const entry = cursorEntry();
      if (entry) options.openEntry(entry);
    },
    toggleCursor: () => {
      if (options.tree?.toggleActive()) return;
      if (options.selectedIndex() !== null) options.selection.toggleCursorSelection();
    },
    markAndMoveDown: () => {
      actions.toggleCursor();
      if (options.tree?.moveCursorBy(1)) return;
      const next = nextCursorIndex(options.selectedIndex(), options.entries().length, "ArrowDown", 1);
      if (next === null) return;
      options.selection.moveCursor(next);
      options.scrollRowIntoView(next);
    },
    openFolderList: () => {
      options.focusPane?.();
      options.openCurrentFolderList();
    },
    editCursor: () => {
      const entry = cursorEntry();
      if (entry && !entry.isDirectory) options.openEntry(entry);
    },
    clearSelection: () => {
      const cursor = options.selectedIndex();
      options.selection.clearSelection();
      if (cursor !== null) options.selection.moveCursor(cursor);
    },
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (options.isModalOpen?.()) return;
    if ((event.target as HTMLElement | null)?.tagName === "INPUT") return;
    if (options.tree?.handleArrowKey(event)) return;

    const pageKey = event.key === "PageUp" || event.key === "PageDown";
    const action = resolvePaneKey(
      event,
      options.selectedIndex(),
      options.entries().length,
      pageKey ? options.pageStep() : 1,
      options.cursorModel?.() ?? "select",
    );
    if (action?.kind !== "move") return;
    event.preventDefault();
    if (options.isolateEvents) event.stopPropagation();
    if (action.mode === "extend") options.selection.selectRange(action.index);
    else if (action.mode === "cursor") options.selection.moveCursor(action.index);
    else options.selection.selectEntry(action.index);
    options.scrollRowIntoView(action.index);
  };

  return { onKeyDown, actions };
}
