import { createSignal } from "solid-js";

export interface QuickPickItem {
  id: string;
  label: string;
  /** Secondary text shown at the end of the row, such as a theme's source. */
  detail?: string;
}

export interface QuickPickRequest {
  /** Accessible name and placeholder, e.g. "Select Color Theme". */
  title: string;
  items: QuickPickItem[];
  /** The current choice, highlighted when the picker opens. */
  activeId: string | null;
  /** Runs as the highlight moves, for live previews. */
  onPreview?: (id: string) => void;
  onAccept: (id: string) => void;
  /** Runs on Escape or an outside click; previews should be undone here. */
  onCancel: () => void;
}

const [request, setRequest] = createSignal<QuickPickRequest | null>(null);

/** One picker at a time (theme pickers, Alpha UX R21). */
export const quickPickState = {
  request,
  open(next: QuickPickRequest): void {
    request()?.onCancel();
    setRequest(next);
  },
  close(): void {
    setRequest(null);
  },
};
