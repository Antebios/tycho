// Pure helpers for MVP2 §19's user-configurable file-list columns: which
// columns are visible and in what order, persisted per profile via
// SettingsSnapshot.fileListColumns. Visibility and order are unified into a
// single ordered list — a column not present in the list is simply hidden,
// matching how FileListView/SplitPaneView already render `<For each={columnOrder()}>`.

import {
  DEFAULT_COLUMN_ORDER,
  OPTIONAL_COLUMNS,
  type ColumnKey,
} from "./columnLayoutController";

const ALL_COLUMN_KEYS: ColumnKey[] = [...DEFAULT_COLUMN_ORDER, ...OPTIONAL_COLUMNS];

function isColumnKey(value: unknown): value is ColumnKey {
  return typeof value === "string" && (ALL_COLUMN_KEYS as string[]).includes(value);
}

/** Default visible/ordered columns: the MVP1 baseline four, matching prior behavior. */
export function createDefaultFileListColumns(): ColumnKey[] {
  return [...DEFAULT_COLUMN_ORDER];
}

/**
 * Normalizes an arbitrary (e.g. deserialized localStorage) value into a
 * valid, deduped ordered column list. Falls back to the default set if
 * empty/invalid, since a file list with zero columns would be unusable.
 */
export function normalizeFileListColumns(value: unknown): ColumnKey[] {
  if (!Array.isArray(value)) return createDefaultFileListColumns();
  const seen = new Set<ColumnKey>();
  const result: ColumnKey[] = [];
  for (const entry of value) {
    if (isColumnKey(entry) && !seen.has(entry)) {
      seen.add(entry);
      result.push(entry);
    }
  }
  return result.length > 0 ? result : createDefaultFileListColumns();
}

/** Restores a hidden column according to the canonical column sequence, or
 * removes a visible column. The visible columns retain their relative order.
 * Refuses to remove the last remaining column so the file list always has at
 * least one. */
export function toggleFileListColumn(
  columns: ColumnKey[],
  column: ColumnKey,
): ColumnKey[] {
  if (columns.includes(column)) {
    if (columns.length <= 1) return columns;
    return columns.filter((c) => c !== column);
  }

  const columnIndex = ALL_COLUMN_KEYS.indexOf(column);
  const insertionIndex = columns.findIndex(
    (visibleColumn) => ALL_COLUMN_KEYS.indexOf(visibleColumn) > columnIndex,
  );
  if (insertionIndex === -1) return [...columns, column];

  return [
    ...columns.slice(0, insertionIndex),
    column,
    ...columns.slice(insertionIndex),
  ];
}

/** Moves `column` one position earlier/later in the visible order. No-op at the edges. */
export function moveFileListColumn(
  columns: ColumnKey[],
  column: ColumnKey,
  direction: "up" | "down",
): ColumnKey[] {
  const index = columns.indexOf(column);
  if (index === -1) return columns;
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= columns.length) return columns;
  const next = [...columns];
  [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
  return next;
}

export { ALL_COLUMN_KEYS };
