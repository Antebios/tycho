import { describe, expect, it } from "vitest";
import {
  SETTINGS_SEARCH_INDEX,
  searchSettings,
} from "../../src/mainview/utils/settingsSearchIndex";

const ids = (query: string) => searchSettings(query).map((entry) => entry.id);

describe("searchSettings", () => {
  it("returns nothing for an empty query", () => {
    expect(searchSettings("   ")).toEqual([]);
  });

  it("matches labels case-insensitively", () => {
    expect(ids("CORNER")).toEqual(["appearance.cornerRadius"]);
  });

  it("requires every word to match", () => {
    expect(ids("terminal profile")).toEqual(["terminal.activeProfile"]);
    expect(ids("font monospace")).toEqual(["appearance.monospaceFont"]);
  });

  it("matches keywords", () => {
    expect(ids("marquee")).toEqual(["fileLister.dragFromRow"]);
    expect(ids("dark")).toContain("appearance.themeSource");
  });

  it("uses unique ids", () => {
    const all = SETTINGS_SEARCH_INDEX.map((entry) => entry.id);
    expect(new Set(all).size).toBe(all.length);
  });
});
