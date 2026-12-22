// Keymap resolution for the keybinding service (ADR-030). Presets are data;
// user overrides beat the preset, and a later binding beats an earlier one.

import { normalizeChord, type KeyPlatform } from "./chords";
import { evaluateWhen, parseWhen, type WhenContext, type WhenNode } from "./whenExpression";

export interface KeyBinding {
  /** Chord text such as "Mod+Shift+P"; normalized per platform. */
  key: string;
  command: string;
  when?: string;
  /** Limits the binding to these platforms. */
  platforms?: readonly KeyPlatform[];
}

/** A per-profile override (ADR-030 decision 5). `remove` hides a binding. */
export interface UserKeyBinding {
  key: string;
  command: string;
  when?: string;
  remove?: boolean;
}

export interface ResolvedBinding {
  chord: string;
  command: string;
  when: string | undefined;
  source: "preset" | "user";
}

interface Entry extends ResolvedBinding {
  condition: WhenNode | null;
}

export interface Keymap {
  /** Highest priority first. */
  entries: readonly Entry[];
  /** Bindings that failed to parse, for the Keyboard Shortcuts dialog. */
  errors: readonly string[];
}

function toEntry(
  binding: KeyBinding | UserKeyBinding,
  source: Entry["source"],
  platform: KeyPlatform,
  errors: string[],
): Entry | null {
  const chord = normalizeChord(binding.key, platform);
  if (!chord) {
    errors.push(`"${binding.key}" is not a valid shortcut for ${binding.command}.`);
    return null;
  }
  let condition: WhenNode | null = null;
  if (binding.when?.trim()) {
    try {
      condition = parseWhen(binding.when);
    } catch (error) {
      errors.push(`${binding.command}: ${(error as Error).message}`);
      return null;
    }
  }
  return { chord, command: binding.command, when: binding.when?.trim() || undefined, source, condition };
}

export function buildKeymap(
  preset: readonly KeyBinding[],
  overrides: readonly UserKeyBinding[],
  platform: KeyPlatform,
): Keymap {
  const errors: string[] = [];
  let ordered: Entry[] = [];
  for (const binding of preset) {
    if (binding.platforms && !binding.platforms.includes(platform)) continue;
    const entry = toEntry(binding, "preset", platform, errors);
    if (entry) ordered.push(entry);
  }
  for (const override of overrides) {
    if (override.remove) {
      const chord = override.key ? normalizeChord(override.key, platform) : null;
      ordered = ordered.filter(
        (entry) =>
          entry.command !== override.command ||
          (chord !== null && entry.chord !== chord) ||
          (override.when !== undefined && entry.when !== (override.when.trim() || undefined)),
      );
      continue;
    }
    const entry = toEntry(override, "user", platform, errors);
    if (entry) ordered.push(entry);
  }
  return { entries: ordered.reverse(), errors };
}

/** The binding a chord runs in this context, or `undefined`. */
export function resolveChord(
  keymap: Keymap,
  chord: string,
  context: WhenContext,
): ResolvedBinding | undefined {
  return keymap.entries.find(
    (entry) =>
      entry.chord === chord && (!entry.condition || evaluateWhen(entry.condition, context)),
  );
}

/**
 * True when a higher-priority binding on the same chord always wins over
 * this one: it has no condition or the same condition.
 */
function isShadowed(keymap: Keymap, entry: Entry): boolean {
  for (const other of keymap.entries) {
    if (other === entry) return false;
    if (other.chord === entry.chord && (!other.when || other.when === entry.when)) return true;
  }
  return false;
}

/**
 * A command's chords for display: user bindings first (newest first), then
 * the preset's in definition order, so presets list the preferred chord
 * first. Chords another binding always takes over are left out.
 */
export function chordsForCommand(keymap: Keymap, command: string): string[] {
  return [...new Set(bindingsForCommand(keymap, command).map((entry) => entry.chord))];
}

/** The command's live bindings, in the display order of `chordsForCommand`. */
export function bindingsForCommand(keymap: Keymap, command: string): ResolvedBinding[] {
  const live = keymap.entries.filter(
    (entry) => entry.command === command && !isShadowed(keymap, entry),
  );
  const user = live.filter((entry) => entry.source === "user");
  const preset = live.filter((entry) => entry.source === "preset").reverse();
  const seen = new Set<string>();
  return [...user, ...preset]
    .filter((entry) => !seen.has(entry.chord) && Boolean(seen.add(entry.chord)))
    .map(({ chord, command: id, when, source }) => ({ chord, command: id, when, source }));
}

export interface KeymapConflict {
  chord: string;
  when: string | undefined;
  commands: string[];
}

/**
 * Chords bound to more than one command under the same `when`. Bindings
 * with different conditions may still overlap; the dialog lists those as
 * shared chords rather than conflicts.
 */
export function findConflicts(keymap: Keymap): KeymapConflict[] {
  const groups = new Map<string, KeymapConflict>();
  for (const entry of keymap.entries) {
    const id = `${entry.chord}\u0000${entry.when ?? ""}`;
    const group = groups.get(id) ?? { chord: entry.chord, when: entry.when, commands: [] };
    if (!group.commands.includes(entry.command)) group.commands.push(entry.command);
    groups.set(id, group);
  }
  return [...groups.values()].filter((group) => group.commands.length > 1);
}
