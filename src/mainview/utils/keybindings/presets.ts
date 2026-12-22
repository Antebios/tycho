// Built-in keymaps (ADR-030 decision 4; Alpha UX R15). Presets are data;
// KEYBINDING-SERVICE.md holds the owner-approved tables they encode.

import type { KeyBinding } from "./keymap";

export type KeymapPresetId = "vscode" | "commander";

export interface KeymapPreset {
  id: KeymapPresetId;
  label: string;
  bindings: readonly KeyBinding[];
  /**
   * How plain arrow keys treat a file list: `select` moves the selection
   * with the cursor; `mark` moves only the cursor and keeps the marks.
   */
  cursorModel: "select" | "mark";
  /** Chords the optional function-key bar shows, and its Shift layer. */
  functionKeys: readonly string[];
  functionKeysShift: readonly string[];
}

/** Not in a text field, the terminal, or a dialog. */
export const OUTSIDE_INPUTS = "!inputFocus && !dialogOpen";
/** Anywhere but the terminal and dialogs (text fields included). */
export const NOT_TERMINAL = "!terminalFocus && !dialogOpen";
/** Everywhere except dialogs, including text fields and the terminal. */
export const ANYWHERE = "!dialogOpen";
/** A file list in either pane has focus. */
export const FILE_LIST = "listFocus";
/** The file list itself, not a button or crumb inside the pane. */
export const FILE_LIST_ROWS = "listFocus && !controlFocus";

const tabIndexBindings: KeyBinding[] = Array.from({ length: 9 }, (_, index) => ({
  key: `Alt+${index + 1}`,
  command: `tabs.goTo${index + 1}`,
  when: OUTSIDE_INPUTS,
}));

const VSCODE_BINDINGS: readonly KeyBinding[] = [
  // Application and layout
  { key: "Mod+P", command: "go.toAnything", when: ANYWHERE },
  { key: "Mod+Shift+P", command: "view.openCommandPalette", when: ANYWHERE },
  { key: "F1", command: "view.openCommandPalette", when: OUTSIDE_INPUTS },
  { key: "Mod+,", command: "view.openSettings", when: NOT_TERMINAL },
  { key: "Mod+B", command: "view.toggleLeftPanel", when: NOT_TERMINAL },
  { key: "Mod+Alt+B", command: "view.toggleRightPanel", when: NOT_TERMINAL },
  { key: "Mod+J", command: "view.toggleBottomPanel", when: ANYWHERE },
  { key: "Ctrl+`", command: "view.toggleTerminal", when: ANYWHERE },
  { key: "Mod+\\", command: "view.toggleSplit", when: OUTSIDE_INPUTS },
  { key: "F6", command: "view.focusOtherPane", when: `splitView && ${OUTSIDE_INPUTS}` },
  { key: "Mod+1", command: "view.focusPrimaryPane", when: OUTSIDE_INPUTS },
  { key: "Mod+2", command: "view.focusSecondaryPane", when: OUTSIDE_INPUTS },
  { key: "Alt+F4", command: "file.quit", platforms: ["windows"] },
  { key: "Ctrl+Q", command: "file.quit", platforms: ["linux"] },
  { key: "Cmd+Q", command: "file.quit", platforms: ["macos"] },

  // Navigation
  { key: "Alt+Left", command: "go.back", when: OUTSIDE_INPUTS },
  { key: "Alt+Right", command: "go.forward", when: OUTSIDE_INPUTS },
  { key: "Alt+Up", command: "go.up", when: OUTSIDE_INPUTS },
  { key: "Backspace", command: "go.up", when: FILE_LIST },
  { key: "Alt+Home", command: "go.home", when: OUTSIDE_INPUTS },
  { key: "Mod+L", command: "go.toPath", when: OUTSIDE_INPUTS },
  { key: "F5", command: "file.refresh", when: OUTSIDE_INPUTS },
  { key: "Mod+R", command: "file.refresh", when: OUTSIDE_INPUTS },
  { key: "Alt+Down", command: "go.openFolderList", when: FILE_LIST_ROWS },
  { key: "Enter", command: "list.open", when: FILE_LIST_ROWS },

  // Tabs
  { key: "Mod+T", command: "tabs.new", when: OUTSIDE_INPUTS },
  { key: "Mod+W", command: "tabs.close", when: OUTSIDE_INPUTS },
  { key: "Mod+Shift+T", command: "tabs.reopenClosed", when: OUTSIDE_INPUTS },
  { key: "Ctrl+Tab", command: "tabs.next", when: OUTSIDE_INPUTS },
  { key: "Ctrl+Shift+Tab", command: "tabs.previous", when: OUTSIDE_INPUTS },
  ...tabIndexBindings,

  // Files and editing
  { key: "Mod+N", command: "file.newFile", when: OUTSIDE_INPUTS },
  { key: "Mod+Shift+N", command: "file.newFolder", when: OUTSIDE_INPUTS },
  { key: "F2", command: "edit.rename", when: FILE_LIST },
  { key: "Delete", command: "edit.delete", when: FILE_LIST },
  { key: "Shift+Delete", command: "edit.deletePermanently", when: FILE_LIST },
  { key: "Mod+C", command: "edit.copy", when: FILE_LIST },
  { key: "Mod+X", command: "edit.cut", when: FILE_LIST },
  { key: "Mod+V", command: "edit.paste", when: FILE_LIST },
  { key: "Shift+Alt+C", command: "edit.copyPath", when: FILE_LIST },
  { key: "Mod+Z", command: "edit.undo", when: OUTSIDE_INPUTS },
  { key: "Ctrl+Y", command: "edit.redo", when: OUTSIDE_INPUTS, platforms: ["windows"] },
  { key: "Mod+Shift+Z", command: "edit.redo", when: OUTSIDE_INPUTS },
  { key: "Ctrl+Y", command: "edit.redo", when: OUTSIDE_INPUTS, platforms: ["linux"] },

  // Selection and view
  { key: "Mod+A", command: "selection.selectAll", when: FILE_LIST },
  { key: "Escape", command: "selection.clear", when: FILE_LIST },
  { key: "Ctrl+Space", command: "selection.toggleCursor", when: FILE_LIST },
  { key: "Ctrl+H", command: "view.fileLister.toggleHiddenItems", when: OUTSIDE_INPUTS, platforms: ["windows", "linux"] },
  { key: "Cmd+Shift+.", command: "view.fileLister.toggleHiddenItems", when: OUTSIDE_INPUTS, platforms: ["macos"] },
];

/** Chords the Commander keymap takes over from the VS Code keymap. */
const COMMANDER_REPLACED = new Set(["F1", "F5", "F6"]);

const COMMANDER_BINDINGS: readonly KeyBinding[] = [
  { key: "F1", command: "help.userManual", when: OUTSIDE_INPUTS },
  { key: "F3", command: "file.view", when: FILE_LIST },
  { key: "Shift+F3", command: "file.openWith", when: FILE_LIST },
  { key: "F4", command: "file.edit", when: FILE_LIST },
  { key: "Shift+F4", command: "file.newFile", when: OUTSIDE_INPUTS },
  { key: "F5", command: "edit.copyTo", when: FILE_LIST },
  { key: "Shift+F5", command: "edit.duplicate", when: FILE_LIST },
  { key: "F6", command: "edit.moveTo", when: FILE_LIST },
  { key: "Shift+F6", command: "edit.rename", when: FILE_LIST },
  { key: "F7", command: "file.newFolder", when: OUTSIDE_INPUTS },
  { key: "F8", command: "edit.delete", when: FILE_LIST },
  { key: "Shift+F8", command: "edit.deletePermanently", when: FILE_LIST },
  { key: "F9", command: "terminal.openHere", when: OUTSIDE_INPUTS },
  { key: "Tab", command: "view.focusOtherPane", when: `${FILE_LIST} && splitView` },
  { key: "Shift+Tab", command: "view.focusOtherPane", when: `${FILE_LIST} && splitView` },
  { key: "Mod+U", command: "view.swapPanes", when: OUTSIDE_INPUTS },
  { key: "Insert", command: "selection.markAndMoveDown", when: FILE_LIST },
  { key: "Space", command: "selection.toggleCursor", when: FILE_LIST_ROWS },
  { key: "NumpadAdd", command: "selection.byPattern", when: FILE_LIST },
  { key: "NumpadMultiply", command: "selection.invert", when: FILE_LIST },
];

export const KEYMAP_PRESETS: Record<KeymapPresetId, KeymapPreset> = {
  vscode: {
    id: "vscode",
    label: "VS Code",
    bindings: VSCODE_BINDINGS,
    cursorModel: "select",
    functionKeys: ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10"],
    functionKeysShift: ["Shift+F1", "Shift+F2", "Shift+F3", "Shift+F4", "Shift+F5", "Shift+F6", "Shift+F7", "Shift+F8", "Shift+F9", "Shift+F10"],
  },
  commander: {
    id: "commander",
    label: "Commander",
    bindings: [
      ...VSCODE_BINDINGS.filter((binding) => !COMMANDER_REPLACED.has(binding.key)),
      ...COMMANDER_BINDINGS,
    ],
    cursorModel: "mark",
    functionKeys: ["F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "Tab", "Mod+U"],
    functionKeysShift: ["Shift+F2", "Shift+F3", "Shift+F4", "Shift+F5", "Shift+F6", "Shift+F7", "Shift+F8", "Shift+F9", "Shift+Tab", "Mod+U"],
  },
};

/**
 * Keys the webview would otherwise turn into reload, print, find, or history
 * navigation. Unbound ones are consumed; the terminal still receives them.
 */
export const CONSUMED_WEBVIEW_KEYS: readonly string[] = [
  "F3",
  "F5",
  "F6",
  "F7",
  "Mod+F",
  "Mod+G",
  "Mod+Shift+G",
  "Mod+J",
  "Mod+O",
  "Mod+P",
  "Mod+R",
  "Mod+Shift+R",
  "Mod+S",
  "Mod+U",
  "BrowserBack",
  "BrowserForward",
  "BrowserRefresh",
  "BrowserSearch",
];

/** Consumed outside text fields only; macOS fields move by word with them. */
export const CONSUMED_OUTSIDE_TEXT: readonly string[] = ["Alt+Left", "Alt+Right"];
