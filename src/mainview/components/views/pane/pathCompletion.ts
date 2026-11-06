import { invoke } from "@tauri-apps/api/core";
import type { DirectoryListing } from "../../../../types/tauri.types";
import {
  completionMatches,
  cycleCompletion,
  parseCompletionTarget,
  selectFolders,
  startCompletion,
  type CompletionState,
  type FolderItem,
} from "../../../utils/pathRowFolders";

/** Subfolders of `path`, sorted and capped for folder lists and completion. */
export async function loadFolders(path: string): Promise<FolderItem[]> {
  const listing = await invoke<DirectoryListing>("list_directory", { path });
  return selectFolders(listing.entries);
}

/** Tab / Shift+Tab completion of the last segment in a path edit field. */
export function createPathCompletion(
  draft: () => string,
  setDraft: (value: string) => void,
) {
  let state: CompletionState | null = null;
  let request = 0;

  return async (event: KeyboardEvent) => {
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const backwards = event.shiftKey;
    const cycled = cycleCompletion(state, draft(), backwards);
    if (cycled) {
      state = cycled;
      setDraft(cycled.value);
      return;
    }
    const target = parseCompletionTarget(draft());
    if (!target) return;
    const requested = draft();
    const token = ++request;
    try {
      const folders = await loadFolders(target.listPath);
      if (token !== request || draft() !== requested) return;
      state = startCompletion(target.parent, completionMatches(folders, target.prefix), backwards);
      if (state) setDraft(state.value);
    } catch {
      state = null;
    }
  };
}
