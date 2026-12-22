import { getParentPath, getPathLeaf } from "./fileListViewHelpers";

export interface CommandCenterLabel {
  /** The folder's own name, or the whole path for a root such as `/` or `C:\`. */
  name: string;
  /** The containing folder, or `null` at a root. */
  parent: string | null;
}

/** Splits the focused folder into the Command Center's name and parent path. */
export function commandCenterLabel(path: string): CommandCenterLabel {
  const name = getPathLeaf(path) || path;
  const parent = getParentPath(path);
  return { name, parent: parent && parent !== path ? parent : null };
}

/**
 * Replaces a leading POSIX home folder with `~`, as VS Code does in window
 * titles on Linux and macOS (render 02 shows `~/dev/…`). Windows homes have a
 * drive or UNC root and stay unchanged, as does a home of `/`.
 */
export function tildifyPath(path: string, home: string | null): string {
  if (!home || !home.startsWith("/")) return path;
  const trimmedHome = home.replace(/\/+$/, "");
  if (!trimmedHome) return path;
  if (path === trimmedHome) return "~";
  return path.startsWith(`${trimmedHome}/`) ? `~${path.slice(trimmedHome.length)}` : path;
}

/**
 * Shortens a path by replacing middle segments with `…`, keeping the root
 * (`/top`, `C:`, or `\\server\share`) and as many trailing segments as fit.
 * The last segment is always kept, so the result can still exceed
 * `maxLength`; CSS truncation covers that case.
 */
export function middleTruncatePath(path: string, maxLength: number): string {
  if (path.length <= maxLength) return path;
  const separator = path.includes("\\") ? "\\" : "/";
  const parts = path.split(separator);
  // POSIX absolute paths start with one empty segment; UNC paths with two.
  const headCount = path.startsWith("\\\\") ? 4 : parts[0] === "" ? 2 : 1;
  if (parts.length <= headCount + 1) return path;

  const head = parts.slice(0, headCount).join(separator);
  const tail: string[] = [];
  for (let index = parts.length - 1; index > headCount; index -= 1) {
    const candidate = [parts[index], ...tail].join(separator);
    if (tail.length > 0 && `${head}${separator}…${separator}${candidate}`.length > maxLength) {
      break;
    }
    tail.unshift(parts[index]);
  }
  const shortened = `${head}${separator}…${separator}${tail.join(separator)}`;
  return shortened.length < path.length ? shortened : path;
}
