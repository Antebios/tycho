import { Show, createEffect, createSignal, on, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { paneCommandHandlers } from "../state/paneCommandHandlers";
import { transferDialogState } from "../state/transferDialogState";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon } from "./ProductIcon";

/** Copy To / Move To (Alpha UX R9): destination defaults to the other pane's folder. */
export function TransferToDialog(): JSX.Element {
  let dialogRef: HTMLDivElement | undefined;
  let destinationInput: HTMLInputElement | undefined;
  const [destination, setDestination] = createSignal("");
  const [message, setMessage] = createSignal("");

  const request = transferDialogState.request;
  const verb = () => (request()?.kind === "copy" ? "Copy" : "Move");
  const itemLabel = () => {
    const count = request()?.sourcePaths.length ?? 0;
    if (count !== 1) return `${count} items`;
    const path = request()?.sourcePaths[0] ?? "";
    return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
  };

  createEffect(
    on(request, (current) => {
      if (!current) return;
      setDestination(current.destination);
      setMessage("");
      queueMicrotask(() => {
        destinationInput?.focus();
        destinationInput?.select();
      });
    }),
  );

  const close = () => transferDialogState.close();

  const apply = () => {
    const current = request();
    const target = destination().trim();
    if (!current) return;
    if (!target) {
      setMessage("Enter a destination folder.");
      return;
    }
    close();
    void paneCommandHandlers.handlers()?.transferTo(current.kind, current.sourcePaths, target);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!request() || event.key !== "Escape") return;
    event.preventDefault();
    close();
  };

  onMount(() => {
    window.addEventListener("keydown", handleKeyDown);
    onCleanup(() => window.removeEventListener("keydown", handleKeyDown));
  });

  return (
    <Show when={request()}>
      <div class="settings-dialog-overlay">
        <div
          ref={dialogRef}
          class="settings-dialog tab-group-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="transfer-to-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => trapModalFocus(event, dialogRef)}
        >
          <header class="settings-dialog-header">
            <h2 id="transfer-to-title" class="settings-dialog-title">
              {verb()} To
            </h2>
            <div class="settings-dialog-header-actions">
              <ContextualHelpButton
                topicId="working-with-files"
                label="Open Working with Files help"
              />
              <button class="settings-dialog-close" type="button" aria-label="Close" onClick={close}>
                <ProductIcon icon="close" />
              </button>
            </div>
          </header>
          <div class="tab-group-dialog-content">
            <p class="tab-group-dialog-description">
              {verb()} {itemLabel()} to this folder.
            </p>
            <label class="settings-dialog-field tab-group-dialog-field">
              <span>Destination folder</span>
              <input
                ref={destinationInput}
                value={destination()}
                spellcheck={false}
                onInput={(event) => setDestination(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    apply();
                  }
                }}
              />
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
                {verb()}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
}
