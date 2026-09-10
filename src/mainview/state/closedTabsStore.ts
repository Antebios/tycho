import { createStore } from "solid-js/store";
import type { SavedTabSnapshot } from "../utils/tabGroupHelpers";
import type { PaneId } from "./tabDragState";
import {
  addClosedTabEntries,
  takeLatestClosedTab,
  type ClosedTabEntry,
} from "../utils/closedTabsHelpers";

const [state, setState] = createStore<{ entries: ClosedTabEntry[] }>({
  entries: [],
});

function createEntryId(): string {
  return globalThis.crypto?.randomUUID?.() ??
    `closed-tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export const closedTabsStore = {
  state,

  record(pane: PaneId, tabs: readonly SavedTabSnapshot[]) {
    if (tabs.length === 0) return;
    setState(
      "entries",
      addClosedTabEntries(
        state.entries,
        pane,
        tabs,
        createEntryId,
        new Date().toISOString(),
      ),
    );
  },

  takeLatest(pane: PaneId): ClosedTabEntry | null {
    const result = takeLatestClosedTab(state.entries, pane);
    if (!result.entry) return null;
    setState("entries", result.entries);
    return result.entry;
  },

  clear(pane?: PaneId) {
    setState(
      "entries",
      pane ? state.entries.filter((entry) => entry.pane !== pane) : [],
    );
  },
};