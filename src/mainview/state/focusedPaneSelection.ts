import type { FileEntry } from "../../types/tauri.types";
import { directoryTabsStore } from "./directoryTabsStore";
import {
  fileListStore,
  filteredAndSortedEntries,
  treeFileListEntries,
} from "./fileListStore";
import { paneStore } from "./paneStore";

/**
 * The selection of whichever file pane has focus, for side panels such as
 * Details and Preview. In Tree view, selection indices refer to the
 * ungrouped tree entry list, so that list is used instead of the sectioned
 * one.
 */
function focusedPaneTarget(): {
  entries: FileEntry[];
  selectedIndices: readonly number[];
  selectedIndex: number | null;
} {
  if (paneStore.state.orientation !== "single" && paneStore.state.focusedPane === "secondary") {
    const secondary = paneStore.getSecondaryController();
    const tree = paneStore.getSecondaryTabs().getActiveViewMode() === "tree";
    return {
      entries: tree ? secondary.treeEntries() : secondary.filteredAndSortedEntries(),
      selectedIndices: secondary.state.selectedIndices,
      selectedIndex: secondary.state.selectedIndex,
    };
  }
  const tree = directoryTabsStore.getActiveViewMode() === "tree";
  return {
    entries: tree ? treeFileListEntries() : filteredAndSortedEntries(),
    selectedIndices: fileListStore.selectedIndices,
    selectedIndex: fileListStore.selectedIndex,
  };
}

/** Every selected entry in the focused pane. Reactive. */
export function focusedSelectedEntries(): FileEntry[] {
  const { entries, selectedIndices } = focusedPaneTarget();
  return selectedIndices
    .map((index) => entries[index])
    .filter((entry): entry is FileEntry => entry != null);
}

/** The focused pane's cursor entry (its most recent selection), if any. Reactive. */
export function focusedCursorEntry(): FileEntry | null {
  const { entries, selectedIndex } = focusedPaneTarget();
  return selectedIndex === null ? null : entries[selectedIndex] ?? null;
}
