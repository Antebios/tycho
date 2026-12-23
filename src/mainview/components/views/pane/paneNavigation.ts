import { createEffect } from "solid-js";
import type { DirectoryTabsController } from "../../../state/directoryTabsStore";
import type { FileListState } from "../../../state/fileListStore";
import type { PaneId } from "../../../state/tabDragState";
import type { DirectoryEndpoint } from "../../../state/terminalPairing";
import { trimTrailingSeparator } from "../../../utils/copyPathHelpers";
import { parentDirectory } from "../../../utils/paneKeyboard";
import { isVirtualPath } from "../../../utils/virtualLocations";

/** Resolve by tab identity even if the user has switched focus. Only the
 * active tab owns the pane's current listing (including virtual Trash). */
export function terminalDirectoryEndpoint(
  pane: PaneId,
  tabs: DirectoryTabsController,
  listing: FileListState,
  currentPath: string | null,
  id = tabs.state.activeTabId,
): DirectoryEndpoint | undefined {
  const tab = tabs.state.tabs.find((candidate) => candidate.id === id);
  if (!tab) return;
  const active = tab.id === tabs.state.activeTabId;
  return {
    pane,
    id: tab.id,
    label: tab.label,
    path: tab.path,
    active,
    loading: active && (listing.isLoading || currentPath !== tab.path),
    denied: active && (listing.loadError !== null || !currentPath || isVirtualPath(currentPath)),
  };
}

export interface PaneHistory {
  canGoBack: () => boolean;
  canGoForward: () => boolean;
  /** Returns the path to show, or null at the end of history. */
  goBack: () => string | null;
  goForward: () => string | null;
}

export interface PaneNavigationOptions {
  history: PaneHistory;
  currentPath: () => string;
  navigate: (path: string, options?: { recordHistory?: boolean }) => void;
  setFilterText: (text: string) => void;
  entries: () => ReadonlyArray<{ path: string }>;
  selectEntry: (index: number) => void;
  scrollRowIntoView: (index: number) => void;
}

/** Index of `child` in `entries`, ignoring trailing separators. */
export function findEntryIndex(
  entries: ReadonlyArray<{ path: string }>,
  child: string,
): number {
  const target = trimTrailingSeparator(child);
  return entries.findIndex((entry) => trimTrailingSeparator(entry.path) === target);
}

/**
 * Back, Forward, and Up for one file pane. After Up, the folder just left
 * becomes the selected item once the parent listing arrives.
 */
export function createPaneNavigation(options: PaneNavigationOptions) {
  let pendingUpCursor: { parent: string; child: string } | null = null;

  const goBack = () => {
    const path = options.history.goBack();
    if (path !== null) options.navigate(path, { recordHistory: false });
  };

  const goForward = () => {
    const path = options.history.goForward();
    if (path !== null) options.navigate(path, { recordHistory: false });
  };

  const canGoUp = () => parentDirectory(options.currentPath()) !== null;

  const goUp = () => {
    const child = options.currentPath();
    const parent = parentDirectory(child);
    if (!parent) return;
    pendingUpCursor = { parent, child };
    options.setFilterText("");
    options.navigate(parent);
  };

  /** Navigates to `path`, clearing the pane filter first. */
  const navigateTo = (path: string) => {
    options.setFilterText("");
    options.navigate(path);
  };

  createEffect(() => {
    const entries = options.entries();
    const pending = pendingUpCursor;
    if (!pending) return;
    if (options.currentPath() !== pending.parent) return;
    const index = findEntryIndex(entries, pending.child);
    if (index < 0) return;
    pendingUpCursor = null;
    options.selectEntry(index);
    queueMicrotask(() => options.scrollRowIntoView(index));
  });

  return {
    canGoBack: options.history.canGoBack,
    canGoForward: options.history.canGoForward,
    canGoUp,
    goBack,
    goForward,
    goUp,
    navigateTo,
  };
}
