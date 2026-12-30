import { describe, expect, it } from "vitest";
import { createDefaultListerPresentationState } from "../../src/mainview/utils/listerPresentationHelpers";
import {
  createSavedTabGroup,
  normalizeSavedTabGroups,
  removeSavedTab,
  removeSavedTabGroup,
  renameSavedTabGroup,
} from "../../src/mainview/utils/tabGroupHelpers";

const presentation = createDefaultListerPresentationState();

describe("saved tab group helpers", () => {
  it("normalizes valid groups and drops malformed or duplicate records", () => {
    const groups = normalizeSavedTabGroups([
      {
        id: "alpha",
        name: " Alpha ",
        tabs: [
          {
            path: " /docs ",
            presentation: { ...presentation, sortAsc: false },
            explorerSourceId: " places ",
          },
          { path: " ", presentation },
        ],
        activeTabIndex: 12,
        createdAt: "created",
        updatedAt: "updated",
      },
      {
        id: "beta",
        name: "alpha",
        tabs: [{ path: "/duplicate", presentation }],
      },
      { id: "empty", name: "Empty", tabs: [] },
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      id: "alpha",
      name: "Alpha",
      activeTabIndex: 0,
      createdAt: "created",
      updatedAt: "updated",
    });
    expect(groups[0]?.tabs[0]).toMatchObject({
      path: "/docs",
      explorerSourceId: "places",
      presentation: { sortAsc: false },
    });
  });

  it("creates and renames groups with case-insensitive unique names", () => {
    const first = createSavedTabGroup([], {
      id: "first",
      name: " Work ",
      tabs: [{ path: "/work", presentation, explorerSourceId: null }],
      activeTabIndex: 0,
      timestamp: "one",
    });
    expect(first?.name).toBe("Work");
    expect(
      createSavedTabGroup(first ? [first] : [], {
        id: "second",
        name: "work",
        tabs: [{ path: "/other", presentation, explorerSourceId: null }],
        activeTabIndex: 0,
        timestamp: "two",
      }),
    ).toBeNull();
    expect(renameSavedTabGroup(first ? [first] : [], "first", " Focus ", "two"))
      .toMatchObject([{ name: "Focus", updatedAt: "two" }]);
  });

  it("removes groups and repairs the active index when a tab is removed", () => {
    const groups = normalizeSavedTabGroups([
      {
        id: "group",
        name: "Group",
        tabs: [
          { path: "/one", presentation },
          { path: "/two", presentation },
          { path: "/three", presentation },
        ],
        activeTabIndex: 2,
      },
    ]);
    const shortened = removeSavedTab(groups, "group", 0, "later");
    expect(shortened?.[0]).toMatchObject({
      activeTabIndex: 1,
      updatedAt: "later",
    });
    expect(shortened?.[0]?.tabs.map((tab) => tab.path)).toEqual([
      "/two",
      "/three",
    ]);
    expect(removeSavedTab(shortened ?? [], "group", 0, "later")).not.toBeNull();
    const single = removeSavedTab(shortened ?? [], "group", 0, "later");
    expect(removeSavedTab(single ?? [], "group", 0, "later")).toBeNull();
    expect(removeSavedTabGroup(groups, "group")).toEqual([]);
  });
});