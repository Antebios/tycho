/**
 * Cross-platform path utilities for `@tycho/solid-tree`.
 *
 * All functions detect the path format from the string itself (presence of a
 * Windows drive letter or UNC prefix) rather than reading `process.platform`
 * or `navigator.platform`.  This means the tree can correctly display paths
 * from _any_ OS even when the UI is running on a different host — useful for
 * SSH/remote file-manager scenarios.
 */

// ---------------------------------------------------------------------------
// normalizePath
// ---------------------------------------------------------------------------

/**
 * Convert all backslashes to forward-slashes.
 *
 * `"C:\\Users\\Alice"` → `"C:/Users/Alice"`
 * `"/home/alice"`      → `"/home/alice"` (no-op)
 */
export function normalizePath(path: string): string {
  return path.replace(/\\/g, "/");
}

// ---------------------------------------------------------------------------
// getBasename
// ---------------------------------------------------------------------------

/**
 * Return the last segment of a path (filename or directory name).
 *
 * ```
 * getBasename("C:/Users/Alice/Documents") → "Documents"
 * getBasename("/home/alice/.bashrc")       → ".bashrc"
 * getBasename("filename.ts")               → "filename.ts"
 * ```
 */
export function getBasename(path: string): string {
  const normalized = normalizePath(path);
  // Strip trailing slashes so "C:/Users/" → "Users"
  const stripped = normalized.replace(/\/+$/, "");
  const lastSlash = stripped.lastIndexOf("/");
  return lastSlash === -1 ? stripped : stripped.slice(lastSlash + 1);
}

// ---------------------------------------------------------------------------
// getDirname
// ---------------------------------------------------------------------------

/**
 * Return the parent directory path.
 *
 * ```
 * getDirname("C:/Users/Alice/file.txt") → "C:/Users/Alice"
 * getDirname("/home/alice")             → "/home"
 * getDirname("file.ts")                 → "."
 * getDirname("/")                       → "/"
 * ```
 */
export function getDirname(path: string): string {
  const normalized = normalizePath(path).replace(/\/+$/, "");
  const lastSlash = normalized.lastIndexOf("/");
  if (lastSlash === -1) return ".";
  if (lastSlash === 0) return "/";
  return normalized.slice(0, lastSlash);
}

// ---------------------------------------------------------------------------
// getExtension
// ---------------------------------------------------------------------------

/**
 * Return the file extension in lowercase without the leading dot.
 * Returns `""` for dotfiles, directories without an extension, or no extension.
 *
 * ```
 * getExtension("index.ts")     → "ts"
 * getExtension("archive.tar.gz") → "gz"
 * getExtension(".gitignore")   → ""   (dotfile — no ext)
 * getExtension("Makefile")     → ""
 * ```
 */
export function getExtension(path: string): string {
  const base = getBasename(path);
  // dotfiles: ".gitignore" starts with dot but has no extension
  const startSearch = base.startsWith(".") ? 1 : 0;
  const dotIndex = base.lastIndexOf(".", base.length);
  if (dotIndex <= startSearch) return "";
  return base.slice(dotIndex + 1).toLowerCase();
}

// ---------------------------------------------------------------------------
// joinPaths
// ---------------------------------------------------------------------------

/**
 * Join path segments, normalizing separators and collapsing duplicate slashes.
 *
 * ```
 * joinPaths("C:/Users", "Alice", "docs") → "C:/Users/Alice/docs"
 * joinPaths("/home", "/alice")           → "/home/alice"
 * ```
 */
export function joinPaths(...segments: string[]): string {
  const parts = segments.map(normalizePath).filter(Boolean);
  if (parts.length === 0) return "";
  const joined = parts.join("/").replace(/\/+/g, "/");
  // Preserve leading slash for unix absolute paths
  return joined;
}

// ---------------------------------------------------------------------------
// isHiddenName
// ---------------------------------------------------------------------------

/**
 * Return `true` if the file/directory name should be treated as hidden.
 *
 * - **unix**: dotfiles (`.gitignore`, `.env`) — does NOT check NTFS/macOS
 *   extended attributes, only the name.
 * - **windows**: Windows applies "hidden" as an NTFS attribute, not a name
 *   convention.  This function returns `false` on Windows since the name alone
 *   is not sufficient — callers must check the filesystem attribute separately.
 *
 * ```
 * isHiddenName(".env",   "unix")    → true
 * isHiddenName("node_modules", "unix") → false
 * isHiddenName(".env",   "windows") → false
 * ```
 */
export function isHiddenName(
  name: string,
  platform: "windows" | "unix",
): boolean {
  if (platform !== "unix") return false;
  return name.startsWith(".") && name !== "." && name !== "..";
}

// ---------------------------------------------------------------------------
// detectPlatform
// ---------------------------------------------------------------------------

/**
 * Infer the OS convention from the path string itself (not from
 * `process.platform` or `navigator.platform`).
 *
 * ```
 * detectPlatform("C:\\Users\\Alice") → "windows"
 * detectPlatform("C:/Users/Alice")   → "windows"
 * detectPlatform("\\\\server\\share") → "windows"
 * detectPlatform("/home/alice")       → "unix"
 * detectPlatform("/Users/alice")      → "unix"  (macOS)
 * ```
 */
export function detectPlatform(path: string): "windows" | "unix" {
  if (/^[A-Za-z]:/.test(path) || path.startsWith("\\\\")) {
    return "windows";
  }
  return "unix";
}

// ---------------------------------------------------------------------------
// nativeSort
// ---------------------------------------------------------------------------

/**
 * Compare two file/directory names using OS-native ordering rules.
 *
 * - **unix / Linux**: case-sensitive byte order (ext4 default)
 * - **windows / macOS**: case-insensitive
 *
 * Suitable for use as the `sortChildren` comparator in `TreeConfig`:
 * ```ts
 * sortChildren: (a, b) =>
 *   nativeSort(a.data.name, b.data.name, detectPlatform(a.data.path))
 * ```
 */
export function nativeSort(
  a: string,
  b: string,
  platform: "windows" | "unix",
): number {
  if (platform === "unix") {
    // Case-sensitive — matches ext4 / most Linux filesystems.
    return a < b ? -1 : a > b ? 1 : 0;
  }
  // Case-insensitive — matches macOS HFS+/APFS and Windows NTFS defaults.
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

// ---------------------------------------------------------------------------
// isAncestorPath
// ---------------------------------------------------------------------------

/**
 * Returns `true` if `ancestorPath` is a strict parent directory of
 * `childPath`.  Handles both `\\` and `/` separators and Windows
 * drive-letter case-insensitivity.
 *
 * ```
 * isAncestorPath("/home/user", "/home/user/docs")          // true
 * isAncestorPath("/home/user", "/home/user")               // false (same)
 * isAncestorPath("C:/Users", "C:/Users/Alice/docs")         // true
 * isAncestorPath("C:\\Users", "C:\\Users\\Alice\\docs")     // true
 * isAncestorPath("/home/user/a", "/home/user/ab/file")      // false
 * ```
 */
export function isAncestorPath(
  ancestorPath: string,
  childPath: string,
): boolean {
  const norm = (p: string) =>
    p
      .replace(/\\/g, "/")  // normalise separators
      .replace(/\/+$/, ""); // strip trailing slashes

  const a = norm(ancestorPath);
  const c = norm(childPath);

  if (a === c) return false; // same path — not an ancestor

  // childPath must start with ancestorPath followed by a separator
  // to avoid false positives like  /home/user  vs  /home/username
  const prefix = a.endsWith("/") ? a : a + "/";

  // Windows paths: case-insensitive drive comparison
  if (/^[a-z]:/i.test(a) && /^[a-z]:/i.test(c)) {
    return c.toLowerCase().startsWith(prefix.toLowerCase());
  }

  return c.startsWith(prefix);
}
