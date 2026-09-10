import { createSignal } from "solid-js";

const [isOpen, setIsOpen] = createSignal(false);

export const aboutDialogState = {
  isOpen,
  open(): void {
    setIsOpen(true);
  },
  close(): void {
    setIsOpen(false);
  },
};
