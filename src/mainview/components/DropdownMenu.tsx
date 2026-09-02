import { createSignal, createMemo, For, onMount, onCleanup } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import {
  moveHighlightIndex,
  clampHighlightIndex,
} from "../utils/dropdownMenuHelpers";

interface DropdownMenuProps {
  /** Command category this menu lists (e.g. "File", "Edit", "View"). */
  category: string;
  onClose: () => void;
}

/**
 * Keyboard-navigable dropdown menu populated from `commandRegistry`
 * (MVP2 Phase 2, §1/§12). Generic over category so the same component
 * backs every menu-bar item (File/Edit/Selection/View/Go).
 */
export function DropdownMenu(props: DropdownMenuProps): JSX.Element {
  const [highlight, setHighlight] = createSignal<number | null>(null);
  let rootRef: HTMLDivElement | undefined;

  const items = createMemo(() =>
    commandRegistry.listEnabled().filter((c) => c.category === props.category),
  );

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
    setHighlight(clampHighlightIndex(items().length, 0));
    rootRef?.focus({ preventScroll: true });
    window.addEventListener("keydown", handleKeyDown, true);
  });
  onCleanup(() => {
    window.removeEventListener("keydown", handleKeyDown, true);
  });

  return (
    <div
      class="dropdown-menu"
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
    </div>
  );
}
