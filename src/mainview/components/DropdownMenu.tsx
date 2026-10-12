import { createSignal, createMemo, For, Show, onMount, onCleanup } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import type { Command } from "../utils/commandRegistryHelpers";
import {
  moveHighlightIndex,
  clampHighlightIndex,
} from "../utils/dropdownMenuHelpers";

interface DropdownMenuProps {
  /** Command category this menu lists (e.g. "File", "Edit", "View"). */
  category: string;
  onClose: () => void;
}

interface ViewMenuGroup {
  id: string;
  label: string;
  commandIds: string[];
}

const VIEW_MENU_GROUPS: ViewMenuGroup[] = [
  {
    id: "layout",
    label: "Layout",
    commandIds: [
      "view.toggleLeftPanel",
      "view.toggleRightPanel",
      "view.toggleBottomPanel",
      "view.toggleSplit",
      "view.toggleMainToolbar",
    ],
  },
  {
    id: "file-view",
    label: "File View",
    commandIds: [
      "view.fileLister.list",
      "view.fileLister.tree",
      "view.fileLister.icon",
      "view.fileLister.grid",
      "view.fileLister.thumbnail",
    ],
  },
  {
    id: "sort",
    label: "Sort",
    commandIds: [
      "view.fileLister.sortByName",
      "view.fileLister.sortByModified",
      "view.fileLister.sortBySize",
      "view.fileLister.sortByType",
      "view.fileLister.sortByCreated",
      "view.fileLister.sortByAccessed",
      "view.fileLister.sortByAttributes",
      "view.fileLister.toggleSortDirection",
    ],
  },
  {
    id: "organization",
    label: "Organization",
    commandIds: [
      "view.fileLister.organizeSections",
      "view.fileLister.organizeFoldersFirst",
      "view.fileLister.organizeMixed",
      "view.fileLister.organizeFilesFirst",
      "view.fileLister.toggleHiddenItems",
    ],
  },
  {
    id: "appearance",
    label: "Appearance",
    commandIds: [
      "view.densityCompact",
      "view.densityComfortable",
      "view.densitySpacious",
      "appearance.nextTheme",
      "appearance.refreshExternalSource",
    ],
  },
  {
    id: "settings",
    label: "Settings",
    commandIds: [
      "view.openSettings",
      "appearance.openSettings",
      "view.openCommandPalette",
    ],
  },
];

function viewMenuLabel(command: Command): string {
  return command.label
    .replace(/^File Lister: /, "")
    .replace(/^Density: /, "");
}

/**
 * Keyboard-navigable dropdown menu populated from `commandRegistry`
 * (MVP2 Phase 2, §1/§12). Generic over category so the same component
 * backs every menu-bar item (File/Edit/Selection/View/Go).
 */
export function DropdownMenu(props: DropdownMenuProps): JSX.Element {
  const [highlight, setHighlight] = createSignal<number | null>(null);
  const [expandedGroupId, setExpandedGroupId] = createSignal<string | null>(null);
  const [submenuHighlight, setSubmenuHighlight] = createSignal<number | null>(null);
  let rootRef: HTMLDivElement | undefined;

  const items = createMemo(() =>
    commandRegistry.listEnabled().filter((c) => c.category === props.category),
  );
  const viewGroups = createMemo(() => {
    const commandsById = new Map(items().map((command) => [command.id, command]));
    return VIEW_MENU_GROUPS.map((group) => ({
      ...group,
      commands: group.commandIds
        .map((commandId) => commandsById.get(commandId))
        .filter((command): command is Command => command !== undefined),
    })).filter((group) => group.commands.length > 0);
  });

  const expandedGroup = () =>
    viewGroups().find((group) => group.id === expandedGroupId()) ?? null;

  const openGroup = (groupId: string) => {
    const group = viewGroups().find((candidate) => candidate.id === groupId);
    setExpandedGroupId(group?.id ?? null);
    setSubmenuHighlight(clampHighlightIndex(group?.commands.length ?? 0, 0));
  };

  const runHighlighted = () => {
    const list = items();
    const index = highlight();
    if (index === null) return;
    const command = list[index];
    if (command) {
      commandRegistry.execute(command.id);
      props.onClose();
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (props.category === "View") {
      const group = expandedGroup();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (group) {
          setSubmenuHighlight(
            moveHighlightIndex(group.commands.length, submenuHighlight(), 1),
          );
        } else {
          setHighlight(moveHighlightIndex(viewGroups().length, highlight(), 1));
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (group) {
          setSubmenuHighlight(
            moveHighlightIndex(group.commands.length, submenuHighlight(), -1),
          );
        } else {
          setHighlight(moveHighlightIndex(viewGroups().length, highlight(), -1));
        }
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        if (group) {
          const command = group.commands[submenuHighlight() ?? 0];
          if (command) {
            commandRegistry.execute(command.id);
            props.onClose();
          }
        } else {
          const target = viewGroups()[highlight() ?? 0];
          if (target) openGroup(target.id);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setExpandedGroupId(null);
        setSubmenuHighlight(null);
      } else if (e.key === "Escape") {
        e.preventDefault();
        props.onClose();
      }
      return;
    }
    const list = items();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight(moveHighlightIndex(list.length, highlight(), 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight(moveHighlightIndex(list.length, highlight(), -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      runHighlighted();
    } else if (e.key === "Escape") {
      e.preventDefault();
      props.onClose();
    }
  };

  onMount(() => {
    setHighlight(
      clampHighlightIndex(
        props.category === "View" ? viewGroups().length : items().length,
        0,
      ),
    );
    rootRef?.focus({ preventScroll: true });
    window.addEventListener("keydown", handleKeyDown, true);
  });
  onCleanup(() => {
    window.removeEventListener("keydown", handleKeyDown, true);
  });

  return (
    <div
      class="dropdown-menu"
      classList={{ "dropdown-menu--view": props.category === "View" }}
      ref={rootRef}
      tabIndex={-1}
      role="menu"
      aria-label={`${props.category} menu`}
      // Dropdown lives inside the menu-item button's own click target, so
      // stop propagation to avoid the window-level "click closes menu"
      // listener (owned by Header.tsx) immediately re-closing it.
      onClick={(e) => e.stopPropagation()}
    >
      <Show
        when={props.category === "View"}
        fallback={
          <For
            each={items()}
            fallback={<div class="dropdown-menu-empty">No commands available</div>}
          >
            {(command, index) => (
              <button
                type="button"
                class={`dropdown-menu-item ${highlight() === index() ? "is-highlighted" : ""}`}
                role="menuitem"
                onMouseEnter={() => setHighlight(index())}
                onClick={() => {
                  commandRegistry.execute(command.id);
                  props.onClose();
                }}
              >
                <span class="dropdown-menu-item-label">{command.label}</span>
                {command.keybinding && (
                  <span class="dropdown-menu-item-key">{command.keybinding}</span>
                )}
              </button>
            )}
          </For>
        }
      >
        <For
          each={viewGroups()}
          fallback={<div class="dropdown-menu-empty">No commands available</div>}
        >
          {(group, index) => (
            <div class="dropdown-menu-group">
              <button
                type="button"
                class={`dropdown-menu-item dropdown-menu-item--submenu ${highlight() === index() ? "is-highlighted" : ""}`}
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={expandedGroupId() === group.id}
                onMouseEnter={() => {
                  setHighlight(index());
                  openGroup(group.id);
                }}
                onClick={() => openGroup(group.id)}
              >
                <span class="dropdown-menu-item-label">{group.label}</span>
                <span aria-hidden="true">›</span>
              </button>
              <Show when={expandedGroupId() === group.id}>
                <div class="dropdown-menu-submenu" role="menu" aria-label={`${group.label} View menu`}>
                  <For each={group.commands}>
                    {(command, commandIndex) => (
                      <>
                        <Show
                          when={
                            (group.id === "sort" && command.id === "view.fileLister.toggleSortDirection") ||
                            (group.id === "organization" && command.id === "view.fileLister.toggleHiddenItems")
                          }
                        >
                          <div class="dropdown-menu-separator" role="separator" />
                        </Show>
                        <button
                          type="button"
                          class={`dropdown-menu-item ${submenuHighlight() === commandIndex() ? "is-highlighted" : ""}`}
                          role="menuitem"
                          onMouseEnter={() => setSubmenuHighlight(commandIndex())}
                          onClick={() => {
                            commandRegistry.execute(command.id);
                            props.onClose();
                          }}
                        >
                          <span class="dropdown-menu-item-label">{viewMenuLabel(command)}</span>
                          <Show when={command.keybinding}>
                            <span class="dropdown-menu-item-key">{command.keybinding}</span>
                          </Show>
                        </button>
                      </>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          )}
        </For>
      </Show>
    </div>
  );
}
