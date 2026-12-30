import { describe, expect, it } from "vitest";
import type { KeyPlatform } from "../../src/mainview/utils/keybindings/chords";
import {
  buildKeymap,
  chordsForCommand,
  findConflicts,
  resolveChord,
} from "../../src/mainview/utils/keybindings/keymap";
import { KEYMAP_PRESETS, type KeymapPresetId } from "../../src/mainview/utils/keybindings/presets";

// The approved keymap tables in docs/manual/19-keyboard-reference.md, row by row.

const LIST = { listFocus: true, paneFocus: "primary" };
const LIST_SPLIT = { ...LIST, splitView: true };
const IDLE = {};
const TEXT = { textInputFocus: true, inputFocus: true };
const TERMINAL = { terminalFocus: true, inputFocus: true };
const DIALOG = { dialogOpen: true };

type Row = [chord: string, context: Record<string, unknown>, command: string | undefined];

const VSCODE_ROWS: Row[] = [
  ["Ctrl+P", TERMINAL, "go.toAnything"],
  ["Ctrl+P", TEXT, "go.toAnything"],
  ["Ctrl+P", DIALOG, undefined],
  ["Ctrl+Shift+P", TERMINAL, "view.openCommandPalette"],
  ["F1", IDLE, "view.openCommandPalette"],
  ["F1", TEXT, undefined],
  ["Ctrl+,", TEXT, "view.openSettings"],
  ["Ctrl+B", IDLE, "view.toggleLeftPanel"],
  ["Ctrl+B", TERMINAL, undefined],
  ["Ctrl+Alt+B", TEXT, "view.toggleRightPanel"],
  ["Ctrl+J", LIST, "view.toggleBottomPanel"],
  ["Ctrl+J", TERMINAL, "view.toggleBottomPanel"],
  ["Ctrl+J", DIALOG, undefined],
  ["Ctrl+`", TERMINAL, "view.toggleTerminal"],
  ["Ctrl+\\", LIST, "view.toggleSplit"],
  ["F6", LIST_SPLIT, "view.focusOtherPane"],
  ["F6", LIST, undefined],
  ["Ctrl+1", IDLE, "view.focusPrimaryPane"],
  ["Ctrl+2", IDLE, "view.focusSecondaryPane"],
  ["Alt+Left", IDLE, "go.back"],
  ["Alt+Right", LIST, "go.forward"],
  ["Alt+Up", LIST, "go.up"],
  ["Backspace", LIST, "go.up"],
  ["Backspace", IDLE, undefined],
  ["Alt+Home", IDLE, "go.home"],
  ["Ctrl+L", LIST, "go.toPath"],
  ["Ctrl+L", TERMINAL, undefined],
  ["F5", LIST, "file.refresh"],
  ["Ctrl+R", IDLE, "file.refresh"],
  ["Alt+Down", LIST, "go.openFolderList"],
  ["Enter", LIST, "list.open"],
  ["Ctrl+T", LIST, "tabs.new"],
  ["Ctrl+W", LIST, "tabs.close"],
  ["Ctrl+W", TERMINAL, undefined],
  ["Ctrl+Shift+T", IDLE, "tabs.reopenClosed"],
  ["Ctrl+Tab", LIST, "tabs.next"],
  ["Ctrl+Shift+Tab", LIST, "tabs.previous"],
  ["Alt+1", LIST, "tabs.goTo1"],
  ["Alt+9", LIST, "tabs.goTo9"],
  ["Ctrl+N", IDLE, "file.newFile"],
  ["Ctrl+Shift+N", IDLE, "file.newFolder"],
  ["F2", LIST, "edit.rename"],
  ["Delete", LIST, "edit.delete"],
  ["Shift+Delete", LIST, "edit.deletePermanently"],
  ["Ctrl+C", LIST, "edit.copy"],
  ["Ctrl+C", TEXT, undefined],
  ["Ctrl+X", LIST, "edit.cut"],
  ["Ctrl+V", LIST, "edit.paste"],
  ["Shift+Alt+C", LIST, "edit.copyPath"],
  ["Ctrl+Z", LIST, "edit.undo"],
  ["Ctrl+Z", TEXT, undefined],
  ["Ctrl+Z", TERMINAL, undefined],
  ["Ctrl+Shift+Z", IDLE, "edit.redo"],
  ["Ctrl+Y", IDLE, "edit.redo"],
  ["Ctrl+A", LIST, "selection.selectAll"],
  ["Escape", LIST, "selection.clear"],
  ["Ctrl+Space", LIST, "selection.toggleCursor"],
  ["Ctrl+H", LIST, "view.fileLister.toggleHiddenItems"],
  ["Ctrl+H", TERMINAL, undefined],
  ["Ctrl+Q", IDLE, "file.quit"],
  ["F3", LIST, undefined],
  ["Space", LIST, undefined],
  ["Tab", LIST_SPLIT, undefined],
];

const COMMANDER_ROWS: Row[] = [
  ["F1", IDLE, "help.userManual"],
  ["F2", LIST, "edit.rename"],
  ["F3", LIST, "file.view"],
  ["Shift+F3", LIST, "file.openWith"],
  ["F4", LIST, "file.edit"],
  ["Shift+F4", IDLE, "file.newFile"],
  ["F5", LIST, "edit.copyTo"],
  ["Shift+F5", LIST, "edit.duplicate"],
  ["F6", LIST_SPLIT, "edit.moveTo"],
  ["Shift+F6", LIST, "edit.rename"],
  ["F7", IDLE, "file.newFolder"],
  ["F8", LIST, "edit.delete"],
  ["Shift+F8", LIST, "edit.deletePermanently"],
  ["F9", IDLE, "terminal.openHere"],
  ["Tab", LIST_SPLIT, "view.focusOtherPane"],
  ["Shift+Tab", LIST_SPLIT, "view.focusOtherPane"],
  ["Tab", LIST, undefined],
  ["Ctrl+U", IDLE, "view.swapPanes"],
  ["Insert", LIST, "selection.markAndMoveDown"],
  ["Space", LIST, "selection.toggleCursor"],
  ["Ctrl+R", LIST, "file.refresh"],
  ["NumpadAdd", LIST, "selection.byPattern"],
  ["NumpadMultiply", LIST, "selection.invert"],
  // Shared with the VS Code keymap.
  ["Ctrl+J", TERMINAL, "view.toggleBottomPanel"],
  ["Ctrl+P", TERMINAL, "go.toAnything"],
  ["Ctrl+C", LIST, "edit.copy"],
  ["Alt+Left", LIST, "go.back"],
];

function keymapFor(preset: KeymapPresetId, platform: KeyPlatform = "linux") {
  return buildKeymap(KEYMAP_PRESETS[preset].bindings, [], platform);
}

describe.each([
  ["vscode", VSCODE_ROWS],
  ["commander", COMMANDER_ROWS],
] as const)("the %s keymap", (preset, rows) => {
  const keymap = keymapFor(preset);

  it.each(rows)("%s in %o runs %s", (chord, context, command) => {
    expect(resolveChord(keymap, chord, context as Record<string, boolean>)?.command).toBe(command);
  });

  it.each(["windows", "linux", "macos"] as const)("parses cleanly with no conflicts on %s", (platform) => {
    const platformKeymap = keymapFor(preset, platform);
    expect(platformKeymap.errors).toEqual([]);
    expect(findConflicts(platformKeymap)).toEqual([]);
  });
});

describe("platform differences", () => {
  it("binds Quit and Redo the way each platform expects", () => {
    expect(resolveChord(keymapFor("vscode", "windows"), "Alt+F4", {})?.command).toBe("file.quit");
    expect(resolveChord(keymapFor("vscode", "macos"), "Meta+Q", {})?.command).toBe("file.quit");
    expect(chordsForCommand(keymapFor("vscode", "windows"), "edit.redo")).toEqual([
      "Ctrl+Y",
      "Ctrl+Shift+Z",
    ]);
    expect(chordsForCommand(keymapFor("vscode", "linux"), "edit.redo")).toEqual([
      "Ctrl+Shift+Z",
      "Ctrl+Y",
    ]);
    expect(chordsForCommand(keymapFor("vscode", "macos"), "edit.redo")).toEqual(["Shift+Meta+Z"]);
  });

  it("uses Cmd on macOS but keeps Ctrl+` and Finder's hidden-items chord", () => {
    const mac = keymapFor("vscode", "macos");
    expect(resolveChord(mac, "Meta+P", TERMINAL)?.command).toBe("go.toAnything");
    expect(resolveChord(mac, "Ctrl+`", TERMINAL)?.command).toBe("view.toggleTerminal");
    expect(resolveChord(mac, "Shift+Meta+.", LIST)?.command).toBe(
      "view.fileLister.toggleHiddenItems",
    );
  });

  it("shows Commander's F5 for Copy To and drops it from Refresh", () => {
    const commander = keymapFor("commander");
    expect(chordsForCommand(commander, "file.refresh")).toEqual(["Ctrl+R"]);
    expect(chordsForCommand(commander, "edit.copyTo")).toEqual(["F5"]);
    expect(chordsForCommand(keymapFor("vscode"), "file.refresh")).toEqual(["F5", "Ctrl+R"]);
  });
});
