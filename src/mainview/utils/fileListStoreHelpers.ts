import type { FileEntry } from "../../types/tauri.types";

export type SortBy =
  | "name"
  | "modified"
  | "size"
  | "type"
  | "created"
  | "accessed"
  | "attributes";

function fileEntriesEqual(left: FileEntry, right: FileEntry): boolean {
  return (
    left.name === right.name &&
    left.path === right.path &&
    left.isDirectory === right.isDirectory &&
    left.hidden === right.hidden &&
    left.size === right.size &&
    left.modified === right.modified &&
    left.created === right.created &&
    left.accessed === right.accessed &&
    left.readonly === right.readonly &&
    left.attributes === right.attributes &&
    left.originalPath === right.originalPath &&
    left.trashId === right.trashId &&
    left.isTrashed === right.isTrashed
  );
}

export function reconcileFileEntries(
  current: FileEntry[],
  incoming: FileEntry[],
): FileEntry[] {
  const currentByPath = new Map(current.map((entry) => [entry.path, entry]));
  return incoming.map((entry) => {
    const existing = currentByPath.get(entry.path);
    return existing && fileEntriesEqual(existing, entry) ? existing : entry;
  });
}

function getFileType(name: string): string {
  if (name.endsWith("/")) return "Folder";

  const ext = name.split(".").pop()?.toLowerCase() || "";
  if (!ext) return "File";

  const typeMap: Record<string, string> = {
    txt: "Text File",
    md: "Markdown",
    json: "JSON",
    js: "JavaScript",
    ts: "TypeScript",
    tsx: "TypeScript React",
    jsx: "JavaScript React",
    css: "CSS",
    html: "HTML",
    png: "Image",
    jpg: "Image",
    jpeg: "Image",
    gif: "Image",
    svg: "Image",
    pdf: "PDF",
    zip: "Archive",
    rar: "Archive",
    tar: "Archive",
    gz: "Archive",
  };

  return typeMap[ext] || `${ext.toUpperCase()} File`;
}

export function sortEntries(
  entries: FileEntry[],
  sortBy: SortBy,
  sortAsc: boolean,
): FileEntry[] {
  const next = [...entries];

  next.sort((a, b) => {
    let aVal: string | number;
    let bVal: string | number;

    switch (sortBy) {
      case "name":
        aVal = a.name.toLowerCase();
        bVal = b.name.toLowerCase();
        break;
      case "modified":
        aVal = a.modified;
        bVal = b.modified;
        break;
      case "size":
        aVal = a.size;
        bVal = b.size;
        break;
      case "type":
        aVal = getFileType(a.name).toLowerCase();
        bVal = getFileType(b.name).toLowerCase();
        break;
      case "created":
        aVal = a.created;
        bVal = b.created;
        break;
      case "accessed":
        aVal = a.accessed;
        bVal = b.accessed;
        break;
      case "attributes":
        aVal = a.readonly ? 1 : 0;
        bVal = b.readonly ? 1 : 0;
        break;
      default:
        return 0;
    }

    if (typeof aVal === "string") {
      const cmp = aVal.localeCompare(bVal as string);
      return sortAsc ? cmp : -cmp;
    }

    const diff = (aVal as number) - (bVal as number);
    return sortAsc ? diff : -diff;
  });

  return next;
}

export type FilterMode = "plain" | "regex";

export interface FilterOptions {
  mode: FilterMode;
  caseSensitive: boolean;
  wholeWord: boolean;
  invert: boolean;
}

const DEFAULT_FILTER_OPTIONS: FilterOptions = {
  mode: "regex",
  caseSensitive: false,
  wholeWord: false,
  invert: false,
};

/** Escapes regex metacharacters so plain-text filter queries match literally. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Builds a name-matching predicate from filter text + options. Returns
 * `null` when the resulting pattern is an invalid regex, so callers can
 * fall back to showing the unfiltered list (matches the quick filter's
 * long-standing "invalid regex keeps everything" behavior).
 */
export function buildFilterPredicate(
  filterText: string,
  options: FilterOptions,
): ((name: string) => boolean) | null {
  let pattern =
    options.mode === "regex" ? filterText : escapeRegExp(filterText);

  if (options.wholeWord) {
    pattern = `\\b(?:${pattern})\\b`;
  }

  try {
    const regex = new RegExp(pattern, options.caseSensitive ? "" : "i");
    return (name: string) => regex.test(name) !== options.invert;
  } catch {
    return null;
  }
}

export function filterAndSortEntries(
  entries: FileEntry[],
  filterText: string,
  sortBy: SortBy,
  sortAsc: boolean,
  options: FilterOptions = DEFAULT_FILTER_OPTIONS,
): FileEntry[] {
  let next = [...entries];

  if (filterText.trim()) {
    const predicate = buildFilterPredicate(filterText, options);
    if (predicate) {
      next = next.filter((entry) => predicate(entry.name));
    }
    // Invalid regex: keep full list (predicate === null)
  }

  return sortEntries(next, sortBy, sortAsc);
}

/**
 * Resolves hover type-ahead find: given the currently visible/sorted
 * entries and the accumulated typed buffer, returns the index of the first
 * entry whose name starts with the buffer (case-insensitive). If the
 * current selection already matches, search starts just *after* it and
 * wraps around — this lets repeatedly retyping the same prefix (e.g. two
 * files "log.txt"/"log2.txt", typing "log" then "log" again after a reset)
 * still land predictably on the first match rather than getting stuck.
 * Returns null when nothing matches or the buffer is empty.
 */
export function resolveTypeAheadMatch(
  entries: FileEntry[],
  buffer: string,
  currentIndex: number | null,
): number | null {
  const needle = buffer.toLowerCase();
  if (!needle || entries.length === 0) return null;

  const matches = (index: number) =>
    entries[index].name.toLowerCase().startsWith(needle);

  const startAfter =
    currentIndex !== null && currentIndex >= 0 && currentIndex < entries.length
      ? currentIndex
      : -1;

  for (let offset = 1; offset <= entries.length; offset += 1) {
    const index = (startAfter + offset) % entries.length;
    if (matches(index)) return index;
  }

  return null;
}

export type SelectionNavKey = "ArrowDown" | "ArrowUp" | "Home" | "End";

export function getNextSelectionIndex(
  current: number | null,
  totalEntries: number,
  key: SelectionNavKey,
): number | null {
  if (totalEntries <= 0) return null;

  switch (key) {
    case "ArrowDown":
      return current === null ? 0 : Math.min(current + 1, totalEntries - 1);
    case "ArrowUp":
      return current === null ? totalEntries - 1 : Math.max(current - 1, 0);
    case "Home":
      return 0;
    case "End":
      return totalEntries - 1;
    default:
      return current;
  }
}

/**
 * Computes an inclusive range of row indices between an anchor row and a
 * newly Shift-clicked/navigated row, in ascending order. Used for
 * multi-select range selection (Shift+click, Shift+Arrow/Home/End).
 */
export function computeRangeSelection(
  anchor: number,
  target: number,
): number[] {
  const [start, end] = anchor <= target ? [anchor, target] : [target, anchor];
  const range: number[] = [];
  for (let i = start; i <= end; i += 1) range.push(i);
  return range;
}

/**
 * Toggles a single row's membership in a multi-selection (Ctrl/Cmd+click).
 * Returns the updated (sorted, ascending) selection plus the row that
 * should become the new keyboard focus: the toggled row when it was just
 * added, or the last remaining selected row when it was just removed (or
 * `null` if the selection becomes empty).
 */
export function computeToggleSelection(
  current: number[],
  index: number,
): { indices: number[]; focus: number | null } {
  const isSelected = current.includes(index);
  const indices = isSelected
    ? current.filter((i) => i !== index)
    : [...current, index].sort((a, b) => a - b);
  const focus = isSelected ? (indices[indices.length - 1] ?? null) : index;
  return { indices, focus };
}
