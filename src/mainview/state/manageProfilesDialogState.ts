import { createSignal } from "solid-js";

const [isOpen, setIsOpen] = createSignal(false);

/**
 * Open/close state for the "Manage Profiles" dialog (MVP2 §4), following
 * the same standalone-signal pattern as `settingsDialogState.ts` so the
 * dialog can be opened from the header profile switcher, the command
 * palette, or anywhere else without prop drilling.
 */
export const manageProfilesDialogState = {
  isOpen,
  open(): void {
    setIsOpen(true);
  },
  close(): void {
    setIsOpen(false);
  },
  toggle(): void {
    setIsOpen((value) => !value);
  },
};
