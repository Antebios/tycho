import { paneStore } from "./paneStore";
import {
  activeFileListPresentation,
  fileListActions,
} from "./fileListStore";

/**
 * Shared "which pane's quick filter should the Search panel/toolbar act
 * on" targeting logic. The quick filter always applies to whichever
 * pane's tab strip most recently had focus (see `paneStore.state.focusedPane`)
 * — falling back to the primary pane whenever there's no split, or focus
 * hasn't moved yet. Originally lived inline in `FileListView.tsx`; extracted
 * so the Search side panel can read/write the same target.
 */
export function isSecondaryFilterFocused(): boolean {
  return (
    paneStore.state.orientation !== "single" &&
    paneStore.state.focusedPane === "secondary"
  );
}

export function activeFilterText(): string {
  return isSecondaryFilterFocused()
    ? paneStore.getSecondaryController().activePresentation().filterText
    : activeFileListPresentation().filterText;
}

export function setActiveFilterText(value: string): void {
  if (isSecondaryFilterFocused()) {
    paneStore.getSecondaryController().actions.setFilterText(value);
  } else {
    fileListActions.setFilterText(value);
  }
}
