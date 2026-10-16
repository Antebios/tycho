import { For, Show, createSignal, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import { settingsDialogState } from "../state/settingsDialogState";
import { moveEnabledHighlightIndex } from "../utils/dropdownMenuHelpers";

interface ManageMenuItem {
  id: string;
  label: string;
  /** Registered command to run; its keybinding and `when` drive the row. */
  commandId?: string;
  run?: () => void;
  separatorBefore?: boolean;
}

const MANAGE_MENU_ITEMS: ManageMenuItem[] = [
  {
    id: "commandPalette",
    label: "Command Palette…",
    commandId: "view.openCommandPalette",
  },
  { id: "settings", label: "Settings", commandId: "view.openSettings" },
  {
    id: "keyboardShortcuts",
    label: "Keyboard Shortcuts",
    commandId: "help.keyboardShortcuts",
    separatorBefore: true,
  },
  {
    id: "extensions",
    label: "Extensions",
    run: () => settingsDialogState.open("extensions"),
  },
  {
    id: "themes",
    label: "Themes…",
    run: () => settingsDialogState.open("appearance"),
  },
  {
    id: "layout",
    label: "Layout…",
    commandId: "view.openLayoutPopover",
  },
  {
    id: "profiles",
    label: "Manage Profiles…",
    commandId: "profile.manage",
    separatorBefore: true,
  },
];

interface ManageMenuProps {
  anchor: HTMLElement;
  /** Opened from the keyboard: focus the first item instead of the menu. */
  focusFirstItem: boolean;
  onClose: (options: { restoreFocus: boolean }) => void;
}

/** VS Code-style Manage menu opened from the Activity Bar gear (R21). */
export function ManageMenu(props: ManageMenuProps): JSX.Element {
  const [highlight, setHighlight] = createSignal<number | null>(null);
  const itemRefs: HTMLButtonElement[] = [];
  let menuRef: HTMLDivElement | undefined;

  const anchorRect = props.anchor.getBoundingClientRect();
  const position = {
    left: `${anchorRect.right + 4}px`,
    bottom: `${Math.max(4, window.innerHeight - anchorRect.bottom)}px`,
  };

  const isEnabled = (item: ManageMenuItem): boolean => {
    if (!item.commandId) return true;
    const command = commandRegistry.get(item.commandId);
    return command !== undefined && (command.when ? command.when() : true);
  };

  const keybinding = (item: ManageMenuItem): string | undefined =>
    item.commandId ? commandRegistry.get(item.commandId)?.keybinding : undefined;

  const enabledFlags = () => MANAGE_MENU_ITEMS.map(isEnabled);

  const moveHighlight = (direction: 1 | -1 | 0 | "end") => {
    const next = moveEnabledHighlightIndex(enabledFlags(), highlight(), direction);
    setHighlight(next);
    if (next !== null) itemRefs[next]?.focus();
  };

  const runItem = (item: ManageMenuItem) => {
    if (!isEnabled(item)) return;
    props.onClose({ restoreFocus: false });
    if (item.commandId) {
      commandRegistry.execute(item.commandId);
    } else {
      item.run?.();
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    switch (event.key) {
      case "ArrowDown":
        moveHighlight(1);
        break;
      case "ArrowUp":
        moveHighlight(-1);
        break;
      case "Home":
        moveHighlight(0);
        break;
      case "End":
        moveHighlight("end");
        break;
      case "Enter":
      case " ": {
        const index = highlight();
        if (index !== null) runItem(MANAGE_MENU_ITEMS[index]);
        break;
      }
      case "Escape":
      case "Tab":
        props.onClose({ restoreFocus: true });
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  onMount(() => {
    window.addEventListener("keydown", handleKeyDown, true);
    if (props.focusFirstItem) {
      moveHighlight(0);
    } else {
      menuRef?.focus({ preventScroll: true });
    }
  });
  onCleanup(() => window.removeEventListener("keydown", handleKeyDown, true));

  return (
    <>
      <div
        class="context-menu-overlay"
        onClick={() => props.onClose({ restoreFocus: false })}
        onContextMenu={(event) => {
          event.preventDefault();
          props.onClose({ restoreFocus: false });
        }}
      />
      <div
        ref={menuRef}
        class="dropdown-menu manage-menu"
        role="menu"
        aria-label="Manage"
        tabIndex={-1}
        style={position}
      >
        <For each={MANAGE_MENU_ITEMS}>
          {(item, index) => (
            <>
              <Show when={item.separatorBefore}>
                <div class="dropdown-menu-separator" role="separator" />
              </Show>
              <button
                ref={(el) => {
                  itemRefs[index()] = el;
                }}
                type="button"
                class="dropdown-menu-item"
                classList={{ "is-highlighted": highlight() === index() }}
                role="menuitem"
                tabIndex={-1}
                aria-disabled={!isEnabled(item)}
                onMouseEnter={() => {
                  if (isEnabled(item)) setHighlight(index());
                }}
                onClick={() => runItem(item)}
              >
                <span class="dropdown-menu-item-label">{item.label}</span>
                <Show when={keybinding(item)}>
                  {(key) => <span class="dropdown-menu-item-key">{key()}</span>}
                </Show>
              </button>
            </>
          )}
        </For>
      </div>
    </>
  );
}
