import { describe, expect, it } from "vitest";
import {
  createDefaultActivityBarConfig,
  normalizeActivityBarConfig,
  resolveActivityBarIcon,
  visibleActivityBarModules,
  toggleActivityBarModuleHidden,
  setActivityBarIcon,
  groupActivityBarModules,
  moveActivityBarModule,
  moveActivityBarModuleAmong,
  ACTIVITY_BAR_MODULE_META,
} from "../../src/mainview/utils/activityBarConfigHelpers";

const DEFAULT_ORDER = [
  "file-tree",
  "search",
  "git",
  "details",
  "preview",
  "tasks",
  "history",
  "help",
  "library",
];

describe("createDefaultActivityBarConfig", () => {
  it("returns every module id in default order, only Git hidden, no icon overrides", () => {
    const config = createDefaultActivityBarConfig();
    expect(config.order).toEqual(DEFAULT_ORDER);
    expect(config.hidden).toEqual(["git"]);
    expect(config.icons).toEqual({});
  });
});

describe("normalizeActivityBarConfig", () => {
  it("appends Library to a legacy order without losing visibility or icon choices", () => {
    const config = toggleActivityBarModuleHidden(createDefaultActivityBarConfig(), "library");
    config.order = config.order.filter((id) => id !== "library");
    const restored = normalizeActivityBarConfig(setActivityBarIcon(config, "library", "bookmark"));
    expect(restored.order).toEqual(DEFAULT_ORDER);
    expect(restored.hidden).toContain("library");
    expect(resolveActivityBarIcon(restored, "library")).toBe("bookmark");
    expect(resolveActivityBarIcon(createDefaultActivityBarConfig(), "library")).toBe("library");
  });

  it("falls back to defaults for non-object input", () => {
    expect(normalizeActivityBarConfig(null)).toEqual(
      createDefaultActivityBarConfig(),
    );
    expect(normalizeActivityBarConfig(undefined)).toEqual(
      createDefaultActivityBarConfig(),
    );
    expect(normalizeActivityBarConfig("garbage")).toEqual(
      createDefaultActivityBarConfig(),
    );
  });

  it("appends missing module ids to a partial order", () => {
    const result = normalizeActivityBarConfig({
      order: ["search", "file-tree"],
    });
    expect(result.order).toEqual([
      "search",
      "file-tree",
      "git",
      "details",
      "preview",
      "tasks",
      "history",
      "help",
      "library",
    ]);
  });

  it("drops unknown/duplicate module ids from order", () => {
    const result = normalizeActivityBarConfig({
      order: ["search", "not-a-module", "search", "file-tree"],
    });
    expect(result.order).toEqual([
      "search",
      "file-tree",
      "git",
      "details",
      "preview",
      "tasks",
      "history",
      "help",
      "library",
    ]);
  });

  it("keeps only valid hidden module ids", () => {
    const result = normalizeActivityBarConfig({
      hidden: ["search", "not-a-module", 42],
    });
    expect(result.hidden).toEqual(["search"]);
  });

  it("keeps a stored empty hidden list, so Git stays visible for existing profiles", () => {
    expect(normalizeActivityBarConfig({ hidden: [] }).hidden).toEqual([]);
  });

  it("keeps only valid icon overrides (valid module id + valid icon choice)", () => {
    const result = normalizeActivityBarConfig({
      icons: {
        search: "star-full",
        "not-a-module": "star-full",
        details: "not-a-choice",
      },
    });
    expect(result.icons).toEqual({ search: "star-full" });
  });

  /*
   * Overrides persisted before the icon-theming sweep hold Material Symbols
   * ligature names. Dropping them would silently reset every customised
   * activity bar button, so they migrate to their codicon equivalent instead.
   */
  it("migrates legacy Material Symbols icon tokens", () => {
    const result = normalizeActivityBarConfig({
      icons: {
        search: "star",
        "file-tree": "folder_open",
        details: "account_tree",
      },
    });
    expect(result.icons).toEqual({
      search: "star-full",
      "file-tree": "folder-opened",
      details: "source-control",
    });
  });

  it("ignores a non-object icons value", () => {
    const result = normalizeActivityBarConfig({ icons: "nope" });
    expect(result.icons).toEqual({});
  });
});

describe("resolveActivityBarIcon", () => {
  it("returns the default icon when no override is set", () => {
    const config = createDefaultActivityBarConfig();
    expect(resolveActivityBarIcon(config, "search")).toBe(
      ACTIVITY_BAR_MODULE_META.search.defaultIcon,
    );
  });

  it("returns the override icon when set", () => {
    const config = setActivityBarIcon(
      createDefaultActivityBarConfig(),
      "search",
      "star-full",
    );
    expect(resolveActivityBarIcon(config, "search")).toBe("star-full");
  });
});

describe("visibleActivityBarModules", () => {
  it("returns all modules except the default-hidden Git, in order", () => {
    expect(visibleActivityBarModules(createDefaultActivityBarConfig())).toEqual(
      DEFAULT_ORDER.filter((id) => id !== "git"),
    );
  });

  it("excludes hidden modules while preserving order", () => {
    const config = toggleActivityBarModuleHidden(
      createDefaultActivityBarConfig(),
      "search",
    );
    expect(visibleActivityBarModules(config)).toEqual([
      "file-tree",
      "details",
      "preview",
      "tasks",
      "history",
      "help",
      "library",
    ]);
  });
});

describe("toggleActivityBarModuleHidden", () => {
  it("hides a visible module", () => {
    const config = toggleActivityBarModuleHidden(
      createDefaultActivityBarConfig(),
      "search",
    );
    expect(config.hidden).toEqual(["git", "search"]);
  });

  it("unhides a hidden module", () => {
    const shown = toggleActivityBarModuleHidden(
      createDefaultActivityBarConfig(),
      "git",
    );
    expect(shown.hidden).toEqual([]);
  });
});

describe("setActivityBarIcon", () => {
  it("sets an icon override for a module without touching others", () => {
    const config = setActivityBarIcon(
      createDefaultActivityBarConfig(),
      "tasks",
      "dashboard",
    );
    expect(config.icons).toEqual({ tasks: "dashboard" });
  });
});

describe("moveActivityBarModule", () => {
  it("moves a module up one position", () => {
    const config = moveActivityBarModule(
      createDefaultActivityBarConfig(),
      "search",
      "up",
    );
    expect(config.order).toEqual([
      "search",
      "file-tree",
      "git",
      "details",
      "preview",
      "tasks",
      "history",
      "help",
      "library",
    ]);
  });

  it("moves a module down one position", () => {
    const config = moveActivityBarModule(
      createDefaultActivityBarConfig(),
      "file-tree",
      "down",
    );
    expect(config.order).toEqual([
      "search",
      "file-tree",
      "git",
      "details",
      "preview",
      "tasks",
      "history",
      "help",
      "library",
    ]);
  });

  it("is a no-op moving the first module up", () => {
    const config = moveActivityBarModule(
      createDefaultActivityBarConfig(),
      "file-tree",
      "up",
    );
    expect(config.order).toEqual(DEFAULT_ORDER);
  });

  it("is a no-op moving the last module down", () => {
    const config = moveActivityBarModule(
      createDefaultActivityBarConfig(),
      "library",
      "down",
    );
    expect(config.order).toEqual(DEFAULT_ORDER);
  });

  it("is a no-op for an unknown module id", () => {
    const config = createDefaultActivityBarConfig();
    const result = moveActivityBarModule(
      config,
      "not-a-module" as never,
      "up",
    );
    expect(result).toBe(config);
  });
});

describe("groupActivityBarModules (Alpha UX R19)", () => {
  const docks = {
    "file-tree": "left",
    search: "left",
    git: "left",
    details: "right",
    preview: "right",
    help: "right",
    library: "right",
    tasks: "bottom",
    history: "bottom",
  } as const;

  it("groups by dock in Primary, Secondary, Bottom order and keeps order within groups", () => {
    const groups = groupActivityBarModules(
      ["tasks", "preview", "file-tree", "details", "search"],
      docks,
    );
    expect(groups.map((group) => group.dock)).toEqual(["left", "right", "bottom"]);
    expect(groups[0].modules).toEqual(["file-tree", "search"]);
    expect(groups[1].modules).toEqual(["preview", "details"]);
    expect(groups[2].modules).toEqual(["tasks"]);
  });

  it("omits empty groups and follows a module moved to another dock", () => {
    const groups = groupActivityBarModules(["file-tree", "details"], {
      ...docks,
      details: "left",
    });
    expect(groups).toHaveLength(1);
    expect(groups[0].modules).toEqual(["file-tree", "details"]);
  });
});

describe("moveActivityBarModuleAmong", () => {
  it("swaps with the neighbor in the group even when other modules sit between them", () => {
    const config = createDefaultActivityBarConfig();
    const base = { ...config, order: ["file-tree", "details", "search"] as typeof config.order };
    const moved = moveActivityBarModuleAmong(base, "search", "up", ["file-tree", "search"]);
    expect(moved.order).toEqual(["search", "details", "file-tree"]);
  });

  it("is a no-op at the edge of the group", () => {
    const config = createDefaultActivityBarConfig();
    expect(moveActivityBarModuleAmong(config, "file-tree", "up", ["file-tree", "search"])).toBe(config);
  });
});
