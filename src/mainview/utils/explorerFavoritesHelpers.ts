// Pure, framework-free logic for MVP2 Phase 6's real Favorites/Pinned and
// Recent Locations explorer sections (§7), plus the Directory Hotlist
// keyboard-shortcut assignment (§18). Kept dependency-free so it can be
// unit tested directly in Vitest.

import type { ExplorerSection, ExplorerLocation } from "../state/explorerStore";

export interface FavoriteEntry {
  id: string;
  label: string;
  path: string;
  /** Optional assigned hotkey in the fixed "ctrl+alt+<key>" shape; reserved
   * application shortcuts are excluded during normalization and assignment. */
  hotkey: string | null;
}

export const RESERVED_DIRECTORY_HOTKEYS = new Set(["ctrl+alt+b"]);
let reservedHotkeyWasCleared = false;

export function consumeReservedHotkeyMigrationWarning(): boolean {
  const wasCleared = reservedHotkeyWasCleared;
  reservedHotkeyWasCleared = false;
  return wasCleared;
}

/** Cap on the Recent Locations MRU list. */
export const MAX_RECENT_LOCATIONS = 20;

function makeFavoriteId(path: string): string {
  return `fav:${path}`;
}

export function normalizeFavorites(value: unknown): FavoriteEntry[] {
  if (!Array.isArray(value)) return [];
  const seenPaths = new Set<string>();
  const seenHotkeys = new Set<string>();
  const result: FavoriteEntry[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Partial<FavoriteEntry>;
    const path =
      typeof candidate.path === "string" && candidate.path.trim().length > 0
        ? candidate.path.trim()
        : null;
    if (!path || seenPaths.has(path)) continue;
    const label =
      typeof candidate.label === "string" && candidate.label.trim().length > 0
        ? candidate.label.trim()
        : path;
    let hotkey =
      typeof candidate.hotkey === "string" && candidate.hotkey.trim().length > 0
        ? candidate.hotkey.trim().toLowerCase()
        : null;
    if (hotkey && RESERVED_DIRECTORY_HOTKEYS.has(hotkey)) {
      hotkey = null;
      reservedHotkeyWasCleared = true;
    }
    if (hotkey && seenHotkeys.has(hotkey)) {
      hotkey = null;
    }
    if (hotkey) seenHotkeys.add(hotkey);
    seenPaths.add(path);
    result.push({ id: makeFavoriteId(path), label, path, hotkey });
  }
  return result;
}

export function normalizeRecentLocations(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
    if (result.length >= MAX_RECENT_LOCATIONS) break;
  }
  return result;
}

export function isPathFavorited(favorites: FavoriteEntry[], path: string): boolean {
  return favorites.some((f) => f.path === path);
}

/** Adds a favorite for `path` if not already present, or removes it if present. */
export function toggleFavorite(
  favorites: FavoriteEntry[],
  path: string,
  label: string,
): FavoriteEntry[] {
  if (isPathFavorited(favorites, path)) {
    return favorites.filter((f) => f.path !== path);
  }
  return [...favorites, { id: makeFavoriteId(path), label, path, hotkey: null }];
}

export function removeFavoriteById(
  favorites: FavoriteEntry[],
  id: string,
): FavoriteEntry[] {
  return favorites.filter((f) => f.id !== id);
}

/**
 * Assigns (or clears, when `hotkey` is null) a keyboard shortcut on the
 * favorite with the given id. Returns `{ favorites, conflict }` — `conflict`
 * is the id of another favorite already holding that hotkey, in which case
 * the assignment is rejected (favorites is returned unchanged).
 */
export function setFavoriteHotkey(
  favorites: FavoriteEntry[],
  id: string,
  hotkey: string | null,
): { favorites: FavoriteEntry[]; conflict: string | null; reserved: boolean } {
  if (hotkey) {
    if (RESERVED_DIRECTORY_HOTKEYS.has(hotkey.toLowerCase())) {
      return { favorites, conflict: null, reserved: true };
    }
    const holder = favorites.find((f) => f.hotkey === hotkey && f.id !== id);
    if (holder) {
      return { favorites, conflict: holder.id, reserved: false };
    }
  }
  return {
    favorites: favorites.map((f) => (f.id === id ? { ...f, hotkey } : f)),
    conflict: null,
    reserved: false,
  };
}

/** Pushes `path` to the front of the MRU recent-locations list, deduped and capped. */
export function pushRecentLocation(recent: string[], path: string): string[] {
  const next = [path, ...recent.filter((p) => p !== path)];
  return next.slice(0, MAX_RECENT_LOCATIONS);
}

function basename(path: string): string {
  const trimmed = path.replace(/[/\\]+$/, "");
  const parts = trimmed.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

export function buildPinnedSection(favorites: FavoriteEntry[]): ExplorerSection {
  const items: ExplorerLocation[] = favorites.map((f) => ({
    id: f.id,
    label: f.label,
    path: f.path,
    icon: "star",
  }));
  return { id: "favorites", label: "Favorites", items };
}

export function buildRecentSection(recentLocations: string[]): ExplorerSection {
  const items: ExplorerLocation[] = recentLocations.map((path) => ({
    id: `recent:${path}`,
    label: basename(path),
    path,
    icon: "schedule",
  }));
  return { id: "recent", label: "Recent", items };
}

/**
 * Merges the live Pinned/Recent sections into a base section list built by
 * FileTreeView (which only knows about the filesystem-derived sections):
 * replaces any placeholder "pinned"/"recent" entries with the real,
 * reactively-sourced ones, and appends them if the base list doesn't
 * already contain those ids (FileTreeView's fallback/runtime builders no
 * longer emit hardcoded pinned/recent placeholders).
 */
export function mergeLiveSections(
  baseSections: ExplorerSection[],
  pinned: ExplorerSection,
  recent: ExplorerSection,
): ExplorerSection[] {
  const hasPinned = baseSections.some((s) => s.id === "favorites");
  const hasRecent = baseSections.some((s) => s.id === "recent");
  const merged = baseSections.map((section) => {
    if (section.id === "favorites") return pinned;
    if (section.id === "recent") return recent;
    return section;
  });
  if (!hasPinned) merged.push(pinned);
  if (!hasRecent) merged.push(recent);
  return merged;
}

/** Formats a hotkey string like "ctrl+alt+d" as a display label "Ctrl+Alt+D". */
export function formatHotkeyLabel(hotkey: string): string {
  return hotkey
    .split("+")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("+");
}

/** Builds the fixed-namespace hotkey string for a given single key press (a-z, 0-9). */
export function buildHotkeyFromKey(key: string): string | null {
  const normalized = key.toLowerCase();
  if (!/^[a-z0-9]$/.test(normalized)) return null;
  return `ctrl+alt+${normalized}`;
}
