import { invoke } from "@tauri-apps/api/core";
import type { ToolbarSurface } from "../../types/tauri.types";
import { commandRegistry } from "../state/commandRegistry";
import { folderComparisonStore } from "../state/folderComparisonStore";
import { paneNavigationHandlers } from "../state/paneNavigationHandlers";
import { paneStore } from "../state/paneStore";
import { editor } from "../state/toolbarEditorState";
import { toastStore } from "../state/toastStore";
import {
  usesSplitVariables,
  type MainToolbarAction,
  type MainToolbarButtonItem,
} from "./mainToolbarConfigHelpers";
import { workspaceGroup } from "./workspaceToolbarConfigHelpers";
import { executeToolbarExecutable, executableForCurrentPlatform } from "./toolbarExecutableActions";
import { isTauriRuntime } from "./tauri";
import type { Command } from "./commandRegistryHelpers";

export function toolbarCommandRequirement(command: Command): string {
  if (/^panes\.(copy|move)/.test(command.id)) return "Split the view and select items in the source pane.";
  if (/^(view\.(swapPanes|mirrorPane|focusOtherPane)|panes\.selectSameNames)$/.test(command.id))
    return "Requires split view.";
  if (/^edit\.(copy|moveTo|cut|delete|duplicate|rename)/.test(command.id) ||
      ["selection.clear", "selection.sameExtension", "file.openWith", "file.reviewSelection"].includes(command.id))
    return "Select one or more items in the focused pane.";
  switch (command.id) {
    case "compare.text":
    case "compare.table":
    case "compare.hex":
    case "compare.picture":
      return "Use Standard or Full comparison and select two files or choose them on the desktop.";
    case "compare.files":
    case "panes.quickCompareFiles":
    case "compare.default":
      return "Select two files or choose them in the desktop app.";
    case "panes.compareFolders": return "Open two folders or choose them in the desktop app.";
    case "panes.compareFiles": return "Select one file in each pane.";
    case "compare.samePane": return "Select two files in the focused pane.";
    case "compare.sameName": return "Open two panes and select a file in the focused pane.";
    case "compare.selectedFolders": return "Select one folder in each pane.";
    case "compare.patch": return "Select a .patch or .diff file in Standard or Full comparison.";
    case "compare.mark": return "Select a file to mark for comparison.";
    case "compare.marked": return "Mark one file, then select a different file.";
    case "compare.clearMark": return "Mark a file for comparison first.";
    case "panes.exitComparison": return "Start a folder comparison first.";
    case "panes.synchronize": return "Synchronization is not implemented yet.";
    case "edit.paste": return "Copy or cut items first.";
    case "edit.undo":
    case "edit.redo": return "Requires an operation in the activity history.";
    case "tabs.next":
    case "tabs.previous": return "Open another folder tab in the focused pane.";
    case "tabs.openGroup": return "Save a tab group first.";
    default: return "Command is unavailable in the current context.";
  }
}

export function unavailable(action: MainToolbarAction): string | undefined {
  if ("commandId" in action) {
    const command = commandRegistry.get(action.commandId);
    if (!command)
      return action.kind === "pluginCommand"
        ? "Plugin command is unavailable until its provider is loaded."
        : "Command is unavailable.";
    if (command.visible?.() === false) return "Command is hidden in the current context.";
    if (command.when?.() === false && !(action.kind === "tychoCommand" && command.toolbarPicker?.()))
      return toolbarCommandRequirement(command);
  } else {
    if (action.kind === "executable") {
      if (!executableForCurrentPlatform(action.executables))
        return "No executable is configured for this platform.";
      if (usesSplitVariables(action) && paneStore.state.orientation === "single")
        return "Uses two-pane variables; available in split view.";
    }
    if ("path" in action && !isTauriRuntime()) return "This action requires the desktop app.";
  }
}

export function clickSlot(event?: MouseEvent) {
  return [
    event?.button === 1 ? "middle" : "primary",
    event?.ctrlKey && "control",
    event?.altKey && "alt",
    event?.shiftKey && "shift",
    event?.metaKey && "meta",
  ]
    .filter(Boolean)
    .join("+");
}

async function openPath(action: Extract<MainToolbarAction, { path: string }>) {
  const navigation = paneNavigationHandlers.focused();
  try {
    if (action.kind === "document") {
      await invoke("open_toolbar_document", { path: action.path });
    } else {
      if (!navigation || (await invoke("inspect_toolbar_path", { path: action.path })) !== "folder")
        throw Error("The folder is unavailable.");
      navigation.navigate(action.path);
    }
  } catch (error) {
    toastStore.show({ message: String(error), variant: "error" });
  }
}

export function dispatchToolbar(
  surface: ToolbarSurface,
  item: MainToolbarButtonItem,
  event?: MouseEvent,
  slot = clickSlot(event),
  viaShortcut = false,
) {
  if (editor.mode() || !item.enabled || (event && event.button > 1)) return;
  const binding = item.bindings?.find((entry) => entry.slot === slot);
  if (!binding && slot.startsWith("middle")) return;
  const action = binding?.action ?? item.action;
  const reason = unavailable(action);
  if (reason) {
    toastStore.show({ message: reason, variant: "warning" });
    return;
  }
  if ("commandId" in action) {
    if (
      surface === "paneActionBar" &&
      action.commandId === "panes.compareFolders" &&
      folderComparisonStore.result()
    ) {
      folderComparisonStore.setSummaryOpen(!folderComparisonStore.summaryOpen());
      return;
    }
    const ran = commandRegistry.execute(action.commandId, {
      modifierKeys: slot
        .split("+")
        .filter(
          (key): key is "control" | "shift" | "alt" | "meta" =>
            key === "control" || key === "shift" || key === "alt" || key === "meta",
        ),
    });
    if (!ran && action.kind === "tychoCommand") commandRegistry.get(action.commandId)?.toolbarPicker?.()?.run();
  } else if ("path" in action) void openPath(action);
  else {
    const config = editor.live(surface);
    const source =
      surface === "workspaceToolbar"
        ? { ...config, items: config.items.filter((entry) => !workspaceGroup(entry)) }
        : config;
    const contextEvent =
      event ??
      new MouseEvent("click", {
        ctrlKey: slot.includes("+control"),
        altKey: slot.includes("+alt"),
        shiftKey: slot.includes("+shift"),
        metaKey: slot.includes("+meta"),
      });
    void executeToolbarExecutable(item, source, contextEvent, surface, binding?.slot ?? "primary",
      viaShortcut ? item.shortcut : undefined);
  }
}
