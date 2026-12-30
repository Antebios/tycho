/**
 * On-demand "full" icon sets for the toolbar icon picker.
 *
 * Built-in product icon themes register only the curated subset of icons
 * Tycho's own chrome uses (see `productIconIds.ts`), to keep the bundle
 * small — see `scripts/generate-icon-subsets.mjs`. A toolbar button icon is a
 * free user choice, though, so the picker can optionally load the complete
 * upstream font(s) behind the active theme.
 *
 * Each set registers under its own `-full` prefix, distinct from the theme's
 * own prefix (e.g. `codicon`), so loading it can never be undone by a later
 * theme switch re-registering the curated subset under the original prefix.
 */

import type { IconifyJSON } from "@iconify/types";
import { hasIconCollection, registerIconCollection } from "../utils/iconAssetResolver";

interface FullIconSetDescriptor {
  /** Registration prefix, and the key toolbar items store via `encodeRawIconId`. */
  prefix: string;
  palette: boolean;
  load: () => Promise<IconifyJSON>;
}

const FULL_ICON_SETS: Record<string, FullIconSetDescriptor> = {
  "codicon-full": {
    prefix: "codicon-full",
    palette: false,
    load: () =>
      import("./generated/codicon-full.json").then(
        (module) => module.default as unknown as IconifyJSON,
      ),
  },
  "fluent-color-full": {
    prefix: "fluent-color-full",
    palette: true,
    load: () =>
      import("./generated/fluent-color-full.json").then(
        (module) => module.default as unknown as IconifyJSON,
      ),
  },
};

/** Product icon theme id -> full sets its "Show all icons" toggle should offer. */
export const FULL_ICON_SETS_BY_THEME: Record<string, readonly string[]> = {
  codicons: ["codicon-full"],
  "fluent-color": ["fluent-color-full", "codicon-full"],
};

const nameCache = new Map<string, string[]>();

/** Icon names in a full set, loading and registering its collection on first use. */
export async function loadFullIconSet(setId: string): Promise<string[]> {
  const cached = nameCache.get(setId);
  if (cached) return cached;

  const descriptor = FULL_ICON_SETS[setId];
  if (!descriptor) return [];

  const data = await descriptor.load();
  if (!hasIconCollection(descriptor.prefix)) {
    registerIconCollection(descriptor.prefix, data, { palette: descriptor.palette });
  }

  const names = Object.keys(data.icons).sort();
  nameCache.set(setId, names);
  return names;
}
