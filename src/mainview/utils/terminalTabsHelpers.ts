import type { TerminalDirectoryStatus } from "../../types/tauri.types";

/**
 * Pure tab-array logic for the terminal panel (MVP2 Phase 3, §2) —
 * extracted so it's unit-testable without a live Solid store, following
 * the same pattern as `directoryTabsStoreHelpers.ts`.
 */
export interface TerminalTab {
  /** The backend PTY session id (see `src-tauri/src/terminal.rs`). */
  id: string;
  title: string;
  directory?: TerminalDirectoryStatus;
}

export function addTerminalTab(
  tabs: TerminalTab[],
  tab: TerminalTab,
): TerminalTab[] {
  return [...tabs, tab];
}

/** Removes a tab by id, returning the remaining list and the id that should become active (the tab immediately before it, or the new first tab, or `null` if none remain). */
export function removeTerminalTab(
  tabs: TerminalTab[],
  activeTabId: string | null,
  id: string,
): { tabs: TerminalTab[]; activeTabId: string | null } {
  const index = tabs.findIndex((tab) => tab.id === id);
  if (index === -1) {
    return { tabs, activeTabId };
  }

  const nextTabs = tabs.slice(0, index).concat(tabs.slice(index + 1));
  if (activeTabId !== id) {
    return { tabs: nextTabs, activeTabId };
  }

  if (nextTabs.length === 0) {
    return { tabs: nextTabs, activeTabId: null };
  }

  const fallbackIndex = Math.min(index, nextTabs.length - 1);
  return { tabs: nextTabs, activeTabId: nextTabs[fallbackIndex].id };
}

/** Picks the next default tab title ("Terminal 1", "Terminal 2", ...), reusing the lowest unused number rather than always incrementing, so closing/reopening tabs doesn't produce ever-growing numbers. */
export function nextTerminalTitle(tabs: TerminalTab[]): string {
  const usedNumbers = new Set(
    tabs
      .map((tab) => /^Terminal (\d+)$/.exec(tab.title)?.[1])
      .filter((value): value is string => Boolean(value))
      .map(Number),
  );

  let n = 1;
  while (usedNumbers.has(n)) {
    n += 1;
  }
  return `Terminal ${n}`;
}
