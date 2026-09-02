// Pure, framework-free logic for MVP2 Phase 4's unified activity-history /
// undo-redo store. History entries double as the undo/redo stack (VS Code's
// "Timeline"-style unification) rather than maintaining two parallel data
// structures: undo = "most recent not-yet-undone entry with an undo
// closure", redo = "most recently undone entry whose redo chain hasn't been
// invalidated by a newer action since". Kept dependency-free so it can be
// unit tested directly in Vitest (see solid-js store testability note in
// panelStoreHelpers.ts).

export type ActivityVariant = "success" | "error" | "info";

export interface ActivityEntry {
  id: string;
  timestamp: number;
  /** Human-readable summary shown in the history panel, e.g. "Deleted notes.txt". */
  message: string;
  variant: ActivityVariant;
  /** Present only for reversible operations (rename/create/copy/cut/delete). */
  undo?: () => Promise<void>;
  redo?: () => Promise<void>;
  /** True once the user has undone this entry. */
  undone: boolean;
  /** True once a newer action has been recorded after this entry was undone,
   * permanently retiring its redo capability (standard undo/redo semantics). */
  redoInvalidated: boolean;
}

export interface NewActivityEntryInput {
  id: string;
  timestamp: number;
  message: string;
  variant: ActivityVariant;
  undo?: () => Promise<void>;
  redo?: () => Promise<void>;
}

export const DEFAULT_ACTIVITY_HISTORY_RETENTION = 50;
export const MIN_ACTIVITY_HISTORY_RETENTION = 5;
export const MAX_ACTIVITY_HISTORY_RETENTION = 500;

export function clampActivityHistoryRetention(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_ACTIVITY_HISTORY_RETENTION;
  return Math.max(
    MIN_ACTIVITY_HISTORY_RETENTION,
    Math.min(Math.round(value), MAX_ACTIVITY_HISTORY_RETENTION),
  );
}

function createEntry(input: NewActivityEntryInput): ActivityEntry {
  return {
    id: input.id,
    timestamp: input.timestamp,
    message: input.message,
    variant: input.variant,
    undo: input.undo,
    redo: input.redo,
    undone: false,
    redoInvalidated: false,
  };
}

/**
 * Adds a new entry at the front of the (newest-first) list, invalidating the
 * redo capability of any currently-undone entries (a new action breaks the
 * redo chain, matching standard editor undo/redo semantics), then trims to
 * `retention`.
 */
export function addActivityEntry(
  list: ActivityEntry[],
  input: NewActivityEntryInput,
  retention: number,
): ActivityEntry[] {
  const invalidated = list.map((entry) =>
    entry.undone ? { ...entry, redoInvalidated: true } : entry,
  );
  const next = [createEntry(input), ...invalidated];
  return next.slice(0, Math.max(0, retention));
}

/** Most recent entry that can still be undone, or `null`. */
export function findNextUndoable(list: ActivityEntry[]): ActivityEntry | null {
  return list.find((entry) => !entry.undone && entry.undo) ?? null;
}

/** Most recently undone entry whose redo hasn't been invalidated, or `null`. */
export function findNextRedoable(list: ActivityEntry[]): ActivityEntry | null {
  return (
    list.find((entry) => entry.undone && !entry.redoInvalidated && entry.redo) ??
    null
  );
}

export function markEntryUndone(
  list: ActivityEntry[],
  id: string,
): ActivityEntry[] {
  return list.map((entry) =>
    entry.id === id ? { ...entry, undone: true } : entry,
  );
}

export function markEntryRedone(
  list: ActivityEntry[],
  id: string,
): ActivityEntry[] {
  return list.map((entry) =>
    entry.id === id ? { ...entry, undone: false } : entry,
  );
}

/** Clears the `undo` closure of a specific entry — used when an undo attempt
 * fails partway (e.g. trash-restore unsupported on this platform) so the
 * entry stays in the log for reference but is no longer offered as undoable. */
export function disableEntryUndo(
  list: ActivityEntry[],
  id: string,
): ActivityEntry[] {
  return list.map((entry) =>
    entry.id === id ? { ...entry, undo: undefined } : entry,
  );
}

export function filterActivityEntries(
  list: ActivityEntry[],
  query: string,
): ActivityEntry[] {
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length === 0) return list;
  return list.filter((entry) => entry.message.toLowerCase().includes(trimmed));
}
