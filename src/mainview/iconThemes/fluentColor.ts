/**
 * Fluent Color — a multicolour built-in product icon theme.
 *
 * Sourced from Microsoft's *Fluent UI System Color Icons* (`fluent-color`),
 * which is an illustration-style set of colourful concept glyphs (people,
 * calendar, cloud, shield, star …) rather than an editor-chrome set. It has no
 * equivalent for the structural chrome a file manager leans on most — folders,
 * arrows, chevrons, search, terminal, git, cut/copy/paste, split/layout — so
 * those ids fall back to the monochrome codicon of the same name.
 *
 * The result is a hybrid: every id resolves (no `question` holes), colour is
 * used wherever `fluent-color` genuinely provides a matching glyph, and the
 * remaining chrome stays mono. Two collections are returned — `fluent-color`
 * with `palette: true` so its multicolour fills survive, and `codicon` with
 * `palette: false` so fallbacks render in `currentColor`.
 *
 * `fluent-color` ships a separate drawing per pixel size; the `-20` variant is
 * used throughout as the best fit for ~16px toolbar rendering. The mapping is
 * written out literally so `scripts/generate-icon-subsets.mjs` can scan it for
 * `iconify://` URIs and prune both collections to exactly what is referenced.
 */

import type { IconifyJSON } from "@iconify/types";
import type { ProductIconThemeDocument } from "../utils/iconThemeHelpers";
import type { IconThemeLoadResult } from "../state/iconThemeStore";

const document: ProductIconThemeDocument = {
  fonts: [],
  iconDefinitions: {
    // Window + chrome — no fluent-color equivalent, mono codicon.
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

    // Navigation — arrows/chevrons stay mono; concept glyphs go colour.
    "arrow-left": { iconPath: "iconify://codicon:arrow-left" },
    "arrow-right": { iconPath: "iconify://codicon:arrow-right" },
    "arrow-up": { iconPath: "iconify://codicon:arrow-up" },
    "arrow-down": { iconPath: "iconify://codicon:arrow-down" },
    "chevron-left": { iconPath: "iconify://codicon:chevron-left" },
    "chevron-right": { iconPath: "iconify://codicon:chevron-right" },
    "chevron-up": { iconPath: "iconify://codicon:chevron-up" },
    "chevron-down": { iconPath: "iconify://codicon:chevron-down" },
    "home": { iconPath: "iconify://fluent-color:home-20" },
    "location": { iconPath: "iconify://fluent-color:location-ripple-20" },
    "history": { iconPath: "iconify://fluent-color:history-20" },
    "refresh": { iconPath: "iconify://fluent-color:arrow-sync-20" },

    // Files + folders — only the single document has a colour match.
    "file": { iconPath: "iconify://fluent-color:document-20" },
    "file-binary": { iconPath: "iconify://codicon:file-binary" },
    "file-code": { iconPath: "iconify://codicon:file-code" },
    "file-media": { iconPath: "iconify://codicon:file-media" },
    "file-pdf": { iconPath: "iconify://codicon:file-pdf" },
    "file-zip": { iconPath: "iconify://codicon:file-zip" },
    "file-symlink-file": { iconPath: "iconify://codicon:file-symlink-file" },
    "file-symlink-directory": {
      iconPath: "iconify://codicon:file-symlink-directory",
    },
    "files": { iconPath: "iconify://codicon:files" },
    "folder": { iconPath: "iconify://codicon:folder" },
    "folder-opened": { iconPath: "iconify://codicon:folder-opened" },
    "folder-active": { iconPath: "iconify://codicon:folder-active" },
    "root-folder": { iconPath: "iconify://codicon:root-folder" },
    "root-folder-opened": { iconPath: "iconify://codicon:root-folder-opened" },
    "new-file": { iconPath: "iconify://fluent-color:document-add-20" },
    "new-folder": { iconPath: "iconify://codicon:new-folder" },
    "go-to-file": { iconPath: "iconify://codicon:go-to-file" },
    music: { iconPath: "iconify://codicon:music" },

    // File operations
    "copy": { iconPath: "iconify://codicon:copy" },
    "clippy": { iconPath: "iconify://fluent-color:clipboard-20" },
    "trash": { iconPath: "iconify://codicon:trash" },
    "edit": { iconPath: "iconify://fluent-color:edit-20" },
    "save": { iconPath: "iconify://codicon:save" },
    "save-as": { iconPath: "iconify://codicon:save-as" },
    "save-all": { iconPath: "iconify://codicon:save-all" },
    "cloud-download": { iconPath: "iconify://codicon:cloud-download" },
    "cloud-upload": { iconPath: "iconify://codicon:cloud-upload" },
    "desktop-download": { iconPath: "iconify://codicon:desktop-download" },
    "export": { iconPath: "iconify://codicon:export" },
    "archive": { iconPath: "iconify://codicon:archive" },

    // Views + layout — mostly mono; checklist has a colour match.
    "list-tree": { iconPath: "iconify://codicon:list-tree" },
    "list-flat": { iconPath: "iconify://codicon:list-flat" },
    "list-unordered": { iconPath: "iconify://codicon:list-unordered" },
    "list-selection": { iconPath: "iconify://codicon:list-selection" },
    "list-filter": { iconPath: "iconify://codicon:list-filter" },
    checklist: { iconPath: "iconify://fluent-color:clipboard-task-20" },
    "sort-precedence": { iconPath: "iconify://codicon:sort-precedence" },
    "split-horizontal": { iconPath: "iconify://codicon:split-horizontal" },
    "split-vertical": { iconPath: "iconify://codicon:split-vertical" },
    "collapse-all": { iconPath: "iconify://codicon:collapse-all" },
    "expand-all": { iconPath: "iconify://codicon:expand-all" },
    "multiple-windows": { iconPath: "iconify://codicon:multiple-windows" },
    "empty-window": { iconPath: "iconify://codicon:empty-window" },
    "preview": { iconPath: "iconify://codicon:preview" },
    "open-preview": { iconPath: "iconify://codicon:open-preview" },
    "layout": { iconPath: "iconify://codicon:layout" },
    "layout-sidebar-left": {
      iconPath: "iconify://codicon:layout-sidebar-left",
    },
    "layout-sidebar-right": {
      iconPath: "iconify://codicon:layout-sidebar-right",
    },
    "layout-panel": { iconPath: "iconify://codicon:layout-panel" },

    // Search — no plain colour magnifier, mono codicon.
    "search": { iconPath: "iconify://codicon:search" },
    "search-stop": { iconPath: "iconify://codicon:search-stop" },
    "filter": { iconPath: "iconify://codicon:filter" },
    "case-sensitive": { iconPath: "iconify://codicon:case-sensitive" },
    "whole-word": { iconPath: "iconify://codicon:whole-word" },
    "regex": { iconPath: "iconify://codicon:regex" },
    "replace": { iconPath: "iconify://codicon:replace" },
    "replace-all": { iconPath: "iconify://codicon:replace-all" },

    // Source control — no fluent-color equivalent, mono codicon.
    "source-control": { iconPath: "iconify://codicon:source-control" },
    "git-branch": { iconPath: "iconify://codicon:git-branch" },
    "git-commit": { iconPath: "iconify://codicon:git-commit" },
    "git-merge": { iconPath: "iconify://codicon:git-merge" },
    "git-compare": { iconPath: "iconify://codicon:git-compare" },
    "git-pull-request": { iconPath: "iconify://codicon:git-pull-request" },
    "repo": { iconPath: "iconify://codicon:repo" },

    // Terminal — mono chrome; add has a colour match.
    "terminal": { iconPath: "iconify://codicon:terminal" },
    "terminal-bash": { iconPath: "iconify://codicon:terminal-bash" },
    "terminal-cmd": { iconPath: "iconify://codicon:terminal-cmd" },
    "terminal-powershell": {
      iconPath: "iconify://codicon:terminal-powershell",
    },
    "debug": { iconPath: "iconify://codicon:debug" },
    "play": { iconPath: "iconify://codicon:play" },
    "add": { iconPath: "iconify://fluent-color:add-circle-20" },

    // Status + feedback — the strongest colour category.
    "info": { iconPath: "iconify://codicon:info" },
    "warning": { iconPath: "iconify://fluent-color:warning-20" },
    "error": { iconPath: "iconify://fluent-color:error-circle-20" },
    "check": { iconPath: "iconify://fluent-color:checkmark-circle-20" },
    "pass": { iconPath: "iconify://fluent-color:checkmark-circle-20" },
    "question": { iconPath: "iconify://fluent-color:question-circle-20" },
    "bell": { iconPath: "iconify://fluent-color:alert-20" },
    "loading": { iconPath: "iconify://codicon:loading" },
    "sync": { iconPath: "iconify://fluent-color:arrow-sync-20" },
    "circle-filled": { iconPath: "iconify://codicon:circle-filled" },
    "circle-slash": { iconPath: "iconify://codicon:circle-slash" },

    // Bookmarks + organisation
    "star-empty": { iconPath: "iconify://fluent-color:star-20" },
    "star-full": { iconPath: "iconify://fluent-color:star-20" },
    "pin": { iconPath: "iconify://fluent-color:pin-20" },
    "pinned": { iconPath: "iconify://fluent-color:pin-20" },
    "bookmark": { iconPath: "iconify://fluent-color:bookmark-20" },
    "tag": { iconPath: "iconify://codicon:tag" },
    "library": { iconPath: "iconify://fluent-color:library-20" },
    "package": { iconPath: "iconify://codicon:package" },

    // Devices + remote
    "device-camera": { iconPath: "iconify://fluent-color:camera-20" },
    "device-camera-video": { iconPath: "iconify://fluent-color:video-20" },
    "device-mobile": { iconPath: "iconify://fluent-color:phone-20" },
    window: { iconPath: "iconify://codicon:window" },
    chip: { iconPath: "iconify://codicon:chip" },
    "server": { iconPath: "iconify://codicon:server" },
    "server-environment": { iconPath: "iconify://codicon:server-environment" },
    "database": { iconPath: "iconify://fluent-color:database-20" },
    "globe": { iconPath: "iconify://fluent-color:globe-20" },
    "cloud": { iconPath: "iconify://fluent-color:cloud-20" },
    "remote": { iconPath: "iconify://codicon:remote" },
    "remote-explorer": { iconPath: "iconify://codicon:remote-explorer" },
    "vm": { iconPath: "iconify://codicon:vm" },
    "plug": { iconPath: "iconify://codicon:plug" },

    // Settings + meta
    "gear": { iconPath: "iconify://fluent-color:settings-20" },
    "settings": { iconPath: "iconify://fluent-color:settings-20" },
    "settings-gear": { iconPath: "iconify://fluent-color:settings-20" },
    "tools": { iconPath: "iconify://fluent-color:toolbox-20" },
    "extensions": { iconPath: "iconify://fluent-color:puzzle-piece-20" },
    "account": { iconPath: "iconify://fluent-color:person-20" },
    "person": { iconPath: "iconify://fluent-color:person-20" },
    "lock": { iconPath: "iconify://fluent-color:lock-closed-20" },
    "unlock": { iconPath: "iconify://codicon:unlock" },
    "shield": { iconPath: "iconify://fluent-color:shield-20" },
    "key": { iconPath: "iconify://codicon:key" },
    "eye": { iconPath: "iconify://codicon:eye" },
    "eye-closed": { iconPath: "iconify://codicon:eye-closed" },
    "paintcan": { iconPath: "iconify://fluent-color:paint-brush-20" },
    "color-mode": { iconPath: "iconify://codicon:color-mode" },
    "symbol-color": { iconPath: "iconify://codicon:symbol-color" },
    briefcase: { iconPath: "iconify://fluent-color:briefcase-20" },
    code: { iconPath: "iconify://fluent-color:code-20" },
    beaker: { iconPath: "iconify://codicon:beaker" },
    rocket: { iconPath: "iconify://codicon:rocket" },
    "book": { iconPath: "iconify://fluent-color:book-20" },
    "output": { iconPath: "iconify://codicon:output" },
    "note": { iconPath: "iconify://fluent-color:notebook-20" },
    "comment": { iconPath: "iconify://fluent-color:comment-20" },
    "lightbulb": { iconPath: "iconify://fluent-color:lightbulb-20" },
    "zoom-in": { iconPath: "iconify://codicon:zoom-in" },
    "zoom-out": { iconPath: "iconify://codicon:zoom-out" },
    "screen-full": { iconPath: "iconify://codicon:screen-full" },
    "screen-normal": { iconPath: "iconify://codicon:screen-normal" },

    // Tycho concepts — colour where the concept exists, else mono codicon
    // (reusing the same fallbacks the default codicon theme picked).
    "tycho.drive": { iconPath: "iconify://fluent-color:database-20" },
    "tycho.drive-usb": { iconPath: "iconify://codicon:plug" },
    "tycho.drive-optical": {
      iconPath: "iconify://codicon:circle-large-outline",
    },
    "tycho.drive-network": { iconPath: "iconify://codicon:vm-connect" },
    "tycho.dual-pane": { iconPath: "iconify://codicon:split-horizontal" },
    "tycho.quad-pane": { iconPath: "iconify://codicon:editor-layout" },
    "tycho.column-view": { iconPath: "iconify://codicon:layout-sidebar-left" },
    "tycho.details-view": { iconPath: "iconify://codicon:list-flat" },
    "tycho.hotlist": { iconPath: "iconify://codicon:flame" },
    "tycho.wsl": { iconPath: "iconify://codicon:terminal-linux" },
    "tycho.cut": { iconPath: "iconify://codicon:screen-cut" },
    "tycho.paste": { iconPath: "iconify://fluent-color:clipboard-20" },
  },
};

export async function loadFluentColorProductIconTheme(): Promise<IconThemeLoadResult> {
  const [fluent, codicon] = await Promise.all([
    import("./generated/fluent-color.json"),
    import("./generated/codicon.json"),
  ]);
  return {
    document,
    collections: [
      {
        prefix: "fluent-color",
        data: fluent.default as unknown as IconifyJSON,
        palette: true,
      },
      {
        prefix: "codicon",
        data: codicon.default as unknown as IconifyJSON,
        palette: false,
      },
    ],
  };
}
