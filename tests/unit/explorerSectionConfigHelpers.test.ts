import { describe, expect, it } from "vitest";
import {
  createDefaultExplorerSectionConfig,
  dropExplorerSection,
  moveExplorerSection,
  normalizeExplorerSectionConfig,
  resolveExplorerSectionOrder,
  toggleExplorerSectionHidden,
} from "../../src/mainview/utils/explorerSectionConfigHelpers";

const windowsSections = ["places", "favorites", "this-pc", "recent", "trash"];

describe("explorerSectionConfigHelpers", () => {
  it("uses platform order and shows every section by default", () => {
    const config = createDefaultExplorerSectionConfig();
    expect(resolveExplorerSectionOrder(config, windowsSections)).toEqual(
      windowsSections,
    );
    expect(config.hidden).toEqual([]);
  });

  it("normalizes malformed values while preserving unknown open-string ids", () => {
    expect(
      normalizeExplorerSectionConfig({
        order: [" recent ", "", "recent", 42, "future-section"],
        hidden: ["trash", null, "trash", " future-section "],
      }),
    ).toEqual({
      order: ["recent", "future-section"],
      hidden: ["trash", "future-section"],
    });
    expect(normalizeExplorerSectionConfig(null)).toEqual({
      order: [],
      hidden: [],
    });
  });

  it("appends newly discovered sections in platform order", () => {
    const config = { order: ["recent", "places"], hidden: [] };
    expect(resolveExplorerSectionOrder(config, windowsSections)).toEqual([
      "recent",
      "places",
      "favorites",
      "this-pc",
      "trash",
    ]);
  });

  it("toggles visibility without changing order and allows all sections hidden", () => {
    let config = createDefaultExplorerSectionConfig();
    for (const sectionId of windowsSections) {
      config = toggleExplorerSectionHidden(config, sectionId);
    }
    expect(config.hidden).toEqual(windowsSections);
    expect(toggleExplorerSectionHidden(config, "recent").hidden).toEqual(
      windowsSections.filter((id) => id !== "recent"),
    );
  });

  it("moves active sections while preserving unavailable profile ids", () => {
    const config = {
      order: ["recent", "places", "linux-only"],
      hidden: ["linux-only"],
    };
    expect(moveExplorerSection(config, windowsSections, "recent", "down")).toEqual({
      order: ["places", "recent", "favorites", "this-pc", "trash", "linux-only"],
      hidden: ["linux-only"],
    });
    expect(moveExplorerSection(config, windowsSections, "recent", "up")).toBe(
      config,
    );
  });

  it("drops sections before or after another active section", () => {
    const config = createDefaultExplorerSectionConfig();
    expect(
      dropExplorerSection(config, windowsSections, "trash", "favorites", "before")
        .order,
    ).toEqual(["places", "trash", "favorites", "this-pc", "recent"]);
    expect(
      dropExplorerSection(config, windowsSections, "places", "recent", "after")
        .order,
    ).toEqual(["favorites", "this-pc", "recent", "places", "trash"]);
  });
});