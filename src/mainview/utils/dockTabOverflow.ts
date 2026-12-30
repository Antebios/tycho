/**
 * Decides which dock tabs fit in a header and which move to the "More"
 * dropdown (VS Code style). Tabs keep their configured order; the active tab
 * is always visible, taking the place of the first tab that would not fit.
 */
export function computeDockTabOverflow(
  widths: readonly number[],
  available: number,
  moreButtonWidth: number,
  activeIndex: number,
): number[] {
  const total = widths.reduce((sum, width) => sum + width, 0);
  if (total <= available) return [];

  let budget = available - moreButtonWidth;
  const hasActive = activeIndex >= 0 && activeIndex < widths.length;
  if (hasActive) budget -= widths[activeIndex];

  const overflowed: number[] = [];
  let full = false;
  widths.forEach((width, index) => {
    if (index === activeIndex) return;
    if (!full && width <= budget) {
      budget -= width;
      return;
    }
    // Later tabs never jump ahead of an earlier hidden one.
    full = true;
    overflowed.push(index);
  });
  return overflowed;
}
