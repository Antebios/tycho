import { For, JSX, Show } from "solid-js";
import { toastStore } from "../state/toastStore";
import type { ToastVariant } from "../utils/toastStoreHelpers";
import { ProductIcon } from "./ProductIcon";
import type { ProductIconId } from "../utils/productIconIds";

const variantIcons: Record<ToastVariant, ProductIconId> = {
  info: "info",
  success: "pass",
  warning: "warning",
  error: "error",
};

export function ToastContainer(): JSX.Element {
  return (
    <div class="toast-container" aria-live="polite" aria-label="Notifications">
      <For each={toastStore.toasts()}>
        {(toast) => (
          <div class={`toast toast-${toast.variant}`}>
            <ProductIcon
              icon={variantIcons[toast.variant]}
              class="toast-icon"
            />
            <span class="toast-message">{toast.message}</span>
            <Show when={toast.action}>
              {(action) => (
                <button
                  class="toast-action"
                  type="button"
                  onClick={() => {
                    action().onAction();
                    toastStore.dismiss(toast.id);
                  }}
                >
                  {action().label}
                </button>
              )}
            </Show>
            <button
              class="toast-dismiss"
              type="button"
              aria-label="Dismiss notification"
              onClick={() => toastStore.dismiss(toast.id)}
            >
              <ProductIcon icon="close" />
            </button>
          </div>
        )}
      </For>
    </div>
  );
}
