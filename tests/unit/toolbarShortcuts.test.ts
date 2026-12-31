import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commandRegistry } from "../../src/mainview/state/commandRegistry";
import { keybindingService } from "../../src/mainview/state/keybindingService";
import { settingsStore } from "../../src/mainview/state/settingsStore";
import { toastStore } from "../../src/mainview/state/toastStore";
import { editor } from "../../src/mainview/state/toolbarEditorState";
import { workspaceStore } from "../../src/mainview/state/workspaceStore";
import type {
  MainToolbarButtonItem,
  MainToolbarConfig,
  MainToolbarItem,
} from "../../src/mainview/utils/mainToolbarConfigHelpers";
import * as programs from "../../src/mainview/utils/toolbarExecutableActions";
import { isToolbarShortcut, toolbarShortcutIssues } from "../../src/mainview/utils/toolbarShortcuts";
import { saveWorkspaceLayout, workspaceLayout } from "../../src/mainview/utils/workspaceToolbarConfigHelpers";

const initial = settingsStore.snapshot();
const run = vi.fn();
const alternate = vi.fn();
const button = (shortcut = "Ctrl+Shift+K"): MainToolbarButtonItem => ({
  kind: "button",
  id: "test.button",
  enabled: true,
  label: "Example",
  icon: null,
  shortcut,
  action: { kind: "tychoCommand", commandId: "test.run" },
  bindings: [
    { slot: "primary+control+shift", action: { kind: "tychoCommand", commandId: "test.alternate" } },
  ],
});
const hidden = (...items: MainToolbarItem[]): MainToolbarConfig => ({
  schemaVersion: 2,
  enabled: false,
  displayMode: "iconOnly",
  items,
});
const menu = (enabled: boolean): MainToolbarItem => ({
  kind: "menu",
  id: "test.menu",
  enabled,
  label: "Tools",
  icon: null,
  children: [button()],
});

function press(target: Element = document.body, options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: "K",
    ctrlKey: true,
    shiftKey: true,
    ...options,
  });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("toolbar shortcuts in the keybinding service", () => {
  beforeEach(() => {
    commandRegistry.registerAll([
      { id: "test.run", label: "Run", category: "Tests", handler: run },
      { id: "test.alternate", label: "Alternate", category: "Tests", handler: alternate },
    ]);
    return keybindingService.install();
  });

  afterEach(() => {
    editor.end();
    toastStore.clear();
    settingsStore.replaceSnapshot(initial);
    commandRegistry.unregister("test.run");
    commandRegistry.unregister("test.alternate");
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("restricts shortcuts to canonical modified chords or function keys", () => {
    expect(
      ["A", "Shift+A", "Tab", "Ctrl+", "Ctrl+ctrl+K", "Ctrl+K Ctrl+J"].filter(isToolbarShortcut),
    ).toEqual([]);
    expect(["Ctrl+Shift+K", "Meta+.", "F11", "Shift+F11"].every(isToolbarShortcut)).toBe(true);
  });

  it("resolves hidden nested buttons once, with the primary action, across profile changes", () => {
    settingsStore.setMainToolbarConfig(hidden(menu(true)));
    workspaceStore.saveProfile("Has shortcut");
    workspaceStore.saveEmptyProfile("No shortcut");
    workspaceStore.loadProfile("No shortcut");
    expect(press()).toBe(false);
    workspaceStore.loadProfile("Has shortcut");
    expect(press()).toBe(true);
    press(document.body, { repeat: true });
    expect(run).toHaveBeenCalledExactlyOnceWith({ modifierKeys: [] });
    expect(alternate).not.toHaveBeenCalled();
  });

  it("blocks duplicates between hidden bars, then responds without a split or a rendered row", () => {
    const workspace = workspaceLayout(initial.workspaceToolbarConfig);
    workspace.items.push(button());
    const layout = { mainToolbar: hidden(), paneActionBar: hidden(button()), workspaceToolbar: workspace };
    expect(toolbarShortcutIssues(layout)).toMatchObject([
      { surface: "workspaceToolbar", itemId: "test.button", field: "shortcut" },
    ]);
    settingsStore.replaceSnapshot({
      ...initial,
      paneActionBarConfig: layout.paneActionBar,
      workspaceToolbarConfig: saveWorkspaceLayout(workspace),
    });
    expect(press()).toBe(false);
    settingsStore.setPaneActionBarConfig(hidden());
    expect(press()).toBe(true);
    settingsStore.resetWorkspaceToolbarConfig();
    settingsStore.setPaneActionBarConfig(hidden(button()));
    expect(press()).toBe(true);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("does not fire disabled buttons or descendants of disabled menus", () => {
    settingsStore.setMainToolbarConfig(hidden({ ...button(), enabled: false }));
    expect(press()).toBe(false);
    settingsStore.setMainToolbarConfig(hidden(menu(false)));
    expect(press()).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it("routes a hidden program through primary execution without bypassing split requirements", () => {
    const execute = vi.spyOn(programs, "executeToolbarExecutable").mockResolvedValue(undefined);
    const program = (args: string[]): MainToolbarButtonItem => ({
      ...button(),
      action: {
        kind: "executable",
        executables: { [programs.currentToolbarPlatform()]: "/tools/example" },
        arguments: args,
        workingDirectory: null,
      },
    });
    settingsStore.setPaneActionBarConfig(hidden(program(["${rightPath}"])));
    press();
    expect(execute).not.toHaveBeenCalled();
    settingsStore.setPaneActionBarConfig(hidden(program([])));
    press();
    expect(execute).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: "test.button" }),
      expect.objectContaining({ enabled: false }),
      expect.objectContaining({ ctrlKey: false, shiftKey: false }),
      "paneActionBar",
      "primary",
      "Ctrl+Shift+K",
    );
    expect(settingsStore.state.paneActionBarConfig.enabled).toBe(false);
  });

  it("reserves system keys, favorites and the effective profile keymap even outside its context", () => {
    const issues = (chord: string) =>
      toolbarShortcutIssues({
        mainToolbar: hidden(button(chord)),
        paneActionBar: hidden(),
        workspaceToolbar: hidden(),
      });
    expect(issues("Alt+Tab")[0].message).toMatch(/reserved/);
    expect(issues("F3")).toEqual([]);
    settingsStore.setKeymap("commander");
    expect(issues("F3")[0].message).toContain("file.view");
    settingsStore.setKeybindingOverrides([{ key: "F3", command: "file.view", remove: true }]);
    expect(issues("F3")).toEqual([]);
    settingsStore.setMainToolbarConfig(hidden(button()));
    settingsStore.setKeybindingOverrides([
      { key: "Ctrl+Shift+K", command: "test.alternate", when: "listFocus" },
    ]);
    expect(issues("Ctrl+Shift+K")[0].message).toContain("Alternate");
    expect(press()).toBe(false);
    workspaceStore.toggleFavorite("/reports", "Reports");
    const favorite = workspaceStore.state.favorites.find((item) => item.path === "/reports")!;
    workspaceStore.setFavoriteHotkey(favorite.id, "ctrl+alt+r");
    expect(issues("Ctrl+Alt+R")[0].message).toContain("Reports");
    workspaceStore.toggleFavorite("/reports", "Reports");
  });

  it("leaves editable, terminal, menu, dialog and customization keys alone", () => {
    settingsStore.setMainToolbarConfig(hidden(button()));
    document.body.innerHTML = `<input><textarea></textarea><select></select><div contenteditable="true"></div>
      <div class="xterm"></div><div role="menu"></div><div role="dialog"></div>`;
    for (const target of document.body.children) expect(press(target)).toBe(false);
    editor.begin("mainToolbar", "customize");
    expect(press()).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it("lets the recorder capture an unconditional binding but prevents applying it", async () => {
    settingsStore.setKeybindingOverrides([{ key: "Ctrl+Shift+K", command: "test.alternate" }]);
    editor.begin("mainToolbar", "quick");
    const recorder = document.createElement("input");
    recorder.dataset.toolbarShortcutRecorder = "";
    document.body.append(recorder);
    expect(press(recorder)).toBe(false);
    expect(alternate).not.toHaveBeenCalled();
    editor.updateConfig({ items: [button()] });
    expect(editor.issues()).toMatchObject([{ field: "shortcut", surface: "mainToolbar" }]);
    expect(await editor.apply()).toBe(false);
  });
});
