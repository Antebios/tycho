import { createSignal } from "solid-js";
import type { ViewMode } from "./settingsStore";
import type { SortBy } from "./fileListStore";
import type { ListerItemSeparation } from "../utils/listerPresentationHelpers";
import type { TransferConflictChoice } from "../utils/transferDialogHelpers";
import type { SelectionCapture } from "./selectionReview";

/**
 * File-operation and selection actions the currently-registered file list
 * pane exposes to app-wide chrome (menu bar, command palette, main
 * toolbar). Populated by `FileListView.tsx` on mount from its existing
 * local handlers — no operation logic is duplicated here, this is purely a
 * routing seam so global UI never has to reach into a pane component
 * directly.
 *
 * FileListView owns the registration and routes clipboard commands through
 * `paneStore.state.focusedPane`, so global chrome acts on the pane the user
 * most recently interacted with.
 */
export interface PaneFileCommands {
  newFile: () => void;
  newFolder: () => void;
  renameFocused: () => void;
  batchRenameSelected: () => void;
  openWithFocused: () => void;
  extractSelectedArchive: (target: "here" | "picker" | "generated") => void;
  compressSelectedToZip: () => void;
  deleteSelected: () => void;
  deleteSelectedPermanently: () => void;
  copySelected: () => void;
  cutSelected: () => void;
  paste: () => void;
  canPaste: () => boolean;
  hasSelection: () => boolean;
  refresh: () => void;
  selectAll: () => void;
  clearSelection: () => void;
  /** Apply verified source paths in the current listing without navigating. */
  restoreSelection: (paths: ReadonlySet<string>, cursor: string | null) => number;
  hasEntries: () => boolean;
  invertSelection: () => void;
  selectSameExtension: () => void;
  /** Calculates sizes for the selected folders, or every folder in the listing. */
  calculateFolderSizes: () => void;
  /** Returns how many entries are selected afterwards, or `null` for an empty pattern. */
  selectByPattern: (pattern: string, addToSelection: boolean) => number | null;
  copyPath: (variant: "absolute" | "relative" | "name") => void;
  setViewMode: (mode: ViewMode) => void;
  setSortBy: (sortBy: SortBy) => void;
  toggleSortDir: () => void;
  setItemSeparation: (itemSeparation: ListerItemSeparation) => void;
  toggleShowHidden: () => void;
  isSplit: () => boolean;
  focusedDirectory: () => string | null;
  selectedPaths: () => string[];
  /** The other pane's folder when split, otherwise the focused pane's folder. */
  transferDestination: () => string | null;
  /** `conflictChoice` presets how existing names are handled; "ask" (default) asks. */
  transferTo: (
    kind: "copy" | "cut",
    sourcePaths: string[],
    destination: string,
    conflictChoice?: TransferConflictChoice,
    selection?: SelectionCapture | null,
    source?: "library",
  ) => Promise<void>;
  swapPanes: () => void;
  mirrorToOtherPane: () => void;
  focusOtherPane: () => void;
  /** Focuses a pane's list; the secondary pane only while split. */
  focusPane: (pane: "primary" | "secondary") => void;
  /** Each pane's folder; the secondary pane's only while split. */
  paneDirectory: (pane: "primary" | "secondary") => string | null;
  /**
   * Pane Action Bar transfers (Alpha UX R22): `forward` is left (top) to
   * right (bottom) whatever pane has focus; no dialog, the usual conflict
   * handling and undo.
   */
  transferBetweenPanes: (kind: "copy" | "cut", direction: "forward" | "back", names?: string[]) => void;
  /** Selects these names in each pane, replacing both selections. */
  selectNamesInPanes: (left: string[], right: string[]) => void;
  /** Selects every name both panes show, in both panes. */
  selectSameNames: () => void;
}

const [handlers, setHandlers] = createSignal<PaneFileCommands | null>(null);

export const paneCommandHandlers = {
  handlers,

  register(next: PaneFileCommands): void {
    setHandlers(next);
  },

  unregister(current: PaneFileCommands): void {
    // Guard against a stale unregister (e.g. re-mount race) clobbering a
    // newer registration.
    if (handlers() === current) {
      setHandlers(null);
    }
  },
};
