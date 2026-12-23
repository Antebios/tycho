import { createSignal, createMemo, For, Show, onMount, onCleanup } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import { paneNavigationHandlers } from "../state/paneNavigationHandlers";
import { workspaceStore } from "../state/workspaceStore";
import type { Command } from "../utils/commandRegistryHelpers";
import { moveEnabledHighlightIndex } from "../utils/dropdownMenuHelpers";
import { formatHotkeyLabel } from "../utils/explorerFavoritesHelpers";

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
      "view.swapPanes",
      "view.mirrorPane",
      "view.focusOtherPane",
      "view.toggleMainToolbar",
      "view.openLayoutPopover",
    ],
  },
  {
    id: "workspace",
    label: "Workspace",
    commandIds: [
      "view.controlLayout.clean",
      "view.controlLayout.balanced",
      "view.controlLayout.sectionFocus",
      "view.controlLayout.inspector",
      "view.controlVisibility.minimal",
      "view.controlVisibility.standard",
      "view.controlVisibility.expanded",
      "view.newTabs.sections",
      "view.newTabs.foldersFirst",
      "view.newTabs.mixed",
      "view.newTabs.filesFirst",
      "view.densityCompact",
      "view.densityComfortable",
      "view.densitySpacious",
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
      "view.calculateFolderSizes",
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
interface MenuLeaf {
  kind: "item";
  id: string;
  label: string;
  title?: string;
  keybinding?: string;
  enabled: boolean;
  separatorBefore?: boolean;
  run: () => void;
}

interface MenuSubmenu {
  kind: "submenu";
  id: string;
  label: string;
  ariaLabel: string;
  items: MenuLeaf[];
  separatorBefore?: boolean;
}

type MenuEntry = MenuLeaf | MenuSubmenu;

const GO_MENU_SUBMENU_LIMIT = 15;

function commandLeaf(command: Command, label = command.label): MenuLeaf {
  return {
    kind: "item",
    id: command.id,
    label,
    keybinding: command.keybinding,
    enabled: command.when ? command.when() : true,
    run: () => commandRegistry.execute(command.id),
  };
}

function navigateLeaf(id: string, label: string, path: string, keybinding?: string): MenuLeaf {
  return {
    kind: "item",
    id,
    label,
    title: path,
    keybinding,
    enabled: true,
    run: () => paneNavigationHandlers.focused()?.navigate(path),
  };
}

function folderName(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, "");
  const cut = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
  return (cut >= 0 ? trimmed.slice(cut + 1) : trimmed) || path;
}

function isEntryEnabled(entry: MenuEntry): boolean {
  return entry.kind === "item" ? entry.enabled : entry.items.some((item) => item.enabled);
}

/**
 * Keyboard-navigable dropdown menu populated from `commandRegistry`
 * (MVP2 Phase 2, §1/§12). Generic over category so the same component
 * backs every menu-bar item. Unavailable commands stay visible, greyed out,
 * and skipped by the arrow keys (MVP2 §1, Alpha UX R4).
 */
export function DropdownMenu(props: DropdownMenuProps): JSX.Element {
  const [highlight, setHighlight] = createSignal<number | null>(null);
  const [openSubmenuId, setOpenSubmenuId] = createSignal<string | null>(null);
  const [submenuHighlight, setSubmenuHighlight] = createSignal<number | null>(null);
  let rootRef: HTMLDivElement | undefined;

  const commands = createMemo(() =>
    commandRegistry.commands().filter((c) => c.category === props.category),
  );

  const entries = createMemo((): MenuEntry[] => {
    if (props.category === "View") {
      const commandsById = new Map(commands().map((command) => [command.id, command]));
      const groups = VIEW_MENU_GROUPS.map((group): MenuSubmenu => ({
        kind: "submenu",
        id: group.id,
        label: group.label,
        ariaLabel: `${group.label} View menu`,
        items: group.commandIds
          .map((commandId) => commandsById.get(commandId))
          .filter((command): command is Command => command !== undefined)
          .map((command) => ({
            ...commandLeaf(command, viewMenuLabel(command)),
            separatorBefore:
              command.id === "view.fileLister.toggleSortDirection" ||
              command.id === "view.fileLister.toggleHiddenItems",
          })),
      })).filter((group) => group.items.length > 0);
      const library = commandsById.get("view.toggleLibraryPanel");
      return library ? [...groups, commandLeaf(library)] : groups;
    }

    const leaves: MenuEntry[] = commands().map((command) => commandLeaf(command));
    if (props.category !== "Go") return leaves;

    const recent = workspaceStore.state.recentLocations
      .slice(0, GO_MENU_SUBMENU_LIMIT)
      .map((path) => navigateLeaf(`recent:${path}`, folderName(path), path));
    const favorites = workspaceStore.state.favorites
      .slice(0, GO_MENU_SUBMENU_LIMIT)
      .map((favorite) =>
        navigateLeaf(
          `favorite:${favorite.path}`,
          favorite.label,
          favorite.path,
          favorite.hotkey ? formatHotkeyLabel(favorite.hotkey) : undefined,
        ),
      );
    const focusOtherPane = commandRegistry.get("view.focusOtherPane");
    return [
      ...leaves,
      {
        kind: "submenu",
        id: "recent",
        label: "Recent",
        ariaLabel: "Recent Go menu",
        items: recent,
        separatorBefore: true,
      },
      {
        kind: "submenu",
        id: "favorites",
        label: "Favorites",
        ariaLabel: "Favorites Go menu",
        items: favorites,
      },
      // Also in View → Layout; the Go menu ends with it (Alpha UX render 03).
      ...(focusOtherPane ? [{ ...commandLeaf(focusOtherPane), separatorBefore: true }] : []),
    ];
  });

  const openSubmenu = () => {
    const entry = entries().find((candidate) => candidate.id === openSubmenuId());
    return entry?.kind === "submenu" ? entry : null;
  };

  const showSubmenu = (entry: MenuSubmenu, highlightFirst: boolean) => {
    if (!isEntryEnabled(entry)) return;
    setOpenSubmenuId(entry.id);
    setSubmenuHighlight(
      highlightFirst
        ? moveEnabledHighlightIndex(entry.items.map((item) => item.enabled), null, 0)
        : null,
    );
  };

  const closeSubmenu = () => {
    setOpenSubmenuId(null);
    setSubmenuHighlight(null);
  };

  const runLeaf = (leaf: MenuLeaf) => {
    if (!leaf.enabled) return;
    leaf.run();
    props.onClose();
  };

  const activateTop = (index: number | null) => {
    const entry = index === null ? undefined : entries()[index];
    if (!entry) return;
    if (entry.kind === "submenu") showSubmenu(entry, true);
    else runLeaf(entry);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const submenu = openSubmenu();
    const subFlags = () => submenu?.items.map((item) => item.enabled) ?? [];
    const topFlags = () => entries().map(isEntryEnabled);
    const move = (direction: 1 | -1 | 0 | "end") => {
      if (submenu) {
        setSubmenuHighlight(
          moveEnabledHighlightIndex(subFlags(), submenuHighlight(), direction),
        );
      } else {
        setHighlight(moveEnabledHighlightIndex(topFlags(), highlight(), direction));
      }
    };

    switch (e.key) {
      case "ArrowDown":
        move(1);
        break;
      case "ArrowUp":
        move(-1);
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move("end");
        break;
      case "ArrowRight": {
        if (submenu) break;
        const entry = entries()[highlight() ?? -1];
        if (entry?.kind === "submenu") showSubmenu(entry, true);
        break;
      }
      case "ArrowLeft":
        closeSubmenu();
        break;
      case "Enter": {
        if (submenu) {
          const leaf = submenu.items[submenuHighlight() ?? -1];
          if (leaf) runLeaf(leaf);
        } else {
          activateTop(highlight());
        }
        break;
      }
      case "Escape":
        props.onClose();
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  onMount(() => {
    setHighlight(moveEnabledHighlightIndex(entries().map(isEntryEnabled), null, 0));
    rootRef?.focus({ preventScroll: true });
    window.addEventListener("keydown", handleKeyDown, true);
  });
  onCleanup(() => {
    window.removeEventListener("keydown", handleKeyDown, true);
  });

  const renderLeaf = (
    leaf: MenuLeaf,
    isHighlighted: () => boolean,
    onHover: () => void,
  ): JSX.Element => (
    <>
      <Show when={leaf.separatorBefore}>
        <div class="dropdown-menu-separator" role="separator" />
      </Show>
      <button
        type="button"
        class="dropdown-menu-item"
        classList={{ "is-highlighted": isHighlighted() }}
        role="menuitem"
        title={leaf.title}
        aria-disabled={!leaf.enabled}
        onMouseEnter={() => {
          if (leaf.enabled) onHover();
        }}
        onClick={() => runLeaf(leaf)}
      >
        <span class="dropdown-menu-item-label">{leaf.label}</span>
        <Show when={leaf.keybinding}>
          <span class="dropdown-menu-item-key">{leaf.keybinding}</span>
        </Show>
      </button>
    </>
  );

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
      <For
        each={entries()}
        fallback={<div class="dropdown-menu-empty">No commands available</div>}
      >
        {(entry, index) =>
          entry.kind === "item" ? (
            renderLeaf(
              entry,
              () => highlight() === index(),
              () => {
                setHighlight(index());
                closeSubmenu();
              },
            )
          ) : (
            <>
              <Show when={entry.separatorBefore}>
                <div class="dropdown-menu-separator" role="separator" />
              </Show>
              <div class="dropdown-menu-group">
                <button
                  type="button"
                  class="dropdown-menu-item dropdown-menu-item--submenu"
                  classList={{ "is-highlighted": highlight() === index() }}
                  role="menuitem"
                  aria-haspopup="menu"
                  aria-expanded={openSubmenuId() === entry.id}
                  aria-disabled={!isEntryEnabled(entry)}
                  onMouseEnter={() => {
                    if (!isEntryEnabled(entry)) return;
                    setHighlight(index());
                    showSubmenu(entry, false);
                  }}
                  onClick={() => showSubmenu(entry, false)}
                >
                  <span class="dropdown-menu-item-label">{entry.label}</span>
                  <span aria-hidden="true">›</span>
                </button>
                <Show when={openSubmenuId() === entry.id}>
                  <div class="dropdown-menu-submenu" role="menu" aria-label={entry.ariaLabel}>
                    <For each={entry.items}>
                      {(item, itemIndex) =>
                        renderLeaf(
                          item,
                          () => submenuHighlight() === itemIndex(),
                          () => setSubmenuHighlight(itemIndex()),
                        )
                      }
                    </For>
                  </div>
                </Show>
              </div>
            </>
          )
        }
      </For>
    </div>
  );
}
