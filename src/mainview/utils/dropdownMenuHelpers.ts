/**
 * Pure keyboard-navigation helpers for `DropdownMenu`/`CommandPalette` —
 * extracted so highlight-index math is unit-testable without mounting a
 * Solid component (createSignal reactivity primitives don't initialize
 * under Vitest without a full reactive root).
 */

/**
 * Moves a highlighted index by one step, wrapping around both ends.
 * Returns `null` unchanged (no highlight) only when `itemCount` is 0.
 */
export function moveHighlightIndex(
  itemCount: number,
  currentIndex: number | null,
  direction: 1 | -1,
): number | null {
  if (itemCount === 0) {
    return null;
  }
  if (currentIndex === null) {
    return direction === 1 ? 0 : itemCount - 1;
  }
  return (currentIndex + direction + itemCount) % itemCount;
}

/** Clamps a highlight index into range, or returns `null` if the list is empty. */
export function clampHighlightIndex(
  itemCount: number,
  currentIndex: number | null,
): number | null {
  if (itemCount === 0) {
    return null;
  }
  if (currentIndex === null) {
    return 0;
  }
  return Math.min(Math.max(currentIndex, 0), itemCount - 1);
}
