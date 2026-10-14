import { Show, createEffect, createSignal, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { paneCommandHandlers } from "../state/paneCommandHandlers";
import { selectByPatternDialogState } from "../state/selectByPatternDialogState";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon } from "./ProductIcon";

/** Select by Pattern (Alpha UX R12): globs separated by `;` select matching names in the focused pane. */
export function SelectByPatternDialog(): JSX.Element {
  let dialogRef: HTMLDivElement | undefined;
  let patternInput: HTMLInputElement | undefined;
  const [pattern, setPattern] = createSignal("");
  const [addToSelection, setAddToSelection] = createSignal(false);
  const [message, setMessage] = createSignal("");

  createEffect(() => {
    if (!selectByPatternDialogState.isOpen()) return;
    setMessage("");
    queueMicrotask(() => {
      patternInput?.focus();
      patternInput?.select();
    });
  });

  const close = () => selectByPatternDialogState.close();

  const apply = () => {
    const selected = paneCommandHandlers
      .handlers()
      ?.selectByPattern(pattern(), addToSelection());
    if (selected === null || selected === undefined) {
      setMessage("Enter a pattern such as *.txt or *.ts;*.tsx.");
      return;
    }
    if (selected === 0) {
      setMessage("No items match this pattern.");
      return;
    }
    close();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!selectByPatternDialogState.isOpen() || event.key !== "Escape") return;
    event.preventDefault();
    close();
  };

  onMount(() => {
    window.addEventListener("keydown", handleKeyDown);
    onCleanup(() => window.removeEventListener("keydown", handleKeyDown));
  });

  return (
    <Show when={selectByPatternDialogState.isOpen()}>
      <div class="settings-dialog-overlay">
        <div
          ref={dialogRef}
          class="settings-dialog tab-group-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="select-by-pattern-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => trapModalFocus(event, dialogRef)}
        >
          <header class="settings-dialog-header">
            <h2 id="select-by-pattern-title" class="settings-dialog-title">
              Select by Pattern
            </h2>
            <div class="settings-dialog-header-actions">
              <ContextualHelpButton
                topicId="selecting-files"
                label="Open Selecting Files help"
              />
              <button
                class="settings-dialog-close"
                type="button"
                aria-label="Close"
                onClick={close}
              >
                <ProductIcon icon="close" />
              </button>
            </div>
          </header>
          <div class="tab-group-dialog-content">
            <p class="tab-group-dialog-description">
              Selects matching names in the focused pane. Use * and ?, and
              separate patterns with ;.
            </p>
            <label class="settings-dialog-field tab-group-dialog-field">
              <span>Pattern</span>
              <input
                ref={patternInput}
                value={pattern()}
                placeholder="*.txt"
                onInput={(event) => setPattern(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    apply();
                  }
                }}
              />
            </label>
            <label class="settings-dialog-checkbox">
              <input
                type="checkbox"
                checked={addToSelection()}
                onChange={(event) => setAddToSelection(event.currentTarget.checked)}
              />
              Add to the current selection
            </label>
            <Show when={message()}>
              <p class="settings-dialog-error tab-group-dialog-error" role="alert">
                {message()}
              </p>
            </Show>
            <div class="tab-group-dialog-actions">
              <button type="button" class="settings-dialog-secondary-button" onClick={close}>
                Cancel
              </button>
              <button type="button" class="tab-group-dialog-primary-button" onClick={apply}>
                Select
              </button>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
}
