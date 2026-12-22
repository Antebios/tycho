import { describe, expect, it } from "vitest";
import {
  chordFromEvent,
  formatChord,
  normalizeChord,
  type KeyEventLike,
} from "../../src/mainview/utils/keybindings/chords";
import { evaluateWhen, parseWhen } from "../../src/mainview/utils/keybindings/whenExpression";
import {
  functionKeyBarVisible,
  normalizeKeybindingOverrides,
} from "../../src/mainview/utils/keybindings/keyboardSettings";
import {
  buildKeymap,
  chordsForCommand,
  findConflicts,
  resolveChord,
} from "../../src/mainview/utils/keybindings/keymap";

function key(init: Partial<KeyEventLike> & { key: string; code?: string }): KeyEventLike {
  return {
    code: "",
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...init,
  };
}

describe("normalizeChord", () => {
  it("orders modifiers and resolves Mod per platform", () => {
    expect(normalizeChord("shift+mod+p", "linux")).toBe("Ctrl+Shift+P");
    expect(normalizeChord("Mod+Shift+P", "macos")).toBe("Shift+Meta+P");
    expect(normalizeChord("Alt+ArrowUp", "windows")).toBe("Alt+Up");
    expect(normalizeChord("Ctrl+`", "linux")).toBe("Ctrl+`");
    expect(normalizeChord("Ctrl+\\", "linux")).toBe("Ctrl+\\");
    expect(normalizeChord("Shift+F6", "linux")).toBe("Shift+F6");
  });

  it("rejects unknown names and empty parts", () => {
    expect(normalizeChord("Ctrl+", "linux")).toBeNull();
    expect(normalizeChord("Hyper+K", "linux")).toBeNull();
    expect(normalizeChord("Ctrl+Plus", "linux")).toBeNull();
  });
});

describe("chordFromEvent", () => {
  it("names letters by the layout and punctuation by the physical key", () => {
    expect(chordFromEvent(key({ key: "p", code: "KeyP", ctrlKey: true, shiftKey: true }))).toBe(
      "Ctrl+Shift+P",
    );
    // AZERTY: the key labeled A sits where QWERTY has Q.
    expect(chordFromEvent(key({ key: "a", code: "KeyQ", ctrlKey: true }))).toBe("Ctrl+A");
    // Russian layout: no Latin letter, so the physical key decides.
    expect(chordFromEvent(key({ key: "с", code: "KeyC", ctrlKey: true }))).toBe("Ctrl+C");
    // AZERTY digits need Shift for the character but still match the digit.
    expect(chordFromEvent(key({ key: "&", code: "Digit1", ctrlKey: true }))).toBe("Ctrl+1");
    expect(chordFromEvent(key({ key: "²", code: "Backquote", ctrlKey: true }))).toBe("Ctrl+`");
    expect(chordFromEvent(key({ key: "ArrowLeft", code: "ArrowLeft", altKey: true }))).toBe(
      "Alt+Left",
    );
    expect(chordFromEvent(key({ key: " ", code: "Space", ctrlKey: true }))).toBe("Ctrl+Space");
  });

  it("separates numpad operators and digits from arrows", () => {
    expect(chordFromEvent(key({ key: "+", code: "NumpadAdd" }))).toBe("NumpadAdd");
    expect(chordFromEvent(key({ key: "7", code: "Numpad7" }))).toBe("Numpad7");
    // Num Lock off: the same key is Home.
    expect(chordFromEvent(key({ key: "Home", code: "Numpad7" }))).toBe("Home");
  });

  it("ignores modifiers alone, IME composition, and AltGr characters", () => {
    expect(chordFromEvent(key({ key: "Control", code: "ControlLeft", ctrlKey: true }))).toBeNull();
    expect(chordFromEvent(key({ key: "a", code: "KeyA", isComposing: true }))).toBeNull();
    expect(chordFromEvent(key({ key: "Process", code: "KeyA", keyCode: 229 }))).toBeNull();
    const altGr = key({
      key: "@",
      code: "KeyQ",
      ctrlKey: true,
      altKey: true,
      getModifierState: (name) => name === "AltGraph",
    });
    expect(chordFromEvent(altGr)).toBeNull();
    expect(
      chordFromEvent(key({ key: "q", code: "KeyQ", ctrlKey: true, altKey: true })),
    ).toBe("Ctrl+Alt+Q");
  });
});

describe("formatChord", () => {
  it("uses platform names", () => {
    expect(formatChord("Ctrl+Shift+P", "windows")).toBe("Ctrl+Shift+P");
    expect(formatChord("Shift+Meta+P", "macos")).toBe("Cmd+Shift+P");
    expect(formatChord("Shift+Alt+C", "linux")).toBe("Shift+Alt+C");
    expect(formatChord("NumpadAdd", "windows")).toBe("Num +");
  });
});

describe("when expressions", () => {
  const context = { listFocus: true, splitView: false, paneFocus: "secondary" };

  it("evaluates keys, negation, grouping, and comparisons", () => {
    expect(evaluateWhen(parseWhen("listFocus && !splitView"), context)).toBe(true);
    expect(evaluateWhen(parseWhen("splitView || paneFocus == secondary"), context)).toBe(true);
    expect(evaluateWhen(parseWhen("!(listFocus && paneFocus != 'secondary')"), context)).toBe(
      true,
    );
    expect(evaluateWhen(parseWhen("missingKey"), context)).toBe(false);
    expect(evaluateWhen(parseWhen(""), context)).toBe(true);
  });

  it("rejects malformed expressions", () => {
    expect(() => parseWhen("listFocus &&")).toThrow();
    expect(() => parseWhen("(listFocus")).toThrow();
    expect(() => parseWhen("listFocus ==")).toThrow();
    expect(() => parseWhen("listFocus $ splitView")).toThrow();
  });
});

describe("keymap", () => {
  const preset = [
    { key: "F5", command: "file.refresh", when: "!inputFocus" },
    { key: "Mod+R", command: "file.refresh", when: "!inputFocus" },
    { key: "Tab", command: "view.focusOtherPane", when: "listFocus && splitView" },
    { key: "Alt+F4", command: "file.quit", platforms: ["windows"] as const },
  ];

  it("resolves by context and platform", () => {
    const keymap = buildKeymap(preset, [], "linux");
    expect(resolveChord(keymap, "F5", { inputFocus: false })?.command).toBe("file.refresh");
    expect(resolveChord(keymap, "F5", { inputFocus: true })).toBeUndefined();
    expect(resolveChord(keymap, "Tab", { listFocus: true, splitView: false })).toBeUndefined();
    expect(resolveChord(keymap, "Alt+F4", {})).toBeUndefined();
    expect(resolveChord(buildKeymap(preset, [], "windows"), "Alt+F4", {})?.command).toBe(
      "file.quit",
    );
  });

  it("lets user overrides win, removes bindings, and updates the display", () => {
    const keymap = buildKeymap(
      preset,
      [
        { key: "F5", command: "edit.copyTo" },
        { key: "Ctrl+R", command: "file.refresh", remove: true },
        { key: "Ctrl+Shift+R", command: "file.refresh" },
      ],
      "linux",
    );
    expect(resolveChord(keymap, "F5", { inputFocus: false })?.command).toBe("edit.copyTo");
    expect(resolveChord(keymap, "Ctrl+R", { inputFocus: false })).toBeUndefined();
    expect(chordsForCommand(keymap, "file.refresh")).toEqual(["Ctrl+Shift+R"]);
    expect(chordsForCommand(keymap, "edit.copyTo")).toEqual(["F5"]);
  });

  it("reports invalid bindings and same-context conflicts", () => {
    const keymap = buildKeymap(
      [
        { key: "Ctrl+", command: "broken" },
        { key: "F2", command: "edit.rename", when: "listFocus" },
        { key: "F2", command: "edit.batchRename", when: "listFocus" },
        { key: "F3", command: "a", when: "listFocus &&" },
      ],
      [],
      "linux",
    );
    expect(keymap.errors).toHaveLength(2);
    expect(findConflicts(keymap)).toEqual([
      { chord: "F2", when: "listFocus", commands: ["edit.batchRename", "edit.rename"] },
    ]);
  });
});

describe("keyboard settings", () => {
  it("keeps well-formed overrides only", () => {
    expect(
      normalizeKeybindingOverrides([
        { key: "F5", command: "edit.copyTo", when: "listFocus" },
        { key: "Ctrl+R", command: "file.refresh", remove: true },
        { key: "", command: "file.refresh", remove: true },
        { key: "", command: "file.refresh" },
        { key: "F6" },
        "F7",
      ]),
    ).toEqual([
      { key: "F5", command: "edit.copyTo", when: "listFocus" },
      { key: "Ctrl+R", command: "file.refresh", remove: true },
      { key: "", command: "file.refresh", remove: true },
    ]);
    expect(normalizeKeybindingOverrides("nope")).toEqual([]);
  });

  it("shows the function-key bar automatically only with the Commander keymap", () => {
    expect(functionKeyBarVisible("auto", "commander")).toBe(true);
    expect(functionKeyBarVisible("auto", "vscode")).toBe(false);
    expect(functionKeyBarVisible("always", "vscode")).toBe(true);
    expect(functionKeyBarVisible("never", "commander")).toBe(false);
  });
});
