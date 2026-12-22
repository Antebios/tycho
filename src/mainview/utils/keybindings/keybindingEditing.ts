// Editing rules for the Keyboard Shortcuts dialog (ADR-030 decision 5).

import { normalizeChord, type KeyPlatform } from "./chords";
import type { Keymap, ResolvedBinding, UserKeyBinding } from "./keymap";
import { evaluateWhen, parseWhen, type WhenContext } from "./whenExpression";

/** Contexts that stand in for "anywhere this could fire" when comparing conditions. */
const SAMPLE_CONTEXTS: readonly WhenContext[] = [
  {},
  { splitView: true },
  { listFocus: true, paneFocus: "primary" },
  { listFocus: true, paneFocus: "secondary", splitView: true },
  { listFocus: true, controlFocus: true },
  { textInputFocus: true, inputFocus: true },
  { terminalFocus: true, inputFocus: true },
  { dialogOpen: true },
];

function holds(when: string | undefined, context: WhenContext): boolean {
  if (!when) return true;
  try {
    return evaluateWhen(parseWhen(when), context);
  } catch {
    return false;
  }
}

/** True when both conditions can be true at once in a representative context. */
export function conditionsOverlap(left: string | undefined, right: string | undefined): boolean {
  return SAMPLE_CONTEXTS.some((context) => holds(left, context) && holds(right, context));
}

/** Other commands a chord would also trigger under `when`. */
export function conflictsFor(
  keymap: Keymap,
  chord: string,
  when: string | undefined,
  command: string,
): ResolvedBinding[] {
  return keymap.entries.filter(
    (entry) =>
      entry.chord === chord && entry.command !== command && conditionsOverlap(entry.when, when),
  );
}

const RESERVED: Record<KeyPlatform | "all", readonly string[]> = {
  all: ["Escape", "Alt+Tab", "Shift+Alt+Tab", "Ctrl+Alt+Delete"],
  windows: ["Ctrl+Shift+Escape", "Ctrl+Escape", "Meta+L", "Meta+D", "Meta+Tab"],
  linux: [],
  macos: ["Meta+Tab", "Meta+Space", "Meta+H", "Shift+Meta+Q"],
};

/** Chords the operating system or dialogs own; they cannot be assigned. */
export function isReservedChord(chord: string, platform: KeyPlatform): boolean {
  return [...RESERVED.all, ...RESERVED[platform]].some(
    (reserved) => normalizeChord(reserved, platform) === chord,
  );
}

/** Reasons a chord may not reach Tycho, shown before saving. */
export function chordWarnings(chord: string, platform: KeyPlatform): string[] {
  const parts = chord.split("+");
  const key = parts[parts.length - 1];
  const modifiers = new Set(parts.slice(0, -1));
  const warnings: string[] = [];
  if (modifiers.has("Meta") && platform !== "macos") {
    warnings.push(
      platform === "linux"
        ? "Hyprland and most Linux desktops keep Super shortcuts for the window manager."
        : "Windows keeps most Win shortcuts for itself.",
    );
  }
  if (key === "Space" && (modifiers.has("Ctrl") || modifiers.has("Meta"))) {
    warnings.push("Input methods such as fcitx5 and IBus often switch with this shortcut.");
  }
  if (platform === "linux" && modifiers.has("Ctrl") && modifiers.has("Alt") && /^F([1-9]|1[0-2])$/.test(key)) {
    warnings.push("Linux uses Ctrl+Alt with a function key to switch virtual consoles.");
  }
  if (platform === "windows" && modifiers.has("Ctrl") && modifiers.has("Alt") && !modifiers.has("Shift")) {
    warnings.push("Layouts with AltGr type characters with Ctrl+Alt; use the left Ctrl and Alt keys.");
  }
  const printable = /^([A-Z0-9]|[`\\,./;'[\]=-])$/.test(key) || key === "Space";
  if (printable && !modifiers.has("Ctrl") && !modifiers.has("Alt") && !modifiers.has("Meta")) {
    warnings.push("Typing this key in a file list will run the command instead of type-ahead.");
  }
  return warnings;
}

const sameBinding = (override: UserKeyBinding, command: string, chord: string, platform: KeyPlatform) =>
  override.command === command && normalizeChord(override.key, platform) === chord;

/** Removes one of a command's chords: a user binding is dropped, a preset one is hidden. */
export function removeBinding(
  overrides: readonly UserKeyBinding[],
  binding: Pick<ResolvedBinding, "command" | "chord" | "source">,
  platform: KeyPlatform,
): UserKeyBinding[] {
  const kept = overrides.filter(
    (override) => override.remove || !sameBinding(override, binding.command, binding.chord, platform),
  );
  if (binding.source === "preset") {
    kept.push({ key: binding.chord, command: binding.command, remove: true });
  }
  return kept;
}

/**
 * Assigns `chord` to `command`, replacing `previous` when given. The new
 * binding keeps the replaced binding's condition.
 */
export function assignChord(
  overrides: readonly UserKeyBinding[],
  change: {
    command: string;
    chord: string;
    when?: string;
    previous?: Pick<ResolvedBinding, "command" | "chord" | "source">;
  },
  platform: KeyPlatform,
): UserKeyBinding[] {
  const base = change.previous ? removeBinding(overrides, change.previous, platform) : [...overrides];
  // Assigning a chord the preset already gives this command just un-hides it.
  const withoutRemoval = base.filter(
    (override) => !(override.remove && sameBinding(override, change.command, change.chord, platform)),
  );
  const binding: UserKeyBinding = { key: change.chord, command: change.command };
  if (change.when) binding.when = change.when;
  return [...withoutRemoval, binding];
}

/** Drops every override for a command, restoring the keymap's bindings. */
export function resetCommand(overrides: readonly UserKeyBinding[], command: string): UserKeyBinding[] {
  return overrides.filter((override) => override.command !== command);
}
