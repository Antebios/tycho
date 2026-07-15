import { createStore } from "solid-js/store";
import { createSignal } from "solid-js";
import type { WorkspaceSnapshot } from "../utils/workspaceStoreHelpers";
import { directoryTabsStore } from "./directoryTabsStore";
import { workspaceStore } from "./workspaceStore";

export type ExplorerSectionId =
  | "quick-access"
  | "home"
  | "user-folders"
  | "this-pc"
  | "pinned"
  | "recent";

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

export const SECTION_ORDER: ExplorerSectionId[] = [
  "quick-access",
  "home",
  "user-folders",
  "this-pc",
  "pinned",
  "recent",
];

export const SECTION_LABELS: Record<ExplorerSectionId, string> = {
  "quick-access": "Quick Access",
  home: "Home Directory",
  "user-folders": "User Folders",
  "this-pc": "This PC / Root",
  pinned: "Pinned Shortcuts",
  recent: "Recent Locations",
};

type ExplorerState = {
  sections: ExplorerSection[];
  selectedPath: string | null;
  collapsedSections: Record<ExplorerSectionId, boolean>;
};

const SECTIONS_STORAGE_KEY = "tycho:explorer-sections:collapsed";

function defaultCollapsedSections(): Record<ExplorerSectionId, boolean> {
  return {
    "quick-access": false,
    home: false,
    "user-folders": false,
    "this-pc": false,
    pinned: false,
    recent: false,
  };
}

function readCollapsedSections(): Record<ExplorerSectionId, boolean> {
  if (typeof localStorage === "undefined") {
    return defaultCollapsedSections();
  }

  const raw = localStorage.getItem(SECTIONS_STORAGE_KEY);
  if (!raw) {
    return defaultCollapsedSections();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<
      Record<ExplorerSectionId, boolean>
    >;
    return {
      "quick-access": parsed["quick-access"] === true,
      home: parsed.home === true,
      "user-folders": parsed["user-folders"] === true,
      "this-pc": parsed["this-pc"] === true,
      pinned: parsed.pinned === true,
      recent: parsed.recent === true,
    };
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

  localStorage.setItem(SECTIONS_STORAGE_KEY, JSON.stringify(collapsed));
}

const [state, setState] = createStore<ExplorerState>({
  sections: [],
  selectedPath: workspaceStore.state.selectedPath,
  collapsedSections: readCollapsedSections(),
});

export const explorerStore = {
  state,
  setSections(sections: ExplorerSection[]) {
    setState("sections", sections);
  },
  restoreFromWorkspaceSnapshot(snapshot: WorkspaceSnapshot) {
    setState("selectedPath", snapshot.selectedPath);
  },
  selectPath(path: string, options?: { recordHistory?: boolean }) {
    console.log("[explorerStore.selectPath]", path);
    setState("selectedPath", path);
    directoryTabsStore.updateActiveTab(path, options);
    workspaceStore.setSelectedPath(path);
  },
  toggleSection(sectionId: ExplorerSectionId) {
    setState("collapsedSections", sectionId, (value) => !value);
    persistCollapsedSections(state.collapsedSections);
  },
};

// ---------------------------------------------------------------------------
// File-list → tree navigation signal
// ---------------------------------------------------------------------------
// A one-shot signal that fires when the file list navigates into a directory.
// FileTreeView watches this to sync tree selection without conflating it with
// tree-initiated or section-click-initiated path changes.

const [pendingListNavigation, setPendingListNavigation] = createSignal<
  string | null
>(null);

export const fileListNavigation = {
  /** Current pending path from a file-list dbl-click / Enter navigation. */
  pending: pendingListNavigation,

  /**
   * Called by FileListView when the user navigates into a directory.
   * Also calls explorerStore.selectPath so the file list reacts normally.
   * Pass `{ recordHistory: false }` for back/forward navigation, which has
   * already updated the active tab's history itself.
   */
  navigate(path: string, options?: { recordHistory?: boolean }) {
    explorerStore.selectPath(path, options);
    setPendingListNavigation(path);
  },

  /** Called by FileTreeView after it has handled the pending navigation. */
  clear() {
    setPendingListNavigation(null);
  },
};
