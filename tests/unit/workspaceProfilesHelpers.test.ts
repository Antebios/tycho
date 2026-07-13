import { describe, expect, it } from "vitest";
import {
  createDefaultWorkspaceProfilesState,
  getWorkspaceProfileNames,
  normalizeProfileName,
  normalizeWorkspaceProfilesState,
  removeWorkspaceProfile,
  upsertWorkspaceProfile,
} from "../../src/mainview/utils/workspaceProfilesHelpers";

describe("normalizeProfileName", () => {
  it("trims valid names", () => {
    expect(normalizeProfileName("  Focused Docs  ")).toBe("Focused Docs");
  });

  it("rejects blank and non-string names", () => {
    expect(normalizeProfileName("   ")).toBeNull();
    expect(normalizeProfileName(null)).toBeNull();
  });
});

describe("normalizeWorkspaceProfilesState", () => {
  it("falls back to an empty profile collection for invalid input", () => {
    expect(normalizeWorkspaceProfilesState(null)).toEqual(
      createDefaultWorkspaceProfilesState(),
    );
  });

  it("normalizes profile names and migrates stored snapshots", () => {
    const state = normalizeWorkspaceProfilesState({
      profiles: {
        "  Docs Focus  ": {
          updatedAt: "2026-04-28T12:00:00.000Z",
          snapshot: {
            version: 1,
            openPaths: [" /docs ", "/docs"],
            activePath: "/docs",
            selectedPath: "/docs",
            tabViewState: {
              "/docs": { sortBy: "size", sortAsc: false, filterText: "readme" },
            },
          },
        },
      },
    });

    expect(Object.keys(state.profiles)).toEqual(["Docs Focus"]);
    expect(state.profiles["Docs Focus"]?.snapshot.version).toBe(2);
    expect(state.profiles["Docs Focus"]?.snapshot.openPaths).toEqual(["/docs"]);
    expect(
      state.profiles["Docs Focus"]?.snapshot.tabViewState["/docs"],
    ).toEqual({
      sortBy: "size",
      sortAsc: false,
      filterText: "readme",
    });
  });

  it("ignores blank profile names and malformed entries", () => {
    const state = normalizeWorkspaceProfilesState({
      profiles: {
        "   ": { snapshot: { openPaths: ["/docs"] } },
        valid: null,
      },
    });

    expect(state).toEqual(createDefaultWorkspaceProfilesState());
  });
});

describe("workspace profile operations", () => {
  it("upserts normalized profile records", () => {
    const state = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "  Docs Focus  ",
      {
        version: 1,
        openPaths: ["/docs"],
        activePath: "/docs",
        selectedPath: "/docs",
        tabViewState: {},
      },
      "2026-04-28T12:00:00.000Z",
    );

    expect(state.profiles["Docs Focus"]?.snapshot.version).toBe(2);
    expect(state.profiles["Docs Focus"]?.updatedAt).toBe(
      "2026-04-28T12:00:00.000Z",
    );
  });

  it("removes an existing profile by name", () => {
    const initial = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "Docs Focus",
      {
        version: 2,
        openPaths: ["/docs"],
        activePath: "/docs",
        selectedPath: "/docs",
        tabViewState: {},
      },
      "2026-04-28T12:00:00.000Z",
    );

    const next = removeWorkspaceProfile(initial, "Docs Focus");
    expect(next).toEqual(createDefaultWorkspaceProfilesState());
  });

  it("returns profile names in alphabetical order", () => {
    const withAlpha = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "Zeta",
      {
        version: 2,
        openPaths: [],
        activePath: null,
        selectedPath: null,
        tabViewState: {},
      },
      "2026-04-28T12:00:00.000Z",
    );

    const withBeta = upsertWorkspaceProfile(
      withAlpha,
      "Alpha",
      {
        version: 2,
        openPaths: [],
        activePath: null,
        selectedPath: null,
        tabViewState: {},
      },
      "2026-04-28T12:01:00.000Z",
    );

    expect(getWorkspaceProfileNames(withBeta)).toEqual(["Alpha", "Zeta"]);
  });
});
