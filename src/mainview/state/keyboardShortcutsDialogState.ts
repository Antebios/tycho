import { createSignal } from "solid-js";

const [isOpen, setIsOpen] = createSignal(false);
/** Focus returns here on close, e.g. Settings → Keyboard's button. */
let opener: HTMLElement | null = null;

export const keyboardShortcutsDialogState = {
  isOpen,
  open(): void {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setIsOpen(true);
  },
  close(): void {
    setIsOpen(false);
    const target = opener;
    opener = null;
    if (target?.isConnected) queueMicrotask(() => target.focus());
  },
};
