// Path-row folder lists and Tab completion (Alpha UX R11).

export const FOLDER_LIST_LIMIT = 500;

export interface FolderItem {
  name: string;
  path: string;
}

/** Folders only, sorted naturally and case-insensitively, capped at `limit`. */
export function selectFolders(
  entries: ReadonlyArray<{ name: string; path: string; isDirectory: boolean }>,
  limit = FOLDER_LIST_LIMIT,
): FolderItem[] {
  return entries
    .filter((entry) => entry.isDirectory)
    .map(({ name, path }) => ({ name, path }))
    .sort((left, right) =>
      left.name.localeCompare(right.name, undefined, {
        numeric: true,
        sensitivity: "base",
      }),
    )
    .slice(0, limit);
}

export function filterFolders(folders: readonly FolderItem[], filter: string): FolderItem[] {
  const needle = filter.trim().toLocaleLowerCase();
  if (!needle) return [...folders];
  return folders.filter((folder) => folder.name.toLocaleLowerCase().includes(needle));
}

export interface CompletionTarget {
  /** Draft text up to and including the last separator. */
  parent: string;
  /** Folder to list, without a trailing separator unless it is a root. */
  listPath: string;
  prefix: string;
}

/** Splits a typed path into the folder to list and the partial last segment. */
export function parseCompletionTarget(draft: string): CompletionTarget | null {
  const separator = Math.max(draft.lastIndexOf("/"), draft.lastIndexOf("\\"));
  if (separator < 0) return null;
  const parent = draft.slice(0, separator + 1);
  const isRoot = parent === "/" || /^[A-Za-z]:[\\/]$/.test(parent);
  const listPath = isRoot || parent.length === 1 ? parent : parent.slice(0, -1);
  if (!listPath) return null;
  return { parent, listPath, prefix: draft.slice(separator + 1) };
}

/** Folder names starting with `prefix`, case-insensitively. */
export function completionMatches(folders: readonly FolderItem[], prefix: string): string[] {
  const needle = prefix.toLocaleLowerCase();
  return folders
    .filter((folder) => folder.name.toLocaleLowerCase().startsWith(needle))
    .map((folder) => folder.name);
}

export interface CompletionState {
  parent: string;
  matches: string[];
  index: number;
  value: string;
}

/** Next completion when `draft` still shows the previous one; otherwise `null`. */
export function cycleCompletion(
  state: CompletionState | null,
  draft: string,
  backwards: boolean,
): CompletionState | null {
  if (!state || state.value !== draft || state.matches.length === 0) return null;
  const count = state.matches.length;
  const index = (state.index + (backwards ? -1 : 1) + count) % count;
  return { ...state, index, value: state.parent + state.matches[index] };
}

export function startCompletion(
  parent: string,
  matches: string[],
  backwards: boolean,
): CompletionState | null {
  if (matches.length === 0) return null;
  const index = backwards ? matches.length - 1 : 0;
  return { parent, matches, index, value: parent + matches[index] };
}
