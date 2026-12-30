import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDefaultPaneActionBarConfig } from "../../src/mainview/utils/mainToolbarConfigHelpers";
import { defaultComparisonSettings } from "../../src/mainview/utils/comparisonActions";
import {
  clampThumbnailSize,
  createDefaultSettingsSnapshot,
  DEFAULT_THUMBNAIL_SIZE,
  getViewModeForPath,
  MAX_THUMBNAIL_SIZE,
  MIN_THUMBNAIL_SIZE,
  normalizeSettingsSnapshot,
  SETTINGS_STATE_VERSION,
  setViewModeForPath,
} from "../../src/mainview/utils/settingsStoreHelpers";

// The default terminal profiles are OS-dependent (Windows gets PowerShell +
// Command Prompt presets; other platforms get a single generic shell entry).
// Force Windows detection so these expectations are deterministic regardless
// of which OS actually runs the test suite.
beforeAll(() => {
  vi.stubGlobal("navigator", {
    ...navigator,
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("createDefaultSettingsSnapshot", () => {
  it("defaults to compact density and an empty view-mode map", () => {
    expect(createDefaultSettingsSnapshot()).toEqual({
      version: SETTINGS_STATE_VERSION,
      dockTabLabels: "auto",
      panelVisibility: { sidebarFit: "last", collect: "active", diamonds: "active", tuckedIndicator: true },
      folderSizeMode: "manual",
      dateFormat: "locale",
      keymap: "vscode",
      keybindingOverrides: [],
      functionKeyBar: "auto",
      mainToolbarPlacement: "separate",
      windowControlsMode: "auto",
      goToAnythingSources: {
        favorites: true,
        libraries: true,
        tabGroups: true,
      },
      explorerTreeFollowMode: "keep-following",
      explorerTreeScrollIntoView: true,
      explorerSectionConfig: {
        order: [],
        hidden: [],
      },
      density: "compact",
      listerControlLayout: "clean",
      listerControlVisibility: "standard",
      newTabItemSeparation: "sections",
      appearance: {
        source: "tycho",
        themeId: "dense-power-user",
        uiFontFamily: null,
        monospaceFontFamily: null,
        radiusPreset: "subtle",
      },
      iconTheme: {
        fileIconThemeId: "monochrome",
        productIconThemeId: "codicons",
      },
      extensionRegistry: {
        enabled: false,
        url: "https://open-vsx.org",
      },
      openWithAssociations: {},
      contextMenu: {
        experience: "tycho-rendered",
        providerSources: {
          tycho: true,
          "windows-shell": true,
          "kde-services": true,
          "gnome-gio": true,
          "mac-services": true,
          plugin: false,
        },
        providerPresentations: {
          tycho: "inherit",
          "windows-shell": "inherit",
          "kde-services": "inherit",
          "gnome-gio": "inherit",
          "mac-services": "inherit",
          plugin: "hidden",
        },
        promotedActionLimit: 3,
      },
      viewModeByPath: {},
      thumbnailSize: DEFAULT_THUMBNAIL_SIZE,
      showTabActionsButton: true,
      showSplitCloseButton: false,
      restoreSplitWorkspace: true,
      paneFeedbackEnabled: true,
      fileDragFromWholeRow: false,
      paneFeedbackColor: null,
      terminalShellPath: null,
      terminalProfiles: [
        {
          id: "powershell",
          name: "PowerShell",
          shellPath: "powershell.exe",
          shellArgs: [],
        },
        {
          id: "cmd",
          name: "Command Prompt",
          shellPath: "cmd.exe",
          shellArgs: [],
        },
      ],
      activeTerminalProfileId: "powershell",
      terminalFontSize: 13,
      closeTerminalPanelWhenEmpty: true,
      terminalFontFamily: null,
      terminalLineHeight: 1,
      activityHistoryRetention: 50,
      activityBarConfig: {
        order: [
          "file-tree",
          "search",
          "git",
          "details",
          "preview",
          "tasks",
          "history",
          "help",
          "library",
        ],
        hidden: ["git"],
        icons: {},
      },
      mainToolbarConfig: {
        schemaVersion: 2,
        enabled: true,
        displayMode: "iconOnly",
        items: [
          expect.objectContaining({ id: "command.file.newFolder" }),
          expect.objectContaining({ id: "command.file.newFile" }),
          expect.objectContaining({ kind: "separator" }),
          expect.objectContaining({ id: "command.edit.copyTo" }),
          expect.objectContaining({ id: "command.edit.moveTo" }),
          expect.objectContaining({ kind: "separator" }),
          expect.objectContaining({ id: "command.terminal.openHere" }),
          expect.objectContaining({ id: "command.developer.openInVSCode" }),
          expect.objectContaining({ kind: "separator" }),
          expect.objectContaining({ id: "command.edit.rename" }),
          expect.objectContaining({ id: "command.edit.delete" }),
          expect.objectContaining({ kind: "separator" }),
          expect.objectContaining({ id: "command.view.swapPanes" }),
        ],
      },
      paneActionBarConfig: createDefaultPaneActionBarConfig(),
      comparison: defaultComparisonSettings(),
      workspaceToolbarConfig: {
        enabled: false,
        hidden: [],
      },
      statusBarSegments: {
        selection: false,
        sortView: false,
        profile: true,
        operations: true,
        keymap: true,
        goTo: true,
        activity: true,
        git: false,
      },
      fileListColumns: ["name", "type", "modified", "size"],
    });
  });
});

describe("normalizeSettingsSnapshot", () => {
  it("migrates comparison preferences without freezing the recommended level or importing arbitrary pins", () => {
    expect(normalizeSettingsSnapshot({ version: 24 }).comparison.level).toBe("recommended");
    const comparison = normalizeSettingsSnapshot({
      comparison: {
        level: "full", layout: "group", defaultAction: "remember", memory: "session",
        lastAction: "folders", pins: ["quick", "quick", "file.delete", "files"], path: "/tmp",
      },
    }).comparison;
    expect(comparison).toEqual({
      level: "full", layout: "group", defaultAction: "remember", memory: "session",
      lastAction: null, pins: ["quick", "files"], labels: true, placement: "inside", lastPlacement: "inside", desktopFirst: true,
      textFileKiB: 2048, textLines: 25000,
    });
    expect(normalizeSettingsSnapshot({
      comparison: { ...comparison, memory: "profile", lastAction: "quick", pins: [] },
    }).comparison).toMatchObject({ lastAction: "quick", pins: [] });
  });

  it("falls back to defaults for non-object input", () => {
    expect(normalizeSettingsSnapshot(null)).toEqual(
      createDefaultSettingsSnapshot(),
    );
    expect(normalizeSettingsSnapshot(undefined)).toEqual(
      createDefaultSettingsSnapshot(),
    );
    expect(normalizeSettingsSnapshot("garbage")).toEqual(
      createDefaultSettingsSnapshot(),
    );
  });

  it("rejects an invalid density and falls back to compact", () => {
    const result = normalizeSettingsSnapshot({ density: "ultra-dense" });
    expect(result.density).toBe("compact");
  });

  it("migrates older profiles and normalizes Explorer section preferences", () => {
    expect(normalizeSettingsSnapshot({ version: 19 }).explorerSectionConfig).toEqual({
      order: [],
      hidden: [],
    });
    expect(
      normalizeSettingsSnapshot({
        version: 20,
        explorerSectionConfig: {
          order: [" recent ", "places", "recent", null],
          hidden: ["trash", "trash", "future-section"],
        },
      }).explorerSectionConfig,
    ).toEqual({
      order: ["recent", "places"],
      hidden: ["trash", "future-section"],
    });
  });

  it("defaults the tab actions button to visible and preserves an explicit choice", () => {
    expect(
      normalizeSettingsSnapshot({ version: 20 }).showTabActionsButton,
    ).toBe(true);
    expect(
      normalizeSettingsSnapshot({
        version: SETTINGS_STATE_VERSION,
        showTabActionsButton: false,
      }).showTabActionsButton,
    ).toBe(false);
  });

  it("normalizes remembered Open With associations by extension", () => {
    const result = normalizeSettingsSnapshot({
      openWithAssociations: {
        ".TXT": {
          applicationId: "org.gnome.TextEditor.desktop",
          applicationName: "Text Editor",
        },
        "bad extension": {
          applicationId: "ignored.desktop",
          applicationName: "Ignored",
        },
      },
    });
    expect(result.openWithAssociations).toEqual({
      txt: {
        applicationId: "org.gnome.TextEditor.desktop",
        applicationName: "Text Editor",
      },
    });
  });

  it("migrates existing profiles to safe context-menu defaults", () => {
    expect(normalizeSettingsSnapshot({ version: 15 }).contextMenu).toEqual({
      experience: "tycho-rendered",
      providerSources: {
        tycho: true,
        "windows-shell": true,
        "kde-services": true,
        "gnome-gio": true,
        "mac-services": true,
        plugin: false,
      },
      providerPresentations: {
        tycho: "inherit",
        "windows-shell": "inherit",
        "kde-services": "inherit",
        "gnome-gio": "inherit",
        "mac-services": "inherit",
        plugin: "hidden",
      },
      promotedActionLimit: 3,
    });
  });

  it("normalizes context-menu preferences field-by-field", () => {
    expect(
      normalizeSettingsSnapshot({
        contextMenu: {
          experience: "hybrid",
          providerSources: {
            tycho: false,
            "windows-shell": false,
            plugin: true,
          },
          providerPresentations: {
            "windows-shell": "submenu",
            plugin: "invalid",
          },
          promotedActionLimit: 8,
        },
      }).contextMenu,
    ).toEqual({
      experience: "hybrid",
      providerSources: {
        tycho: true,
        "windows-shell": false,
        "kde-services": true,
        "gnome-gio": true,
        "mac-services": true,
        plugin: true,
      },
      providerPresentations: {
        tycho: "inherit",
        "windows-shell": "submenu",
        "kde-services": "inherit",
        "gnome-gio": "inherit",
        "mac-services": "inherit",
        plugin: "hidden",
      },
      promotedActionLimit: 3,
    });
  });

  it("normalizes appearance settings while preserving installed theme IDs", () => {
    const result = normalizeSettingsSnapshot({
      appearance: {
        source: "omarchy",
        themeId: "  local-custom  ",
        uiFontFamily: "  Inter  ",
        monospaceFontFamily: "   ",
        radiusPreset: "rounded",
      },
    });
    expect(result.appearance).toEqual({
      source: "omarchy",
      themeId: "local-custom",
      uiFontFamily: "Inter",
      monospaceFontFamily: null,
      radiusPreset: "rounded",
    });
  });

  it("falls back invalid appearance source and radius values", () => {
    const result = normalizeSettingsSnapshot({
      appearance: {
        source: "remote",
        themeId: "   ",
        radiusPreset: "pill",
      },
    });
    expect(result.appearance.source).toBe("tycho");
    expect(result.appearance.themeId).toBe("dense-power-user");
    expect(result.appearance.radiusPreset).toBe("subtle");
  });

  it("accepts a valid density", () => {
    const result = normalizeSettingsSnapshot({ density: "spacious" });
    expect(result.density).toBe("spacious");
  });

  it("normalizes the Explorer follow mode", () => {
    expect(
      normalizeSettingsSnapshot({ explorerTreeFollowMode: "respect-collapse" })
        .explorerTreeFollowMode,
    ).toBe("respect-collapse");
    expect(
      normalizeSettingsSnapshot({ explorerTreeFollowMode: "invalid" })
        .explorerTreeFollowMode,
    ).toBe("keep-following");
    expect(
      normalizeSettingsSnapshot({ version: 16 }).explorerTreeFollowMode,
    ).toBe("keep-following");
  });

  it("normalizes whether Explorer following scrolls the highlight into view", () => {
    expect(
      normalizeSettingsSnapshot({ explorerTreeScrollIntoView: false })
        .explorerTreeScrollIntoView,
    ).toBe(false);
    expect(
      normalizeSettingsSnapshot({ explorerTreeScrollIntoView: "no" })
        .explorerTreeScrollIntoView,
    ).toBe(true);
    expect(
      normalizeSettingsSnapshot({ version: 17 }).explorerTreeScrollIntoView,
    ).toBe(true);
  });

  it("migrates v11 snapshots with safe lister defaults", () => {
    const result = normalizeSettingsSnapshot({
      version: 11,
      density: "comfortable",
    });

    expect(result.version).toBe(SETTINGS_STATE_VERSION);
    expect(result.restoreSplitWorkspace).toBe(true);
    expect(result.listerControlLayout).toBe("clean");
    expect(result.listerControlVisibility).toBe("standard");
    expect(result.newTabItemSeparation).toBe("sections");
    expect(result.density).toBe("comfortable");
    expect(result.mainToolbarConfig.enabled).toBe(true);
  });

  it("migrates legacy snapshots with the hidden workspace toolbar default", () => {
    const result = normalizeSettingsSnapshot({ version: 18, density: "compact" });
    expect(result.version).toBe(SETTINGS_STATE_VERSION);
    expect(result.workspaceToolbarConfig).toEqual({ enabled: false, hidden: [] });
    expect(result.mainToolbarPlacement).toBe("separate");
  });

  it("preserves explicit workspace toolbar and placement settings", () => {
    const result = normalizeSettingsSnapshot({
      workspaceToolbarConfig: { enabled: true, hidden: [] },
      mainToolbarPlacement: "titlebar",
    });
    expect(result.workspaceToolbarConfig).toEqual({ enabled: true, hidden: [] });
    expect(result.mainToolbarPlacement).toBe("titlebar");
  });

  it("normalizes the platform window controls mode", () => {
    expect(
      normalizeSettingsSnapshot({ windowControlsMode: "hide" })
        .windowControlsMode,
    ).toBe("hide");
    expect(
      normalizeSettingsSnapshot({ windowControlsMode: "invalid" })
        .windowControlsMode,
    ).toBe("auto");
  });

  it("normalizes dock tab labels, defaulting to automatic", () => {
    for (const value of ["auto", "icons", "text", "both"] as const) {
      expect(
        normalizeSettingsSnapshot({ dockTabLabels: value }).dockTabLabels,
      ).toBe(value);
    }
    expect(
      normalizeSettingsSnapshot({ dockTabLabels: "huge" }).dockTabLabels,
    ).toBe("auto");
    expect(normalizeSettingsSnapshot({}).dockTabLabels).toBe("auto");
  });

  it("normalizes Go to Anything source preferences per workspace profile", () => {
    expect(
      normalizeSettingsSnapshot({
        goToAnythingSources: {
          favorites: false,
          libraries: true,
          tabGroups: "disabled",
        },
      }).goToAnythingSources,
    ).toEqual({
      favorites: false,
      libraries: true,
      tabGroups: true,
    });
  });

  it("normalizes malformed workspace toolbar config without dropping known groups", () => {
    const result = normalizeSettingsSnapshot({
      workspaceToolbarConfig: {
        enabled: false,
        hidden: ["density", "density", "not-a-group"],
      },
    });

    expect(result.workspaceToolbarConfig).toEqual({
      enabled: false,
      hidden: ["density"],
    });
  });

  it("migrates malformed legacy toolbar settings into schema version 1", () => {
    const result = normalizeSettingsSnapshot({
      mainToolbarConfig: {
        enabled: false,
        displayMode: "icon-label",
        order: ["edit.copy", "unknown", "edit.copy"],
        hidden: ["edit.delete", "unknown", "edit.delete"],
      },
    });

    expect(result.mainToolbarConfig).toEqual({
      schemaVersion: 2,
      enabled: false,
      displayMode: "iconAndLabel",
      items: [
        expect.objectContaining({ id: "command.edit.copy" }),
        expect.objectContaining({ id: "command.file.newFile" }),
        expect.objectContaining({ id: "command.file.newFolder" }),
        expect.objectContaining({ id: "command.file.refresh" }),
        expect.objectContaining({ id: "command.edit.rename" }),
        expect.objectContaining({ id: "command.edit.cut" }),
        expect.objectContaining({ id: "command.edit.paste" }),
        expect.objectContaining({ id: "command.view.toggleSplit" }),
      ],
    });
  });

  it("normalizes valid lister settings independently from density", () => {
    const result = normalizeSettingsSnapshot({
      density: "spacious",
      listerControlLayout: "inspector",
      listerControlVisibility: "minimal",
      newTabItemSeparation: "files-first",
    });

    expect(result.density).toBe("spacious");
    expect(result.listerControlLayout).toBe("inspector");
    expect(result.listerControlVisibility).toBe("minimal");
    expect(result.newTabItemSeparation).toBe("files-first");
  });

  it("falls back invalid lister settings field-by-field", () => {
    const result = normalizeSettingsSnapshot({
      listerControlLayout: "toolbar",
      listerControlVisibility: "automatic",
      newTabItemSeparation: "grouped",
    });

    expect(result.listerControlLayout).toBe("clean");
    expect(result.listerControlVisibility).toBe("standard");
    expect(result.newTabItemSeparation).toBe("sections");
  });

  it("falls back safely for unsupported future settings versions", () => {
    expect(
      normalizeSettingsSnapshot({
        version: SETTINGS_STATE_VERSION + 1,
        density: "spacious",
        listerControlLayout: "inspector",
      }),
    ).toEqual(createDefaultSettingsSnapshot());
  });

  it("defaults icon theme to the built-ins when the field is missing (v9→v10)", () => {
    const result = normalizeSettingsSnapshot({ version: 9, density: "compact" });
    expect(result.iconTheme).toEqual({
      fileIconThemeId: "monochrome",
      productIconThemeId: "codicons",
    });
  });

  it("keeps registry access disabled when normalizing a v10 snapshot", () => {
    const result = normalizeSettingsSnapshot({ version: 10, density: "compact" });
    expect(result.version).toBe(SETTINGS_STATE_VERSION);
    expect(result.extensionRegistry).toEqual({
      enabled: false,
      url: "https://open-vsx.org",
    });
  });

  it("accepts HTTPS and loopback HTTP registry origins only", () => {
    expect(
      normalizeSettingsSnapshot({
        extensionRegistry: {
          enabled: true,
          url: "https://registry.example.test/",
        },
      }).extensionRegistry,
    ).toEqual({ enabled: true, url: "https://registry.example.test" });
    expect(
      normalizeSettingsSnapshot({
        extensionRegistry: {
          enabled: true,
          url: "http://127.0.0.1:9876",
        },
      }).extensionRegistry,
    ).toEqual({ enabled: true, url: "http://127.0.0.1:9876" });
  });

  it("rejects unsafe registry URLs while preserving the enabled preference", () => {
    for (const url of [
      "http://registry.example.test",
      "https://registry.example.test/path",
      "https://user:secret@registry.example.test",
      "https://registry.example.test?query=yes",
      "https://registry.example.test#fragment",
      "not a url",
    ]) {
      expect(
        normalizeSettingsSnapshot({
          extensionRegistry: { enabled: true, url },
        }).extensionRegistry,
      ).toEqual({ enabled: true, url: "https://open-vsx.org" });
    }
  });

  it("preserves valid icon theme ids and trims whitespace", () => {
    const result = normalizeSettingsSnapshot({
      iconTheme: {
        fileIconThemeId: "  vscode-icons  ",
        productIconThemeId: "none",
      },
    });
    expect(result.iconTheme).toEqual({
      fileIconThemeId: "vscode-icons",
      productIconThemeId: "none",
    });
  });

  it("falls back invalid icon theme ids to the built-ins", () => {
    const result = normalizeSettingsSnapshot({
      iconTheme: { fileIconThemeId: "   ", productIconThemeId: 42 },
    });
    expect(result.iconTheme).toEqual({
      fileIconThemeId: "monochrome",
      productIconThemeId: "codicons",
    });
  });

  it("drops non-view-mode entries and keeps valid ones from viewModeByPath", () => {
    const result = normalizeSettingsSnapshot({
      density: "comfortable",
      viewModeByPath: {
        "/home/docs": "icon",
        "/home/bad": "not-a-mode",
        "  ": "grid",
        "/home/tree": "tree",
      },
    });

    expect(result).toEqual({
      version: SETTINGS_STATE_VERSION,
      dockTabLabels: "auto",
      panelVisibility: { sidebarFit: "last", collect: "active", diamonds: "active", tuckedIndicator: true },
      folderSizeMode: "manual",
      dateFormat: "locale",
      keymap: "vscode",
      keybindingOverrides: [],
      functionKeyBar: "auto",
      mainToolbarPlacement: "separate",
      windowControlsMode: "auto",
      goToAnythingSources: {
        favorites: true,
        libraries: true,
        tabGroups: true,
      },
      explorerTreeFollowMode: "keep-following",
      explorerTreeScrollIntoView: true,
      explorerSectionConfig: {
        order: [],
        hidden: [],
      },
      density: "comfortable",
      listerControlLayout: "clean",
      listerControlVisibility: "standard",
      newTabItemSeparation: "sections",
      appearance: {
        source: "tycho",
        themeId: "dense-power-user",
        uiFontFamily: null,
        monospaceFontFamily: null,
        radiusPreset: "subtle",
      },
      iconTheme: {
        fileIconThemeId: "monochrome",
        productIconThemeId: "codicons",
      },
      extensionRegistry: {
        enabled: false,
        url: "https://open-vsx.org",
      },
      openWithAssociations: {},
      contextMenu: createDefaultSettingsSnapshot().contextMenu,
      viewModeByPath: {
        "/home/docs": "icon",
        "/home/tree": "tree",
      },
      thumbnailSize: DEFAULT_THUMBNAIL_SIZE,
      showTabActionsButton: true,
      showSplitCloseButton: false,
      restoreSplitWorkspace: true,
      paneFeedbackEnabled: true,
      fileDragFromWholeRow: false,
      paneFeedbackColor: null,
      terminalShellPath: null,
      terminalProfiles: createDefaultSettingsSnapshot().terminalProfiles,
      activeTerminalProfileId: "powershell",
      terminalFontSize: 13,
      closeTerminalPanelWhenEmpty: true,
      terminalFontFamily: null,
      terminalLineHeight: 1,
      activityHistoryRetention: 50,
      activityBarConfig: {
        order: [
          "file-tree",
          "search",
          "git",
          "details",
          "preview",
          "tasks",
          "history",
          "help",
          "library",
        ],
        hidden: ["git"],
        icons: {},
      },
      mainToolbarConfig: createDefaultSettingsSnapshot().mainToolbarConfig,
      paneActionBarConfig: createDefaultPaneActionBarConfig(),
      comparison: defaultComparisonSettings(),
      workspaceToolbarConfig: createDefaultSettingsSnapshot().workspaceToolbarConfig,
      statusBarSegments: {
        selection: false,
        sortView: false,
        profile: true,
        operations: true,
        keymap: true,
        goTo: true,
        activity: true,
        git: false,
      },
      fileListColumns: ["name", "type", "modified", "size"],
    });
  });

  it("ignores a non-object viewModeByPath", () => {
    const result = normalizeSettingsSnapshot({ viewModeByPath: ["nope"] });
    expect(result.viewModeByPath).toEqual({});
  });

  it("drops the retired showPathActionButtons setting from stored snapshots", () => {
    const result = normalizeSettingsSnapshot({
      showPathActionButtons: false,
      showSplitCloseButton: true,
    });
    expect(result).not.toHaveProperty("showPathActionButtons");
    expect(result.showSplitCloseButton).toBe(true);
  });

  it("normalizes split-pane feedback preferences", () => {
    const customized = normalizeSettingsSnapshot({
      paneFeedbackEnabled: false,
      paneFeedbackColor: "  #A1B2C3  ",
    });
    expect(customized.paneFeedbackEnabled).toBe(false);
    expect(customized.paneFeedbackColor).toBe("#a1b2c3");

    const invalid = normalizeSettingsSnapshot({
      paneFeedbackEnabled: "yes",
      paneFeedbackColor: "blue",
    });
    expect(invalid.paneFeedbackEnabled).toBe(true);
    expect(invalid.paneFeedbackColor).toBeNull();
  });

  it("accepts a valid terminalShellPath", () => {
    const result = normalizeSettingsSnapshot({ terminalShellPath: "/bin/zsh" });
    expect(result.terminalShellPath).toBe("/bin/zsh");
  });

  it("normalizes a blank terminalShellPath to null", () => {
    const result = normalizeSettingsSnapshot({ terminalShellPath: "   " });
    expect(result.terminalShellPath).toBeNull();
  });

  it("rejects a non-string terminalShellPath", () => {
    const result = normalizeSettingsSnapshot({ terminalShellPath: 42 });
    expect(result.terminalShellPath).toBeNull();
  });

  it("normalizes terminal profiles and active profile id", () => {
    const result = normalizeSettingsSnapshot({
      terminalProfiles: [
        {
          id: "custom",
          name: "Custom Shell",
          shellPath: "pwsh.exe",
          shellArgs: ["-NoLogo", 42, "  "],
        },
      ],
      activeTerminalProfileId: "custom",
    });

    expect(result.terminalProfiles).toEqual([
      {
        id: "custom",
        name: "Custom Shell",
        shellPath: "pwsh.exe",
        shellArgs: ["-NoLogo"],
      },
    ]);
    expect(result.activeTerminalProfileId).toBe("custom");
  });

  it("accepts a valid terminalFontSize", () => {
    const result = normalizeSettingsSnapshot({ terminalFontSize: 16 });
    expect(result.terminalFontSize).toBe(16);
  });

  it("falls back to the default terminalFontSize when out of range or invalid", () => {
    expect(normalizeSettingsSnapshot({ terminalFontSize: 2 }).terminalFontSize).toBe(13);
    expect(normalizeSettingsSnapshot({ terminalFontSize: 100 }).terminalFontSize).toBe(13);
    expect(normalizeSettingsSnapshot({ terminalFontSize: "big" }).terminalFontSize).toBe(13);
  });

  it("accepts a valid terminalFontFamily", () => {
    const result = normalizeSettingsSnapshot({ terminalFontFamily: "Fira Code" });
    expect(result.terminalFontFamily).toBe("Fira Code");
  });

  it("falls back to null terminalFontFamily when blank or invalid", () => {
    expect(normalizeSettingsSnapshot({ terminalFontFamily: "   " }).terminalFontFamily).toBeNull();
    expect(normalizeSettingsSnapshot({ terminalFontFamily: 42 }).terminalFontFamily).toBeNull();
    expect(normalizeSettingsSnapshot({}).terminalFontFamily).toBeNull();
  });

  it("accepts a valid terminalLineHeight", () => {
    const result = normalizeSettingsSnapshot({ terminalLineHeight: 1.4 });
    expect(result.terminalLineHeight).toBe(1.4);
  });

  it("falls back to the default terminalLineHeight when out of range or invalid", () => {
    expect(normalizeSettingsSnapshot({ terminalLineHeight: 0.1 }).terminalLineHeight).toBe(1.0);
    expect(normalizeSettingsSnapshot({ terminalLineHeight: 5 }).terminalLineHeight).toBe(1.0);
    expect(normalizeSettingsSnapshot({ terminalLineHeight: "tall" }).terminalLineHeight).toBe(1.0);
  });

  it("normalizes panel preferences independently and preserves valid profile choices", () => {
    const panelVisibility = { sidebarFit: "folders", collect: "visible", diamonds: "never", tuckedIndicator: false };
    expect(normalizeSettingsSnapshot({ panelVisibility }).panelVisibility).toEqual(panelVisibility);
    expect(normalizeSettingsSnapshot({
      panelVisibility: { ...panelVisibility, sidebarFit: "bad", diamonds: null, tuckedIndicator: "false" },
    }).panelVisibility).toEqual({ sidebarFit: "last", collect: "visible", diamonds: "active", tuckedIndicator: true });
  });

  it("accepts a valid activityHistoryRetention", () => {
    const result = normalizeSettingsSnapshot({ activityHistoryRetention: 100 });
    expect(result.activityHistoryRetention).toBe(100);
  });

  it("falls back to the default activityHistoryRetention when out of range or invalid", () => {
    expect(normalizeSettingsSnapshot({ activityHistoryRetention: 1 }).activityHistoryRetention).toBe(50);
    expect(normalizeSettingsSnapshot({ activityHistoryRetention: 10000 }).activityHistoryRetention).toBe(50);
    expect(normalizeSettingsSnapshot({ activityHistoryRetention: "lots" }).activityHistoryRetention).toBe(50);
  });

  it("falls back to the default activityBarConfig for invalid input", () => {
    const result = normalizeSettingsSnapshot({ activityBarConfig: "garbage" });
    expect(result.activityBarConfig).toEqual({
      order: [
        "file-tree",
        "search",
        "git",
        "details",
        "preview",
        "tasks",
        "history",
        "help",
        "library",
      ],
      hidden: ["git"],
      icons: {},
    });
  });

  it("preserves a valid activityBarConfig and drops invalid entries", () => {
    const result = normalizeSettingsSnapshot({
      activityBarConfig: {
        order: ["search", "file-tree", "not-a-module"],
        hidden: ["search", "not-a-module"],
        icons: { search: "star-full", details: "not-a-choice" },
      },
    });
    expect(result.activityBarConfig.order).toEqual([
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
    expect(result.activityBarConfig.hidden).toEqual(["search"]);
    expect(result.activityBarConfig.icons).toEqual({ search: "star-full" });
  });

  it("falls back to default statusBarSegments for invalid input", () => {
    const result = normalizeSettingsSnapshot({ statusBarSegments: "garbage" });
    expect(result.statusBarSegments).toEqual({
      selection: false,
      sortView: false,
      profile: true,
      operations: true,
      keymap: true,
      goTo: true,
      activity: true,
      git: false,
    });
  });

  it("normalizes partial/invalid statusBarSegments, keeping valid keys", () => {
    const result = normalizeSettingsSnapshot({
      statusBarSegments: { selection: true, git: "nope", extra: true },
    });
    expect(result.statusBarSegments).toEqual({
      selection: true,
      sortView: false,
      profile: true,
      operations: true,
      keymap: true,
      goTo: true,
      activity: true,
      git: false,
    });
  });

  it("keeps a stored Git segment choice", () => {
    const result = normalizeSettingsSnapshot({
      statusBarSegments: { git: true },
    });
    expect(result.statusBarSegments.git).toBe(true);
  });
});

describe("setViewModeForPath / getViewModeForPath", () => {
  it("sets and retrieves a view mode for a given path", () => {
    const base = createDefaultSettingsSnapshot();
    const next = setViewModeForPath(base, "/home/docs", "grid");
    expect(getViewModeForPath(next, "/home/docs")).toBe("grid");
    // original snapshot is untouched (pure function)
    expect(getViewModeForPath(base, "/home/docs")).toBe("list");
  });

  it("defaults to list for a path with no stored view mode", () => {
    const snapshot = createDefaultSettingsSnapshot();
    expect(getViewModeForPath(snapshot, "/never/seen")).toBe("list");
  });

  it("defaults to list when path is null", () => {
    const snapshot = createDefaultSettingsSnapshot();
    expect(getViewModeForPath(snapshot, null)).toBe("list");
  });

  it("persists the thumbnail view mode through normalization", () => {
    const next = setViewModeForPath(
      createDefaultSettingsSnapshot(),
      "/photos",
      "thumbnail",
    );
    const restored = normalizeSettingsSnapshot(
      JSON.parse(JSON.stringify(next)),
    );
    expect(getViewModeForPath(restored, "/photos")).toBe("thumbnail");
  });
});

describe("thumbnailSize", () => {
  it("defaults to the medium size", () => {
    expect(createDefaultSettingsSnapshot().thumbnailSize).toBe(
      DEFAULT_THUMBNAIL_SIZE,
    );
    expect(normalizeSettingsSnapshot({}).thumbnailSize).toBe(
      DEFAULT_THUMBNAIL_SIZE,
    );
  });

  it("clamps persisted values into the supported range", () => {
    expect(normalizeSettingsSnapshot({ thumbnailSize: 9999 }).thumbnailSize).toBe(
      MAX_THUMBNAIL_SIZE,
    );
    expect(normalizeSettingsSnapshot({ thumbnailSize: 1 }).thumbnailSize).toBe(
      MIN_THUMBNAIL_SIZE,
    );
    expect(normalizeSettingsSnapshot({ thumbnailSize: 150.6 }).thumbnailSize).toBe(
      151,
    );
    expect(
      normalizeSettingsSnapshot({ thumbnailSize: "big" }).thumbnailSize,
    ).toBe(DEFAULT_THUMBNAIL_SIZE);
  });

  it("falls back to the default for non-finite values", () => {
    expect(clampThumbnailSize(Number.NaN)).toBe(DEFAULT_THUMBNAIL_SIZE);
  });
});
