import { afterEach, describe, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("../../src/mainview/state/directoryTabsStore", () => ({
  directoryTabsStore: { state: { tabs: [], activeTabId: null } },
}));
vi.mock("../../src/mainview/state/fileListStore", () => ({
  fileListStore: { selectedIndices: [] },
  filteredAndSortedEntries: () => [],
}));
vi.mock("../../src/mainview/state/paneStore", () => ({
  paneStore: {
    state: { focusedPane: "primary", orientation: "single" },
  },
}));
vi.mock("../../src/mainview/state/toastStore", () => ({
  toastStore: { show: vi.fn(), dismiss: vi.fn() },
}));
vi.mock("../../src/mainview/state/workspaceStore", () => ({
  workspaceStore: { getActiveProfileName: () => "Default" },
}));

import {
  approveToolbarExecutable,
  currentToolbarPlatform,
  executableForCurrentPlatform,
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
  setTauriRuntime(false);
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