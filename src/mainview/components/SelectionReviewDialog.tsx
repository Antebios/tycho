import { Show, createEffect, on, onCleanup, type JSX } from "solid-js";
import { selectionReview } from "../state/selectionReview";
import { workspaceStore } from "../state/workspaceStore";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon } from "./ProductIcon";
import { BoundedPreview } from "./views/PreviewView";
import "./SelectionReviewDialog.css";

export function SelectionReviewDialog(): JSX.Element {
  let closeButton: HTMLButtonElement | undefined;
  createEffect(on(workspaceStore.getActiveProfileName, selectionReview.reset, { defer: true }));
  createEffect(selectionReview.dismissIfStale);
  createEffect(on(() => Boolean(selectionReview.review()), (open) => {
    if (open) queueMicrotask(() => closeButton?.focus({ preventScroll: true }));
  }));
  onCleanup(selectionReview.close);

  const handleKeyDown: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = (event) => {
    if (trapModalFocus(event, event.currentTarget)) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case "ArrowLeft":
        selectionReview.step(-1);
        break;
      case "ArrowRight":
        selectionReview.step(1);
        break;
      case "Escape":
        selectionReview.close();
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <Show when={selectionReview.review()}>
      {(session) => (
        <div class="settings-dialog-overlay">
          <div
            class="settings-dialog selection-review"
            role="dialog"
            aria-modal="true"
            aria-labelledby="selection-review-title"
            onKeyDown={handleKeyDown}
          >
            <header class="settings-dialog-header">
              <h2 class="settings-dialog-title" id="selection-review-title">Review selection</h2>
              <div class="settings-dialog-header-actions">
                <ContextualHelpButton topicId="preview-and-metadata" label="Open Preview and Metadata help" />
                <button
                  type="button"
                  ref={closeButton}
                  class="settings-dialog-close"
                  aria-label="Close"
                  title="Close (Escape)"
                  onClick={selectionReview.close}
                >
                  <ProductIcon icon="close" />
                </button>
              </div>
            </header>
            <div class="selection-review-content">
              <BoundedPreview entry={session().entries[session().index]} />
            </div>
            <footer class="selection-review-navigation">
              <button
                type="button"
                class="settings-dialog-secondary-button"
                title="Previous (Left arrow)"
                aria-disabled={session().index === 0}
                onClick={() => selectionReview.step(-1)}
              >
                <ProductIcon icon="chevron-left" /> Previous
              </button>
              <span role="status" aria-live="polite">
                {session().index + 1} of {session().entries.length}
                <span class="visually-hidden">: {session().entries[session().index].name}</span>
              </span>
              <button
                type="button"
                class="settings-dialog-secondary-button"
                title="Next (Right arrow)"
                aria-disabled={session().index === session().entries.length - 1}
                onClick={() => selectionReview.step(1)}
              >
                Next <ProductIcon icon="chevron-right" />
              </button>
            </footer>
          </div>
        </div>
      )}
    </Show>
  );
}
