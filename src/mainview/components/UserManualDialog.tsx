import { Show, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { HelpViewer } from "../help/HelpViewer";
import { userManualDialogState } from "../state/userManualDialogState";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { ProductIcon } from "./ProductIcon";

export function UserManualDialog(): JSX.Element {
  let dialogRef: HTMLDivElement | undefined;

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && userManualDialogState.isOpen()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      userManualDialogState.close();
    }
  };

  onMount(() => {
    window.addEventListener("keydown", handleKeyDown, true);
    onCleanup(() => window.removeEventListener("keydown", handleKeyDown, true));
  });

  return (
    <Show when={userManualDialogState.isOpen()}>
      <div
        class="settings-dialog-overlay"
        onClick={(event) => {
          if (event.currentTarget === event.target) {
            userManualDialogState.close();
          }
        }}
      >
        <div
          ref={(element) => {
            dialogRef = element;
          }}
          class="settings-dialog user-manual-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-manual-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => trapModalFocus(event, dialogRef)}
        >
          <header class="settings-dialog-header">
            <h2 id="user-manual-title" class="settings-dialog-title">
              User Manual
            </h2>
            <button
              class="settings-dialog-close"
              type="button"
              aria-label="Close user manual"
              onClick={() => userManualDialogState.close()}
            >
              <ProductIcon icon="close" />
            </button>
          </header>
          <HelpViewer
            initialTopicId={userManualDialogState.topicId()}
            focusSearch
          />
        </div>
      </div>
    </Show>
  );
}