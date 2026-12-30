import type { ViewMode } from "./settingsStoreHelpers";
import type { FileEntry } from "../../types/tauri.types";
import {
  buildFilterPredicate,
  sortEntries,
  type FilterOptions,
  type SortBy,
} from "./fileListStoreHelpers";
import {
  createDefaultFileListColumns,
  normalizeFileListColumns,
} from "./fileListColumnsHelpers";
import type { ColumnKey } from "./columnLayoutController";

export type ListerControlLayout =
  | "clean"
  | "balanced"
  | "section-focus"
  | "inspector";

export type ListerControlVisibility = "minimal" | "standard" | "expanded";

export type ListerItemSeparation =
  | "sections"
  | "folders-first"
  | "mixed"
  | "files-first";

export interface ListerSectionCollapseState {
  directories: boolean;
  files: boolean;
}

export type ListerSectionKind = "directories" | "files" | "items";

export interface PresentedListerEntry {
  entry: FileEntry;
  /** Index in the unfiltered native listing, for safe operation routing. */
  sourceIndex: number;
}

export interface ListerEntryCounts {
  directories: { visibleCount: number; totalCount: number };
  files: { visibleCount: number; totalCount: number };
}

export interface PresentedListerSection {
  kind: ListerSectionKind;
  label: string;
  /** Offset in flatEntries. Collapsing a section does not renumber operation targets. */
  startIndex: number;
  entries: PresentedListerEntry[];
  visibleCount: number;
  totalCount: number;
}

export interface PresentedListerEntries {
  sections: PresentedListerSection[];
  flatEntries: PresentedListerEntry[];
  mixedEntries: PresentedListerEntry[];
  counts: ListerEntryCounts;
}

export type ListerTreeGroupKind = "directories" | "files";

export interface ListerTreeGroupItem {
  type: "group";
  /** Internal presentation ID; never pass this value to file operations. */
  id: string;
  parentPath: string;
  group: ListerTreeGroupKind;
  label: string;
  count: number;
}

export interface ListerTreeEntryItem {
  type: "entry";
  entry: FileEntry;
  entryIndex: number;
}

export type ListerTreeItem = ListerTreeGroupItem | ListerTreeEntryItem;

const LISTER_TREE_GROUP_ID_PREFIX = "__tycho_tree_group__:";

export function createListerTreeGroupId(
  parentPath: string,
  group: ListerTreeGroupKind,
): string {
  return `${LISTER_TREE_GROUP_ID_PREFIX}${encodeURIComponent(parentPath)}:${group}`;
}

export function isListerTreeGroupId(value: string): boolean {
  return value.startsWith(LISTER_TREE_GROUP_ID_PREFIX);
}

export function isListerTreeGroupItem(
  item: ListerTreeItem,
): item is ListerTreeGroupItem {
  return item.type === "group";
}

/**
 * Creates presentation-only Directories and Files groups for one expanded
 * Tree level. Entry ordering within each group is retained for stable
 * selection and operation routing.
 */
export function createListerTreeItems(
  parentPath: string,
  entries: FileEntry[],
): ListerTreeItem[] {
  const directories: ListerTreeEntryItem[] = [];
  const files: ListerTreeEntryItem[] = [];
  entries.forEach((entry, entryIndex) => {
    const group = entry.isDirectory ? directories : files;
    group.push({ type: "entry", entry, entryIndex });
  });
  const groups: Array<[ListerTreeGroupKind, ListerTreeEntryItem[]]> = [
    ["directories", directories],
    ["files", files],
  ];

  return groups.flatMap(([group, groupEntries]) => [
    {
      type: "group" as const,
      id: createListerTreeGroupId(parentPath, group),
      parentPath,
      group,
      label: group === "directories" ? "Directories" : "Files",
      count: groupEntries.length,
    },
    ...groupEntries,
  ]);
}

export interface ListerEntrySelectorOptions {
  filterOptions?: FilterOptions;
  /** Optional test or compatibility override for native hidden metadata. */
  isHidden?: (entry: FileEntry) => boolean;
}

/**
 * Complete presentation state owned by one directory tab. Shell-level layout,
 * control visibility, and density deliberately live in profile settings.
 */
export interface ListerPresentationState {
  viewMode: ViewMode;
  sortBy: SortBy;
  sortAsc: boolean;
  filterText: string;
  itemSeparation: ListerItemSeparation;
  showHidden: boolean;
  /** Visible columns in display order; omitted columns are hidden. */
  columns: ColumnKey[];
  collapsedSections: ListerSectionCollapseState;
}

export const DEFAULT_LISTER_CONTROL_LAYOUT: ListerControlLayout = "clean";
export const DEFAULT_LISTER_CONTROL_VISIBILITY: ListerControlVisibility =
  "standard";
export const DEFAULT_LISTER_ITEM_SEPARATION: ListerItemSeparation = "sections";

export function isListerControlLayout(
  value: unknown,
): value is ListerControlLayout {
  return (
    value === "clean" ||
    value === "balanced" ||
    value === "section-focus" ||
    value === "inspector"
  );
}

export function isListerControlVisibility(
  value: unknown,
): value is ListerControlVisibility {
  return value === "minimal" || value === "standard" || value === "expanded";
}

export function isListerItemSeparation(
  value: unknown,
): value is ListerItemSeparation {
  return (
    value === "sections" ||
    value === "folders-first" ||
    value === "mixed" ||
    value === "files-first"
  );
}

function isViewMode(value: unknown): value is ViewMode {
  return (
    value === "list" || value === "tree" || value === "icon" || value === "grid" || value === "thumbnail"
  );
}

function isSortBy(value: unknown): value is SortBy {
  return (
    value === "name" ||
    value === "modified" ||
    value === "size" ||
    value === "type" ||
    value === "created" ||
    value === "accessed" ||
    value === "attributes"
  );
}

export function createDefaultListerPresentationState(options?: {
  viewMode?: ViewMode;
  itemSeparation?: ListerItemSeparation;
  columns?: ColumnKey[];
}): ListerPresentationState {
  return {
    viewMode: options?.viewMode ?? "list",
    sortBy: "name",
    sortAsc: true,
    filterText: "",
    itemSeparation: options?.itemSeparation ?? DEFAULT_LISTER_ITEM_SEPARATION,
    showHidden: false,
    columns: normalizeFileListColumns(
      options?.columns ?? createDefaultFileListColumns(),
    ),
    collapsedSections: {
      directories: false,
      files: false,
    },
  };
}

/**
 * Defensively normalizes persisted tab presentation. An optional seed supplies
 * profile defaults for fields absent from legacy data; returned arrays and
 * nested objects never share references with either input or defaults.
 */
export function normalizeListerPresentationState(
  value: unknown,
  seed?: ListerPresentationState,
): ListerPresentationState {
  const fallback = seed
    ? {
        ...seed,
        columns: normalizeFileListColumns(seed.columns),
        collapsedSections: { ...seed.collapsedSections },
      }
    : createDefaultListerPresentationState();

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }

  const candidate = value as Partial<ListerPresentationState>;
  const collapsedSections: Partial<ListerSectionCollapseState> =
    candidate.collapsedSections &&
    typeof candidate.collapsedSections === "object" &&
    !Array.isArray(candidate.collapsedSections)
      ? candidate.collapsedSections
      : {};

  return {
    viewMode: isViewMode(candidate.viewMode)
      ? candidate.viewMode
      : fallback.viewMode,
    sortBy: isSortBy(candidate.sortBy) ? candidate.sortBy : fallback.sortBy,
    sortAsc:
      typeof candidate.sortAsc === "boolean"
        ? candidate.sortAsc
        : fallback.sortAsc,
    filterText:
      typeof candidate.filterText === "string"
        ? candidate.filterText
        : fallback.filterText,
    itemSeparation: isListerItemSeparation(candidate.itemSeparation)
      ? candidate.itemSeparation
      : fallback.itemSeparation,
    showHidden:
      typeof candidate.showHidden === "boolean"
        ? candidate.showHidden
        : fallback.showHidden,
    columns: Array.isArray(candidate.columns)
      ? normalizeFileListColumns(candidate.columns)
      : [...fallback.columns],
    collapsedSections: {
      directories:
        typeof collapsedSections.directories === "boolean"
          ? collapsedSections.directories
          : fallback.collapsedSections.directories,
      files:
        typeof collapsedSections.files === "boolean"
          ? collapsedSections.files
          : fallback.collapsedSections.files,
    },
  };
}

function sortPresentedEntries(
  entries: PresentedListerEntry[],
  sortBy: SortBy,
  sortAsc: boolean,
): PresentedListerEntry[] {
  const entriesByReference = new Map<FileEntry, PresentedListerEntry[]>();
  for (const item of entries) {
    const matching = entriesByReference.get(item.entry) ?? [];
    matching.push(item);
    entriesByReference.set(item.entry, matching);
  }

  return sortEntries(
    entries.map((item) => item.entry),
    sortBy,
    sortAsc,
  ).map((entry) => entriesByReference.get(entry)?.shift()!);
}

function makeSection(
  kind: ListerSectionKind,
  entries: PresentedListerEntry[],
  totalCount: number,
  startIndex = 0,
): PresentedListerSection {
  return {
    kind,
    startIndex,
    label:
      kind === "directories"
        ? "Directories"
        : kind === "files"
          ? "Files"
          : "Items",
    entries,
    visibleCount: entries.length,
    totalCount,
  };
}

/**
 * Applies tab-owned visibility and arrangement without mutating either the
 * native listing or the tab presentation. `flatEntries` is the canonical
 * visual-to-real mapping for selection and operations.
 */
export function selectPresentedListerEntries(
  entries: FileEntry[],
  presentation: Pick<
    ListerPresentationState,
    "showHidden" | "filterText" | "sortBy" | "sortAsc" | "itemSeparation"
  >,
  options: ListerEntrySelectorOptions = {},
): PresentedListerEntries {
  return filterListerEntries(prepareListerEntries(entries, presentation, options.isHidden), presentation, options.filterOptions);
}

/** Stable order is independent of the filter and of the pane's grouping. */
export function prepareListerEntries(
  entries: FileEntry[],
  presentation: Pick<ListerPresentationState, "showHidden" | "sortBy" | "sortAsc">,
  isHidden: (entry: FileEntry) => boolean | undefined = (entry) => entry.hidden,
) {
  const afterHidden = entries
    .map((entry, sourceIndex) => ({ entry, sourceIndex }))
    .filter((item) => presentation.showHidden || !isHidden(item.entry));
  const sorted = sortPresentedEntries(afterHidden, presentation.sortBy, presentation.sortAsc);
  const totalDirectories = sorted.reduce((n, item) => n + Number(item.entry.isDirectory), 0);
  return { sorted, totalDirectories };
}

export function filterListerEntries(
  { sorted, totalDirectories }: ReturnType<typeof prepareListerEntries>,
  presentation: Pick<ListerPresentationState, "filterText" | "itemSeparation">,
  filterOptions?: FilterOptions,
): PresentedListerEntries {
  const predicate = presentation.filterText.trim()
    ? buildFilterPredicate(presentation.filterText, filterOptions ?? {
        mode: "regex",
        caseSensitive: false,
        wholeWord: false,
        invert: false,
      })
    : null;
  const visible = predicate
    ? sorted.filter((item) => predicate(item.entry.name))
    : sorted;
  const totalFiles = sorted.length - totalDirectories;
  const sortedDirectories = visible.filter((item) => item.entry.isDirectory);
  const sortedFiles = visible.filter((item) => !item.entry.isDirectory);
  const counts = {
    directories: {
      visibleCount: sortedDirectories.length,
      totalCount: totalDirectories,
    },
    files: { visibleCount: sortedFiles.length, totalCount: totalFiles },
  };

  if (presentation.itemSeparation === "sections") {
    const sections = [
      makeSection("directories", sortedDirectories, totalDirectories),
      makeSection("files", sortedFiles, totalFiles, sortedDirectories.length),
    ];
    return { sections, flatEntries: [...sortedDirectories, ...sortedFiles], mixedEntries: visible, counts };
  }

  const arranged =
    presentation.itemSeparation === "folders-first"
      ? [...sortedDirectories, ...sortedFiles]
      : presentation.itemSeparation === "files-first"
        ? [...sortedFiles, ...sortedDirectories]
        : visible;

  return {
    sections: [makeSection("items", arranged, sorted.length)],
    flatEntries: arranged,
    mixedEntries: visible,
    counts,
  };
}
