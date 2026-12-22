import { describe, expect, it } from "vitest";
import { computeCollapsedCrumbCount } from "../../src/mainview/utils/breadcrumbOverflow";

describe("computeCollapsedCrumbCount", () => {
  it("collapses nothing when every crumb fits", () => {
    expect(computeCollapsedCrumbCount([40, 60, 80], 180, 24)).toBe(0);
    expect(computeCollapsedCrumbCount([400], 100, 24)).toBe(0);
  });

  it("collapses the leading crumbs and keeps as many trailing ones as fit", () => {
    // 150 - 24 = 126 for crumbs: 80 + 40 fit, 60 does not.
    expect(computeCollapsedCrumbCount([50, 60, 40, 80], 150, 24)).toBe(2);
  });

  it("always keeps the current folder visible", () => {
    expect(computeCollapsedCrumbCount([30, 30, 300], 120, 24)).toBe(2);
  });

  it("never brings back an earlier crumb past a hidden one", () => {
    // The 90 px crumb does not fit, so the 10 px root stays hidden too.
    expect(computeCollapsedCrumbCount([10, 90, 50], 100, 20)).toBe(2);
  });
});
