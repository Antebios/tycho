import { createSignal } from "solid-js";
import {
  addToastToList,
  createToastEntry,
  removeToastFromList,
  type ToastEntry,
  type ToastRequest,
} from "../utils/toastStoreHelpers";

const [toasts, setToasts] = createSignal<ToastEntry[]>([]);
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function clearTimer(id: string) {
  const timer = timers.get(id);
  if (timer !== undefined) {
    clearTimeout(timer);
    timers.delete(id);
  }
}

export const toastStore = {
  toasts,

  /** Queues a toast for display; returns its id so callers can dismiss it early (e.g. on undo). */
  show(request: ToastRequest): string {
    const entry = createToastEntry(request);
    setToasts((list) => addToastToList(list, entry));

    if (entry.durationMs !== null) {
      const timer = setTimeout(() => {
        toastStore.dismiss(entry.id);
      }, entry.durationMs);
      timers.set(entry.id, timer);
    }

    return entry.id;
  },

  dismiss(id: string): void {
    clearTimer(id);
    setToasts((list) => removeToastFromList(list, id));
  },

  clear(): void {
    for (const id of timers.keys()) {
      clearTimer(id);
    }
    setToasts([]);
  },
};
