import { createStore } from "solid-js/store";
import { normalizeExplorerCollapseState } from "../utils/explorerNavigationHelpers";
import { createSignal } from "solid-js";
import type { WorkspaceSnapshot } from "../utils/workspaceStoreHelpers";
import type { PlatformLibraryItem } from "../utils/explorerLibrariesHelpers";
import { directoryTabsStore } from "./directoryTabsStore";
import { workspaceStore } from "./workspaceStore";
import { panelStore } from "./panelStore";
import { VIRTUAL_TRASH_PATH } from "../utils/virtualLocations";
import type { TabNavigationOptions } from "./directoryTabsStore";
/**
 * Section ids are decided by the platform catalog in Rust, not by the
 * frontend — Linux ships `devices`, Windows ships `this-pc`/`cloud`/`wsl`, and
 * new platforms may add more. Kept as a plain string so the UI never has to be
 * rebuilt to teach it about a new section.
 */
export type ExplorerSectionId = string;

/**
 * Sections whose items the frontend supplies. The platform catalog still owns
 * their label and position; only the contents come from workspace state.
 */
export const WORKSPACE_SECTION_IDS = ["favorites", "recent", "trash"] as const;

export type ExplorerLocation = {
  id: string;
  label: string;
  path: string;
  icon: string;
};

export type ExplorerSection = {
  id: ExplorerSectionId;
  label: string;
  items: ExplorerLocation[];
};

export { VIRTUAL_TRASH_PATH } from "../utils/virtualLocations";

/**
 * Sections that start collapsed the first time a user sees them. Anything not
 * listed here defaults to expanded, including sections added by a future
 * platform catalog.
 */
const DEFAULT_COLLAPSED_SECTION_IDS = [
  "network",
  "recent",
  "trash",
  "libraries",
  "wsl",
];

type ExplorerState = {
  sections: ExplorerSection[];
  /**
   * Library rows the platform discovered, published by the explorer tree once
   * the catalog arrives. The file list reads them so its "Add to Library" menu
   * can offer platform libraries alongside user-created ones.
   */
  platformLibraries: PlatformLibraryItem[];
  selectedPath: string | null;
  collapsedSections: Record<ExplorerSectionId, boolean>;
};

const SECTIONS_STORAGE_KEY = "tycho:explorer-sections:collapsed";

function defaultCollapsedSections(): Record<ExplorerSectionId, boolean> {
  return Object.fromEntries(
    DEFAULT_COLLAPSED_SECTION_IDS.map((id) => [id, true]),
  );
}

/**
 * Reads persisted collapse state, keeping every boolean entry it finds.
 *
 * The platform catalog can change between releases (or between machines
 * syncing the same profile), so unknown ids are preserved rather than dropped
 * and missing ids fall back to the first-run default. Discarding the whole
 * record on a shape mismatch would silently reset a user's sidebar.
 */
function readCollapsedSections(): Record<ExplorerSectionId, boolean> {
  if (typeof localStorage === "undefined") {
    return defaultCollapsedSections();
  }

  const raw = localStorage.getItem(SECTIONS_STORAGE_KEY);
  if (!raw) {
    return defaultCollapsedSections();
  }

  try {
    const normalized = normalizeExplorerCollapseState(
      JSON.parse(raw),
      defaultCollapsedSections(),
    );
    localStorage.setItem(SECTIONS_STORAGE_KEY, JSON.stringify(normalized));
    return normalized.collapsed;
  } catch {
    return defaultCollapsedSections();
  }
}

function persistCollapsedSections(
  collapsed: Record<ExplorerSectionId, boolean>,
) {
  if (typeof localStorage === "undefined") {
    return;
  }

  localStorage.setItem(
    SECTIONS_STORAGE_KEY,
    JSON.stringify(
      normalizeExplorerCollapseState(
        { version: 1, collapsed },
        defaultCollapsedSections(),
      ),
    ),
  );
}

const [state, setState] = createStore<ExplorerState>({
  sections: [],
  platformLibraries: [],
  selectedPath: workspaceStore.state.selectedPath,
  collapsedSections: readCollapsedSections(),
});

export const explorerStore = {
  state,
  setSections(sections: ExplorerSection[]) {
    setState("sections", sections);
  },
  setPlatformLibraries(items: PlatformLibraryItem[]) {
    setState("platformLibraries", items);
  },
  restoreFromWorkspaceSnapshot(snapshot: WorkspaceSnapshot) {
    setState("selectedPath", snapshot.selectedPath);
  },
  selectPath(path: string, options?: TabNavigationOptions) {
    setState("selectedPath", path);
    if (path === VIRTUAL_TRASH_PATH) {
      const activeTab = directoryTabsStore.state.tabs.find(
        (tab) => tab.id === directoryTabsStore.state.activeTabId,
      );
      if (activeTab) {
        directoryTabsStore.updateActiveTab(activeTab.path, {
          recordHistory: false,
          explorerSourceId: null,
        });
      }
      panelStore.setActiveView("center", "file-list");
      return;
    }
    directoryTabsStore.updateActiveTab(path, options);
    workspaceStore.setSelectedPath(path);
    workspaceStore.recordRecentLocation(path);
    // Always bring the file lister back into view when navigation happens
    // (tree click, breadcrumb, Home/Favorites/Recent section item, etc.) —
    // otherwise a user who wandered to a different center-panel view (e.g.
    // the "Home" gutter action) could navigate the tree with no visible
    // effect, since nothing else switches the center panel back.
    panelStore.setActiveView("center", "file-list");
    const activeTab = directoryTabsStore.state.tabs.find(
      (tab) => tab.id === directoryTabsStore.state.activeTabId,
    );
    if (activeTab) {
      fileListNavigation.request({
        pane: "primary",
        tabId: activeTab.id,
        path: activeTab.path,
        explorerSourceId: activeTab.explorerSourceId,
      });
    }
  },
  selectSecondaryPath(path: string) {
    if (path !== VIRTUAL_TRASH_PATH) workspaceStore.recordRecentLocation(path);
    panelStore.setActiveView("center", "file-list");
  },
  toggleSection(sectionId: ExplorerSectionId) {
    setState("collapsedSections", sectionId, (value) => !value);
    persistCollapsedSections(state.collapsedSections);
  },
  setSectionCollapsed(sectionId: ExplorerSectionId, collapsed: boolean) {
    if (state.collapsedSections[sectionId] === collapsed) return;
    setState("collapsedSections", sectionId, collapsed);
    persistCollapsedSections(state.collapsedSections);
  },
};

// ---------------------------------------------------------------------------
// File-list → tree navigation signal
// ---------------------------------------------------------------------------
// A one-shot signal that fires when the file list navigates into a directory.
// FileTreeView watches this to sync tree selection without conflating it with
// tree-initiated or section-click-initiated path changes.

export interface ExplorerRevealRequest {
  pane: "primary" | "secondary";
  tabId: string;
  path: string;
  explorerSourceId: string | null;
}

const [pendingListNavigation, setPendingListNavigation] =
  createSignal<ExplorerRevealRequest | null>(null);

export const fileListNavigation = {
  /** Current pending source-aware reveal for the focused directory tab. */
  pending: pendingListNavigation,

  request(request: ExplorerRevealRequest) {
    setPendingListNavigation(request);
  },

  /**
   * Called by FileListView when the user navigates into a directory.
   * Also calls explorerStore.selectPath so the file list reacts normally.
   * Pass `{ recordHistory: false }` for back/forward navigation, which has
   * already updated the active tab's history itself.
   */
  navigate(path: string, options?: { recordHistory?: boolean }) {
    explorerStore.selectPath(path, options);
  },

  /** Called by FileTreeView after it has handled the pending navigation. */
  clear() {
    setPendingListNavigation(null);
  },
};
