import { describe, expect, it } from "vitest";
import {
  normalizeFavorites,
  normalizeRecentLocations,
  isPathFavorited,
  toggleFavorite,
  removeFavoriteById,
  setFavoriteHotkey,
  pushRecentLocation,
  buildPinnedSection,
  buildRecentSection,
  mergeLiveSections,
  formatHotkeyLabel,
  buildHotkeyFromKey,
  MAX_RECENT_LOCATIONS,
  type FavoriteEntry,
} from "../../src/mainview/utils/explorerFavoritesHelpers";
import type { ExplorerSection } from "../../src/mainview/state/explorerStore";

describe("normalizeFavorites", () => {
  it("returns empty array for non-array input", () => {
    expect(normalizeFavorites(null)).toEqual([]);
    expect(normalizeFavorites("garbage")).toEqual([]);
  });

  it("drops entries missing a valid path", () => {
    expect(normalizeFavorites([{ label: "x" }, { path: "" }])).toEqual([]);
  });

  it("dedupes by path, keeping the first occurrence", () => {
    const result = normalizeFavorites([
      { path: "/a", label: "A1" },
      { path: "/a", label: "A2" },
    ]);
    expect(result).toEqual([
      { id: "fav:/a", label: "A1", path: "/a", hotkey: null },
    ]);
  });

  it("falls back to path as label when label is missing/blank", () => {
    const result = normalizeFavorites([{ path: "/a", label: "  " }]);
    expect(result[0].label).toBe("/a");
  });

  it("drops duplicate hotkeys, keeping the first", () => {
    const result = normalizeFavorites([
      { path: "/a", label: "A", hotkey: "ctrl+alt+d" },
      { path: "/b", label: "B", hotkey: "ctrl+alt+d" },
    ]);
    expect(result[0].hotkey).toBe("ctrl+alt+d");
    expect(result[1].hotkey).toBeNull();
  });

  it("clears the reserved Secondary Side Bar shortcut, case-insensitively", () => {
    const result = normalizeFavorites([
      { path: "/a", label: "A", hotkey: "CTRL+ALT+B" },
    ]);
    expect(result[0].hotkey).toBeNull();
  });
});

describe("normalizeRecentLocations", () => {
  it("returns empty array for non-array input", () => {
    expect(normalizeRecentLocations(null)).toEqual([]);
  });

  it("dedupes and trims, caps at MAX_RECENT_LOCATIONS", () => {
    const input = Array.from({ length: 30 }, (_, i) => `/dir-${i}`);
    const result = normalizeRecentLocations(input);
    expect(result.length).toBe(MAX_RECENT_LOCATIONS);
    expect(result[0]).toBe("/dir-0");
  });

  it("drops non-string and blank entries", () => {
    expect(normalizeRecentLocations(["/a", "", 42, "/a", "  "])).toEqual([
      "/a",
    ]);
  });
});

describe("isPathFavorited / toggleFavorite / removeFavoriteById", () => {
  it("toggles a path on and off", () => {
    let favorites: FavoriteEntry[] = [];
    favorites = toggleFavorite(favorites, "/docs", "Docs");
    expect(isPathFavorited(favorites, "/docs")).toBe(true);
    favorites = toggleFavorite(favorites, "/docs", "Docs");
    expect(isPathFavorited(favorites, "/docs")).toBe(false);
  });

  it("removes a favorite by id", () => {
    let favorites = toggleFavorite([], "/docs", "Docs");
    const id = favorites[0].id;
    favorites = removeFavoriteById(favorites, id);
    expect(favorites).toEqual([]);
  });
});

describe("setFavoriteHotkey", () => {
  it("assigns a hotkey to a favorite", () => {
    const favorites = toggleFavorite([], "/docs", "Docs");
    const id = favorites[0].id;
    const result = setFavoriteHotkey(favorites, id, "ctrl+alt+d");
    expect(result.conflict).toBeNull();
    expect(result.favorites[0].hotkey).toBe("ctrl+alt+d");
  });

  it("rejects assigning a hotkey already held by another favorite", () => {
    let favorites = toggleFavorite([], "/docs", "Docs");
    favorites = toggleFavorite(favorites, "/src", "Src");
    const docsId = favorites.find((f) => f.path === "/docs")!.id;
    const srcId = favorites.find((f) => f.path === "/src")!.id;
    favorites = setFavoriteHotkey(favorites, docsId, "ctrl+alt+d").favorites;

    const result = setFavoriteHotkey(favorites, srcId, "ctrl+alt+d");
    expect(result.conflict).toBe(docsId);
    // unchanged
    expect(result.favorites.find((f) => f.id === srcId)?.hotkey).toBeNull();
  });

  it("rejects the reserved Secondary Side Bar shortcut", () => {
    const favorites = toggleFavorite([], "/docs", "Docs");
    const result = setFavoriteHotkey(favorites, favorites[0].id, "ctrl+alt+b");
    expect(result.reserved).toBe(true);
    expect(result.favorites[0].hotkey).toBeNull();
  });

  it("clears a hotkey when passed null", () => {
    let favorites = toggleFavorite([], "/docs", "Docs");
    const id = favorites[0].id;
    favorites = setFavoriteHotkey(favorites, id, "ctrl+alt+d").favorites;
    const result = setFavoriteHotkey(favorites, id, null);
    expect(result.favorites[0].hotkey).toBeNull();
  });
});

describe("pushRecentLocation", () => {
  it("adds a new path to the front", () => {
    expect(pushRecentLocation(["/a"], "/b")).toEqual(["/b", "/a"]);
  });

  it("moves an existing path to the front instead of duplicating", () => {
    expect(pushRecentLocation(["/a", "/b"], "/b")).toEqual(["/b", "/a"]);
  });

  it("caps the list at MAX_RECENT_LOCATIONS", () => {
    const initial = Array.from({ length: MAX_RECENT_LOCATIONS }, (_, i) => `/d${i}`);
    const result = pushRecentLocation(initial, "/new");
    expect(result.length).toBe(MAX_RECENT_LOCATIONS);
    expect(result[0]).toBe("/new");
  });
});

describe("buildPinnedSection / buildRecentSection", () => {
  it("builds a pinned section from favorites", () => {
    const favorites = toggleFavorite([], "/docs", "Docs");
    const section = buildPinnedSection(favorites);
    expect(section.id).toBe("favorites");
    expect(section.items).toEqual([
      { id: favorites[0].id, label: "Docs", path: "/docs", icon: "star" },
    ]);
  });

  it("builds a recent section using basenames as labels", () => {
    const section = buildRecentSection(["/home/user/docs"]);
    expect(section.id).toBe("recent");
    expect(section.items[0].label).toBe("docs");
    expect(section.items[0].path).toBe("/home/user/docs");
  });
});

describe("mergeLiveSections", () => {
  it("replaces placeholder favorites/recent sections with live ones", () => {
    const base: ExplorerSection[] = [
      { id: "places", label: "Places", items: [] },
      { id: "favorites", label: "Favorites", items: [] },
      { id: "recent", label: "Recent", items: [] },
    ];
    const pinned = buildPinnedSection(toggleFavorite([], "/docs", "Docs"));
    const recent = buildRecentSection(["/docs"]);
    const merged = mergeLiveSections(base, pinned, recent);
    expect(merged.find((s) => s.id === "favorites")).toBe(pinned);
    expect(merged.find((s) => s.id === "recent")).toBe(recent);
    expect(merged.find((s) => s.id === "places")).toBe(base[0]);
  });

  it("appends pinned/recent sections when the base list doesn't include them", () => {
    const base: ExplorerSection[] = [
      { id: "places", label: "Places", items: [] },
    ];
    const pinned = buildPinnedSection(toggleFavorite([], "/docs", "Docs"));
    const recent = buildRecentSection(["/docs"]);
    const merged = mergeLiveSections(base, pinned, recent);
    expect(merged).toHaveLength(3);
    expect(merged.find((s) => s.id === "favorites")).toBe(pinned);
    expect(merged.find((s) => s.id === "recent")).toBe(recent);
  });
});

describe("formatHotkeyLabel / buildHotkeyFromKey", () => {
  it("formats a hotkey string for display", () => {
    expect(formatHotkeyLabel("ctrl+alt+d")).toBe("Ctrl+Alt+D");
  });

  it("builds a hotkey from a single alphanumeric key", () => {
    expect(buildHotkeyFromKey("d")).toBe("ctrl+alt+d");
    expect(buildHotkeyFromKey("D")).toBe("ctrl+alt+d");
    expect(buildHotkeyFromKey("5")).toBe("ctrl+alt+5");
  });

  it("rejects non-alphanumeric or multi-character keys", () => {
    expect(buildHotkeyFromKey("Escape")).toBeNull();
    expect(buildHotkeyFromKey("F2")).toBeNull();
    expect(buildHotkeyFromKey("!")).toBeNull();
  });
});
