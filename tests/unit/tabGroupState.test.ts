import { describe, expect, it } from "vitest";
import {
  addClosedTabEntries,
  takeLatestClosedTab,
  type ClosedTabEntry,
} from "../../src/mainview/utils/closedTabsHelpers";
import { createDefaultListerPresentationState } from "../../src/mainview/utils/listerPresentationHelpers";

const presentation = createDefaultListerPresentationState();
const savedTab = (path: string) => ({
  path,
  presentation,
  explorerSourceId: null,
});

describe("closed tab history helpers", () => {
  it("keeps ten entries per pane and reopens the newest entry first", () => {
    let entries: ClosedTabEntry[] = [];
    let id = 0;
    for (let index = 0; index < 11; index += 1) {
      entries = addClosedTabEntries(
        entries,
        "primary",
        [savedTab(`/primary-${index}`)],
        () => `entry-${id++}`,
        "now",
      );
    }
    entries = addClosedTabEntries(
      entries,
      "secondary",
      [savedTab("/secondary")],
      () => `entry-${id++}`,
      "now",
    );

    expect(
      entries.filter((entry) => entry.pane === "primary"),
    ).toHaveLength(10);
    const primary = takeLatestClosedTab(entries, "primary");
    expect(primary.entry?.tab.path).toBe("/primary-10");
    expect(takeLatestClosedTab(primary.entries, "secondary").entry?.tab.path)
      .toBe("/secondary");
  });
});
