import { afterEach, describe, expect, it, vi } from "vitest";
import type { MainToolbarButtonItem, MainToolbarConfig } from "../../src/mainview/utils/mainToolbarConfigHelpers";

const { invoke, editor, profile } = vi.hoisted(() => ({
  invoke: vi.fn(),
  profile: vi.fn(() => "Default"),
  editor: {
    mode: () => "quick",
    busy: () => false,
    surface: () => "workspaceToolbar",
    selected: vi.fn(),
    saved: vi.fn(),
    config: vi.fn(),
    live: vi.fn(),
  },
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("../../src/mainview/state/toolbarEditorState", () => ({ editor }));
vi.mock("../../src/mainview/state/directoryTabsStore", () => ({
  directoryTabsStore: { state: { tabs: [{ id: 1, path: "/left" }], activeTabId: 1 } },
}));
vi.mock("../../src/mainview/state/fileListStore", () => ({
  fileListStore: { selectedIndices: [0] },
  filteredAndSortedEntries: () => [{ path: "/left/one" }],
}));
vi.mock("../../src/mainview/state/paneStore", () => ({
  paneStore: {
    state: { focusedPane: "secondary", orientation: "vertical", secondaryPath: "/right" },
    getSecondaryController: () => ({
      state: { selectedIndices: [0] },
      filteredAndSortedEntries: () => [{ path: "/right/two" }],
    }),
  },
}));
vi.mock("../../src/mainview/state/toastStore", () => ({
  toastStore: { show: vi.fn(), dismiss: vi.fn() },
}));
vi.mock("../../src/mainview/state/workspaceStore", () => ({
  workspaceStore: { getActiveProfileName: profile },
}));

import {
  approveToolbarExecutable,
  currentToolbarPlatform,
  executableForCurrentPlatform,
  previewToolbarExecutable,
  revokeToolbarExecutableApprovals,
} from "../../src/mainview/utils/toolbarExecutableActions";

function setTauriRuntime(enabled: boolean) {
  if (enabled) {
    Object.assign(window, { __TAURI_INTERNALS__: {} });
  } else {
    delete (window as Window & { __TAURI_INTERNALS__?: unknown })
      .__TAURI_INTERNALS__;
  }
}

afterEach(() => {
  invoke.mockReset();
  profile.mockReset();
  setTauriRuntime(false);
});

describe("Test Button program preview", () => {
  const slot = "middle+control+shift";
  function setup() {
    setTauriRuntime(true);
    const action = {
      kind: "executable" as const,
      executables: { [currentToolbarPlatform()]: "/tool" },
      arguments: ["${selectedPaths}", "${modifierKeys}"],
      workingDirectory: "${activePath}",
      launch: "detached" as const,
    };
    const item: MainToolbarButtonItem = {
      kind: "button", id: "go", label: "Go", icon: null, enabled: true,
      action: { kind: "tychoCommand", commandId: "file.refresh" },
      bindings: [{ slot, action }],
    };
    const menu = { kind: "menu" as const, id: "tools", label: "Tools", icon: null, enabled: true, children: [item] };
    const config: MainToolbarConfig = {
      schemaVersion: 2, enabled: true, displayMode: "iconOnly",
      items: [{ ...item, id: "group.density" }, menu],
    };
    editor.selected.mockReturnValue({ item });
    editor.saved.mockReturnValue(true);
    editor.config.mockReturnValue(config);
    editor.live.mockReturnValue(structuredClone(config));
    invoke.mockResolvedValueOnce({
      executable: "/tool", arguments: ["/right/two", "control", "shift"], workingDirectory: "/right", programError: null,
    });
    return { item, action, menu, preview: () => previewToolbarExecutable(item, "workspaceToolbar", slot) };
  }

  it("previews an unsaved alternate gesture using the focused pane without approval or execution", async () => {
    const { preview, action } = setup();
    editor.saved.mockReturnValue(false);
    const result = await preview();
    expect(invoke).toHaveBeenCalledExactlyOnceWith("preview_toolbar_executable", {
      action,
      context: expect.objectContaining({
        activePath: "/right", targetPath: "/left", selectedPaths: ["/right/two"], modifierKeys: ["control", "shift"],
        split: expect.objectContaining({ focused: "right", leftSelectedPaths: ["/left/one"] }),
      }),
    });
    expect(result.arguments).toEqual(["/right/two", "control", "shift"]);
    expect(result.run).toBeUndefined();
  });

  it("requires a separate explicit run, using the persisted configuration without workspace groups", async () => {
    const { preview, menu } = setup();
    invoke.mockResolvedValueOnce(true).mockResolvedValueOnce({ outcome: "launched", message: "Started." });
    const result = await preview();
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(invoke).toHaveBeenNthCalledWith(2, "toolbar_executable_approved", {
      request: { itemId: "go", executablePath: "/tool", profileName: "Default", launch: "detached", slot, surface: "workspaceToolbar" },
    });
    await result.run!();
    expect(invoke).toHaveBeenNthCalledWith(3, "invoke_toolbar_executable", {
      request: expect.objectContaining({
        itemId: "go", slot, surface: "workspaceToolbar", profileName: "Default",
        configuration: expect.objectContaining({ items: [menu] }),
        context: result.context,
      }),
    });
    await expect(result.run!()).rejects.toThrow("Preview again");
    expect(invoke).toHaveBeenCalledTimes(3);
  });

  it("never automatically approves a saved program", async () => {
    const { preview } = setup();
    invoke.mockResolvedValueOnce(false);
    expect((await preview()).run).toBeUndefined();
    expect(invoke.mock.calls.map(([command]) => command)).toEqual([
      "preview_toolbar_executable", "toolbar_executable_approved",
    ]);
  });

  it.each(["profile", "draft", "parent", "toolbar", "program"])("blocks stale tests after a %s change", async (change) => {
    const { preview, item, menu, action } = setup();
    invoke.mockResolvedValueOnce(true);
    const result = await preview();
    if (change === "profile") profile.mockReturnValue("Other");
    if (change === "draft") editor.selected.mockReturnValue({ item: { ...item, label: "Different" } });
    if (change === "parent") menu.enabled = false;
    if (change === "toolbar") editor.live.mockReturnValue({ ...editor.config(), enabled: false });
    if (change === "program") {
      const changed = { ...item, bindings: [{ slot, action: { ...action, arguments: ["other"] } }] };
      editor.live.mockReturnValue({ ...editor.config(), items: [changed] });
    }
    await expect(result.run!()).rejects.toThrow("Preview again");
    expect(invoke).toHaveBeenCalledTimes(2);
  });
});

describe("toolbar executable actions", () => {
  it("selects only the executable for the current platform", () => {
    const executables = {
      windows: "C:\\Tools\\tool.exe",
      linux: "/usr/bin/tool",
      macos: "/Applications/Tool.app/Contents/MacOS/tool",
    };

    expect(executableForCurrentPlatform(executables)).toBe(
      executables[currentToolbarPlatform()],
    );
  });

  it("rejects approval outside the desktop runtime", async () => {
    await expect(
      approveToolbarExecutable("tools.external", "C:\\Tools\\tool.exe"),
    ).rejects.toThrow("desktop app");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("keys approvals by toolbar surface and launch mode", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValue(undefined);

    await approveToolbarExecutable("bc.folders", "/usr/bin/bcompare", {
      surface: "paneActionBar",
      launch: "detached",
      slot: "middle+alt",
    });

    expect(invoke).toHaveBeenCalledWith("approve_toolbar_executable", {
      request: expect.objectContaining({ surface: "paneActionBar", launch: "detached", slot:"middle+alt" }),
    });
  });

  it("forwards approval and revocation through typed IPC arguments", async () => {
    setTauriRuntime(true);
    invoke.mockResolvedValue(undefined);

    await approveToolbarExecutable("tools.external", "C:\\Tools\\tool.exe");
    await revokeToolbarExecutableApprovals("Default");

    expect(invoke).toHaveBeenNthCalledWith(1, "approve_toolbar_executable", {
      request: {
        profileName: "Default",
        itemId: "tools.external",
        executablePath: "C:\\Tools\\tool.exe",
        surface: "mainToolbar",
        launch: "contained",
        slot: "primary",
      },
    });
    expect(invoke).toHaveBeenNthCalledWith(
      2,
      "revoke_toolbar_executable_approvals",
      { profileName: "Default" },
    );
  });
});