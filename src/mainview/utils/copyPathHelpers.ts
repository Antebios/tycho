// Pure helpers backing the Copy Path / Copy Relative Path / Copy as Name
// context-menu, Edit-menu, and command-palette actions (MVP2 §16). Kept
// framework-free so they're trivially unit-testable without a live Solid
// store or DOM.

export type CopyPathVariant = "absolute" | "relative" | "name";

export interface CopyPathEntry {
  name: string;
  path: string;
}

function normalizeSeparators(path: string): string {
  return path.replace(/\\/g, "/");
}

/**
 * Computes an entry's path relative to `rootPath` (the directory currently
 * shown in the pane). Falls back to the absolute path if the entry isn't
 * actually nested under root (defensive — should always be true today
 * since the file list only shows one directory level at a time, but this
 * keeps the helper safe for future nested-result contexts, e.g. search).
 */
export function toRelativePath(path: string, rootPath: string): string {
  const normalizedPath = normalizeSeparators(path);
  const normalizedRoot = normalizeSeparators(rootPath).replace(/\/+$/, "");

  if (normalizedRoot.length === 0) {
    return normalizedPath;
  }

  if (normalizedPath === normalizedRoot) {
    return "";
  }

  const prefix = `${normalizedRoot}/`;
  if (normalizedPath.startsWith(prefix)) {
    return normalizedPath.slice(prefix.length);
  }

  return normalizedPath;
}

/**
 * Builds the clipboard text for a Copy Path / Copy Relative Path / Copy as
 * Name action. Multi-selection joins one path per line, in the same order
 * as `entries`.
 */
export function buildCopyPathText(
  entries: CopyPathEntry[],
  variant: CopyPathVariant,
  rootPath: string,
): string {
  return entries
    .map((entry) => {
      switch (variant) {
        case "absolute":
          return entry.path;
        case "relative":
          return toRelativePath(entry.path, rootPath);
        case "name":
          return entry.name;
        default:
          return entry.path;
      }
    })
    .join("\n");
}

/** Drops trailing separators, keeping a root such as `/` or `C:\` intact. */
export function trimTrailingSeparator(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, "");
  if (trimmed === "") return path.slice(0, 1);
  if (/^[A-Za-z]:$/.test(trimmed)) return path.slice(0, 3);
  return trimmed;
}
