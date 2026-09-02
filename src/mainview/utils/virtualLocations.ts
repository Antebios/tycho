/** Synthetic location handled by the virtual Trash provider, never filesystem I/O. */
export const VIRTUAL_TRASH_PATH = "tycho://trash";

/**
 * Prefix for a user-defined Library. A library has no single directory behind
 * it — it is an explicit collection of files and folders — so it gets a
 * synthetic path the file list resolves through `list_paths` instead of
 * `list_directory`.
 */
export const VIRTUAL_LIBRARY_PREFIX = "tycho://library/";

export function libraryVirtualPath(libraryId: string): string {
  return `${VIRTUAL_LIBRARY_PREFIX}${libraryId}`;
}

/** Returns the library id behind a virtual library path, or `null`. */
export function parseLibraryVirtualPath(path: string): string | null {
  if (!path.startsWith(VIRTUAL_LIBRARY_PREFIX)) return null;
  const id = path.slice(VIRTUAL_LIBRARY_PREFIX.length);
  return id.length > 0 ? id : null;
}

/** True for any path Tycho synthesizes rather than one backed by the OS. */
export function isVirtualPath(path: string): boolean {
  return path === VIRTUAL_TRASH_PATH || path.startsWith(VIRTUAL_LIBRARY_PREFIX);
}
