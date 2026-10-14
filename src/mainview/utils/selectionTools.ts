// Pure selection tools for the file panes (Alpha UX R12). Indices refer to
// the pane's visible, sorted entry list.

export interface SelectableEntry {
  name: string;
  isDirectory: boolean;
}

export function invertSelection(total: number, selected: readonly number[]): number[] {
  const current = new Set(selected);
  const result: number[] = [];
  for (let index = 0; index < total; index += 1) {
    if (!current.has(index)) result.push(index);
  }
  return result;
}

function extensionOf(name: string): string | null {
  const separator = name.lastIndexOf(".");
  if (separator <= 0 || separator === name.length - 1) return null;
  return name.slice(separator + 1).toLowerCase();
}

/** Adds every entry sharing an extension with the selection; folders match folders. */
export function selectSameExtension(
  entries: readonly SelectableEntry[],
  selected: readonly number[],
): number[] {
  const extensions = new Set<string | null>();
  let includeFolders = false;
  for (const index of selected) {
    const entry = entries[index];
    if (!entry) continue;
    if (entry.isDirectory) includeFolders = true;
    else extensions.add(extensionOf(entry.name));
  }
  const result = new Set(selected);
  entries.forEach((entry, index) => {
    if (entry.isDirectory ? includeFolders : extensions.has(extensionOf(entry.name))) {
      result.add(index);
    }
  });
  return [...result].sort((left, right) => left - right);
}

/**
 * Compiles `;`-separated globs (`*`, `?`) into a case-insensitive whole-name
 * matcher, or returns `null` when no pattern is given.
 */
export function compileSelectionPattern(pattern: string): ((name: string) => boolean) | null {
  const globs = pattern
    .split(";")
    .map((glob) => glob.trim())
    .filter((glob) => glob.length > 0);
  if (globs.length === 0) return null;
  const expressions = globs.map((glob) => {
    const source = glob
      .replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*")
      .replace(/\?/g, ".");
    return new RegExp(`^${source}$`, "i");
  });
  return (name) => expressions.some((expression) => expression.test(name));
}

export function selectByPattern(
  entries: readonly SelectableEntry[],
  pattern: string,
  existing: readonly number[],
): number[] | null {
  const matches = compileSelectionPattern(pattern);
  if (!matches) return null;
  const result = new Set(existing);
  entries.forEach((entry, index) => {
    if (matches(entry.name)) result.add(index);
  });
  return [...result].sort((left, right) => left - right);
}
