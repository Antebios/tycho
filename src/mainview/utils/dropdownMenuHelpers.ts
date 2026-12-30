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

/**
 * Moves a highlight to the next enabled item, wrapping and skipping disabled
 * ones. `direction` 0 picks the first enabled item, `"end"` the last.
 * Returns `null` when no item is enabled.
 */
export function moveEnabledHighlightIndex(
  enabled: readonly boolean[],
  currentIndex: number | null,
  direction: 1 | -1 | 0 | "end",
): number | null {
  const count = enabled.length;
  if (!enabled.some(Boolean)) {
    return null;
  }
  if (direction === 0) {
    return enabled.indexOf(true);
  }
  if (direction === "end") {
    return enabled.lastIndexOf(true);
  }
  let index = currentIndex ?? (direction === 1 ? -1 : count);
  for (let step = 0; step < count; step += 1) {
    index = (index + direction + count) % count;
    if (enabled[index]) {
      return index;
    }
  }
  return null;
}
