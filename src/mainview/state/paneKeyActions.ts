import type { FileEntry } from "../../types/tauri.types";
import { paneStore } from "./paneStore";

/**
 * Cursor-level actions each file pane registers for the keybinding service
 * (ADR-030 decision 3). They act on the pane's own cursor, so they live with
 * the pane rather than in `paneCommandHandlers`.
 */
export interface PaneKeyActions {
  /**
   * The items commands act on: the selection (Tree view's nested highlight
   * included). With the Commander keymap an empty selection falls back to
   * the cursor item.
   */
  selectedEntries: () => FileEntry[];
  /** Does not promote the Commander cursor to a selection. */
  explicitSelection: () => FileEntry[];
  cursorEntry: () => FileEntry | undefined;
  restoreNestedSelection: (paths: ReadonlySet<string>, cursor: string | null) => boolean;
  /** Enter: opens the cursor item; Tree view opens the active row. */
  openCursor: () => void;
  /** Ctrl+Space (Commander: Space): selects or unselects the cursor item. */
  toggleCursor: () => void;
  /** Commander Insert: toggles the cursor item, then moves the cursor down. */
  markAndMoveDown: () => void;
  /** Alt+Down: lists the current folder's subfolders. */
  openFolderList: () => void;
  /** Commander F4: opens the cursor file with its default application. */
  editCursor: () => void;
  /** Escape: clears the selection (marks) and keeps the cursor where it is. */
  clearSelection: () => void;
}

type PaneId = "primary" | "secondary";

const registered: Partial<Record<PaneId, PaneKeyActions>> = {};

export const paneKeyActions = {
  register(pane: PaneId, actions: PaneKeyActions): () => void {
    registered[pane] = actions;
    return () => {
      if (registered[pane] === actions) delete registered[pane];
    };
  },

  forPane(pane: PaneId): PaneKeyActions | undefined {
    return registered[pane];
  },

  /** The focused pane's actions; the secondary pane counts only while split. */
  focused(): PaneKeyActions | undefined {
    const pane =
      paneStore.state.orientation !== "single" && paneStore.state.focusedPane === "secondary"
        ? "secondary"
        : "primary";
    return registered[pane];
  },
};
