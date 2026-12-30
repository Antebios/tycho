import type { SettingsCategory } from "../state/settingsDialogState";

// Settings search (Alpha UX R13). Each label must match visible text in its
// category; the settings-search E2E drift test enforces that.

export interface SettingsSearchEntry {
  id: string;
  label: string;
  category: SettingsCategory;
  keywords?: readonly string[];
}

export const SETTINGS_SEARCH_INDEX: readonly SettingsSearchEntry[] = [
  { id: "comparison.level", label: "CompareCraft integration", category: "comparison", keywords: ["comparison", "light", "standard", "full", "diff", "workbench", "sessions", "workspaces", "presets", "desktop tools", "merge", "reports", "text file size", "large files", "limits", "lines per file", "KiB"] },
  { id: "comparison.placement", label: "Open comparisons in", category: "comparison", keywords: ["comparecraft", "pop out", "dock back", "separate window", "placement", "remember last location"] },
  { id: "comparison.action", label: "Default comparison", category: "comparison", keywords: ["smart", "remember", "quick", "files", "folders"] },
  { id: "comparison.layout", label: "Compare controls", category: "comparison", keywords: ["toolbar", "pins", "compact", "split button"] },
  { id: "general.goToAnythingSources", label: "Go to Anything", category: "general", keywords: ["quick open", "favorites", "libraries", "tab groups", "source"] },
  { id: "general.explorerNavigation", label: "Explorer navigation", category: "general", keywords: ["tree", "follow"] },
  { id: "general.scrollIntoView", label: "Scroll highlighted directory into the visible tree area", category: "general", keywords: ["explorer", "tree"] },
  { id: "general.paneDisplay", label: "Pane display", category: "general", keywords: ["split"] },
  { id: "general.splitCloseButton", label: "Show close button on split panes", category: "general" },
  { id: "general.restoreSplit", label: "Restore split workspace when opening this profile", category: "general", keywords: ["dual pane"] },
  { id: "general.paneFeedback", label: "Highlight the active pane and drag destination", category: "general", keywords: ["focus", "feedback"] },
  { id: "general.feedbackColor", label: "Feedback color", category: "general", keywords: ["accent", "colour", "pane"] },

  { id: "keyboard.keymap", label: "Keymap", category: "keyboard", keywords: ["shortcuts", "keybindings", "vs code", "commander", "total commander", "function keys"] },
  { id: "keyboard.functionKeyBar", label: "Function-key bar", category: "keyboard", keywords: ["f-keys", "commander", "shortcuts"] },
  { id: "keyboard.shortcuts", label: "Keyboard Shortcuts", category: "keyboard", keywords: ["rebind", "keybindings", "customize", "shortcut"] },

  { id: "appearance.colorTheme", label: "Color theme", category: "appearance", keywords: ["dark", "light", "colour"] },
  { id: "appearance.themeSource", label: "Theme source", category: "appearance", keywords: ["system", "omarchy", "dark", "light"] },
  { id: "appearance.fileIcons", label: "File icons", category: "appearance", keywords: ["icon theme"] },
  { id: "appearance.productIcons", label: "Product icons", category: "appearance", keywords: ["icon theme"] },
  { id: "appearance.density", label: "Layout density", category: "appearance", keywords: ["compact", "comfortable", "spacing"] },
  { id: "appearance.cornerRadius", label: "Corner radius", category: "appearance", keywords: ["rounded"] },
  { id: "appearance.uiFont", label: "UI font family", category: "appearance", keywords: ["typeface"] },
  { id: "appearance.monospaceFont", label: "Monospace font family", category: "appearance", keywords: ["typeface", "code"] },
  { id: "appearance.installedThemes", label: "Installed themes", category: "appearance", keywords: ["import", "theme pack"] },

  { id: "activityBar.modules", label: "Activity Bar Modules", category: "activityBar", keywords: ["icons", "reorder", "hide", "git"] },
  { id: "activityBar.panelVisibility", label: "Panel visibility", category: "activityBar", keywords: ["sidebar", "narrow", "folders", "tucked", "indicator", "library", "collect", "diamonds", "preview"] },
  { id: "activityBar.dockTabLabels", label: "Dock tab labels", category: "activityBar", keywords: ["tabs", "icons", "text", "secondary", "panel", "narrow"] },
  { id: "explorer.sections", label: "Explorer Sections", category: "explorer", keywords: ["favorites", "drives", "reorder"] },
  { id: "mainToolbar.items", label: "Main Toolbar", category: "mainToolbar", keywords: ["buttons", "customize"] },
  { id: "mainToolbar.buttonDisplay", label: "Button display", category: "mainToolbar", keywords: ["labels", "icons"] },
  { id: "mainToolbar.placement", label: "Toolbar placement", category: "mainToolbar", keywords: ["title bar", "compact", "separate row"] },
  { id: "paneActionBar.show", label: "Show the pane action bar in split view", category: "mainToolbar", keywords: ["split", "dual pane", "copy", "move", "compare", "beyond compare", "toolbar"] },
  { id: "paneActionBar.labels", label: "Show labels next to icons (horizontal split only)", category: "mainToolbar", keywords: ["pane action bar", "labels"] },
  { id: "paneActionBar.buttons", label: "Toolbar configuration JSON", category: "mainToolbar", keywords: ["pane action bar", "import", "export", "buttons", "executable"] },
  { id: "statusBar.segments", label: "Status Bar Segments", category: "statusBar", keywords: ["file operations", "notifications", "go to", "profile"] },
  { id: "fileListColumns.columns", label: "File List Columns", category: "fileListColumns", keywords: ["size", "modified", "type"] },
  { id: "fileListColumns.order", label: "Column Order", category: "fileListColumns", keywords: ["reorder"] },

  { id: "fileLister.dragFromRow", label: "Start file drags from anywhere on a row", category: "fileLister", keywords: ["marquee", "selection rectangle", "mouse"] },
  { id: "fileLister.workspaceToolbar", label: "Show workspace toolbar row", category: "mainToolbar", keywords:["display groups", "workspace toolbar"] },
  { id: "fileLister.controlLayout", label: "Control layout", category: "fileLister", keywords: ["view", "sort"] },
  { id: "fileLister.controlVisibility", label: "Control visibility", category: "fileLister", keywords: ["overflow", "minimal", "expanded"] },
  { id: "fileLister.folderSizes", label: "Folder sizes", category: "fileLister", keywords: ["size column", "calculate", "hover", "automatic"] },
  { id: "fileLister.dateFormat", label: "Date format", category: "fileLister", keywords: ["modified", "iso", "relative", "time", "timestamp"] },
  { id: "fileLister.newTabOrganization", label: "New-tab organization", category: "fileLister", keywords: ["folders first", "files first", "sections", "mixed"] },
  { id: "fileLister.density", label: "Density", category: "fileLister", keywords: ["row height", "compact", "comfortable"] },

  { id: "tabGroups.tabBar", label: "Tab bar", category: "tabGroups", keywords: ["tabs"] },
  { id: "tabGroups.savedGroups", label: "Saved groups", category: "tabGroups", keywords: ["tabs", "tab groups"] },
  { id: "tabGroups.recentlyClosed", label: "Recently closed", category: "tabGroups", keywords: ["tabs", "reopen"] },

  { id: "contextMenu.experience", label: "Menu experience", category: "contextMenu", keywords: ["right-click", "context menu", "shell"] },
  { id: "contextMenu.providers", label: "Providers", category: "contextMenu", keywords: ["right-click", "shell", "context menu"] },
  { id: "contextMenu.promoted", label: "Promoted actions", category: "contextMenu", keywords: ["right-click", "context menu"] },

  { id: "terminal.closeWhenEmpty", label: "Close Terminal panel when the last tab closes", category: "terminal" },
  { id: "terminal.activeProfile", label: "Active terminal profile", category: "terminal", keywords: ["shell", "powershell", "bash"] },
  { id: "terminal.fontSize", label: "Font size (px)", category: "terminal", keywords: ["terminal", "text size"] },
  { id: "terminal.lineHeight", label: "Line height (0.8–2.0)", category: "terminal", keywords: ["terminal", "spacing"] },

  { id: "fileOps.activityHistory", label: "Activity History", category: "fileOps", keywords: ["undo", "retention"] },
  { id: "fileOps.openWith", label: "Remembered Open With", category: "fileOps", keywords: ["applications", "associations"] },

  { id: "extensions.installed", label: "Installed extensions", category: "extensions", keywords: ["vsix", "open vsx", "plugins", "lua"] },
  { id: "diagnostics.local", label: "Local diagnostics", category: "diagnostics", keywords: ["logs", "troubleshooting"] },
];

/** Case-insensitive; every whitespace-separated word must match the label or a keyword. */
export function searchSettings(
  query: string,
  index: readonly SettingsSearchEntry[] = SETTINGS_SEARCH_INDEX,
): SettingsSearchEntry[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter((word) => word.length > 0);
  if (words.length === 0) return [];
  return index.filter((entry) => {
    const haystack = [entry.label, ...(entry.keywords ?? [])].join(" ").toLocaleLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
