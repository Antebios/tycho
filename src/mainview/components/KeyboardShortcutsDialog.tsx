import { createMemo, For, onCleanup, onMount, Show } from "solid-js";
import type { JSX } from "solid-js";
import { commandRegistry } from "../state/commandRegistry";
import { keyboardShortcutsDialogState } from "../state/keyboardShortcutsDialogState";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon } from "./ProductIcon";

export function KeyboardShortcutsDialog(): JSX.Element {
  const shortcuts = createMemo(() =>
    commandRegistry
      .listEnabled()
      .filter((command) => command.keybinding)
      .sort(
        (left, right) =>
          left.category.localeCompare(right.category) ||
          left.label.localeCompare(right.label),
      ),
  );
  let closeButton: HTMLButtonElement | undefined;
  let dialogRef: HTMLDivElement | undefined;

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      keyboardShortcutsDialogState.close();
    }
  };

  onMount(() => {
    window.addEventListener("keydown", handleKeyDown);
    onCleanup(() => window.removeEventListener("keydown", handleKeyDown));
  });

  return (
    <Show when={keyboardShortcutsDialogState.isOpen()}>
      <div
        class="settings-dialog-overlay"
        onClick={(event) => {
          if (event.currentTarget === event.target) {
            keyboardShortcutsDialogState.close();
          }
        }}
      >
        <div
          ref={(element) => {
            dialogRef = element;
          }}
          class="settings-dialog keyboard-shortcuts-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="keyboard-shortcuts-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => trapModalFocus(event, dialogRef)}
        >
          <header class="settings-dialog-header">
            <h2 id="keyboard-shortcuts-title" class="settings-dialog-title">
              Keyboard Shortcuts
            </h2>
            <div class="settings-dialog-header-actions">
              <ContextualHelpButton
                topicId="keyboard-reference"
                label="Open Keyboard Shortcuts help"
              />
              <button
                ref={(element) => {
                  closeButton = element;
                  queueMicrotask(() => closeButton?.focus());
                }}
                class="settings-dialog-close"
                type="button"
                aria-label="Close keyboard shortcuts"
                onClick={() => keyboardShortcutsDialogState.close()}
              >
                <ProductIcon icon="close" />
              </button>
            </div>
          </header>
          <div class="keyboard-shortcuts-content">
            <p class="settings-dialog-hint">
              Available shortcuts reflect the current command set.
            </p>
            <div class="keyboard-shortcuts-list" role="list">
              <For each={shortcuts()}>
                {(command) => (
                  <div class="keyboard-shortcuts-row" role="listitem">
                    <span class="keyboard-shortcuts-command">
                      <span class="keyboard-shortcuts-category">
                        {command.category}
                      </span>
                      {command.label}
                    </span>
                    <kbd>{command.keybinding}</kbd>
                  </div>
                )}
              </For>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
}
