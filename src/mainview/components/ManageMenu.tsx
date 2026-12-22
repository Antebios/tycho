import { For, Show, createSignal, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import { settingsDialogState } from "../state/settingsDialogState";
import { manageAttention } from "../state/manageAttention";
import { moveEnabledHighlightIndex } from "../utils/dropdownMenuHelpers";

interface ManageMenuItem {
  id: string;
  label: string;
  /** Registered command to run; its keybinding and `when` drive the row. */
  commandId?: string;
  run?: () => void;
  separatorBefore?: boolean;
  /** Opens a submenu instead of running anything. */
  children?: ManageMenuItem[];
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
    label: "Themes",
    children: [
      { id: "colorTheme", label: "Color Theme…", commandId: "appearance.pickColorTheme" },
      { id: "fileIconTheme", label: "File Icon Theme…", commandId: "appearance.pickFileIconTheme" },
      {
        id: "productIconTheme",
        label: "Product Icon Theme…",
        commandId: "appearance.pickProductIconTheme",
      },
    ],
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
  const [submenuHighlight, setSubmenuHighlight] = createSignal<number | null>(null);
  const [submenuOpen, setSubmenuOpen] = createSignal(false);
  const itemRefs: HTMLButtonElement[] = [];
  const submenuRefs: HTMLButtonElement[] = [];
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

  const attentionFor = (item: ManageMenuItem): string | undefined =>
    item.id === "extensions" || item.id === "themes" ? manageAttention()[item.id] : undefined;

  const enabledFlags = () => MANAGE_MENU_ITEMS.map(isEnabled);
  const submenuItems = () => MANAGE_MENU_ITEMS.find((item) => item.children)?.children ?? [];
  const submenuIndex = MANAGE_MENU_ITEMS.findIndex((item) => item.children);

  const moveHighlight = (direction: 1 | -1 | 0 | "end") => {
    const next = moveEnabledHighlightIndex(enabledFlags(), highlight(), direction);
    setHighlight(next);
    setSubmenuOpen(false);
    if (next !== null) itemRefs[next]?.focus();
  };

  const moveSubmenuHighlight = (direction: 1 | -1 | 0 | "end") => {
    const next = moveEnabledHighlightIndex(
      submenuItems().map(isEnabled),
      submenuHighlight(),
      direction,
    );
    setSubmenuHighlight(next);
    if (next !== null) submenuRefs[next]?.focus();
  };

  const openSubmenu = (focusFirst: boolean) => {
    setHighlight(submenuIndex);
    setSubmenuOpen(true);
    setSubmenuHighlight(null);
    if (focusFirst) queueMicrotask(() => moveSubmenuHighlight(0));
  };

  const closeSubmenu = () => {
    setSubmenuOpen(false);
    setSubmenuHighlight(null);
    itemRefs[submenuIndex]?.focus();
  };

  const runItem = (item: ManageMenuItem, fromKeyboard = false) => {
    if (!isEnabled(item)) return;
    if (item.children) {
      openSubmenu(fromKeyboard);
      return;
    }
    props.onClose({ restoreFocus: false });
    if (item.commandId) {
      commandRegistry.execute(item.commandId);
    } else {
      item.run?.();
    }
  };

  const handleSubmenuKeyDown = (event: KeyboardEvent): boolean => {
    switch (event.key) {
      case "ArrowDown":
        moveSubmenuHighlight(1);
        return true;
      case "ArrowUp":
        moveSubmenuHighlight(-1);
        return true;
      case "Home":
        moveSubmenuHighlight(0);
        return true;
      case "End":
        moveSubmenuHighlight("end");
        return true;
      case "Enter":
      case " ": {
        const index = submenuHighlight();
        if (index !== null) runItem(submenuItems()[index]);
        return true;
      }
      case "ArrowLeft":
      case "Escape":
        closeSubmenu();
        return true;
      default:
        return false;
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (submenuOpen() && event.key !== "Tab") {
      if (handleSubmenuKeyDown(event)) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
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
      case "ArrowRight":
        if (highlight() !== submenuIndex) return;
        openSubmenu(true);
        break;
      case "Enter":
      case " ": {
        const index = highlight();
        if (index !== null) runItem(MANAGE_MENU_ITEMS[index], true);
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
              <Show
                when={!item.children}
                fallback={
                  <div class="dropdown-menu-group">
                    <button
                      ref={(el) => {
                        itemRefs[index()] = el;
                      }}
                      type="button"
                      class="dropdown-menu-item dropdown-menu-item--submenu"
                      classList={{ "is-highlighted": highlight() === index() }}
                      role="menuitem"
                      tabIndex={-1}
                      aria-haspopup="menu"
                      aria-expanded={submenuOpen()}
                      onMouseEnter={() => openSubmenu(false)}
                      onClick={() => openSubmenu(false)}
                    >
                      <span class="dropdown-menu-item-label">
                        {item.label}
                        <Show when={attentionFor(item)}>
                          {(note) => (
                            <span class="manage-menu-item-note">
                              <span class="manage-menu-item-dot" aria-hidden="true" />
                              {note()}
                            </span>
                          )}
                        </Show>
                      </span>
                      <span aria-hidden="true">›</span>
                    </button>
                    <Show when={submenuOpen()}>
                      <div class="dropdown-menu-submenu" role="menu" aria-label={item.label}>
                        <For each={item.children}>
                          {(child, childIndex) => (
                            <button
                              ref={(el) => {
                                submenuRefs[childIndex()] = el;
                              }}
                              type="button"
                              class="dropdown-menu-item"
                              classList={{ "is-highlighted": submenuHighlight() === childIndex() }}
                              role="menuitem"
                              tabIndex={-1}
                              aria-disabled={!isEnabled(child)}
                              onMouseEnter={() => setSubmenuHighlight(childIndex())}
                              onClick={() => runItem(child)}
                            >
                              <span class="dropdown-menu-item-label">{child.label}</span>
                            </button>
                          )}
                        </For>
                      </div>
                    </Show>
                  </div>
                }
              >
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
                    if (!isEnabled(item)) return;
                    setHighlight(index());
                    setSubmenuOpen(false);
                  }}
                  onClick={() => runItem(item)}
                >
                  <span class="dropdown-menu-item-label">
                    {item.label}
                    <Show when={attentionFor(item)}>
                      {(note) => (
                        <span class="manage-menu-item-note">
                          <span class="manage-menu-item-dot" aria-hidden="true" />
                          {note()}
                        </span>
                      )}
                    </Show>
                  </span>
                  <Show when={keybinding(item)}>
                    {(key) => <span class="dropdown-menu-item-key">{key()}</span>}
                  </Show>
                </button>
              </Show>
            </>
          )}
        </For>
      </div>
    </>
  );
}
