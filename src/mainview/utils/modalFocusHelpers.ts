/** Returns the next focusable index when Tab or Shift+Tab is pressed in a modal. */
export function nextModalFocusIndex(
  focusableCount: number,
  currentIndex: number,
  reverse: boolean,
): number | null {
  if (focusableCount === 0) return null;
  if (currentIndex < 0 || currentIndex >= focusableCount) {
    return reverse ? focusableCount - 1 : 0;
  }
  return (currentIndex + (reverse ? -1 : 1) + focusableCount) % focusableCount;
}

const focusableSelector = [
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

/** Keeps Tab navigation inside an open modal. Returns true when it handled Tab. */
export function trapModalFocus(
  event: KeyboardEvent,
  dialog: HTMLElement | undefined,
): boolean {
  if (event.key !== "Tab" || !dialog) return false;

  const focusable = Array.from(
    dialog.querySelectorAll<HTMLElement>(focusableSelector),
  );
  const nextIndex = nextModalFocusIndex(
    focusable.length,
    focusable.indexOf(document.activeElement as HTMLElement),
    event.shiftKey,
  );
  if (nextIndex === null) return false;

  event.preventDefault();
  focusable[nextIndex]?.focus();
  return true;
}
