// Pure, framework-free tab-array transition logic extracted out of
// directoryTabsStore.ts so it can be unit tested directly in Vitest (see
// panelStoreHelpers.ts for the same extraction rationale — solid-js's
// createStore dev instrumentation doesn't initialize correctly when a store
// module is imported inside a Vitest test file).
//
// These helpers back the cross-pane tab-move feature: moving a tab out of
// its source pane (removeTabFromList) and into a target pane at a precise
// position (insertTabIntoList), plus deciding what should happen to a pane
// that has just been emptied by a move (resolvePaneEmptiedAction).

import type { DirectoryTab } from "./directoryTabsStore";

export type ExplorerSourceOverride = {
  explorerSourceId?: string | null;
};

export function resolveExplorerSourceId(
  currentSourceId: string | null,
  options?: ExplorerSourceOverride,
): string | null {
  return options && "explorerSourceId" in options
    ? (options.explorerSourceId ?? null)
    : currentSourceId;
}

export type PaneEmptiedAction = "close-split" | "promote-secondary" | "none";

export interface RemoveTabResult {
  tabs: DirectoryTab[];
  activeTabId: string | null;
  removed: DirectoryTab | null;
}

/**
 * Removes `tabId` from `tabs`, returning the resulting array and the
 * resolved active tab id. Unlike `closeTab`'s guard, this allows the list to
 * become empty — callers that need "always keep at least one tab" enforce
 * that themselves (this helper is meant for cross-pane moves where a pane
 * transiently reaching zero tabs is expected and resolved by the caller).
 */
export function removeTabFromList(
  tabs: DirectoryTab[],
  activeTabId: string | null,
  tabId: string,
): RemoveTabResult {
  const idx = tabs.findIndex((tab) => tab.id === tabId);
  if (idx === -1) {
    return { tabs, activeTabId, removed: null };
  }

  const removed = tabs[idx];
  const nextTabs = tabs.filter((tab) => tab.id !== tabId);

  let nextActiveId = activeTabId;
  if (activeTabId === tabId) {
    const fallback = nextTabs[idx] ?? nextTabs[idx - 1] ?? nextTabs[0];
    nextActiveId = fallback?.id ?? null;
  }

  return { tabs: nextTabs, activeTabId: nextActiveId, removed };
}

/**
 * Inserts `tab` into `tabs` at a position relative to `atTabId`. If `atTabId`
 * is null/not found, appends to the end (used by the context-menu "Move to
 * other pane" action, which has no drop-position gesture).
 */
export function insertTabIntoList(
  tabs: DirectoryTab[],
  tab: DirectoryTab,
  atTabId: string | null,
  position: "before" | "after",
): DirectoryTab[] {
  const targetIndex = atTabId ? tabs.findIndex((t) => t.id === atTabId) : -1;

  if (targetIndex === -1) {
    return [...tabs, tab];
  }

  const insertIndex = position === "after" ? targetIndex + 1 : targetIndex;
  const nextTabs = [...tabs];
  nextTabs.splice(insertIndex, 0, tab);
  return nextTabs;
}

/**
 * Decides what should happen to a pane immediately after a tab was moved out
 * of it, based on which pane it was and how many tabs remain in it:
 * - Secondary pane emptied → the split closes (primary is unaffected).
 * - Primary pane emptied (only possible when it had exactly one tab) → the
 *   secondary pane's tabs are promoted into the primary store, and the
 *   split closes.
 * - Otherwise (pane still has tabs left) → nothing special happens.
 */
export function resolvePaneEmptiedAction(
  sourcePane: "primary" | "secondary",
  remainingCount: number,
): PaneEmptiedAction {
  if (remainingCount > 0) return "none";
  return sourcePane === "secondary" ? "close-split" : "promote-secondary";
}
