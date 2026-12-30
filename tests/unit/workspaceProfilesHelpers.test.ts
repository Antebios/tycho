import { describe, expect, it } from "vitest";
import {
  createDefaultWorkspaceProfilesState,
  DEFAULT_PROFILE_ICON,
  duplicateWorkspaceProfile,
  ensureDefaultWorkspaceProfile,
  getWorkspaceProfileNames,
  normalizeProfileName,
  normalizeWorkspaceProfilesState,
  parseImportedProfile,
  removeWorkspaceProfile,
  renameWorkspaceProfile,
  serializeProfileForExport,
  setActiveProfileName,
  setProfileAppearance,
  setProfileSettings,
  upsertWorkspaceProfile,
} from "../../src/mainview/utils/workspaceProfilesHelpers";
import { WORKSPACE_STATE_VERSION } from "../../src/mainview/utils/workspaceStoreHelpers";
import {
  createDefaultSettingsSnapshot,
  SETTINGS_STATE_VERSION,
} from "../../src/mainview/utils/settingsStoreHelpers";
import { createDefaultListerPresentationState } from "../../src/mainview/utils/listerPresentationHelpers";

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
  it("keeps named comparison inputs local to the original profile through rename and save", () => {
    const recipe = { paths: ["/private/a", "/private/b"], mode: "text", align: "complete",
      rules: "strict", table: { delimiter: "auto", header: false, keys: [0] } };
    const comparisonLibrary = [{ kind: "session", name: "Audit", locked: true, tabs: [recipe] }];
    const start = normalizeWorkspaceProfilesState({ profiles: { Work: { comparisonLibrary } }, activeProfileName: "Work" });
    const renamed = renameWorkspaceProfile(start, "Work", "Archive");
    const saved = upsertWorkspaceProfile(renamed, "Archive", renamed.profiles.Archive.snapshot, "2026-12-23");
    expect(saved.profiles.Archive.comparisonLibrary).toEqual(comparisonLibrary);
    expect(serializeProfileForExport(saved.profiles.Archive)).not.toContain("/private/");
    const copy = duplicateWorkspaceProfile(saved, "Archive", "Copy", "2026-12-23");
    expect(copy.profiles.Copy.comparisonLibrary ?? []).toEqual([]);
    expect(JSON.stringify(removeWorkspaceProfile(copy, "Archive"))).not.toContain("/private/");
  });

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
    expect(state.profiles["Docs Focus"]?.snapshot.version).toBe(
      WORKSPACE_STATE_VERSION,
    );
    expect(
      state.profiles["Docs Focus"]?.snapshot.tabs.map((tab) => tab.path),
    ).toEqual(["/docs"]);
    expect(
      state.profiles["Docs Focus"]?.snapshot.tabs[0]?.presentation,
    ).toMatchObject({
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

  it("adopts the current settings once for legacy profile records", () => {
    const currentSettings = createDefaultSettingsSnapshot();
    currentSettings.appearance.themeId = "matte-black";
    const state = normalizeWorkspaceProfilesState(
      {
        profiles: {
          Legacy: { snapshot: { openPaths: ["/docs"] } },
        },
      },
      currentSettings,
    );

    expect(state.profiles.Legacy?.settingsSnapshot.appearance.themeId).toBe(
      "matte-black",
    );
    currentSettings.appearance.themeId = "tycho-light";
    expect(
      normalizeWorkspaceProfilesState(state, currentSettings).profiles.Legacy
        ?.settingsSnapshot.appearance.themeId,
    ).toBe("matte-black");
  });

  it("migrates stored profile settings to the current schema", () => {
    const state = normalizeWorkspaceProfilesState({
      profiles: {
        Legacy: {
          snapshot: { openPaths: ["/docs"] },
          settingsSnapshot: {
            version: 11,
            density: "comfortable",
          },
        },
      },
    });

    const settings = state.profiles.Legacy?.settingsSnapshot;
    expect(settings?.version).toBe(SETTINGS_STATE_VERSION);
    expect(settings?.restoreSplitWorkspace).toBe(true);
    expect(settings?.density).toBe("comfortable");
    expect(settings?.listerControlLayout).toBe("clean");
    expect(settings?.listerControlVisibility).toBe("standard");
    expect(settings?.newTabItemSeparation).toBe("sections");
    expect(settings?.explorerSectionConfig).toEqual({ order: [], hidden: [] });
  });
});

describe("workspace profile operations", () => {
  it("creates and activates the Default profile when no profiles exist", () => {
    const settings = createDefaultSettingsSnapshot();
    settings.appearance.themeId = "matte-black";

    const state = ensureDefaultWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      SNAPSHOT,
      settings,
      "2026-07-23T00:00:00.000Z",
    );

    expect(Object.keys(state.profiles)).toEqual(["Default"]);
    expect(state.activeProfileName).toBe("Default");
    expect(state.profiles.Default?.snapshot).toEqual(SNAPSHOT);
    expect(state.profiles.Default?.settingsSnapshot.appearance.themeId).toBe(
      "matte-black",
    );
    expect(state.profiles.Default?.updatedAt).toBe("2026-07-23T00:00:00.000Z");
  });

  it("does not add Default when a profile already exists", () => {
    const existing = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "Work",
      SNAPSHOT,
      "2026-07-23T00:00:00.000Z",
    );

    expect(ensureDefaultWorkspaceProfile(existing)).toBe(existing);
    expect(Object.keys(existing.profiles)).toEqual(["Work"]);
  });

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

    expect(state.profiles["Docs Focus"]?.snapshot.version).toBe(
      WORKSPACE_STATE_VERSION,
    );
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

const SNAPSHOT = {
  version: WORKSPACE_STATE_VERSION,
  tabs: [
    {
      id: "tab-1",
      path: "/docs",
      presentation: createDefaultListerPresentationState(),
      explorerSourceId: null,
    },
  ],
  activeTabId: "tab-1",
  selectedPath: "/docs",
  favorites: [],
  recentLocations: [],
  libraries: [],
  hiddenLibraryIds: [],
  libraryPanel: { enabled: false, selectedId: null },
  split: null,
  tabGroups: [],
};

describe("MVP2 Phase 9: profile appearance, active tracking, rename, duplicate, export/import", () => {
  it("round trips the panel choice with its profile, independent of other profiles", () => {
    const snapshot = {
      ...SNAPSHOT,
      libraries: [{ id: "docs", label: "Docs", members: ["/a/file.txt"] }],
      libraryPanel: { enabled: true, selectedId: "docs" },
    };
    const state = normalizeWorkspaceProfilesState({
      profiles: { Work: { snapshot }, Other: { snapshot: { version: 8 } } },
    });
    expect(state.profiles.Other.snapshot.libraryPanel.enabled).toBe(false);
    const imported = parseImportedProfile(serializeProfileForExport(state.profiles.Work));
    expect(imported?.snapshot.libraryPanel).toEqual(snapshot.libraryPanel);
    expect(imported?.snapshot.libraries).toEqual(snapshot.libraries);
  });

  it("setActiveProfileName only accepts an existing profile name or null", () => {
    const withProfile = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "Docs Focus",
      SNAPSHOT,
      "2026-07-19T00:00:00.000Z",
    );

    expect(setActiveProfileName(withProfile, "Docs Focus").activeProfileName).toBe(
      "Docs Focus",
    );
    expect(setActiveProfileName(withProfile, null).activeProfileName).toBeNull();
    // Unknown profile name is rejected (state unchanged).
    expect(setActiveProfileName(withProfile, "Nope")).toEqual(withProfile);
  });

  it("removeWorkspaceProfile clears activeProfileName only if the removed profile was active", () => {
    const withProfile = setActiveProfileName(
      upsertWorkspaceProfile(
        createDefaultWorkspaceProfilesState(),
        "Docs Focus",
        SNAPSHOT,
        "2026-07-19T00:00:00.000Z",
      ),
      "Docs Focus",
    );

    const removed = removeWorkspaceProfile(withProfile, "Docs Focus");
    expect(removed.activeProfileName).toBeNull();
  });

  it("upsertWorkspaceProfile defaults accentColor/icon and preserves them on re-save", () => {
    const created = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "Docs Focus",
      SNAPSHOT,
      "2026-07-19T00:00:00.000Z",
    );
    expect(created.profiles["Docs Focus"]?.accentColor).toBeTruthy();
    expect(created.profiles["Docs Focus"]?.icon).toBeTruthy();

    const withAppearance = setProfileAppearance(created, "Docs Focus", {
      accentColor: "#123456",
      icon: "star-full",
    });

    const resaved = upsertWorkspaceProfile(
      withAppearance,
      "Docs Focus",
      SNAPSHOT,
      "2026-07-19T01:00:00.000Z",
    );
    expect(resaved.profiles["Docs Focus"]?.accentColor).toBe("#123456");
    expect(resaved.profiles["Docs Focus"]?.icon).toBe("star-full");
  });

  /*
   * Profiles persisted before the icon-theming sweep hold Material Symbols
   * ligature names. They migrate to their codicon equivalent rather than
   * falling back to the default, so a customised profile keeps its identity.
   */
  it("setProfileAppearance migrates legacy Material Symbols icon tokens", () => {
    const created = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "Docs Focus",
      SNAPSHOT,
      "2026-07-19T00:00:00.000Z",
    );

    expect(
      setProfileAppearance(created, "Docs Focus", { icon: "rocket_launch" })
        .profiles["Docs Focus"]?.icon,
    ).toBe("rocket");
    expect(
      setProfileAppearance(created, "Docs Focus", { icon: "science" }).profiles[
        "Docs Focus"
      ]?.icon,
    ).toBe("beaker");
    expect(
      setProfileAppearance(created, "Docs Focus", { icon: "not-an-icon" })
        .profiles["Docs Focus"]?.icon,
    ).toBe(DEFAULT_PROFILE_ICON);
  });

  it("renameWorkspaceProfile moves a profile to a new key, preserving its data", () => {
    const created = setActiveProfileName(
      upsertWorkspaceProfile(
        createDefaultWorkspaceProfilesState(),
        "Docs Focus",
        SNAPSHOT,
        "2026-07-19T00:00:00.000Z",
      ),
      "Docs Focus",
    );

    const renamed = renameWorkspaceProfile(created, "Docs Focus", "Docs V2");
    expect(Object.keys(renamed.profiles)).toEqual(["Docs V2"]);
    expect(renamed.profiles["Docs V2"]?.name).toBe("Docs V2");
    expect(renamed.activeProfileName).toBe("Docs V2");
  });

  it("renameWorkspaceProfile fails when the source is missing or the target already exists", () => {
    const created = upsertWorkspaceProfile(
      upsertWorkspaceProfile(
        createDefaultWorkspaceProfilesState(),
        "Docs Focus",
        SNAPSHOT,
        "2026-07-19T00:00:00.000Z",
      ),
      "Other",
      SNAPSHOT,
      "2026-07-19T00:00:00.000Z",
    );

    expect(renameWorkspaceProfile(created, "Missing", "New")).toEqual(created);
    expect(renameWorkspaceProfile(created, "Docs Focus", "Other")).toEqual(
      created,
    );
  });

  it("duplicateWorkspaceProfile deep-copies the snapshot under a new name", () => {
    const created = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "Docs Focus",
      SNAPSHOT,
      "2026-07-19T00:00:00.000Z",
    );

    const duplicated = duplicateWorkspaceProfile(
      created,
      "Docs Focus",
      "Docs Focus Copy",
      "2026-07-19T02:00:00.000Z",
    );

    expect(duplicated.profiles["Docs Focus Copy"]?.snapshot).toEqual(
      created.profiles["Docs Focus"]?.snapshot,
    );
    expect(duplicated.profiles["Docs Focus Copy"]?.snapshot).not.toBe(
      created.profiles["Docs Focus"]?.snapshot,
    );
    expect(duplicated.profiles["Docs Focus Copy"]?.settingsSnapshot).toEqual(
      created.profiles["Docs Focus"]?.settingsSnapshot,
    );
    expect(duplicated.profiles["Docs Focus Copy"]?.settingsSnapshot).not.toBe(
      created.profiles["Docs Focus"]?.settingsSnapshot,
    );
  });

  it("updates only the selected profile's full settings snapshot", () => {
    const created = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "Docs Focus",
      SNAPSHOT,
      "2026-07-19T00:00:00.000Z",
    );
    const settings = createDefaultSettingsSnapshot();
    settings.appearance.themeId = "matte-black";
    settings.density = "comfortable";
    settings.listerControlLayout = "balanced";
    settings.listerControlVisibility = "expanded";
    settings.newTabItemSeparation = "mixed";

    const updated = setProfileSettings(created, "Docs Focus", settings);
    expect(
      updated.profiles["Docs Focus"]?.settingsSnapshot.appearance.themeId,
    ).toBe("matte-black");
    expect(updated.profiles["Docs Focus"]?.settingsSnapshot.density).toBe(
      "comfortable",
    );
    expect(
      updated.profiles["Docs Focus"]?.settingsSnapshot.listerControlLayout,
    ).toBe("balanced");
    expect(
      updated.profiles["Docs Focus"]?.settingsSnapshot.listerControlVisibility,
    ).toBe("expanded");
    expect(
      updated.profiles["Docs Focus"]?.settingsSnapshot.newTabItemSeparation,
    ).toBe("mixed");
  });

  it("keeps toolbar settings isolated when switching between persisted profiles", () => {
    const workSettings = createDefaultSettingsSnapshot();
    workSettings.mainToolbarConfig = {
      schemaVersion: 2,
      enabled: true,
      displayMode: "iconAndLabel",
      items: [{
        kind: "button",
        id: "work.refresh",
        label: "Refresh work",
        icon: "refresh",
        enabled: true,
        action: { kind: "tychoCommand", commandId: "file.refresh" },
      }],
    };
    workSettings.goToAnythingSources = {
      favorites: false,
      libraries: true,
      tabGroups: false,
    };
    const personalSettings = createDefaultSettingsSnapshot();
    personalSettings.goToAnythingSources = {
      favorites: true,
      libraries: false,
      tabGroups: true,
    };
    personalSettings.mainToolbarConfig = {
      schemaVersion: 2,
      enabled: false,
      displayMode: "iconOnly",
      items: [{
        kind: "button",
        id: "personal.plugin",
        label: "Personal plugin",
        icon: "tools",
        enabled: true,
        action: { kind: "pluginCommand", commandId: "example.personal" },
      }],
    };
    const profiles = setActiveProfileName(
      upsertWorkspaceProfile(
        upsertWorkspaceProfile(
          createDefaultWorkspaceProfilesState(),
          "Work",
          SNAPSHOT,
          "2026-09-12T00:00:00.000Z",
          undefined,
          workSettings,
        ),
        "Personal",
        SNAPSHOT,
        "2026-09-12T00:00:00.000Z",
        undefined,
        personalSettings,
      ),
      "Work",
    );

    const personal = setActiveProfileName(profiles, "Personal");
    const restored = setActiveProfileName(personal, "Work");

    expect(personal.profiles.Personal?.settingsSnapshot.mainToolbarConfig).toEqual(
      personalSettings.mainToolbarConfig,
    );
    expect(restored.profiles.Work?.settingsSnapshot.mainToolbarConfig).toEqual(
      workSettings.mainToolbarConfig,
    );
    expect(personal.profiles.Personal?.settingsSnapshot.goToAnythingSources)
      .toEqual(personalSettings.goToAnythingSources);
    expect(restored.profiles.Work?.settingsSnapshot.goToAnythingSources).toEqual(
      workSettings.goToAnythingSources,
    );
  });

  it("duplicateWorkspaceProfile fails if the source is missing or target already exists", () => {
    const created = upsertWorkspaceProfile(
      createDefaultWorkspaceProfilesState(),
      "Docs Focus",
      SNAPSHOT,
      "2026-07-19T00:00:00.000Z",
    );

    expect(duplicateWorkspaceProfile(created, "Missing", "New", "t")).toEqual(
      created,
    );
    expect(
      duplicateWorkspaceProfile(created, "Docs Focus", "Docs Focus", "t"),
    ).toEqual(created);
  });

  it("serializeProfileForExport / parseImportedProfile round-trip a profile", () => {
    const withAppearance = setProfileAppearance(
      upsertWorkspaceProfile(
        createDefaultWorkspaceProfilesState(),
        "Docs Focus",
        SNAPSHOT,
        "2026-07-19T00:00:00.000Z",
      ),
      "Docs Focus",
      { accentColor: "#123456", icon: "star-full" },
    );
    const settings = createDefaultSettingsSnapshot();
    settings.listerControlLayout = "section-focus";
    settings.listerControlVisibility = "expanded";
    settings.newTabItemSeparation = "folders-first";
    settings.explorerSectionConfig = {
      order: ["trash", "places", "recent"],
      hidden: ["recent"],
    };
    settings.goToAnythingSources = {
      favorites: false,
      libraries: true,
      tabGroups: false,
    };
    settings.mainToolbarConfig = {
      schemaVersion: 2,
      enabled: true,
      displayMode: "iconAndLabel",
      items: [{
        kind: "menu",
        id: "custom.tools",
        label: "Tools",
        icon: "tools",
        enabled: true,
        children: [{
          kind: "button",
          id: "custom.tools.open",
          label: "Open",
          icon: "go-to-file",
          enabled: true,
          action: {
            kind: "executable",
            executables: { windows: "C:\\Tools\\open.exe" },
            arguments: ["${activePath}"],
            workingDirectory: "${sourcePath}",
          },
        }],
      }],
    };
    const created = setProfileSettings(withAppearance, "Docs Focus", settings);

    const exported = serializeProfileForExport(created.profiles["Docs Focus"]!);
    const parsed = parseImportedProfile(exported);

    expect(parsed?.name).toBe("Docs Focus");
    expect(parsed?.accentColor).toBe("#123456");
    expect(parsed?.icon).toBe("star-full");
    expect(parsed?.snapshot.tabs.map((tab) => tab.path)).toEqual(["/docs"]);
    expect(parsed?.settingsSnapshot).toEqual(
      created.profiles["Docs Focus"]?.settingsSnapshot,
    );
    expect(parsed?.settingsSnapshot.explorerSectionConfig).toEqual({
      order: ["trash", "places", "recent"],
      hidden: ["recent"],
    });
    expect(parsed?.settingsSnapshot.mainToolbarConfig).toEqual(
      settings.mainToolbarConfig,
    );
    expect(parsed?.settingsSnapshot.goToAnythingSources).toEqual(
      settings.goToAnythingSources,
    );
  });

  it("normalizes imported toolbar data without retaining untrusted approval fields", () => {
    const parsed = parseImportedProfile(JSON.stringify({
      name: "Imported toolbar",
      snapshot: SNAPSHOT,
      settingsSnapshot: {
        ...createDefaultSettingsSnapshot(),
        mainToolbarConfig: {
          schemaVersion: 1,
          enabled: true,
          displayMode: "iconOnly",
          approval: { executable: "/usr/bin/untrusted" },
          items: [{
            kind: "button",
            id: "portable.tool",
            label: "Portable tool",
            icon: "tools",
            enabled: true,
            action: {
              kind: "executable",
              executables: { windows: "C:\\Tools\\tool.exe", linux: "/usr/bin/tool" },
              arguments: [],
              workingDirectory: null,
              approval: true,
            },
          }],
        },
      },
    }));

    const toolbar = parsed?.settingsSnapshot.mainToolbarConfig;
    expect(toolbar).toMatchObject({
      schemaVersion: 2,
      items: [{
        id: "portable.tool",
        action: {
          executables: { windows: "C:\\Tools\\tool.exe", linux: "/usr/bin/tool" },
        },
      }],
    });
    expect(JSON.stringify(toolbar)).not.toContain("approval");
  });

  it("migrates an imported legacy profile into tab-owned presentation", () => {
    const settings = createDefaultSettingsSnapshot();
    settings.newTabItemSeparation = "files-first";
    settings.viewModeByPath = { "/docs": "icon" };

    const parsed = parseImportedProfile(
      JSON.stringify({
        name: "Legacy Docs",
        settingsSnapshot: settings,
        snapshot: {
          version: 4,
          openPaths: ["/docs"],
          activePath: "/docs",
          tabViewState: {
            "/docs": {
              sortBy: "modified",
              sortAsc: false,
              filterText: "report",
            },
          },
        },
      }),
    );

    expect(parsed?.snapshot).toMatchObject({
      version: WORKSPACE_STATE_VERSION,
      activeTabId: "tab-1",
      tabs: [
        {
          id: "tab-1",
          path: "/docs",
          presentation: {
            viewMode: "icon",
            itemSeparation: "files-first",
            sortBy: "modified",
            sortAsc: false,
            filterText: "report",
            showHidden: false,
          },
        },
      ],
    });
  });

  it("parseImportedProfile rejects malformed or incomplete JSON", () => {
    expect(parseImportedProfile("not json")).toBeNull();
    expect(parseImportedProfile("{}")).toBeNull();
    expect(parseImportedProfile(JSON.stringify({ name: "X" }))).toBeNull();
  });
});
