import { describe, expect, it } from "vitest";
import {
  createDefaultWorkspaceToolbarConfig,
  normalizeWorkspaceToolbarConfig,
  toggleWorkspaceToolbarGroup,
  visibleWorkspaceToolbarGroups,
  WORKSPACE_TOOLBAR_GROUPS,
} from "../../src/mainview/utils/workspaceToolbarConfigHelpers";

describe("createDefaultWorkspaceToolbarConfig", () => {
  it("defaults to enabled with no hidden groups", () => {
    expect(createDefaultWorkspaceToolbarConfig()).toEqual({
      enabled: true,
      hidden: [],
    });
  });
});

describe("normalizeWorkspaceToolbarConfig", () => {
  it("falls back to defaults for null/undefined/non-object input", () => {
    expect(normalizeWorkspaceToolbarConfig(null)).toEqual(
      createDefaultWorkspaceToolbarConfig(),
    );
    expect(normalizeWorkspaceToolbarConfig(undefined)).toEqual(
      createDefaultWorkspaceToolbarConfig(),
    );
    expect(normalizeWorkspaceToolbarConfig("garbage")).toEqual(
      createDefaultWorkspaceToolbarConfig(),
    );
    expect(normalizeWorkspaceToolbarConfig(["array"])).toEqual(
      createDefaultWorkspaceToolbarConfig(),
    );
  });

  it("preserves a valid enabled flag and hidden group list", () => {
    const result = normalizeWorkspaceToolbarConfig({
      enabled: false,
      hidden: ["density", "split"],
    });
    expect(result).toEqual({ enabled: false, hidden: ["density", "split"] });
  });

  it("drops unknown group ids and de-duplicates the hidden list", () => {
    const result = normalizeWorkspaceToolbarConfig({
      enabled: true,
      hidden: ["density", "density", "not-a-group", 42],
    });
    expect(result).toEqual({ enabled: true, hidden: ["density"] });
  });

  it("falls back to default enabled/hidden when fields are malformed", () => {
    const result = normalizeWorkspaceToolbarConfig({
      enabled: "yes",
      hidden: "not-an-array",
    });
    expect(result).toEqual(createDefaultWorkspaceToolbarConfig());
  });
});

describe("visibleWorkspaceToolbarGroups", () => {
  it("returns every group id when enabled with nothing hidden", () => {
    expect(visibleWorkspaceToolbarGroups(createDefaultWorkspaceToolbarConfig())).toEqual(
      WORKSPACE_TOOLBAR_GROUPS.map((group) => group.id),
    );
  });

  it("returns an empty list when the toolbar is disabled, regardless of hidden groups", () => {
    expect(
      visibleWorkspaceToolbarGroups({ enabled: false, hidden: [] }),
    ).toEqual([]);
  });

  it("excludes hidden groups while enabled", () => {
    expect(
      visibleWorkspaceToolbarGroups({
        enabled: true,
        hidden: ["controlLayout", "split"],
      }),
    ).toEqual(["controlVisibility", "newTabOrganization", "density"]);
  });
});

describe("toggleWorkspaceToolbarGroup", () => {
  it("hides a currently visible group", () => {
    const result = toggleWorkspaceToolbarGroup(
      createDefaultWorkspaceToolbarConfig(),
      "density",
    );
    expect(result.hidden).toEqual(["density"]);
  });

  it("re-shows a currently hidden group", () => {
    const result = toggleWorkspaceToolbarGroup(
      { enabled: true, hidden: ["density", "split"] },
      "density",
    );
    expect(result.hidden).toEqual(["split"]);
  });
});
