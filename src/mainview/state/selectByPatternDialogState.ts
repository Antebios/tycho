import { createSignal } from "solid-js";

const [isOpen, setIsOpen] = createSignal(false);

/** Open state of the Select by Pattern dialog (Alpha UX R12). */
export const selectByPatternDialogState = {
  isOpen,
  open: () => setIsOpen(true),
  close: () => setIsOpen(false),
};
