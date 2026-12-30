import type { ComparisonSnapshot, ViewerPaths } from "../../types/comparisonWindow";

export const MAX_COMPARISON_TABS = 12;
export const MAX_SAVED_COMPARISONS = 64;
export type ComparisonOptions = Pick<ComparisonSnapshot, "mode" | "rules" | "align" | "table">;
export type ComparisonRecipe = ComparisonOptions & { paths: ViewerPaths };
export type SavedComparison =
  | { kind: "preset"; name: string; options: ComparisonOptions }
  | { kind: "session" | "workspace"; name: string; locked: boolean; tabs: ComparisonRecipe[] };

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function optionsOf(value: unknown): ComparisonOptions | undefined {
  if (!record(value)) return;
  const { mode, rules, align, table } = value;
  if ((mode !== "auto" && mode !== "text" && mode !== "hex" && mode !== "table" && mode !== "picture")
    || (rules !== "standard" && rules !== "strict")
    || (align !== "complete" && align !== "fast" && align !== "none") || !record(table)) return;
  const { header, delimiter, keys } = table;
  if (typeof header !== "boolean" || (delimiter !== "auto" && delimiter !== "comma"
    && delimiter !== "tab" && delimiter !== "semicolon" && delimiter !== "pipe")
    || !Array.isArray(keys) || keys.length > 64 || new Set(keys).size !== keys.length
    || !keys.every(key => Number.isInteger(key) && key >= 0 && key < 64)) return;
  return { mode, rules, align, table: { header, delimiter, keys: [...keys] } };
}

function recipeOf(value: unknown): ComparisonRecipe | undefined {
  const options = optionsOf(value);
  if (!options || !record(value) || !Array.isArray(value.paths)) return;
  const paths: unknown[] = value.paths;
  if (paths.length < 1 || paths.length > 2 || !paths.every((path): path is string =>
    typeof path === "string" && path.length <= 4096 && !path.includes("\0") &&
    /^(?:\/(?!\/)|[a-z]:[\\/])/i.test(path))) return;
  if (paths.length === 1 && !/\.(diff|patch)$/i.test(paths[0])) return;
  return { ...options, paths: paths.length === 1 ? [paths[0]] : [paths[0], paths[1]] };
}

// Reconstruct an allowlisted recipe even on save. Never serialize the live tab or an IPC response.
export function normalizeComparisonLibrary(value: unknown): SavedComparison[] {
  const entries: SavedComparison[] = [];
  if (!Array.isArray(value)) return entries;
  for (const item of value.slice(0, MAX_SAVED_COMPARISONS)) {
    if (!record(item) || typeof item.name !== "string") continue;
    const name = item.name.trim();
    const kind = item.kind;
    if (!name || name.length > 80 || entries.some(entry =>
      entry.kind === kind && entry.name.toLowerCase() === name.toLowerCase())) continue;
    if (kind === "preset") {
      const options = optionsOf(item.options);
      if (options) entries.push({ kind, name, options });
    } else if ((kind === "session" || kind === "workspace") && Array.isArray(item.tabs)
      && item.tabs.length && item.tabs.length <= (kind === "session" ? 1 : MAX_COMPARISON_TABS)) {
      const tabs = item.tabs.map(recipeOf);
      if (tabs.every(tab => tab !== undefined)) entries.push({ kind, name, locked: item.locked === true, tabs });
    }
  }
  return entries;
}
