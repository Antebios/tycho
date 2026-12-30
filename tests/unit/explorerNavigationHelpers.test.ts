import { describe, expect, it } from "vitest";
import {
  normalizeExplorerCollapseState,
  normalizeExplorerSourceId,
} from "../../src/mainview/utils/explorerNavigationHelpers";

describe("normalizeExplorerSourceId", () => {
  it("accepts known and future platform section ids", () => {
    expect(normalizeExplorerSourceId(" places ")).toBe("places");
    expect(normalizeExplorerSourceId("future-cloud-provider")).toBe(
      "future-cloud-provider",
    );
  });

  it("excludes Recent, Trash, and malformed values", () => {
    expect(normalizeExplorerSourceId("recent")).toBeNull();
    expect(normalizeExplorerSourceId("trash")).toBeNull();
    expect(normalizeExplorerSourceId(" ")).toBeNull();
    expect(normalizeExplorerSourceId(42)).toBeNull();
  });
});

describe("normalizeExplorerCollapseState", () => {
  const defaults = { recent: true, network: true };

  it("forces Recent collapsed when migrating a legacy flat record", () => {
    expect(
      normalizeExplorerCollapseState(
        { recent: false, places: true, future: false },
        defaults,
      ).collapsed,
    ).toEqual({ recent: true, network: true, places: true, future: false });
  });

  it("preserves manual Recent expansion in the current format", () => {
    expect(
      normalizeExplorerCollapseState(
        { version: 1, collapsed: { recent: false, places: true } },
        defaults,
      ).collapsed,
    ).toEqual({ recent: false, network: true, places: true });
  });
});