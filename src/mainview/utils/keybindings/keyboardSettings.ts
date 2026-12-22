// Per-profile keyboard settings (ADR-030): the keymap preset, user
// overrides, and the optional function-key bar.

import type { UserKeyBinding } from "./keymap";
import type { KeymapPresetId } from "./presets";

/** `auto` shows the bar with the Commander keymap only. */
export type FunctionKeyBarMode = "auto" | "always" | "never";

export function isKeymapPresetId(value: unknown): value is KeymapPresetId {
  return value === "vscode" || value === "commander";
}

export function isFunctionKeyBarMode(value: unknown): value is FunctionKeyBarMode {
  return value === "auto" || value === "always" || value === "never";
}

/** Keeps well-formed overrides and drops anything else. */
export function normalizeKeybindingOverrides(value: unknown): UserKeyBinding[] {
  if (!Array.isArray(value)) return [];
  const result: UserKeyBinding[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    if (typeof candidate.command !== "string" || !candidate.command) continue;
    if (typeof candidate.key !== "string") continue;
    const binding: UserKeyBinding = { key: candidate.key, command: candidate.command };
    if (typeof candidate.when === "string" && candidate.when.trim()) binding.when = candidate.when;
    if (candidate.remove === true) binding.remove = true;
    if (!binding.remove && !binding.key) continue;
    result.push(binding);
  }
  return result;
}

export function functionKeyBarVisible(mode: FunctionKeyBarMode, keymap: KeymapPresetId): boolean {
  return mode === "always" || (mode === "auto" && keymap === "commander");
}
