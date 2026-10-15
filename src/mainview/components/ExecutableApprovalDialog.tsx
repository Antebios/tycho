import { Show, createEffect, createSignal, on, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { executableApprovalDialogState } from "../state/executableApprovalDialogState";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { ProductIcon } from "./ProductIcon";

/** Shows the exact program before its first launch; approval is local to this profile. */
export function ExecutableApprovalDialog(): JSX.Element {
  let dialogRef: HTMLDivElement | undefined;
  let cancelButton: HTMLButtonElement | undefined;
  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal("");
  const request = executableApprovalDialogState.request;

  createEffect(
    on(request, (current) => {
      if (!current) return;
      setBusy(false);
      setMessage("");
      queueMicrotask(() => cancelButton?.focus());
    }),
  );

  const close = () => executableApprovalDialogState.close();

  const approve = async () => {
    const current = request();
    if (!current || busy()) return;
    setBusy(true);
    try {
      await current.onApprove();
      close();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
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
      {(current) => (
        <div class="settings-dialog-overlay">
          <div
            ref={dialogRef}
            class="settings-dialog tab-group-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="executable-approval-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => trapModalFocus(event, dialogRef)}
          >
            <header class="settings-dialog-header">
              <h2 id="executable-approval-title" class="settings-dialog-title">
                {current().title}
              </h2>
              <div class="settings-dialog-header-actions">
                <button class="settings-dialog-close" type="button" aria-label="Close" onClick={close}>
                  <ProductIcon icon="close" />
                </button>
              </div>
            </header>
            <div class="tab-group-dialog-content">
              <p class="tab-group-dialog-description">
                Tycho will start this program with the focused folder. Approval
                is stored only on this device for the active profile, and is
                asked again if the program changes.
              </p>
              <code class="executable-approval-path">{current().executablePath}</code>
              <Show when={message()}>
                <p class="settings-dialog-error tab-group-dialog-error" role="alert">
                  {message()}
                </p>
              </Show>
              <div class="tab-group-dialog-actions">
                <button
                  ref={cancelButton}
                  type="button"
                  class="settings-dialog-secondary-button"
                  onClick={close}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  class="tab-group-dialog-primary-button"
                  disabled={busy()}
                  onClick={() => void approve()}
                >
                  Allow and Open
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Show>
  );
}
