// Pure keyboard model shared by the primary and secondary file panes
// (Alpha UX R6). Each pane's keydown handler only dispatches the result.

export type CursorMoveKey =
  | "ArrowDown"
  | "ArrowUp"
  | "Home"
  | "End"
  | "PageDown"
  | "PageUp";

export type PaneKeyAction =
  /** select: replace the selection; extend: Shift range; cursor: move focus only. */
  | { kind: "move"; index: number; mode: "select" | "extend" | "cursor" }
  | { kind: "toggleCursor" }
  | { kind: "open" }
  | { kind: "parent" }
  | { kind: "back" }
  | { kind: "forward" };

export interface PaneKeyEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

const MOVE_KEYS = new Set<string>([
  "ArrowDown",
  "ArrowUp",
  "Home",
  "End",
  "PageDown",
  "PageUp",
]);

export function nextCursorIndex(
  current: number | null,
  total: number,
  key: CursorMoveKey,
  pageStep: number,
): number | null {
  if (total <= 0) return null;
  const last = total - 1;
  const step = Math.max(1, pageStep);
  switch (key) {
    case "ArrowDown":
      return current === null ? 0 : Math.min(current + 1, last);
    case "ArrowUp":
      return current === null ? last : Math.max(current - 1, 0);
    case "PageDown":
      return current === null ? Math.min(step, last) : Math.min(current + step, last);
    case "PageUp":
      return current === null ? 0 : Math.max(current - step, 0);
    case "Home":
      return 0;
    case "End":
      return last;
  }
}

/**
 * Maps a keydown in a file pane to an action, or `null` when the pane should
 * ignore it. Clipboard, rename, delete, select-all, tree expansion, and
 * type-ahead stay with the panes' existing handlers.
 */
export function resolvePaneKey(
  event: PaneKeyEvent,
  cursor: number | null,
  total: number,
  pageStep: number,
  cursorModel: "select" | "mark" = "select",
): PaneKeyAction | null {
  const mod = event.ctrlKey || event.metaKey;

  if (event.altKey && !mod && !event.shiftKey) {
    if (event.key === "ArrowUp") return { kind: "parent" };
    if (event.key === "ArrowLeft") return { kind: "back" };
    if (event.key === "ArrowRight") return { kind: "forward" };
    return null;
  }
  if (event.altKey) return null;

  if (event.key === "Backspace" && !mod && !event.shiftKey) {
    return { kind: "parent" };
  }
  if (event.key === "Enter" && !mod && !event.shiftKey) {
    return cursor === null ? null : { kind: "open" };
  }
  if (event.key === " " && mod && !event.shiftKey) {
    return cursor === null ? null : { kind: "toggleCursor" };
  }
  if (MOVE_KEYS.has(event.key)) {
    const index = nextCursorIndex(cursor, total, event.key as CursorMoveKey, pageStep);
    if (index === null) return null;
    // The Commander keymap moves only the cursor, so marks stay put.
    const mode = event.shiftKey ? "extend" : mod || cursorModel === "mark" ? "cursor" : "select";
    return { kind: "move", index, mode };
  }
  return null;
}

/**
 * Parent of a filesystem path, or `null` at a root or for a virtual location.
 * Handles POSIX paths, Windows drive paths, and UNC shares.
 */
export function parentDirectory(path: string): string | null {
  if (!path || path.startsWith("tycho://")) return null;
  const backslash = path.includes("\\");
  const sep = backslash ? "\\" : "/";
  const normalized = path.replace(/[\\/]+$/, "");

  const unc = /^(\\\\[^\\]+\\[^\\]+)(\\.*)?$/.exec(normalized);
  if (backslash && unc) {
    if (!unc[2]) return null;
    const cut = normalized.lastIndexOf(sep);
    return cut <= unc[1].length ? unc[1] : normalized.slice(0, cut);
  }

  const drive = /^([A-Za-z]:)([\\/].*)?$/.exec(normalized);
  if (drive) {
    if (!drive[2]) return null;
    const cut = normalized.lastIndexOf(sep);
    return cut <= 2 ? `${drive[1]}${sep}` : normalized.slice(0, cut);
  }

  if (normalized === "") return null;
  if (!normalized.startsWith("/")) return null;
  const cut = normalized.lastIndexOf("/");
  return cut === 0 ? "/" : normalized.slice(0, cut);
}

/**
 * Items moved by PageUp/PageDown: one visible page minus one row, times the
 * items per row in Icon/Grid/Thumbnail views. Measured from the rendered
 * `[data-row-index]` items under `pane`.
 */
export function measurePageStep(pane: HTMLElement | undefined): number {
  const items = pane
    ? Array.from(pane.querySelectorAll<HTMLElement>("[data-row-index]")).filter(
        (item) => item.dataset.rowIndex !== "-1",
      )
    : [];
  const first = items[0];
  if (!first) return 1;
  const firstRect = first.getBoundingClientRect();
  if (firstRect.height <= 0) return 1;
  const perRow = Math.max(
    1,
    items.filter((item) => Math.abs(item.getBoundingClientRect().top - firstRect.top) < 1)
      .length,
  );
  let scroller: HTMLElement | null = first.parentElement;
  while (scroller && scroller !== pane) {
    const overflowY = getComputedStyle(scroller).overflowY;
    if (overflowY === "auto" || overflowY === "scroll") break;
    scroller = scroller.parentElement;
  }
  const viewport = scroller?.clientHeight ?? firstRect.height;
  const rows = Math.max(1, Math.floor(viewport / firstRect.height) - 1);
  return rows * perRow;
}
