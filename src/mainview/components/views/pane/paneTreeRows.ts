import { createMemo } from "solid-js";
import type { FileEntry } from "../../../../types/tauri.types";
import { sortEntries } from "../../../utils/fileListStoreHelpers";
import { createListerTreeItems, type ListerPresentationState } from "../../../utils/listerPresentationHelpers";
import type { PaneTreeRow } from "./paneTreeKeyboard";

export function createPaneTreeRows(
  path: () => string,
  entries: () => FileEntry[],
  presentation: () => ListerPresentationState,
  expanded: () => Set<string>,
  children: () => Record<string, FileEntry[]>,
) {
  const projection = createMemo(() => {
    const rows: PaneTreeRow[] = [];
    const byPath = new Map<string, number>();
    const byIndex: number[] = [];
    const state = presentation();
    if (state.viewMode === "tree") {
      const top = entries();
      const walk = (parent: string, items: FileEntry[], depth: number) => {
        for (const item of createListerTreeItems(parent, items)) {
          if (item.type === "group") {
            rows.push({ ...item, depth });
            continue;
          }
          const { entry } = item;
          const topLevelIndex = depth === 0 ? item.entryIndex : -1;
          if (topLevelIndex >= 0) byIndex[topLevelIndex] = rows.length;
          byPath.set(entry.path, rows.length);
          rows.push({ ...item, depth: depth + 1, topLevelIndex });
          if (entry.isDirectory && expanded().has(entry.path)) {
            const nested = children()[entry.path];
            if (nested) walk(entry.path, sortEntries(nested, state.sortBy, state.sortAsc), depth + 2);
          }
        }
      };
      walk(path(), top, 0);
    }
    return { rows, byPath, byIndex };
  });
  return {
    rows: () => projection().rows,
    entryAt: (path: string | null) => {
      const { rows, byPath } = projection();
      const position = path === null ? undefined : byPath.get(path);
      const row = position === undefined ? undefined : rows[position];
      return row?.type === "entry" ? row.entry : undefined;
    },
    position: (key: string | number) => typeof key === "number"
      ? projection().byIndex[key] : projection().byPath.get(key),
    selectionIndex: (position: number) => {
      const row = projection().rows[position];
      return row?.type === "entry" ? row.topLevelIndex : -1;
    },
  };
}
