/*
 * Alpha UX Review rendering helpers. Static review artwork, not application
 * code: every builder returns an HTML string from deterministic fixtures.
 */
(function () {
  "use strict";

  const PATHS = {
    files:
      '<path d="M6 1.5h5l2.5 2.5v7.5H6z"/><path d="M11 1.5V4h2.5"/><path d="M3.5 4.5v10h7"/>',
    search: '<circle cx="7" cy="7" r="4.5"/><path d="M10.4 10.4l4 4"/>',
    git: '<circle cx="4.5" cy="3.5" r="1.6"/><circle cx="4.5" cy="12.5" r="1.6"/><circle cx="11.5" cy="5.5" r="1.6"/><path d="M4.5 5.1v5.8"/><path d="M11.5 7.1c0 3-4.5 2.2-6.4 4"/>',
    info: '<circle cx="8" cy="8" r="6.5"/><path d="M8 7.2v4.3"/><circle cx="8" cy="4.9" r=".7" fill="currentColor" stroke="none"/>',
    eye: '<path d="M1.5 8S3.9 3.5 8 3.5 14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>',
    "eye-closed":
      '<path d="M1.5 8S3.9 3.5 8 3.5 14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/><path d="M2.5 13.5l11-11"/>',
    terminal:
      '<rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><path d="M4.5 6l2 2-2 2"/><path d="M8 10.5h3.5"/>',
    history:
      '<path d="M2.6 8a5.4 5.4 0 1 0 1.6-3.9"/><path d="M2.5 2.2v2.6h2.6"/><path d="M8 5v3.2l2.1 1.4"/>',
    help: '<circle cx="8" cy="8" r="6.5"/><path d="M6.2 6.2a1.9 1.9 0 1 1 2.6 1.8c-.6.3-.8.7-.8 1.3"/><circle cx="8" cy="11.4" r=".7" fill="currentColor" stroke="none"/>',
    gear: '<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/>',
    extensions:
      '<rect x="1.5" y="8.5" width="6" height="6" rx=".5"/><rect x="8.5" y="8.5" width="6" height="6" rx=".5"/><rect x="1.5" y="1.5" width="6" height="6" rx=".5"/><path d="M11.5 1.2l3.3 3.3-3.3 3.3-3.3-3.3z"/>',
    "arrow-left": '<path d="M13.5 8H3"/><path d="M7 4L3 8l4 4"/>',
    "arrow-right": '<path d="M2.5 8H13"/><path d="M9 4l4 4-4 4"/>',
    "arrow-up": '<path d="M8 13.5V3"/><path d="M4 7l4-4 4 4"/>',
    refresh: '<path d="M13 8a5 5 0 1 1-1.5-3.6"/><path d="M13 2.3v3.2H9.8"/>',
    copy: '<rect x="5.5" y="5.5" width="8" height="9" rx="1"/><path d="M3.5 10.5h-1v-9h8v1.5"/>',
    edit: '<path d="M10.5 2.5l3 3-8 8h-3v-3z"/><path d="M9 4l3 3"/>',
    trash:
      '<path d="M2.5 4.5h11"/><path d="M6 4.5V2.5h4v2"/><path d="M4 4.5l.7 9h6.6l.7-9"/><path d="M6.7 7v4.5M9.3 7v4.5"/>',
    "new-file":
      '<path d="M3.5 1.5h6l3 3v10h-9z"/><path d="M9.5 1.5v3h3"/><path d="M8 7.5v5M5.5 10h5"/>',
    "new-folder":
      '<path d="M1.5 4a1 1 0 0 1 1-1h3.6L7.5 4.5h6a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z"/><path d="M8 6.8v4.4M5.8 9h4.4"/>',
    cut: '<circle cx="4.5" cy="11.5" r="2"/><circle cx="11.5" cy="11.5" r="2"/><path d="M5.9 10l5.6-8M10.1 10L4.5 2"/>',
    paste:
      '<rect x="3" y="2.5" width="10" height="12" rx="1"/><rect x="5.8" y="1.2" width="4.4" height="2.6" rx=".6"/>',
    "split-v": '<rect x="1.5" y="2.5" width="13" height="11" rx="1"/><path d="M8 2.5v11"/>',
    "split-h": '<rect x="1.5" y="2.5" width="13" height="11" rx="1"/><path d="M1.5 8h13"/>',
    single: '<rect x="1.5" y="2.5" width="13" height="11" rx="1"/>',
    layout:
      '<rect x="1.5" y="2.5" width="13" height="11" rx="1"/><path d="M1.5 5.5h13M6 5.5v8"/>',
    "sidebar-left":
      '<rect x="1.5" y="2.5" width="13" height="11" rx="1"/><path d="M5.5 2.5v11"/>',
    "sidebar-right":
      '<rect x="1.5" y="2.5" width="13" height="11" rx="1"/><path d="M10.5 2.5v11"/>',
    "panel-bottom":
      '<rect x="1.5" y="2.5" width="13" height="11" rx="1"/><path d="M1.5 10h13"/>',
    swap: '<path d="M2.5 5.5h11"/><path d="M10.5 2.5l3 3-3 3"/><path d="M13.5 10.5h-11"/><path d="M5.5 7.5l-3 3 3 3"/>',
    "copy-to":
      '<rect x="1.5" y="2.5" width="5.5" height="11" rx="1"/><rect x="9" y="2.5" width="5.5" height="11" rx="1" stroke-dasharray="2 1.6"/><path d="M4.5 8h7M9.8 6.2L11.6 8 9.8 9.8"/>',
    "move-to":
      '<rect x="1.5" y="2.5" width="5.5" height="11" rx="1" stroke-dasharray="2 1.6"/><rect x="9" y="2.5" width="5.5" height="11" rx="1"/><path d="M4.5 8h7M9.8 6.2L11.6 8 9.8 9.8"/>',
    mirror:
      '<rect x="1.5" y="3.5" width="5.5" height="9" rx="1"/><rect x="9" y="3.5" width="5.5" height="9" rx="1"/><path d="M7 8h2"/>',
    code: '<path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5M9.2 3l-2.4 10"/>',
    "chev-down": '<path d="M4 6l4 4 4-4"/>',
    "chev-up": '<path d="M4 10l4-4 4 4"/>',
    "chev-right": '<path d="M6 4l4 4-4 4"/>',
    ellipsis:
      '<circle cx="3.5" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="12.5" cy="8" r="1.1" fill="currentColor" stroke="none"/>',
    close: '<path d="M4 4l8 8M12 4l-8 8"/>',
    plus: '<path d="M8 3v10M3 8h10"/>',
    list: '<path d="M5.5 4h8M5.5 8h8M5.5 12h8"/><circle cx="2.8" cy="4" r=".7" fill="currentColor" stroke="none"/><circle cx="2.8" cy="8" r=".7" fill="currentColor" stroke="none"/><circle cx="2.8" cy="12" r=".7" fill="currentColor" stroke="none"/>',
    sort: '<path d="M5 2.5v11M2.5 11L5 13.5 7.5 11M11 13.5v-11M8.5 5L11 2.5 13.5 5"/>',
    bell: '<path d="M4 11V7.2a4 4 0 0 1 8 0V11l1.5 1.5h-11z"/><path d="M6.6 14.2h2.8"/>',
    check: '<path d="M3 8.5l3 3 7-7"/>',
    shield:
      '<path d="M8 1.5l5.5 2v4.5c0 3.4-2.6 5.6-5.5 6.5-2.9-.9-5.5-3.1-5.5-6.5V3.5z"/>',
    globe:
      '<circle cx="8" cy="8" r="6.5"/><path d="M1.5 8h13M8 1.5c2 2 2 11 0 13M8 1.5c-2 2-2 11 0 13"/>',
    package: '<path d="M8 1.5l6 3v7l-6 3-6-3v-7z"/><path d="M2 4.5l6 3 6-3M8 7.5v7"/>',
    palette:
      '<path d="M8 1.5a6.5 6.5 0 1 0 0 13c1 0 1.3-.8.9-1.5-.5-.8 0-1.8 1-1.8h1.6a3 3 0 0 0 3-3C14.5 4.3 11.6 1.5 8 1.5z"/><circle cx="5" cy="7" r=".8"/><circle cx="8" cy="4.6" r=".8"/><circle cx="11" cy="7" r=".8"/>',
    star: '<path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z"/>',
    home: '<path d="M2 7.5L8 2.5l6 5"/><path d="M3.5 6.5v7h9v-7"/>',
    desktop:
      '<rect x="1.5" y="2.5" width="13" height="8.5" rx="1"/><path d="M5.5 14h5M8 11v3"/>',
    doc: '<path d="M3.5 1.5h6l3 3v10h-9z"/><path d="M9.5 1.5v3h3M5.5 8h5M5.5 10.5h5"/>',
    download: '<path d="M8 2v8M4.5 7l3.5 3.5L11.5 7"/><path d="M2.5 11.5v2h11v-2"/>',
    drive:
      '<rect x="1.5" y="5" width="13" height="6.5" rx="1"/><circle cx="11.8" cy="8.2" r=".7" fill="currentColor" stroke="none"/><path d="M3.5 8.2h5"/>',
    clock: '<circle cx="8" cy="8" r="6.5"/><path d="M8 4.5V8l2.5 1.5"/>',
    library: '<path d="M2.5 2.5v11M5.5 2.5v11M8.5 3l3.8 10.5"/><path d="M1.5 13.5h13"/>',
    tabs: '<rect x="1.5" y="4.5" width="13" height="9" rx="1"/><path d="M1.5 4.5V3a.5.5 0 0 1 .5-.5h4l1 2"/>',
    warning:
      '<path d="M8 1.8l6.6 11.7H1.4z"/><path d="M8 6v3.5"/><circle cx="8" cy="11.4" r=".6" fill="currentColor" stroke="none"/>',
    min: '<path d="M3.5 8h9"/>',
    max: '<rect x="3.5" y="3.5" width="9" height="9"/>',
    "collapse-all":
      '<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M5.5 8h5"/>',
    filter: '<path d="M2 3h12l-4.5 5.5V13l-3-1.5v-3z"/>',
    keyboard:
      '<rect x="1.5" y="4" width="13" height="8" rx="1"/><path d="M4 6.5h.01M6.5 6.5h.01M9 6.5h.01M11.5 6.5h.01M4.5 9.5h7"/>',
  };

  function icon(name, size = 16, cls = "") {
    const body = PATHS[name];
    if (!body) return "";
    return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function folderIcon(size = 16) {
    return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4a1 1 0 0 1 1-1h3.6L7.5 4.5h6a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z" fill="#c9a35a" stroke="#8d6d34" stroke-width=".8"/></svg>`;
  }

  // Type labels follow inferFileType in src/mainview/utils/fileListViewHelpers.ts.
  const TYPE_LABELS = {
    tsx: "TSX",
    ts: "TypeScript",
    md: "Markdown",
    json: "JSON",
    css: "CSS",
    png: "Image",
    txt: "Text",
  };
  const BADGES = {
    tsx: "TSX",
    ts: "TS",
    md: "MD",
    json: "{ }",
    css: "CSS",
    png: "IMG",
    txt: "TXT",
  };

  function extension(name) {
    const index = name.lastIndexOf(".");
    return index > 0 ? name.slice(index + 1).toLowerCase() : "";
  }

  function fileIcon(entry) {
    if (entry.dir) return folderIcon(16);
    const ext = extension(entry.name);
    return `<span class="ft ${ext}">${BADGES[ext] || ext.slice(0, 3).toUpperCase()}</span>`;
  }

  function hash(text) {
    let value = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      value ^= text.charCodeAt(index);
      value = Math.imul(value, 16777619);
    }
    return value >>> 0;
  }

  // Mirrors formatSize in src/mainview/utils/formatters.ts.
  function formatSize(bytes) {
    const units = ["B", "KB", "MB", "GB"];
    let size = bytes;
    let unit = 0;
    while (size >= 1024 && unit < units.length - 1) {
      size /= 1024;
      unit += 1;
    }
    return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // Matches the en-US output shape of formatModified, e.g. "Oct 12, 2026, 09:14 AM".
  function formatDate(seed) {
    const value = hash(`${seed}:modified`);
    const month = value % 4 === 0 ? 8 : 9;
    const day = month === 9 ? 1 + (value % 12) : 1 + (value % 30);
    const hour24 = 8 + ((value >>> 5) % 11);
    const minute = (value >>> 9) % 60;
    const hour12 = ((hour24 + 11) % 12) + 1;
    const suffix = hour24 >= 12 ? "PM" : "AM";
    return `${MONTHS[month]} ${day}, 2026, ${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${suffix}`;
  }

  function entries(dirs, files) {
    return [
      ...dirs.map((name) => ({
        name,
        dir: true,
        type: "Folder",
        bytes: 0,
        size: "—",
        date: formatDate(name),
      })),
      ...files.map((name) => {
        const bytes = 900 + (hash(name) % 52000);
        return {
          name,
          dir: false,
          type: TYPE_LABELS[extension(name)] || extension(name).toUpperCase(),
          bytes,
          size: formatSize(bytes),
          date: formatDate(name),
        };
      }),
    ];
  }

  const COMPONENTS = entries(
    ["views"],
    [
      "AboutDialog.tsx",
      "ActionMenu.tsx",
      "ActivityBar.tsx",
      "CommandPalette.tsx",
      "ContextualHelpButton.tsx",
      "DropdownMenu.tsx",
      "FileIcon.tsx",
      "Header.tsx",
      "HorizontalTabStrip.tsx",
      "Icon.tsx",
      "KeyboardShortcutsDialog.tsx",
      "ListerChrome.tsx",
      "ListerSectionHeader.tsx",
      "ListerTableSectionHeader.tsx",
      "MainToolbar.tsx",
      "MainToolbarActionEditor.tsx",
      "MainToolbarButtonDialog.tsx",
      "MainToolbarLuaEditor.tsx",
      "MainToolbarMenu.tsx",
      "MainToolbarSettings.tsx",
      "ManageProfilesView.tsx",
      "ModuleContextMenu.tsx",
      "Panel.tsx",
      "PanelResizeHandle.tsx",
      "ProductIcon.tsx",
      "ProductIconPicker.tsx",
      "ProfileSwitcher.tsx",
      "Select.tsx",
      "SettingsDialog.tsx",
      "StatusBar.tsx",
      "TabGroupsSettings.tsx",
      "TabGroupUi.tsx",
      "TerminalPane.tsx",
      "ToastContainer.tsx",
      "UserManualDialog.tsx",
      "WindowControls.tsx",
      "WorkspaceDisplayToolbar.tsx",
      "WorkspaceShell.tsx",
    ],
  );

  const DOCS = entries(
    ["AGENTS", "HANDOFF", "MVP1", "MVP2", "MVP3", "MVP4", "MVP5", "PLANS", "renderings"],
    [
      "ARCHITECTURE.md",
      "CI_CD_PIPELINE.md",
      "DECISIONS.md",
      "DEVELOPMENT-TOOLS.md",
      "GITLAB_SETUP.md",
      "HISTORY.md",
      "LICENSING.md",
      "MANUAL-PUBLISHING.md",
      "MANUAL-TESTING.md",
      "QUICK-START.md",
      "README.md",
      "ROADMAP.md",
      "SCRIPT-COMMANDS.md",
      "STATUS.md",
      "THEMING.md",
      "USER-MANUAL.md",
    ],
  );

  const SCRATCH = entries(["notes"], ["README.md", "review-checklist.txt", "toolbar-before.png"]);

  const PLATFORMS = {
    windows: {
      id: "windows",
      label: "Windows",
      crumbs: {
        components: ["C:", "Users", "richard", "dev", "tycho-tauri", "src", "mainview", "components"],
        docs: ["C:", "Users", "richard", "dev", "tycho-tauri", "docs"],
        scratch: ["C:", "Users", "richard", "scratch", "ui-review"],
      },
      join: (parts) => parts.join("\\"),
      free: "182 GB free on C:",
      windowControls: true,
      shell: "pwsh",
      banner: "PowerShell 7.4.6",
      prompt: (dir) => `PS ${dir}&gt;`,
      favorites: "Quick Access",
    },
    linux: {
      id: "linux",
      label: "Linux",
      crumbs: {
        components: ["~", "dev", "tycho-tauri", "src", "mainview", "components"],
        docs: ["~", "dev", "tycho-tauri", "docs"],
        scratch: ["~", "scratch", "ui-review"],
      },
      join: (parts) => parts.join("/"),
      free: "412 GB free on /",
      windowControls: false,
      shell: "zsh",
      banner: "",
      prompt: (dir) => `richard@omarchy ${dir} %`,
      favorites: "Favorites",
    },
  };

  function co(callouts, key, position) {
    if (!callouts || !callouts[key]) return "";
    return ` data-callout="${callouts[key]}"${position ? ` data-callout-pos="${position}"` : ""}`;
  }

  function sumSize(listing, names) {
    const bytes = listing
      .filter((entry) => names.includes(entry.name))
      .reduce((total, entry) => total + entry.bytes, 0);
    return formatSize(bytes);
  }

  // ------------------------------------------------------------ title bar

  const MENUS = ["File", "Edit", "Selection", "View", "Go", "Help"];

  function windowControls(platform, callouts) {
    if (!platform.windowControls) return "";
    return `<span class="window-controls"${co(callouts, "windowControls", "below")}><span>${icon("min", 14)}</span><span>${icon("max", 13)}</span><span>${icon("close", 14)}</span></span>`;
  }

  function menus(openMenu, callouts) {
    return `<nav class="menus">${MENUS.map(
      (item) =>
        `<span class="menu-item${openMenu === item ? " open" : ""}"${item === "Go" ? co(callouts, "goMenu", "below") : ""}>${item}</span>`,
    ).join("")}</nav>`;
  }

  function titlebarCurrent(platform, callouts) {
    return `<header class="titlebar"><span class="brand"${co(callouts, "window")}><b>◆</b> Tycho</span>${menus(null, callouts)}<span class="title-spacer"${co(callouts, "spacer", "center")}></span><span class="title-actions"><span class="icon-btn">${icon("sidebar-left", 18)}</span><span class="icon-btn">${icon("panel-bottom", 18)}</span><span class="icon-btn">${icon("sidebar-right", 18)}</span></span>${windowControls(platform, callouts)}</header>`;
  }

  function titlebarCompact(platform, options = {}) {
    const layout = options.layout || {};
    const path = platform.join(platform.crumbs.components.slice(0, -1));
    const toggle = (name, pressed) =>
      `<span class="icon-btn${pressed ? " pressed" : ""}">${icon(name, 16)}</span>`;
    return `<header class="titlebar"><span class="brand"><b>◆</b> Tycho</span>${menus(options.openMenu)}<span class="title-spacer"></span><span class="command-center${options.ccActive ? " active" : ""}">${icon("search", 13)}<span class="cc-text"><strong>components</strong> — ${path}</span><kbd>Ctrl+P</kbd></span><span class="title-spacer"></span><span class="title-actions">${toggle("sidebar-left", layout.primary)}${toggle("panel-bottom", layout.panel)}${toggle("sidebar-right", layout.secondary)}${toggle("layout", layout.popover)}</span>${windowControls(platform)}</header>`;
  }

  // -------------------------------------------------------------- toolbar

  function toolbarCurrent(callouts) {
    const tool = (name) => `<span class="tool">${icon(name, 16)}</span>`;
    return `<div class="toolbar"><span style="display:flex;gap:4px"${co(callouts, "toolbar", "after")}>${[
      "new-file",
      "new-folder",
      "refresh",
      "edit",
      "trash",
      "copy",
      "cut",
      "paste",
      "split-v",
    ]
      .map(tool)
      .join("")}</span></div>`;
  }

  function toolbarCompact(options = {}) {
    const tool = (name, label, extra = "") =>
      `<span class="tool labeled${extra}">${icon(name, 15)}${label}${extra.includes("approval") ? '<span class="dot" title="Needs one-time local approval"></span>' : ""}</span>`;
    const split = options.split || "single";
    const segment = (name, mode) =>
      `<span class="${split === mode ? "on" : ""}">${icon(name, 15)}</span>`;
    return `<div class="toolbar">${tool("new-folder", "New Folder")}${tool("new-file", "New File")}<span class="tool-sep"></span>${tool("copy-to", "Copy To…")}${tool("move-to", "Move To…")}<span class="tool-sep"></span>${tool("terminal", "Terminal Here")}${tool("code", "Open in VS Code", " approval")}<span class="tool-sep"></span>${tool("edit", "Rename")}${tool("trash", "Delete")}<span class="tool-spacer"></span><span class="segmented" title="Split">${segment("single", "single")}${segment("split-v", "vertical")}${segment("split-h", "horizontal")}</span><span class="tool${split === "single" ? " disabled" : ""}" title="Swap panes">${icon("swap", 15)}</span></div>`;
  }

  // ------------------------------------------------------------- activity

  const MODULES = {
    explorer: ["files", "Explorer"],
    search: ["search", "Search"],
    git: ["git", "Git"],
    details: ["info", "Details"],
    preview: ["eye", "Preview"],
    terminal: ["terminal", "Terminal"],
    history: ["history", "Activity History"],
    help: ["help", "Help"],
    extensions: ["extensions", "Extensions"],
  };

  function activity(options) {
    const active = options.active || [];
    const button = (id) =>
      `<span class="act${active.includes(id) ? " on" : ""}" title="${MODULES[id][1]}"${co(options.callouts, id, "after")}>${icon(MODULES[id][0], 20)}</span>`;
    const groups = options.groups
      .map((group) => group.map(button).join(""))
      .join('<span class="act-sep"></span>');
    return `<nav class="activity">${groups}<div class="act-bottom"><span class="act">${icon("gear", 20)}</span><span class="act"><span class="profile-dot"></span></span></div></nav>`;
  }

  // ---------------------------------------------------------- side panels

  function sidePanel(options) {
    if (options.closed) return `<aside class="side ${options.side} closed"></aside>`;
    const header = options.tabs
      ? `<div class="panel-tabs"${options.headerCallout ? ` data-callout="${options.headerCallout}" data-callout-pos="below"` : ""}>${options.tabs
          .map(
            (tab) =>
              `<span class="panel-tab${tab.on ? " on" : ""}${tab.more ? " more" : ""}">${tab.label}</span>`,
          )
          .join("")}</div>`
      : `<span class="panel-title">${options.title}</span>`;
    const tools = (options.tools || [])
      .map((name) => `<span class="icon-btn">${icon(name, 13)}</span>`)
      .join("");
    const bodyCallout = options.bodyCallout
      ? ` data-callout="${options.bodyCallout}" data-callout-pos="center"`
      : "";
    return `<aside class="side ${options.side}"><div class="panel-header">${header}<span class="panel-tools">${tools}</span></div><div class="panel-body"${bodyCallout}>${options.body}</div></aside>`;
  }

  function explorer(platform, options = {}) {
    const hotkeys = options.hotkeys !== false;
    const hk = (key) => (hotkeys ? `<span class="hk">Ctrl+Alt+${key}</span>` : "");
    const head = (label, open = true) =>
      `<div class="ex-head">${icon(open ? "chev-down" : "chev-right", 12)}${label}</div>`;
    const row = (iconHtml, label, rowOptions = {}) =>
      `<div class="ex-row${rowOptions.on ? " on" : ""}" style="--depth:${rowOptions.depth || 0}"><span class="twisty">${rowOptions.twisty || ""}</span>${iconHtml}<span class="label">${label}</span>${rowOptions.extra || ""}</div>`;
    const tree = (start, names) =>
      names
        .map((name, index) =>
          row(folderIcon(14), name, {
            depth: start + index,
            twisty: index === names.length - 1 ? "▸" : "▾",
            on: name === "components",
          }),
        )
        .join("");
    const siblings = (depth) =>
      row(folderIcon(14), "state", { depth, twisty: "▸" }) +
      row(folderIcon(14), "utils", { depth, twisty: "▸" });

    if (platform.id === "windows") {
      return [
        head("Places"),
        row(icon("home", 14), "Home"),
        row(icon("desktop", 14), "Desktop"),
        row(icon("doc", 14), "Documents"),
        row(icon("download", 14), "Downloads"),
        head(platform.favorites),
        row(icon("star", 14), "tycho-tauri", { extra: hk("T") }),
        row(icon("star", 14), "docs", { extra: hk("D") }),
        row(icon("star", 14), "scratch", { extra: hk("S") }),
        head("This PC"),
        row(icon("drive", 14), "Local Disk (C:)", { twisty: "▾" }),
        tree(1, ["Users", "richard", "dev", "tycho-tauri", "src", "mainview", "components"]),
        siblings(7),
        head("Network", false),
        head("Cloud Storage", false),
        head("Libraries", false),
        head("Linux", false),
        head("Recent", false),
        head("Recycle Bin", false),
      ].join("");
    }
    return [
      head("Places"),
      row(icon("home", 14), "Home", { twisty: "▾" }),
      tree(1, ["dev", "tycho-tauri", "src", "mainview", "components"]),
      siblings(5),
      row(icon("desktop", 14), "Desktop"),
      row(icon("doc", 14), "Documents"),
      row(icon("download", 14), "Downloads"),
      head(platform.favorites),
      row(icon("star", 14), "tycho-tauri", { extra: hk("T") }),
      row(icon("star", 14), "docs", { extra: hk("D") }),
      row(icon("star", 14), "scratch", { extra: hk("S") }),
      head("Devices", false),
      head("Network", false),
      head("Recent", false),
      head("Trash", false),
    ].join("");
  }

  // ---------------------------------------------------------------- center

  function wsToolbar(options = {}) {
    const callout = options.callout
      ? ` data-callout="${options.callout}" data-callout-pos="end"`
      : "";
    if (options.narrow) {
      return `<div class="ws-toolbar"${callout}><span class="icon-btn">${icon("ellipsis", 14)}</span></div>`;
    }
    const select = (label, value) =>
      `<span class="ws-group"><span class="ws-label">${label}</span><span class="ws-select">${value}${icon("chev-down", 10)}</span></span>`;
    return `<div class="ws-toolbar"${callout}>${select("Layout", "Clean")}${select("Visibility", "Standard")}${select("New tabs", "Sections")}${select("Density", "Compact")}<span class="ws-group"><span class="ws-label">Split</span><span class="segmented"><span>${icon("split-v", 14)}</span><span>${icon("split-h", 14)}</span></span></span></div>`;
  }

  function pane(options) {
    const variant = options.variant || "compact";
    const callouts = options.callouts || {};
    const listing = options.listing;
    const selected = options.selected || [];
    const marked = options.marked || [];
    const organization =
      options.organization || (variant === "current" ? "sections" : "folders-first");

    const showClose = options.tabs.length > 1;
    const tabs = `<div class="tabs">${options.tabs
      .map(
        (tab) =>
          `<span class="tab${tab.on ? " on" : ""}">${folderIcon(14)}<span>${tab.label}</span>${showClose ? '<span class="x">×</span>' : ""}</span>`,
      )
      .join("")}<span class="tab-btn">${icon("plus", 13)}</span><span class="tabs-end">${options.chip ? `<span class="pane-chip">${options.chip}</span>` : ""}<span class="tab-btn">${icon("ellipsis", 13)}</span></span></div>`;

    let pathRow;
    if (variant === "current") {
      const crumbs = options.crumbs
        .map(
          (crumb, index) =>
            `<span class="crumb${index === options.crumbs.length - 1 ? " cur" : ""}">${crumb}</span>`,
        )
        .join('<span class="crumb-sep">/</span>');
      const capsules = options.narrow
        ? ""
        : `<span class="capsule">${icon("list", 12)}List${icon("chev-down", 10)}</span><span class="capsule">${icon("sort", 12)}Name · Sections${icon("chev-down", 10)}</span><span class="icon-btn">${icon("eye-closed", 14)}</span><span class="icon-btn">${icon("ellipsis", 14)}</span>`;
      pathRow = `<div class="pathrow"><span class="navs"${co(callouts, "navs", "below")}><span class="nav disabled">‹</span><span class="nav disabled">›</span><span class="nav">⟳</span></span><span class="crumbs">${crumbs}</span>${capsules}<span style="display:flex;gap:6px"${co(callouts, "textActions", "below")}><span class="text-action">Copy Path</span><span class="text-action">Edit Path</span></span></div>`;
    } else {
      const keep = options.collapseCrumbs;
      const visible =
        keep && options.crumbs.length > keep
          ? ["…", ...options.crumbs.slice(-keep)]
          : options.crumbs;
      const crumbs = visible
        .map((crumb, index) => {
          const last = index === visible.length - 1;
          const chevron = last
            ? ""
            : `<span class="crumb-chev${options.crumbOpen === index ? " open" : ""}">${icon("chev-right", 11)}</span>`;
          return `<span class="crumb${last ? " cur" : ""}">${crumb}</span>${chevron}`;
        })
        .join("");
      pathRow = `<div class="pathrow compact"><span class="navs"><span class="nav" title="Back (Alt+Left)">${icon("arrow-left", 14)}</span><span class="nav disabled" title="Forward (Alt+Right)">${icon("arrow-right", 14)}</span><span class="nav" title="Up (Alt+Up)">${icon("arrow-up", 14)}</span><span class="nav" title="Refresh">${icon("refresh", 14)}</span></span><span class="crumbs">${crumbs}<span class="crumb-copy" title="Copy path">${icon("copy", 13)}</span></span><span class="capsule">${icon("list", 12)}List${icon("chev-down", 10)}</span><span class="capsule">${icon("sort", 12)}Name ↑${icon("chev-down", 10)}</span><span class="icon-btn" title="Show hidden items">${icon("eye-closed", 14)}</span><span class="icon-btn">${icon("ellipsis", 14)}</span></div>`;
    }

    const columns = `<div class="colhead"><span>Name ${icon("chev-up", 10)}</span><span>Type</span><span>Modified</span><span>Size</span></div>`;

    const row = (entry) => {
      const classes = [
        selected.includes(entry.name) ? "sel" : "",
        options.cursor === entry.name ? "cursor" : "",
        marked.includes(entry.name) ? "marked" : "",
      ]
        .filter(Boolean)
        .join(" ");
      return `<div class="row ${classes}"><span class="name">${fileIcon(entry)}<em>${entry.name}</em></span><span class="meta">${entry.type}</span><span class="mono">${entry.date}</span><span class="mono">${entry.size}</span></div>`;
    };
    const dirs = listing.filter((entry) => entry.dir);
    const files = listing.filter((entry) => !entry.dir);
    const body =
      organization === "sections"
        ? `<div class="section-head"${co(callouts, "sections", "end")}>${icon("chev-down", 12)}Directories<span class="count">${dirs.length}</span></div>${dirs.map(row).join("")}<div class="section-head">${icon("chev-down", 12)}Files<span class="count">${files.length}</span></div>${files.map(row).join("")}`
        : `${dirs.map(row).join("")}<div class="folder-divider"></div>${files.map(row).join("")}`;

    let footer = options.footer;
    if (!footer) {
      if (variant === "current") {
        footer = `${listing.length} items`;
      } else {
        const chosen = marked.length ? marked : selected;
        const verb = marked.length ? "marked" : "selected";
        const selection = chosen.length
          ? `<span>·</span><span>${chosen.length} ${verb} (${sumSize(listing, chosen)})</span>`
          : "";
        footer = `<span>${listing.length} items</span>${selection}<span class="free">${options.free || ""}</span>`;
      }
    }

    return `<section class="pane${options.focused ? " focused" : ""}">${tabs}${pathRow}${columns}<div class="rows"${co(callouts, "rows", "center")}>${body}</div><div class="footer${variant === "compact" ? " compact" : ""}">${footer}</div></section>`;
  }

  // ---------------------------------------------------------------- bottom

  function bottomPanel(options = {}) {
    if (options.closed) return '<section class="bottom closed"></section>';
    const callout = options.callout
      ? ` data-callout="${options.callout}" data-callout-pos="center"`
      : "";
    const tabs = (options.tabs || [{ label: "Terminal", on: true }])
      .map((tab) => `<span class="panel-tab${tab.on ? " on" : ""}">${tab.label}</span>`)
      .join("");
    const tools = (options.tools || ["sidebar-left", "panel-bottom", "sidebar-right", "chev-down"])
      .map((name) => `<span class="icon-btn">${icon(name, 13)}</span>`)
      .join("");
    const sessions = (options.sessions || [])
      .map(
        (session) =>
          `<span class="term-tab${session.on ? " on" : ""}">${icon("terminal", 12)}${session.label}<span class="x">×</span></span>`,
      )
      .join("");
    return `<section class="bottom"${callout}><div class="panel-header"><div class="panel-tabs">${tabs}</div><span class="panel-tools">${tools}</span></div><div class="term-tabs">${sessions}<span class="tab-btn">${icon("plus", 12)}</span></div><div class="term">${options.lines || ""}</div></section>`;
  }

  // ---------------------------------------------------------------- status

  function st(iconName, text) {
    return `<span class="st">${iconName ? icon(iconName, 12) : ""}${text}</span>`;
  }

  function statusbar(options) {
    const callout = options.callout
      ? ` data-callout="${options.callout}" data-callout-pos="above"`
      : "";
    return `<footer class="statusbar"${callout}>${(options.left || []).join("")}<span class="st-right">${(options.right || []).join("")}</span></footer>`;
  }

  function fkeys(keys) {
    return `<div class="fkeys">${keys
      .map(
        ([key, label, dim]) =>
          `<span class="fkey${dim ? " dim" : ""}"><b>${key}</b>${label}</span>`,
      )
      .join("")}</div>`;
  }

  // ------------------------------------------------------------------ app

  function app(parts) {
    const dims = parts.dims;
    const style = `--title-h:${dims.title}px;--toolbar-h:${dims.toolbar}px;--left-w:${dims.left}px;--right-w:${dims.right}px;--bottom-h:${dims.bottom}px;--fkeys-h:${dims.fkeys || 0}px`;
    return `<div class="app${parts.annotate ? " annotate" : ""}" style="${style}">${parts.title}${parts.toolbar}${parts.activity}${parts.left}<main class="center">${parts.center}</main>${parts.right}${parts.bottom}${parts.fkeys || '<div class="fkeys closed"></div>'}${parts.status}</div>${parts.overlay || ""}`;
  }

  function terminalLines(platform, dirParts, extra = "") {
    const dir = platform.join(dirParts);
    const banner = platform.banner ? `<span class="d">${platform.banner}</span>\n` : "";
    return `${banner}${extra}<span class="p">${platform.prompt(dir)}</span> <span class="cursor-block"></span>`;
  }

  // Today's first-run layout, reconstructed from source measurements.
  function currentShell(context, options = {}) {
    const platform = PLATFORMS.windows;
    const callouts = options.callouts || {};
    const title = titlebarCurrent(platform, callouts);
    const toolbar = toolbarCurrent(callouts);
    const act = activity({
      groups: [["explorer", "search", "git", "details", "preview", "terminal", "history", "help"]],
      active: ["explorer", "terminal"],
      callouts,
    });
    const dockTools = ["sidebar-left", "panel-bottom", "sidebar-right", "chev-up"];
    const left = sidePanel({
      side: "left",
      title: "Primary",
      tools: dockTools,
      body: '<div class="empty-dock">No modules docked to Primary.</div>',
      bodyCallout: callouts.emptyPrimary,
    });
    const right = sidePanel({
      side: "right",
      tabs: [
        { label: "Explorer", on: true },
        { label: "Search" },
        { label: "Git" },
        { label: "+4", more: true },
      ],
      tools: dockTools,
      body: explorer(platform, { hotkeys: false }),
      headerCallout: callouts.secondaryTabs,
    });
    const center =
      wsToolbar({ narrow: options.narrow, callout: callouts.wsToolbar }) +
      `<div class="split-zone">${pane({
        variant: "current",
        crumbs: platform.crumbs.components,
        tabs: [{ label: "components", on: true }],
        listing: COMPONENTS,
        narrow: options.narrow,
        callouts,
      })}</div>`;
    const bottom = bottomPanel({
      sessions: [{ label: "pwsh", on: true }],
      lines: terminalLines(platform, platform.crumbs.components),
      callout: callouts.bottom,
    });
    const status = statusbar({
      left: [
        st("check", `${COMPONENTS.length} items`),
        st("sort", "Name ↑"),
        st("list", "List view"),
        st("bell", "Idle"),
        st("git", "—"),
      ],
      callout: callouts.statusbar,
    });
    return app({
      dims: { title: 28, toolbar: 32, left: 280, right: 320, bottom: 220 },
      annotate: options.annotate,
      title,
      toolbar,
      activity: act,
      left,
      center,
      right,
      bottom,
      status,
    });
  }

  function defaultPrimary(platform) {
    return {
      crumbs: platform.crumbs.components,
      tabs: [{ label: "components", on: true }, { label: "tycho-tauri" }, { label: "docs" }],
      listing: COMPONENTS,
      selected: ["CommandPalette.tsx", "Header.tsx"],
      cursor: "Header.tsx",
      free: platform.free,
    };
  }

  function defaultSecondary(platform) {
    return {
      crumbs: platform.crumbs.docs,
      tabs: [{ label: "docs", on: true }, { label: "PLANS" }],
      listing: DOCS,
      selected: [],
      cursor: null,
      free: platform.free,
    };
  }

  // The recommended default shell; options select docks, split, and overlays.
  function compactShell(context, options = {}) {
    const platform = PLATFORMS[context.platform] || PLATFORMS.windows;
    const split = options.split || null;
    const secondary = options.secondary || null;
    const bottom = options.bottom || null;
    const leftModule = options.leftModule || "explorer";
    const dims = {
      title: 30,
      toolbar: 32,
      left: 260,
      right: secondary ? 320 : 0,
      bottom: bottom ? 200 : 0,
      fkeys: options.fkeys ? 24 : 0,
    };
    const title = titlebarCompact(platform, {
      ccActive: options.ccActive,
      openMenu: options.openMenu,
      layout: {
        primary: true,
        panel: Boolean(bottom),
        secondary: Boolean(secondary),
        popover: options.layoutPopover,
      },
    });
    const active = [leftModule];
    if (secondary) active.push(secondary.module || "preview");
    if (bottom) active.push("terminal");
    const act = activity({
      groups: [
        ["explorer", "search", "extensions"],
        ["details", "preview", "help"],
        ["terminal", "history"],
      ],
      active,
    });
    const left = sidePanel({
      side: "left",
      title: options.leftTitle || "Explorer",
      tools: options.leftTools || ["collapse-all", "ellipsis"],
      body: options.leftBody || explorer(platform),
    });
    const right = secondary
      ? sidePanel({
          side: "right",
          tabs: secondary.tabs,
          tools: ["ellipsis", "close"],
          body: secondary.body,
        })
      : sidePanel({ side: "right", closed: true });
    const primary = pane({
      variant: "compact",
      ...defaultPrimary(platform),
      collapseCrumbs: split ? 3 : 0,
      ...(options.primary || {}),
      focused: Boolean(split) && options.focus !== "secondary",
      chip: options.chips ? "A" : null,
    });
    let center = `<div class="split-zone">${primary}</div>`;
    if (split) {
      const other = pane({
        variant: "compact",
        ...defaultSecondary(platform),
        collapseCrumbs: 3,
        ...(options.secondaryPane || {}),
        focused: options.focus === "secondary",
        chip: options.chips ? "B" : null,
      });
      center = `<div class="split-zone vertical">${primary}<div class="splitter"></div>${other}</div>`;
    }
    const status = statusbar({
      left: [
        st(null, '<span class="profile-dot" style="width:8px;height:8px;box-shadow:none"></span>Default'),
        st("check", options.operations || "No file operations"),
        ...(options.statusExtra || []),
      ],
      right: [st("search", "Ctrl+P Go to…"), st("bell", "")],
    });
    return app({
      dims,
      title,
      toolbar: toolbarCompact({ split: split || "single" }),
      activity: act,
      left,
      center,
      right,
      bottom: bottom
        ? bottomPanel({
            tabs: bottom.tabs,
            sessions: bottom.sessions,
            lines: bottom.lines,
            tools: ["sidebar-left", "panel-bottom", "sidebar-right", "close"],
          })
        : bottomPanel({ closed: true }),
      fkeys: options.fkeys ? fkeys(options.fkeys) : "",
      status,
      overlay: options.overlay,
    });
  }

  // ------------------------------------------------------------ annotation

  function legend(title, subtitle, items) {
    return `<aside class="legend"><h2>${title}</h2><p class="sub">${subtitle}</p>${items
      .map(
        (item) =>
          `<div class="legend-item"><span class="num">${item.n}</span><strong>${item.title}</strong><span>${item.detail} <span class="refs">${item.refs}</span></span></div>`,
      )
      .join("")}</aside>`;
  }

  function placeCallouts(frame) {
    frame.querySelectorAll(".callout").forEach((node) => node.remove());
    const box = frame.getBoundingClientRect();
    const used = [];
    frame.querySelectorAll("[data-callout]").forEach((element) => {
      const rect = element.getBoundingClientRect();
      const left = rect.left - box.left;
      const top = rect.top - box.top;
      let x = left + 4;
      let y = top + 4;
      switch (element.dataset.calloutPos) {
        case "after":
          x = left + rect.width + 4;
          y = top + rect.height / 2 - 10;
          break;
        case "after-start":
          x = left + 8;
          y = top + rect.height / 2 - 10;
          break;
        case "end":
          x = left + rect.width - 28;
          y = top + rect.height / 2 - 10;
          break;
        case "below":
          x = left + rect.width / 2 - 10;
          y = top + rect.height - 6;
          break;
        case "above":
          x = left + rect.width / 2 - 10;
          y = top - 14;
          break;
        case "center":
          x = left + rect.width / 2 - 10;
          y = top + rect.height / 2 - 10;
          break;
        default:
          break;
      }
      x = Math.max(2, Math.min(box.width - 22, x));
      y = Math.max(2, Math.min(box.height - 22, y));
      while (used.some(([ux, uy]) => Math.abs(ux - x) < 22 && Math.abs(uy - y) < 22)) {
        x += 24;
      }
      used.push([x, y]);
      const marker = document.createElement("span");
      marker.className = "callout";
      marker.textContent = element.dataset.callout;
      marker.style.left = `${x}px`;
      marker.style.top = `${y}px`;
      frame.appendChild(marker);
    });
  }

  function placeRulers(frame, bands) {
    const box = frame.getBoundingClientRect();
    const center = frame.querySelector(".center");
    const originX = center ? center.getBoundingClientRect().left - box.left : 48;
    bands.forEach(([selector, label]) => {
      const element = frame.querySelector(selector);
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const ruler = document.createElement("span");
      ruler.className = "ruler";
      ruler.style.left = `${originX}px`;
      ruler.style.top = `${rect.top - box.top}px`;
      ruler.style.height = `${rect.height}px`;
      const tag = document.createElement("span");
      tag.className = "ruler-label";
      tag.style.left = `${originX + 10}px`;
      tag.style.top = `${rect.top - box.top + rect.height / 2 - 7}px`;
      tag.textContent = label || `${Math.round(rect.height)} px`;
      frame.append(ruler, tag);
    });
  }

  // ------------------------------------------------------------ mounting

  function parseHash() {
    const result = { state: null, platform: "windows", capture: false };
    window.location.hash
      .replace(/^#/, "")
      .split("&")
      .filter(Boolean)
      .forEach((part) => {
        const [key, value] = part.split("=");
        if (key === "capture") result.capture = true;
        else if (key === "state") result.state = value;
        else if (key === "platform" && value === "linux") result.platform = "linux";
      });
    return result;
  }

  function mount(config) {
    const root = document.getElementById("demo");

    const setHash = (state, platform, capture) => {
      const parts = [`state=${state}`];
      if (platform === "linux") parts.push("platform=linux");
      if (capture) parts.push("capture");
      window.location.hash = parts.join("&");
    };

    const render = () => {
      const parsed = parseHash();
      const state = config.states.some((item) => item.id === parsed.state)
        ? parsed.state
        : config.states[0].id;
      const context = { state, platform: config.platforms ? parsed.platform : "windows" };
      document.body.classList.toggle("capture", parsed.capture);
      const size = config.frame ? config.frame(context) : { w: 1536, h: 864 };
      const stateButtons = config.states
        .map(
          (item) =>
            `<button type="button" data-state="${item.id}" aria-pressed="${item.id === state}">${item.label}</button>`,
        )
        .join("");
      const platformButtons = config.platforms
        ? `<span class="review-sep"></span>${["windows", "linux"]
            .map(
              (id) =>
                `<button type="button" data-platform="${id}" aria-pressed="${context.platform === id}">${PLATFORMS[id].label}</button>`,
            )
            .join("")}`
        : "";
      const legendHtml = config.legend ? config.legend(context) : "";
      root.innerHTML = `<header class="review-bar"><span class="review-title">${config.title}</span>${stateButtons}${platformButtons}<span class="review-note">${config.note}</span></header><div class="stage"><div class="frame" style="--frame-w:${size.w}px;--frame-h:${size.h}px">${config.render(context)}</div>${legendHtml}</div>`;
      root.querySelectorAll("[data-state]").forEach((button) =>
        button.addEventListener("click", () => setHash(button.dataset.state, context.platform, false)),
      );
      root.querySelectorAll("[data-platform]").forEach((button) =>
        button.addEventListener("click", () => setHash(state, button.dataset.platform, false)),
      );
      if (config.after) config.after(context, root.querySelector(".frame"));
    };

    window.addEventListener("hashchange", render);
    render();
  }

  window.TychoAlpha = {
    icon,
    folderIcon,
    fileIcon,
    formatSize,
    entries,
    fixtures: { COMPONENTS, DOCS, SCRATCH },
    PLATFORMS,
    explorer,
    pane,
    st,
    sumSize,
    terminalLines,
    currentShell,
    compactShell,
    legend,
    placeCallouts,
    placeRulers,
    mount,
  };
})();
