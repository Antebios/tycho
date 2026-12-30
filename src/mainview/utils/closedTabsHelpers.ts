import type { SavedTabSnapshot } from "./tabGroupHelpers";
import type { PaneId } from "../state/tabDragState";

export const CLOSED_TAB_LIMIT = 10;

export interface ClosedTabEntry {
  id: string;
  pane: PaneId;
  tab: SavedTabSnapshot;
  closedAt: string;
}

export function addClosedTabEntries(
  current: readonly ClosedTabEntry[],
  pane: PaneId,
  tabs: readonly SavedTabSnapshot[],
  createId: () => string,
  closedAt: string,
): ClosedTabEntry[] {
  const added = [...tabs].reverse().map((tab) => ({
    id: createId(),
    pane,
    tab,
    closedAt,
  }));
  let paneCount = 0;
  return [...added, ...current].filter((entry) => {
    if (entry.pane !== pane) return true;
    paneCount += 1;
    return paneCount <= CLOSED_TAB_LIMIT;
  });
}

export function takeLatestClosedTab(
  current: readonly ClosedTabEntry[],
  pane: PaneId,
): { entry: ClosedTabEntry | null; entries: ClosedTabEntry[] } {
  const index = current.findIndex((entry) => entry.pane === pane);
  if (index < 0) return { entry: null, entries: [...current] };
  return {
    entry: current[index] ?? null,
    entries: current.filter((_, candidateIndex) => candidateIndex !== index),
  };
}
