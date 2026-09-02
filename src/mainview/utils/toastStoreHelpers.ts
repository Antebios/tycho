export type ToastVariant = "info" | "success" | "warning" | "error";

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastEntry {
  id: string;
  message: string;
  variant: ToastVariant;
  createdAt: number;
  /** Auto-dismiss delay in ms, or `null` for a sticky toast (dismissed only manually/by action). */
  durationMs: number | null;
  action?: ToastAction;
}

export interface ToastRequest {
  message: string;
  variant?: ToastVariant;
  durationMs?: number | null;
  action?: ToastAction;
}

export const DEFAULT_TOAST_DURATION_MS = 4000;

let toastIdCounter = 0;

/** Resets the internal id counter — for deterministic test isolation only. */
export function resetToastIdCounterForTests(): void {
  toastIdCounter = 0;
}

export function createToastEntry(
  request: ToastRequest,
  now: number = Date.now(),
): ToastEntry {
  toastIdCounter += 1;
  return {
    id: `toast-${toastIdCounter}`,
    message: request.message,
    variant: request.variant ?? "info",
    createdAt: now,
    durationMs:
      request.durationMs === undefined
        ? DEFAULT_TOAST_DURATION_MS
        : request.durationMs,
    action: request.action,
  };
}

export function addToastToList(
  list: ToastEntry[],
  entry: ToastEntry,
): ToastEntry[] {
  return [...list, entry];
}

export function removeToastFromList(
  list: ToastEntry[],
  id: string,
): ToastEntry[] {
  return list.filter((entry) => entry.id !== id);
}
