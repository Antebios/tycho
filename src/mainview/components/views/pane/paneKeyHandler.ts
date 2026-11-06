import type { FileEntry } from "../../../../types/tauri.types";
import { resolvePaneKey } from "../../../utils/paneKeyboard";

export interface PaneKeySelection {
  selectEntry: (index: number) => void;
  selectRange: (index: number) => void;
  moveCursor: (index: number) => void;
  toggleCursorSelection: () => void;
  selectAll: (count: number) => void;
  clearSelection: () => void;
}

export interface PaneKeyHandlerOptions {
  /** The secondary pane is nested in the primary pane's DOM, so it stops propagation. */
  isolateEvents: boolean;
  /** Marks this pane as focused before path-row actions. */
  focusPane?: () => void;
  /** While true (an operation dialog is open), only `Ctrl+L` is handled. */
  isModalOpen?: () => boolean;
  focusOrEnterPathEdit: () => void;
  openCurrentFolderList: () => void;
  /** Tree view handlers; each returns true when it consumed the key. */
  treeKeys: Array<(event: KeyboardEvent) => boolean>;
  entries: () => FileEntry[];
  selectedIndex: () => number | null;
  selection: PaneKeySelection;
  getSelectedEntries: () => FileEntry[];
  copy: (entries: FileEntry[]) => void;
  cut: (entries: FileEntry[]) => void;
  currentPath: () => string;
  canPaste: () => boolean;
  paste: (directory: string) => void;
  /** Returns true when a rename started. */
  rename: () => boolean;
  /** Returns true when a delete confirmation opened. */
  remove: (permanent: boolean) => boolean;
  openEntry: (entry: FileEntry) => void;
  goUp: () => void;
  goBack: () => void;
  goForward: () => void;
  pageStep: () => number;
  scrollRowIntoView: (index: number) => void;
}

const isMod = (event: KeyboardEvent) => event.ctrlKey || event.metaKey;
const isModLetter = (event: KeyboardEvent, letter: string) =>
  isMod(event) && event.key.toLowerCase() === letter;

/**
 * Keydown dispatcher shared by both file panes. Order: path row, guards,
 * Tree view, clipboard and selection shortcuts, rename and delete, then the
 * cursor model from `resolvePaneKey`.
 */
export function createPaneKeyHandler(options: PaneKeyHandlerOptions) {
  const stop = (event: KeyboardEvent) => {
    if (options.isolateEvents) event.stopPropagation();
  };
  const consume = (event: KeyboardEvent) => {
    event.preventDefault();
    stop(event);
  };

  return (event: KeyboardEvent) => {
    if (isModLetter(event, "l") && !event.shiftKey && !event.altKey) {
      consume(event);
      options.focusPane?.();
      options.focusOrEnterPathEdit();
      return;
    }

    if (options.isModalOpen?.()) return;
    if ((event.target as HTMLElement | null)?.tagName === "INPUT") return;

    if (event.altKey && !isMod(event) && !event.shiftKey && event.key === "ArrowDown") {
      consume(event);
      options.focusPane?.();
      options.openCurrentFolderList();
      return;
    }

    // A focused button or select handles its own Enter/Space.
    if (
      (event.key === "Enter" || event.key === " ") &&
      (event.target as HTMLElement | null)?.closest?.("button, select, textarea")
    ) {
      return;
    }

    if (options.treeKeys.some((handle) => handle(event))) return;

    if (isModLetter(event, "c") || isModLetter(event, "x")) {
      stop(event);
      const selected = options.getSelectedEntries();
      if (selected.length === 0) return;
      event.preventDefault();
      if (event.key.toLowerCase() === "c") options.copy(selected);
      else options.cut(selected);
      return;
    }

    if (isModLetter(event, "v")) {
      stop(event);
      const directory = options.currentPath();
      if (directory && options.canPaste()) {
        event.preventDefault();
        options.paste(directory);
      }
      return;
    }

    if (isModLetter(event, "a")) {
      stop(event);
      const count = options.entries().length;
      if (count > 0) {
        event.preventDefault();
        options.selection.selectAll(count);
      }
      return;
    }

    if (event.key === "F2" || event.key === "Delete") {
      stop(event);
      const started =
        event.key === "F2" ? options.rename() : options.remove(event.shiftKey);
      if (started) event.preventDefault();
      return;
    }

    if (event.key === "Escape") {
      stop(event);
      options.selection.clearSelection();
      return;
    }

    const entries = options.entries();
    const current = options.selectedIndex();
    const pageKey = event.key === "PageUp" || event.key === "PageDown";
    const action = resolvePaneKey(event, current, entries.length, pageKey ? options.pageStep() : 1);
    if (!action) return;
    consume(event);
    switch (action.kind) {
      case "move":
        if (action.mode === "extend") options.selection.selectRange(action.index);
        else if (action.mode === "cursor") options.selection.moveCursor(action.index);
        else options.selection.selectEntry(action.index);
        options.scrollRowIntoView(action.index);
        break;
      case "toggleCursor":
        options.selection.toggleCursorSelection();
        break;
      case "open": {
        const entry = current === null ? undefined : entries[current];
        if (entry) options.openEntry(entry);
        break;
      }
      case "parent":
        options.goUp();
        break;
      case "back":
        options.goBack();
        break;
      case "forward":
        options.goForward();
        break;
    }
  };
}
