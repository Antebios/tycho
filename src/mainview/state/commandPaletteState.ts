import { createSignal } from "solid-js";

const [isOpen, setIsOpen] = createSignal(false);
const [query, setQuery] = createSignal("");

/**
 * Open/query state for the command palette overlay (MVP2 Phase 2, §8).
 * Kept separate from `commandRegistry` (data) and `CommandPalette.tsx`
 * (presentation) so either can be tested/consumed independently.
 */
export const commandPaletteState = {
  isOpen,
  query,

  open(): void {
    setQuery("");
    setIsOpen(true);
  },
  close(): void {
    setIsOpen(false);
  },
  toggle(): void {
    setIsOpen((value) => !value);
    if (!isOpen()) {
      setQuery("");
    }
  },
  setQuery(next: string): void {
    setQuery(next);
  },
};
