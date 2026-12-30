import { describe, expect, it } from "vitest";
import { buildKeymap, chordsForCommand } from "../../src/mainview/utils/keybindings/keymap";
import {
  assignChord,
  chordWarnings,
  conditionsOverlap,
  conflictsFor,
  isReservedChord,
  removeBinding,
  resetCommand,
} from "../../src/mainview/utils/keybindings/keybindingEditing";

const preset = [
  { key: "F5", command: "file.refresh", when: "!inputFocus && !dialogOpen" },
  { key: "Ctrl+R", command: "file.refresh", when: "!inputFocus && !dialogOpen" },
  { key: "F2", command: "edit.rename", when: "listFocus" },
  { key: "Ctrl+P", command: "go.toAnything", when: "!dialogOpen" },
];

describe("keybinding editing", () => {
  it("replaces a preset chord by hiding it and adding the new one with its condition", () => {
    const overrides = assignChord(
      [],
      {
        command: "file.refresh",
        chord: "Ctrl+Shift+R",
        when: "!inputFocus && !dialogOpen",
        previous: { command: "file.refresh", chord: "F5", source: "preset" },
      },
      "linux",
    );
    expect(overrides).toEqual([
      { key: "F5", command: "file.refresh", remove: true },
      { key: "Ctrl+Shift+R", command: "file.refresh", when: "!inputFocus && !dialogOpen" },
    ]);
    const keymap = buildKeymap(preset, overrides, "linux");
    expect(chordsForCommand(keymap, "file.refresh")).toEqual(["Ctrl+Shift+R", "Ctrl+R"]);
  });

  it("drops a user chord instead of hiding it, and resets a command", () => {
    const added = assignChord([], { command: "edit.rename", chord: "Ctrl+E" }, "linux");
    expect(removeBinding(added, { command: "edit.rename", chord: "Ctrl+E", source: "user" }, "linux")).toEqual(
      [],
    );
    const hidden = removeBinding(added, { command: "edit.rename", chord: "F2", source: "preset" }, "linux");
    expect(resetCommand(hidden, "edit.rename")).toEqual([]);
  });

  it("restores a hidden preset chord when it is assigned again", () => {
    const hidden = removeBinding([], { command: "file.refresh", chord: "F5", source: "preset" }, "linux");
    const restored = assignChord(hidden, { command: "file.refresh", chord: "F5" }, "linux");
    expect(restored).toEqual([{ key: "F5", command: "file.refresh" }]);
  });

  it("finds conflicts only where both conditions can hold", () => {
    const keymap = buildKeymap(preset, [], "linux");
    expect(conflictsFor(keymap, "F2", "listFocus", "edit.copyTo").map((b) => b.command)).toEqual([
      "edit.rename",
    ]);
    expect(conflictsFor(keymap, "F2", "terminalFocus", "edit.copyTo")).toEqual([]);
    expect(conditionsOverlap("listFocus", "!inputFocus && !dialogOpen")).toBe(true);
    expect(conditionsOverlap("listFocus", "inputFocus")).toBe(false);
  });

  it("reserves system chords and warns about risky ones", () => {
    expect(isReservedChord("Escape", "linux")).toBe(true);
    expect(isReservedChord("Alt+Tab", "windows")).toBe(true);
    expect(isReservedChord("Meta+L", "windows")).toBe(true);
    expect(isReservedChord("Meta+L", "linux")).toBe(false);
    expect(chordWarnings("Meta+E", "linux")[0]).toMatch(/Super/);
    expect(chordWarnings("Ctrl+Space", "linux")[0]).toMatch(/fcitx5/);
    expect(chordWarnings("Ctrl+Alt+Q", "windows")[0]).toMatch(/AltGr/);
    expect(chordWarnings("Q", "windows")[0]).toMatch(/type-ahead/);
    expect(chordWarnings("Ctrl+Shift+R", "linux")).toEqual([]);
  });
});
