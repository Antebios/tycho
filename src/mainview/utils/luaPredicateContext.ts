import type { PersonalLuaPredicateContext } from "../../types/tauri.types";
import { fileListStore } from "../state/fileListStore";
import { paneStore } from "../state/paneStore";
import { workspaceStore } from "../state/workspaceStore";
import type { CommandInvocationContext } from "./commandRegistryHelpers";

export function createLuaPredicateContext(
  revision: number,
  invocation?: CommandInvocationContext,
): PersonalLuaPredicateContext {
  const focusedPane = paneStore.state.focusedPane;
  return {
    revision,
    selectionCount: focusedPane === "secondary"
      ? paneStore.getSecondaryController().state.selectedIndices.length
      : fileListStore.selectedIndices.length,
    focusedPane,
    splitVisible: paneStore.state.orientation !== "single",
    workspaceName: workspaceStore.getActiveProfileName() ?? "Default",
    modifierKeys: invocation?.modifierKeys ?? [],
  };
}