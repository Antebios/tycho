import { normalizeExplorerSourceId } from "./explorerNavigationHelpers";
import {
  createDefaultListerPresentationState,
  normalizeListerPresentationState,
  type ListerPresentationState,
} from "./listerPresentationHelpers";

export interface SavedTabSnapshot {
  path: string;
  presentation: ListerPresentationState;
  explorerSourceId: string | null;
}

export interface SavedTabGroup {
  id: string;
  name: string;
  tabs: SavedTabSnapshot[];
  activeTabIndex: number;
  createdAt: string;
  updatedAt: string;
}

export interface TabGroupNormalizationOptions {
  createTabPresentation?: (path: string) => ListerPresentationState;
}

function normalizeString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeTimestamp(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeTab(
  value: unknown,
  options?: TabGroupNormalizationOptions,
): SavedTabSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = value as Partial<SavedTabSnapshot>;
  const path = normalizeString(candidate.path);
  if (!path) return null;
  const fallback =
    options?.createTabPresentation?.(path) ??
    createDefaultListerPresentationState();
  return {
    path,
    presentation: normalizeListerPresentationState(
      candidate.presentation,
      fallback,
    ),
    explorerSourceId: normalizeExplorerSourceId(candidate.explorerSourceId),
  };
}

export function normalizeSavedTabGroups(
  value: unknown,
  options?: TabGroupNormalizationOptions,
): SavedTabGroup[] {
  if (!Array.isArray(value)) return [];
  const groups: SavedTabGroup[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();

  for (const valueEntry of value) {
    if (!valueEntry || typeof valueEntry !== "object" || Array.isArray(valueEntry)) {
      continue;
    }
    const candidate = valueEntry as Partial<SavedTabGroup>;
    const id = normalizeString(candidate.id);
    const name = normalizeString(candidate.name);
    if (!id || !name || ids.has(id) || names.has(name.toLocaleLowerCase())) {
      continue;
    }
    const tabs = Array.isArray(candidate.tabs)
      ? candidate.tabs
          .map((tab) => normalizeTab(tab, options))
          .filter((tab): tab is SavedTabSnapshot => tab !== null)
      : [];
    if (tabs.length === 0) continue;
    const requestedActiveIndex =
      typeof candidate.activeTabIndex === "number" &&
      Number.isFinite(candidate.activeTabIndex)
        ? Math.trunc(candidate.activeTabIndex)
        : 0;
    const activeTabIndex = Math.min(
      tabs.length - 1,
      Math.max(0, requestedActiveIndex),
    );

    ids.add(id);
    names.add(name.toLocaleLowerCase());
    groups.push({
      id,
      name,
      tabs,
      activeTabIndex,
      createdAt: normalizeTimestamp(candidate.createdAt),
      updatedAt: normalizeTimestamp(candidate.updatedAt),
    });
  }

  return groups;
}

export function createSavedTabGroup(
  groups: readonly SavedTabGroup[],
  input: {
    id: string;
    name: string;
    tabs: SavedTabSnapshot[];
    activeTabIndex: number;
    timestamp: string;
  },
): SavedTabGroup | null {
  const normalized = normalizeSavedTabGroups([
    {
      ...input,
      createdAt: input.timestamp,
      updatedAt: input.timestamp,
    },
  ])[0];
  if (!normalized) return null;
  if (
    groups.some(
      (group) =>
        group.id === normalized.id ||
        group.name.toLocaleLowerCase() === normalized.name.toLocaleLowerCase(),
    )
  ) {
    return null;
  }
  return normalized;
}

export function renameSavedTabGroup(
  groups: readonly SavedTabGroup[],
  id: string,
  name: string,
  timestamp: string,
): SavedTabGroup[] | null {
  const normalizedName = normalizeString(name);
  if (!normalizedName) return null;
  if (
    groups.some(
      (group) =>
        group.id !== id &&
        group.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase(),
    )
  ) {
    return null;
  }
  let changed = false;
  const next = groups.map((group) => {
    if (group.id !== id) return group;
    changed = true;
    return { ...group, name: normalizedName, updatedAt: timestamp };
  });
  return changed ? next : null;
}

export function removeSavedTabGroup(
  groups: readonly SavedTabGroup[],
  id: string,
): SavedTabGroup[] {
  return groups.filter((group) => group.id !== id);
}

export function removeSavedTab(
  groups: readonly SavedTabGroup[],
  groupId: string,
  tabIndex: number,
  timestamp: string,
): SavedTabGroup[] | null {
  const target = groups.find((group) => group.id === groupId);
  if (!target || target.tabs.length <= 1 || !target.tabs[tabIndex]) return null;
  const tabs = target.tabs.filter((_, index) => index !== tabIndex);
  const activeTabIndex =
    tabIndex < target.activeTabIndex
      ? target.activeTabIndex - 1
      : Math.min(target.activeTabIndex, tabs.length - 1);
  return groups.map((group) =>
    group.id === groupId
      ? { ...group, tabs, activeTabIndex, updatedAt: timestamp }
      : group,
  );
}
