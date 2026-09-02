/**
 * Codicons — the default built-in product icon theme.
 *
 * Covers every id in `CODICON_PRODUCT_ICON_IDS` with its identically-named
 * codicon, plus the ten `tycho.*` concepts VS Code has no equivalent for.
 *
 * The mapping is written out literally rather than derived from the id list at
 * runtime for two reasons: `scripts/generate-icon-subsets.mjs` scans this file
 * for `iconify://` URIs to build the shipped subset, and an explicit table lets
 * an id diverge from its codicon name later without reworking the theme.
 */

import type { IconifyJSON } from "@iconify/types";
import type { ProductIconThemeDocument } from "../utils/iconThemeHelpers";
import type { IconThemeLoadResult } from "../state/iconThemeStore";

const document: ProductIconThemeDocument = {
  fonts: [],
  iconDefinitions: {
    // Window + chrome
    "chrome-close": { iconPath: "iconify://codicon:chrome-close" },
    "chrome-maximize": { iconPath: "iconify://codicon:chrome-maximize" },
    "chrome-minimize": { iconPath: "iconify://codicon:chrome-minimize" },
    "chrome-restore": { iconPath: "iconify://codicon:chrome-restore" },
    "close": { iconPath: "iconify://codicon:close" },
    "close-all": { iconPath: "iconify://codicon:close-all" },
    "menu": { iconPath: "iconify://codicon:menu" },
    "ellipsis": { iconPath: "iconify://codicon:ellipsis" },
    "kebab-vertical": { iconPath: "iconify://codicon:kebab-vertical" },
    "grabber": { iconPath: "iconify://codicon:grabber" },

    // Navigation
    "arrow-left": { iconPath: "iconify://codicon:arrow-left" },
    "arrow-right": { iconPath: "iconify://codicon:arrow-right" },
    "arrow-up": { iconPath: "iconify://codicon:arrow-up" },
    "arrow-down": { iconPath: "iconify://codicon:arrow-down" },
    "chevron-left": { iconPath: "iconify://codicon:chevron-left" },
    "chevron-right": { iconPath: "iconify://codicon:chevron-right" },
    "chevron-up": { iconPath: "iconify://codicon:chevron-up" },
    "chevron-down": { iconPath: "iconify://codicon:chevron-down" },
    "home": { iconPath: "iconify://codicon:home" },
    "location": { iconPath: "iconify://codicon:location" },
    "history": { iconPath: "iconify://codicon:history" },
    "refresh": { iconPath: "iconify://codicon:refresh" },

    // Files + folders
    "file": { iconPath: "iconify://codicon:file" },
    "file-binary": { iconPath: "iconify://codicon:file-binary" },
    "file-code": { iconPath: "iconify://codicon:file-code" },
    "file-media": { iconPath: "iconify://codicon:file-media" },
    "file-pdf": { iconPath: "iconify://codicon:file-pdf" },
    "file-zip": { iconPath: "iconify://codicon:file-zip" },
    "file-symlink-file": { iconPath: "iconify://codicon:file-symlink-file" },
    "file-symlink-directory": { iconPath: "iconify://codicon:file-symlink-directory" },
    "files": { iconPath: "iconify://codicon:files" },
    "folder": { iconPath: "iconify://codicon:folder" },
    "folder-opened": { iconPath: "iconify://codicon:folder-opened" },
    "folder-active": { iconPath: "iconify://codicon:folder-active" },
    "root-folder": { iconPath: "iconify://codicon:root-folder" },
    "root-folder-opened": { iconPath: "iconify://codicon:root-folder-opened" },
    "new-file": { iconPath: "iconify://codicon:new-file" },
    "new-folder": { iconPath: "iconify://codicon:new-folder" },
    "go-to-file": { iconPath: "iconify://codicon:go-to-file" },
    music: { iconPath: "iconify://codicon:music" },

    // File operations
    "copy": { iconPath: "iconify://codicon:copy" },
    "clippy": { iconPath: "iconify://codicon:clippy" },
    "trash": { iconPath: "iconify://codicon:trash" },
    "edit": { iconPath: "iconify://codicon:edit" },
    "save": { iconPath: "iconify://codicon:save" },
    "save-as": { iconPath: "iconify://codicon:save-as" },
    "save-all": { iconPath: "iconify://codicon:save-all" },
    "cloud-download": { iconPath: "iconify://codicon:cloud-download" },
    "cloud-upload": { iconPath: "iconify://codicon:cloud-upload" },
    "desktop-download": { iconPath: "iconify://codicon:desktop-download" },
    "export": { iconPath: "iconify://codicon:export" },
    "archive": { iconPath: "iconify://codicon:archive" },

    // Views + layout
    "list-tree": { iconPath: "iconify://codicon:list-tree" },
    "list-flat": { iconPath: "iconify://codicon:list-flat" },
    "list-unordered": { iconPath: "iconify://codicon:list-unordered" },
    "list-selection": { iconPath: "iconify://codicon:list-selection" },
    "list-filter": { iconPath: "iconify://codicon:list-filter" },
    checklist: { iconPath: "iconify://codicon:checklist" },
    "sort-precedence": { iconPath: "iconify://codicon:sort-precedence" },
    "split-horizontal": { iconPath: "iconify://codicon:split-horizontal" },
    "split-vertical": { iconPath: "iconify://codicon:split-vertical" },
    "collapse-all": { iconPath: "iconify://codicon:collapse-all" },
    "expand-all": { iconPath: "iconify://codicon:expand-all" },
    "multiple-windows": { iconPath: "iconify://codicon:multiple-windows" },
    "empty-window": { iconPath: "iconify://codicon:empty-window" },
    "preview": { iconPath: "iconify://codicon:preview" },
    "open-preview": { iconPath: "iconify://codicon:open-preview" },
    "layout": { iconPath: "iconify://codicon:layout" },    "layout-sidebar-left": {
      iconPath: "iconify://codicon:layout-sidebar-left",
    },
    "layout-sidebar-right": {
      iconPath: "iconify://codicon:layout-sidebar-right",
    },
    "layout-panel": { iconPath: "iconify://codicon:layout-panel" },
    // Search
    "search": { iconPath: "iconify://codicon:search" },
    "search-stop": { iconPath: "iconify://codicon:search-stop" },
    "filter": { iconPath: "iconify://codicon:filter" },
    "case-sensitive": { iconPath: "iconify://codicon:case-sensitive" },
    "whole-word": { iconPath: "iconify://codicon:whole-word" },
    "regex": { iconPath: "iconify://codicon:regex" },
    "replace": { iconPath: "iconify://codicon:replace" },
    "replace-all": { iconPath: "iconify://codicon:replace-all" },

    // Source control
    "source-control": { iconPath: "iconify://codicon:source-control" },
    "git-branch": { iconPath: "iconify://codicon:git-branch" },
    "git-commit": { iconPath: "iconify://codicon:git-commit" },
    "git-merge": { iconPath: "iconify://codicon:git-merge" },
    "git-compare": { iconPath: "iconify://codicon:git-compare" },
    "git-pull-request": { iconPath: "iconify://codicon:git-pull-request" },
    "repo": { iconPath: "iconify://codicon:repo" },

    // Terminal
    "terminal": { iconPath: "iconify://codicon:terminal" },
    "terminal-bash": { iconPath: "iconify://codicon:terminal-bash" },
    "terminal-cmd": { iconPath: "iconify://codicon:terminal-cmd" },
    "terminal-powershell": { iconPath: "iconify://codicon:terminal-powershell" },
    "debug": { iconPath: "iconify://codicon:debug" },
    "play": { iconPath: "iconify://codicon:play" },
    "add": { iconPath: "iconify://codicon:add" },

    // Status + feedback
    "info": { iconPath: "iconify://codicon:info" },
    "warning": { iconPath: "iconify://codicon:warning" },
    "error": { iconPath: "iconify://codicon:error" },
    "check": { iconPath: "iconify://codicon:check" },
    "pass": { iconPath: "iconify://codicon:pass" },
    "question": { iconPath: "iconify://codicon:question" },
    "bell": { iconPath: "iconify://codicon:bell" },
    "loading": { iconPath: "iconify://codicon:loading" },
    "sync": { iconPath: "iconify://codicon:sync" },
    "circle-filled": { iconPath: "iconify://codicon:circle-filled" },
    "circle-slash": { iconPath: "iconify://codicon:circle-slash" },

    // Bookmarks + organisation
    "star-empty": { iconPath: "iconify://codicon:star-empty" },
    "star-full": { iconPath: "iconify://codicon:star-full" },
    "pin": { iconPath: "iconify://codicon:pin" },
    "pinned": { iconPath: "iconify://codicon:pinned" },
    "bookmark": { iconPath: "iconify://codicon:bookmark" },
    "tag": { iconPath: "iconify://codicon:tag" },
    "library": { iconPath: "iconify://codicon:library" },
    "package": { iconPath: "iconify://codicon:package" },

    // Devices + remote
    "device-camera": { iconPath: "iconify://codicon:device-camera" },
    "device-camera-video": {
      iconPath: "iconify://codicon:device-camera-video",
    },
    window: { iconPath: "iconify://codicon:window" },
    chip: { iconPath: "iconify://codicon:chip" },
    "device-mobile": { iconPath: "iconify://codicon:device-mobile" },
    "server": { iconPath: "iconify://codicon:server" },
    "server-environment": { iconPath: "iconify://codicon:server-environment" },
    "database": { iconPath: "iconify://codicon:database" },
    "globe": { iconPath: "iconify://codicon:globe" },
    "cloud": { iconPath: "iconify://codicon:cloud" },
    "remote": { iconPath: "iconify://codicon:remote" },
    "remote-explorer": { iconPath: "iconify://codicon:remote-explorer" },
    "vm": { iconPath: "iconify://codicon:vm" },
    "plug": { iconPath: "iconify://codicon:plug" },

    // Settings + meta
    "gear": { iconPath: "iconify://codicon:gear" },
    "settings": { iconPath: "iconify://codicon:settings" },
    "settings-gear": { iconPath: "iconify://codicon:settings-gear" },
    "tools": { iconPath: "iconify://codicon:tools" },
    "extensions": { iconPath: "iconify://codicon:extensions" },
    "account": { iconPath: "iconify://codicon:account" },
    "person": { iconPath: "iconify://codicon:person" },
    "lock": { iconPath: "iconify://codicon:lock" },
    "unlock": { iconPath: "iconify://codicon:unlock" },
    "shield": { iconPath: "iconify://codicon:shield" },
    "key": { iconPath: "iconify://codicon:key" },
    "eye": { iconPath: "iconify://codicon:eye" },
    "eye-closed": { iconPath: "iconify://codicon:eye-closed" },
    "paintcan": { iconPath: "iconify://codicon:paintcan" },
    "color-mode": { iconPath: "iconify://codicon:color-mode" },
    "symbol-color": { iconPath: "iconify://codicon:symbol-color" },
    briefcase: { iconPath: "iconify://codicon:briefcase" },
    code: { iconPath: "iconify://codicon:code" },
    beaker: { iconPath: "iconify://codicon:beaker" },
    rocket: { iconPath: "iconify://codicon:rocket" },
    "book": { iconPath: "iconify://codicon:book" },
    "output": { iconPath: "iconify://codicon:output" },
    "note": { iconPath: "iconify://codicon:note" },
    "comment": { iconPath: "iconify://codicon:comment" },
    "lightbulb": { iconPath: "iconify://codicon:lightbulb" },
    "zoom-in": { iconPath: "iconify://codicon:zoom-in" },
    "zoom-out": { iconPath: "iconify://codicon:zoom-out" },
    "screen-full": { iconPath: "iconify://codicon:screen-full" },
    "screen-normal": { iconPath: "iconify://codicon:screen-normal" },

    // Tycho concepts with no codicon of the same name
    "tycho.drive": { iconPath: "iconify://codicon:database" },
    "tycho.drive-usb": { iconPath: "iconify://codicon:plug" },
    "tycho.drive-optical": { iconPath: "iconify://codicon:circle-large-outline" },
    "tycho.drive-network": { iconPath: "iconify://codicon:vm-connect" },
    "tycho.dual-pane": { iconPath: "iconify://codicon:split-horizontal" },
    "tycho.quad-pane": { iconPath: "iconify://codicon:editor-layout" },
    "tycho.column-view": { iconPath: "iconify://codicon:layout-sidebar-left" },
    "tycho.details-view": { iconPath: "iconify://codicon:list-flat" },
    "tycho.hotlist": { iconPath: "iconify://codicon:flame" },
    "tycho.wsl": { iconPath: "iconify://codicon:terminal-linux" },
    "tycho.cut": { iconPath: "iconify://codicon:screen-cut" },
    "tycho.paste": { iconPath: "iconify://codicon:clippy" },
  },
};

export async function loadCodiconProductIconTheme(): Promise<IconThemeLoadResult> {
  const collection = await import("./generated/codicon.json");
  return {
    document,
    collections: [
      {
        prefix: "codicon",
        data: collection.default as unknown as IconifyJSON,
        palette: false,
      },
    ],
  };
}
