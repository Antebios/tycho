import type { ToolbarSurface } from "../../types/tauri.types";
import { detectKeyPlatform, formatChord, normalizeChord } from "./keybindings/chords";
import { isReservedChord } from "./keybindings/keybindingEditing";
import type {
  MainToolbarButtonItem,
  MainToolbarItem,
  MainToolbarValidationIssue,
} from "./mainToolbarConfigHelpers";
import type { Layout } from "./toolbarLayout";

const platform = detectKeyPlatform();

/** Persist only canonical single chords that don't steal typing or list navigation. */
export function isToolbarShortcut(value: string): boolean {
  return (
    value.length <= 64 &&
    normalizeChord(value, platform) === value &&
    (/(^|\+)(Ctrl|Alt|Meta)\+/.test(value) || /^(Shift\+)?F\d+$/.test(value))
  );
}

type Target = { surface: ToolbarSurface; item: MainToolbarButtonItem };
type Issue = MainToolbarValidationIssue & { surface: ToolbarSurface };

// Settings normalization imports this module. Obtain live profile bindings from
// the service, not by importing the stores while they are being initialized.
let shortcutOwner: (chord: string) => string | undefined = () => undefined;
export function setToolbarShortcutOwnerProvider(provider: typeof shortcutOwner) {
  shortcutOwner = provider;
}

function collect(layout: Layout, enabledOnly: boolean) {
  const targets = new Map<string, Target>();
  const issues: Issue[] = [];
  const seen = new Map<string, Target>();
  function visit(surface: ToolbarSurface, items: MainToolbarItem[]) {
    for (const item of items) {
      if (item.kind === "separator" || (enabledOnly && !item.enabled)) continue;
      if (item.kind === "menu") {
        visit(surface, item.children);
        continue;
      }
      const chord = item.shortcut;
      if (!chord || !isToolbarShortcut(chord)) continue;
      const previous = seen.get(chord);
      const owner = shortcutOwner(chord);
      const label = formatChord(chord, platform);
      const message =
        isReservedChord(chord, platform) || chord === "Shift+F10"
          ? `${label} is reserved.`
          : owner
            ? `${label} is already assigned to ${owner}.`
            : previous
              ? `${label} is already assigned to “${previous.item.label}”.`
              : undefined;
      if (message) {
        issues.push({ surface, itemId: item.id, field: "shortcut", message });
        // Never choose an arbitrary winner for duplicate shortcuts in a loaded profile.
        targets.delete(chord);
      } else {
        const target = { surface, item };
        seen.set(chord, target);
        targets.set(chord, target);
      }
    }
  }
  // A hidden toolbar still owns its buttons, including overflow and nested menus.
  for (const surface of Object.keys(layout) as ToolbarSurface[]) visit(surface, layout[surface].items);
  return { targets, issues };
}

export function toolbarShortcutIssues(layout: Layout): Issue[] {
  return collect(layout, false).issues;
}

export function toolbarShortcutTargets(layout: Layout): Map<string, Target> {
  return collect(layout, true).targets;
}
