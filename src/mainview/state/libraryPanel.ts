import { invoke } from "@tauri-apps/api/core";
import { createEffect, createMemo, createRoot, onCleanup } from "solid-js";
import type { DirectoryListing, SidebarLocationsSnapshot } from "../../types/tauri.types";
import { isTauriRuntime } from "../utils/tauri";
import {
  findLibraryById,
  libraryMenuTargets,
  libraryPathKey,
  mergeLibrarySection,
  type LibraryMenuTarget,
} from "../utils/explorerLibrariesHelpers";
import { isVirtualPath, parseLibraryVirtualPath, VIRTUAL_TRASH_PATH } from "../utils/virtualLocations";
import { explorerStore } from "./explorerStore";
import { createDirectoryReader } from "./directoryLoadCoordinator";
import { focusedSelectedEntries } from "./focusedPaneSelection";
import { paneKeyActions } from "./paneKeyActions";
import { panelStore } from "./panelStore";
import { settingsStore } from "./settingsStore";
import { workspaceStore } from "./workspaceStore";
import { toastStore } from "./toastStore";

export const libraryPanel = createRoot(() => {
  const state = workspaceStore.state;
  const readDirectory = createDirectoryReader((path) => invoke("list_directory", { path }));
  const visible = () => panelStore.isModuleOpen("library");
  // Library can replace Explorer in Primary, including on a cold start.
  createEffect(() => {
    if (!isTauriRuntime() || explorerStore.state.sections.length || panelStore.isModuleOpen("file-tree")) return;
    if (!visible() && !state.libraryPanel.selectedId) return;
    let stale = false;
    onCleanup(() => { stale = true; });
    void invoke<SidebarLocationsSnapshot>("get_sidebar_locations").then(
      ({ sections }) => { if (!stale) explorerStore.setSections(sections); },
      (error) => {
        if (!stale) toastStore.show({ variant: "error", message: `Could not load platform Libraries: ${String(error)}` });
      },
    );
  });
  const items = createMemo(() =>
    mergeLibrarySection(explorerStore.state.platformLibraries, state.libraries, state.hiddenLibraryIds),
  );
  const targets = createMemo(() => libraryMenuTargets(items()));
  // Never silently redirect an unavailable saved choice to a different Library.
  const active = createMemo(() => items().find((item) => item.id === state.libraryPanel.selectedId));
  const target = createMemo(() => targets().find((item) => item.id === active()?.id));
  const members = createMemo(() => {
    const item = active();
    return item ? (item.members ?? [item.path]) : [];
  }, [], {
    equals: (before, after) => before.length === after.length && before.every((path, i) => path === after[i]),
  });
  const memberKeys = createMemo(() => new Set(members().map(libraryPathKey)));
  const showDiamonds = createMemo(() => {
    const mode = settingsStore.state.panelVisibility.diamonds;
    return mode === "active" || (mode === "visible" && visible());
  });
  const select = (id: string) => workspaceStore.selectLibrary(id);

  return {
    showCollect: () => visible() || (settingsStore.state.panelVisibility.collect === "active" && !!target()),
    targets,
    target,
    active,
    members,
    select,
    name: () => active()?.label ?? "Library",
    count: () => members().length,
    contains: (path: string) => showDiamonds() && memberKeys().has(libraryPathKey(path)),
    listDirectory(path: string, refresh?: symbol): Promise<DirectoryListing> {
      // Resolve the tab's own collection, even when the panel shows a different one.
      const id = parseLibraryVirtualPath(path);
      if (id) {
        const paths = findLibraryById(state.libraries, id)?.members ?? [];
        return invoke("list_paths", { paths: [...paths] });
      }
      return path === VIRTUAL_TRASH_PATH ? invoke("list_trash") : readDirectory(path, refresh);
    },
    selectionPaths(): string[] {
      // A restored panel can render before the pane registers its actions.
      return (paneKeyActions.focused()?.selectedEntries() ?? focusedSelectedEntries())
        .filter((item) => !item.isTrashed && !isVirtualPath(item.path))
        .map((item) => item.path);
    },
    add(target: LibraryMenuTarget, paths: string[]) {
      const added = workspaceStore.addToLibrary(target.id, paths, target.seed);
      select(target.id);
      toastStore.show({
        variant: added ? "success" : "info",
        message: added
          ? `Added ${added} item${added === 1 ? "" : "s"} to ${target.label}.`
          : `Already in ${target.label}.`,
        durationMs: 3000,
      });
    },
  };
});
