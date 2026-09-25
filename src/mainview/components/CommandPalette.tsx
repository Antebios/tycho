import { createMemo, createSignal, For, onMount, onCleanup } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import { commandPaletteState } from "../state/commandPaletteState";
import { filterAndRankCommands } from "../utils/commandPaletteHelpers";
import {
  moveHighlightIndex,
  clampHighlightIndex,
} from "../utils/dropdownMenuHelpers";
import { ContextualHelpButton } from "./ContextualHelpButton";

/**
 * Ctrl/Cmd+Shift+P fuzzy command search overlay (MVP2 Phase 2, §8).
 * Reads from the shared `commandRegistry` — never has its own copy of
 * command behavior.
 */
export function CommandPalette(): JSX.Element {
  const [highlight, setHighlight] = createSignal<number | null>(0);
  let inputRef: HTMLInputElement | undefined;

  const results = createMemo(() =>
    filterAndRankCommands(commandRegistry.listEnabled(), commandPaletteState.query()),
  );

  const runHighlighted = () => {
    const list = results();
    const index = highlight();
    if (index === null) return;
    const command = list[index];
    if (command) {
      commandRegistry.execute(command.id);
      commandPaletteState.close();
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (!commandPaletteState.isOpen()) return;
    const list = results();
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
      commandPaletteState.close();
    }
  };

  const handleGlobalKeyDown = (e: KeyboardEvent) => {
    const isToggleCombo =
      (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "p";
    if (isToggleCombo) {
      e.preventDefault();
      commandPaletteState.toggle();
    }
  };

  onMount(() => {
    window.addEventListener("keydown", handleGlobalKeyDown);
    onCleanup(() => window.removeEventListener("keydown", handleGlobalKeyDown));
  });

  const onQueryInput = (value: string) => {
    commandPaletteState.setQuery(value);
    setHighlight(clampHighlightIndex(results().length, 0));
  };

  return (
    <>
      {commandPaletteState.isOpen() && (
        <div
          class="command-palette-overlay"
          onClick={() => commandPaletteState.close()}
        >
          <div
            class="command-palette"
            role="dialog"
            aria-modal="true"
            aria-label="Command Palette"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleKeyDown}
          >
            <div class="command-palette-header">
              <input
                ref={(el) => {
                  inputRef = el;
                  queueMicrotask(() => inputRef?.focus());
                }}
                type="text"
                class="command-palette-input"
                placeholder="Type a command…"
                value={commandPaletteState.query()}
                onInput={(e) => onQueryInput(e.currentTarget.value)}
              />
              <ContextualHelpButton
                topicId="commands-and-menus"
                label="Open Command Palette help"
              />
            </div>
            <div class="command-palette-results" role="listbox">
              <For
                each={results()}
                fallback={
                  <div class="command-palette-empty">No matching commands</div>
                }
              >
                {(command, index) => (
                  <button
                    type="button"
                    class={`command-palette-item ${highlight() === index() ? "is-highlighted" : ""}`}
                    role="option"
                    aria-selected={highlight() === index()}
                    onMouseEnter={() => setHighlight(index())}
                    onClick={() => {
                      commandRegistry.execute(command.id);
                      commandPaletteState.close();
                    }}
                  >
                    <span class="command-palette-item-category">
                      {command.category}
                    </span>
                    <span class="command-palette-item-label">
                      {command.label}
                    </span>
                    {command.keybinding && (
                      <span class="command-palette-item-key">
                        {command.keybinding}
                      </span>
                    )}
                  </button>
                )}
              </For>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
