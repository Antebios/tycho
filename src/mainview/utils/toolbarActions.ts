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

export function unavailable(action: MainToolbarAction): string | undefined {
  if ("commandId" in action) {
    const command = commandRegistry.get(action.commandId);
    if (!command)
      return action.kind === "pluginCommand"
        ? "Plugin command is unavailable until its provider is loaded."
        : "Command is unavailable.";
    if (command.when?.() === false || command.visible?.() === false)
      return "Command is unavailable in the current context.";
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
    commandRegistry.execute(action.commandId, {
      modifierKeys: slot
        .split("+")
        .filter(
          (key): key is "control" | "shift" | "alt" | "meta" =>
            key === "control" || key === "shift" || key === "alt" || key === "meta",
        ),
    });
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
    void executeToolbarExecutable(item, source, contextEvent, surface, binding?.slot ?? "primary");
  }
}
