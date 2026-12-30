/**
 * How many leading breadcrumbs collapse into a `…` button so the rest fit
 * (Alpha UX R11; render 02). `widths` are each crumb's width including its
 * chevron, from the root to the current folder. The current folder always
 * stays visible, even when it alone is wider than `available`.
 */
export function computeCollapsedCrumbCount(
  widths: readonly number[],
  available: number,
  ellipsisWidth: number,
): number {
  const total = widths.reduce((sum, width) => sum + width, 0);
  if (widths.length <= 1 || total <= available) return 0;

  let budget = available - ellipsisWidth;
  let kept = 0;
  for (let index = widths.length - 1; index >= 0; index -= 1) {
    if (kept > 0 && widths[index] > budget) break;
    budget -= widths[index];
    kept += 1;
  }
  return widths.length - kept;
}
