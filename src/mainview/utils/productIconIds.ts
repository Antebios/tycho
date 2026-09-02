/**
 * Product icon ID registry.
 *
 * A VS Code product icon theme is a map from a *fixed* set of icon IDs to font
 * glyphs — the theme author does not get to invent IDs, they override the ones
 * VS Code already ships. That means Tycho must ask for its UI icons using the
 * same IDs, or an imported product icon theme would override nothing and the
 * feature would appear broken while being technically "supported".
 *
 * So every ID below is a real codicon name. Concepts VS Code has no icon for
 * are namespaced with a `tycho.` prefix instead of being invented inside the
 * codicon namespace, which keeps a future codicon addition from colliding with
 * a Tycho-only ID.
 */

/**
 * Codicon IDs Tycho renders. Restricted to what the UI actually needs rather
 * than all ~600 codicons, because every entry here is a promise that a built-in
 * theme supplies an icon for it.
 */
export const CODICON_PRODUCT_ICON_IDS = [
  // Window + chrome
  "chrome-close",
  "chrome-maximize",
  "chrome-minimize",
  "chrome-restore",
  "close",
  "close-all",
  "menu",
  "ellipsis",
  "kebab-vertical",
  "grabber",

  // Navigation
  "arrow-left",
  "arrow-right",
  "arrow-up",
  "arrow-down",
  "chevron-left",
  "chevron-right",
  "chevron-up",
  "chevron-down",
  "home",
  "location",
  "history",
  "refresh",

  // Files + folders
  "file",
  "file-binary",
  "file-code",
  "file-media",
  "file-pdf",
  "file-zip",
  "file-symlink-file",
  "file-symlink-directory",
  "files",
  "folder",
  "folder-opened",
  "folder-active",
  "root-folder",
  "root-folder-opened",
  "new-file",
  "new-folder",
  "go-to-file",
  "music",

  // File operations
  "copy",
  "clippy",
  "trash",
  "edit",
  "save",
  "save-as",
  "save-all",
  "cloud-download",
  "cloud-upload",
  "desktop-download",
  "export",
  "archive",

  // Views + layout
  "list-tree",
  "list-flat",
  "list-unordered",
  "list-selection",
  "list-filter",
  "checklist",
  "sort-precedence",
  "split-horizontal",
  "split-vertical",
  "collapse-all",
  "expand-all",
  "multiple-windows",
  "empty-window",
  "preview",
  "open-preview",
  "layout",
  "layout-sidebar-left",
  "layout-sidebar-right",
  "layout-panel",

  // Search
  "search",
  "search-stop",
  "filter",
  "case-sensitive",
  "whole-word",
  "regex",
  "replace",
  "replace-all",

  // Source control
  "source-control",
  "git-branch",
  "git-commit",
  "git-merge",
  "git-compare",
  "git-pull-request",
  "repo",

  // Terminal
  "terminal",
  "terminal-bash",
  "terminal-cmd",
  "terminal-powershell",
  "debug",
  "play",
  "add",

  // Status + feedback
  "info",
  "warning",
  "error",
  "check",
  "pass",
  "question",
  "bell",
  "loading",
  "sync",
  "circle-filled",
  "circle-slash",

  // Bookmarks + organisation
  "star-empty",
  "star-full",
  "pin",
  "pinned",
  "bookmark",
  "tag",
  "library",
  "package",

  // Devices + remote
  "device-camera",
  "device-camera-video",
  "device-mobile",
  "window",
  "chip",
  "server",
  "server-environment",
  "database",
  "globe",
  "cloud",
  "remote",
  "remote-explorer",
  "vm",
  "plug",

  // Settings + meta
  "gear",
  "settings",
  "settings-gear",
  "tools",
  "extensions",
  "account",
  "person",
  "lock",
  "unlock",
  "shield",
  "key",
  "eye",
  "eye-closed",
  "paintcan",
  "color-mode",
  "symbol-color",
  "briefcase",
  "code",
  "beaker",
  "rocket",
  "book",
  "output",
  "note",
  "comment",
  "lightbulb",
  "zoom-in",
  "zoom-out",
  "screen-full",
  "screen-normal",
] as const;

/**
 * Concepts Tycho has and VS Code does not. Prefixed so they can never be
 * mistaken for — or collide with — a real codicon ID.
 */
export const TYCHO_PRODUCT_ICON_IDS = [
  "tycho.drive",
  "tycho.drive-usb",
  "tycho.drive-optical",
  "tycho.drive-network",
  "tycho.dual-pane",
  "tycho.quad-pane",
  "tycho.column-view",
  "tycho.details-view",
  "tycho.hotlist",
  "tycho.wsl",
  // VS Code is an editor, so it has no toolbar cut/paste icon to borrow.
  "tycho.cut",
  "tycho.paste",
] as const;

export const TYCHO_PRODUCT_ICON_PREFIX = "tycho.";

export type CodiconProductIconId = (typeof CODICON_PRODUCT_ICON_IDS)[number];
export type TychoProductIconId = (typeof TYCHO_PRODUCT_ICON_IDS)[number];
export type ProductIconId = CodiconProductIconId | TychoProductIconId;

const CODICON_ID_SET: ReadonlySet<string> = new Set(CODICON_PRODUCT_ICON_IDS);
const TYCHO_ID_SET: ReadonlySet<string> = new Set(TYCHO_PRODUCT_ICON_IDS);

/**
 * Rendered when a theme has no definition for a requested ID. `question` is a
 * real codicon, so even the fallback stays themeable.
 */
export const FALLBACK_PRODUCT_ICON_ID: ProductIconId = "question";

export function isCodiconProductIconId(
  value: string,
): value is CodiconProductIconId {
  return CODICON_ID_SET.has(value);
}

export function isTychoProductIconId(
  value: string,
): value is TychoProductIconId {
  return TYCHO_ID_SET.has(value);
}

export function isProductIconId(value: string): value is ProductIconId {
  return isCodiconProductIconId(value) || isTychoProductIconId(value);
}

/**
 * An imported VS Code product icon theme may define IDs Tycho never asks for.
 * Those are not errors — they are simply unused — so validation only rejects
 * IDs that squat on the `tycho.` namespace without being one of ours.
 */
export function isImportableProductIconId(value: string): boolean {
  return value.startsWith(TYCHO_PRODUCT_ICON_PREFIX)
    ? isTychoProductIconId(value)
    : true;
}
