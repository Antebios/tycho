import { directoryTabsStore } from "./directoryTabsStore";
import { explorerStore, fileListNavigation } from "./explorerStore";
import { paneStore } from "./paneStore";

// Tab actions for the focused pane (Alpha UX R15). Tab shortcuts follow focus,
// so Ctrl+T in the secondary pane never adds a tab to the primary strip.

const secondaryFocused = () =>
  paneStore.state.orientation !== "single" && paneStore.state.focusedPane === "secondary";

/** The focused pane's tab store and whether activating a tab must navigate. */
function focusedTabs() {
  return secondaryFocused()
    ? { store: paneStore.getSecondaryTabs(), pane: "secondary" as const }
    : { store: directoryTabsStore, pane: "primary" as const };
}

function activate(index: number): boolean {
  const { store, pane } = focusedTabs();
  const tab = store.state.tabs[index];
  if (!tab) return false;
  // Matches a tab click: the secondary pane follows its active tab by itself.
  store.activateTab(tab.id);
  if (pane === "primary") fileListNavigation.navigate(tab.path);
  return true;
}

/** Opens a new tab on the focused pane's folder. */
export function newTabInFocusedPane(): void {
  if (secondaryFocused()) {
    const tabs = paneStore.getSecondaryTabs();
    const path =
      paneStore.state.secondaryPath ??
      tabs.state.tabs.find((tab) => tab.id === tabs.state.activeTabId)?.path;
    if (!path) return;
    tabs.activateTab(tabs.openTab(path).id);
    return;
  }
  const path =
    explorerStore.state.selectedPath ??
    directoryTabsStore.state.tabs.find((tab) => tab.id === directoryTabsStore.state.activeTabId)
      ?.path;
  if (!path) return;
  directoryTabsStore.activateTab(directoryTabsStore.openTab(path).id);
  fileListNavigation.navigate(path);
}

export function closeFocusedTab(): void {
  const { store, pane } = focusedTabs();
  const tabId = store.state.activeTabId;
  if (tabId) paneStore.closeTab(pane, tabId);
}

/** Moves to the next (1) or previous (-1) tab, wrapping around. */
export function cycleFocusedTabs(direction: 1 | -1): void {
  const { store } = focusedTabs();
  const tabs = store.state.tabs;
  if (tabs.length <= 1) return;
  const current = tabs.findIndex((tab) => tab.id === store.state.activeTabId);
  activate((current + direction + tabs.length) % tabs.length);
}

/** Activates the focused pane's tab at `index` (0-based), if it exists. */
export function activateFocusedTab(index: number): void {
  activate(index);
}

export function focusedPaneTabCount(): number {
  return focusedTabs().store.state.tabs.length;
}

/** Directory Hotlist: opens a favorite in a new tab of the focused pane. */
export function openFavoriteInFocusedPane(path: string): void {
  if (secondaryFocused()) {
    const tabs = paneStore.getSecondaryTabs();
    tabs.activateTab(tabs.openTab(path, { explorerSourceId: "favorites" }).id);
    paneStore.navigateSecondary(path);
    return;
  }
  const tab = directoryTabsStore.openTab(path, { explorerSourceId: "favorites" });
  directoryTabsStore.activateTab(tab.id);
  fileListNavigation.navigate(path);
}
