import { invoke } from "@tauri-apps/api/core";
import { directoryTabsStore } from "../state/directoryTabsStore";
import {
  fileListStore,
  filteredAndSortedEntries,
} from "../state/fileListStore";
import { paneStore } from "../state/paneStore";
import { toastStore } from "../state/toastStore";
import { editor } from "../state/toolbarEditorState";
import { workspaceStore } from "../state/workspaceStore";
import type {
  SplitPaneContext,
  ToolbarActionContext,
  ToolbarExecutionResult,
  ToolbarSurface,
} from "../../types/tauri.types";
import {
  hasExactStructure,
  usesSplitVariables,
  type MainToolbarButtonItem,
  type MainToolbarConfig,
  type MainToolbarItem,
  type MainToolbarLaunchMode,
  type MainToolbarPlatformExecutables,
} from "./mainToolbarConfigHelpers";
import { isTauriRuntime } from "./tauri";
import { workspaceGroup } from "./workspaceToolbarConfigHelpers";

export type ToolbarPlatform = "windows" | "linux" | "macos";

export function currentToolbarPlatform(): ToolbarPlatform {
  const platform = navigator.platform.toLowerCase();
  if (platform.includes("win")) return "windows";
  if (platform.includes("mac")) return "macos";
  return "linux";
}

export function executableForCurrentPlatform(
  executables: MainToolbarPlatformExecutables,
): string | undefined {
  return executables[currentToolbarPlatform()];
}

function paneSelectedPaths(pane: "primary" | "secondary"): string[] {
  if (pane === "secondary") {
    const controller = paneStore.getSecondaryController();
    const entries = controller.filteredAndSortedEntries();
    return controller.state.selectedIndices
      .map((index) => entries[index]?.path)
      .filter((path): path is string => Boolean(path));
  }
  const entries = filteredAndSortedEntries();
  return fileListStore.selectedIndices
    .map((index) => entries[index]?.path)
    .filter((path): path is string => Boolean(path));
}

function selectedPaths(): string[] {
  return paneSelectedPaths(paneStore.state.focusedPane === "secondary" ? "secondary" : "primary");
}

/** Both panes by position: the primary pane is left (top). */
function splitContext(primaryPath: string | null): SplitPaneContext | null {
  const secondaryPath = paneStore.state.secondaryPath;
  if (paneStore.state.orientation === "single" || !primaryPath || !secondaryPath) return null;
  return {
    leftPath: primaryPath,
    rightPath: secondaryPath,
    leftSelectedPaths: paneSelectedPaths("primary"),
    rightSelectedPaths: paneSelectedPaths("secondary"),
    focused: paneStore.state.focusedPane === "secondary" ? "right" : "left",
  };
}

function activePrimaryPath(): string | null {
  return directoryTabsStore.state.tabs.find(
    (tab) => tab.id === directoryTabsStore.state.activeTabId,
  )?.path ?? null;
}

function actionContext(gesture: MouseEvent | string): ToolbarActionContext | null {
  const primaryPath = activePrimaryPath();
  const sourcePath = paneStore.state.focusedPane === "secondary"
    ? paneStore.state.secondaryPath
    : primaryPath;
  if (!sourcePath) return null;
  const targetPath = paneStore.state.orientation === "single"
    ? null
    : paneStore.state.focusedPane === "secondary"
      ? primaryPath
      : paneStore.state.secondaryPath;
  const modifierKeys = typeof gesture === "string" ? gesture.split("+").slice(1) : [
    gesture.ctrlKey ? "control" : null,
    gesture.altKey ? "alt" : null,
    gesture.shiftKey ? "shift" : null,
    gesture.metaKey ? "meta" : null,
  ].filter((key): key is string => Boolean(key));
  return {
    activePath: sourcePath,
    sourcePath,
    targetPath,
    selectedPaths: selectedPaths(),
    workspaceName: workspaceStore.getActiveProfileName() ?? "Default",
    modifierKeys,
    split: splitContext(primaryPath),
  };
}

/** Approvals are kept per toolbar and launch mode (ADR-027). */
export async function approveToolbarExecutable(
  itemId: string,
  executablePath: string,
  options: { surface?: ToolbarSurface; launch?: MainToolbarLaunchMode; slot?: string } = {},
): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error("Executable approval is available in the desktop app.");
  }
  await invoke("approve_toolbar_executable", {
    request: {
      profileName: workspaceStore.getActiveProfileName() ?? "Default",
      itemId,
      executablePath,
      surface: options.surface ?? "mainToolbar",
      launch: options.launch ?? "contained",
      slot: options.slot ?? "primary",
    },
  });
}

export function toolbarExecutableApproved(
  itemId: string, executablePath: string,
  options: {surface: ToolbarSurface; launch: MainToolbarLaunchMode; slot: string},
) {
  return invoke<boolean>("toolbar_executable_approved", {
    request: {profileName: workspaceStore.getActiveProfileName() ?? "Default", itemId, executablePath, ...options},
  });
}

export async function revokeToolbarExecutableApprovals(
  profileName: string,
): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("revoke_toolbar_executable_approvals", { profileName });
}

interface ExpandedProgram {
  executable: string | null;
  arguments: string[];
  workingDirectory: string | null;
  programError: string | null;
}

export interface ToolbarProgramPreview extends ExpandedProgram {
  context: ToolbarActionContext;
  blocked?: string;
  run?: () => Promise<void>;
}

function enabledButton(items: MainToolbarItem[], button: MainToolbarButtonItem): boolean {
  return items.some((entry) =>
    entry.kind !== "separator" && entry.enabled &&
    (entry.kind === "menu"
      ? enabledButton(entry.children, button)
      : entry.id === button.id && hasExactStructure(entry, button)),
  );
}

/** Only a saved, enabled gesture can offer a separate test run. */
export async function previewToolbarExecutable(
  item: MainToolbarButtonItem,
  surface: ToolbarSurface,
  slot: string,
): Promise<ToolbarProgramPreview> {
  if (!isTauriRuntime()) throw Error("Program tests require the desktop app.");
  const action = slot === "primary" ? item.action : item.bindings?.find((entry) => entry.slot === slot)?.action;
  if (action?.kind !== "executable") throw Error("This gesture is not a program.");
  const context = actionContext(slot);
  if (!context) throw Error("No active folder is available for this action.");

  const savedConfig = () => {
    if (
      !isTauriRuntime() || (editor.mode() !== "quick" && editor.mode() !== "settings") ||
      editor.busy() || editor.surface() !== surface || editor.selected()?.item !== item ||
      !editor.saved(item) || !hasExactStructure(context, actionContext(slot))
    ) return;
    const draft = editor.config();
    const live = editor.live(surface);
    if (!draft.enabled || !live.enabled || !enabledButton(draft.items, item) || !enabledButton(live.items, item))
      return;
    return surface === "workspaceToolbar"
      ? { ...live, items: live.items.filter((entry) => !workspaceGroup(entry)) }
      : live;
  };
  const expanded = await invoke<ExpandedProgram>("preview_toolbar_executable", { action, context });
  const preview = { ...expanded, context };
  const executable = executableForCurrentPlatform(action.executables);
  if (expanded.programError || !expanded.executable || !executable)
    return { ...preview, blocked: expanded.programError || "No program is configured for this platform." };
  if (!context.split && usesSplitVariables(action))
    return { ...preview, blocked: "This program requires split view." };
  if (!savedConfig())
    return { ...preview, blocked: "Enable the toolbar, parent menus and button, apply changes, then preview again." };
  try {
    const approved = await toolbarExecutableApproved(item.id, executable, {
      surface, slot, launch: action.launch ?? "contained",
    });
    if (!approved) return { ...preview, blocked: "Review and approve this program, then preview again." };
  } catch (error) {
    return { ...preview, blocked: `Cannot check approval: ${String(error)}` };
  }
  const stale = "The button, profile or pane changed. Preview again before running.";
  if (!savedConfig()) return { ...preview, blocked: stale };
  let used = false;
  return {
    ...preview,
    run: async () => {
      const configuration = savedConfig();
      if (used || !configuration) throw Error(stale);
      used = true;
      await executeToolbarExecutable(item, configuration, undefined, surface, slot);
    },
  };
}

export async function executeToolbarExecutable(
  item: MainToolbarButtonItem,
  configuration: MainToolbarConfig,
  event?: MouseEvent,
  surface: ToolbarSurface = "mainToolbar",
  slot = "primary",
  shortcut?: string,
): Promise<void> {
  const context = actionContext(event ?? slot);
  if (!context) {
    toastStore.show({ message: "No active folder is available for this action.", variant: "warning" });
    return;
  }
  if (!isTauriRuntime()) {
    toastStore.show({ message: "Executable actions are available in the desktop app.", variant: "warning" });
    return;
  }
  const invocationId = crypto.randomUUID();
  const progressToastId = toastStore.show({
    message: `Running ${item.label}...`,
    durationMs: null,
    action: {
      label: "Cancel",
      onAction: () => {
        void invoke("cancel_toolbar_executable", { invocationId });
      },
    },
  });
  try {
    const result = await invoke<ToolbarExecutionResult>("invoke_toolbar_executable", {
      request: {
        invocationId,
        profileName: workspaceStore.getActiveProfileName() ?? "Default",
        itemId: item.id,
        surface,
        slot,
        shortcut,
        configuration,
        context,
        outputPolicy: "discard",
        timeoutMs: 30_000,
      },
    });
    toastStore.dismiss(progressToastId);
    toastStore.show({
      message: result.message,
      variant: result.outcome === "completed" || result.outcome === "launched"
        ? "success"
        : result.outcome === "cancelled" || result.outcome === "timedOut"
          ? "warning"
          : "error",
    });
  } catch (error) {
    toastStore.dismiss(progressToastId);
    toastStore.show({
      message: error instanceof Error ? error.message : String(error),
      variant: "error",
    });
  }
}