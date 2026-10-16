import { createSignal } from "solid-js";

const [open, setOpen] = createSignal(false);

export const layoutPopoverState = {
  isOpen: open,
  open: () => setOpen(true),
  close: () => setOpen(false),
  toggle: () => setOpen((current) => !current),
};
