import {
  JSX,
  For,
  Show,
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  untrack,
} from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import {
  createTreeKeyboard,
  createTreeState,
  TreeNodeRenderer,
  TreeView,
  type TreeNode,
} from "@tycho/solid-tree";
import {
  explorerStore,
  fileListNavigation,
  type ExplorerLocation,
  type ExplorerRevealRequest,
} from "../../state/explorerStore";
import {
  VIRTUAL_TRASH_PATH,
  isVirtualPath,
} from "../../utils/virtualLocations";
import { directoryTabsStore } from "../../state/directoryTabsStore";
import { settingsStore } from "../../state/settingsStore";
import { workspaceStore } from "../../state/workspaceStore";
import { toastStore } from "../../state/toastStore";
import {
  buildHotkeyFromKey,
  buildPinnedSection,
  buildRecentSection,
  formatHotkeyLabel,
  isPathFavorited,
} from "../../utils/explorerFavoritesHelpers";
import { isTauriRuntime } from "../../utils/tauri";
import {
  buildExplorerTree,
  describeCapacity,
  findDeepestLoadedExplorerAncestor,
  findExplorerNodeByPath,
  isWithinSidebarRoot,
  mapDirTreeDtoToTreeNode,
  mapLibraryMembersToTreeNodes,
  needsLazyChildrenLoad,
  replaceNodeChildrenInTree,
  resolveExplorerRevealSource,
  TREE_FETCH_MAX_DEPTH,
  type DirTreeNodeDto,
  type ExplorerNodeData,
} from "../../utils/fileTreeViewHelpers";
import { normalizeExplorerSourceId } from "../../utils/explorerNavigationHelpers";
import { paneStore } from "../../state/paneStore";
import {
  libraryMenuTargets,
  mergeLibrarySection,
  type LibraryMenuTarget,
} from "../../utils/explorerLibrariesHelpers";
import { ExplorerLocationIcon } from "./ExplorerLocationIcon";
import type {
  DirectoryListing,
  SidebarLocationsSnapshot,
} from "../../../types/tauri.types";
import { trapModalFocus } from "../../utils/modalFocusHelpers";
import { ContextualHelpButton } from "../ContextualHelpButton";

/**
 * Catalog used outside Tauri (browser dev server, Playwright). Deliberately
 * minimal: the real section list is platform-owned and arrives from Rust.
 */
const fallbackSnapshot = (): SidebarLocationsSnapshot => ({
  platform: "web",
  sections: [
    {
      id: "places",
      label: "Places",
      source: "platform",
      hideWhenEmpty: false,
      items: [
        {
          id: "place:home",
          label: "Home",
          path: "/",
          uri: null,
          icon: "home",
          kind: "place",
          removable: false,
          readOnly: false,
          totalBytes: null,
          freeBytes: null,
          target: null,
        },
      ],
    },
    {
      id: "favorites",
      label: "Favorites",
      source: "workspace",
      hideWhenEmpty: false,
      items: [],
    },
    {
      id: "recent",
      label: "Recent",
      source: "workspace",
      hideWhenEmpty: false,
      items: [],
    },
    {
      id: "trash",
      label: "Trash",
      source: "workspace",
      hideWhenEmpty: false,
      items: [],
    },
    {
      id: "libraries",
      label: "Libraries",
      source: "platform",
      hideWhenEmpty: false,
      items: [],
    },
  ],
  warning: null,
});

export function FileTreeView(): JSX.Element {
  const [snapshot, setSnapshot] =
    createSignal<SidebarLocationsSnapshot>(fallbackSnapshot());
  const [rootNode, setRootNode] = createSignal<TreeNode<ExplorerNodeData>>(
    buildExplorerTree({
      snapshot: snapshot(),
      favorites: [],
      recent: [],
      explorerSectionConfig: settingsStore.state.explorerSectionConfig,
    }),
  );
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const [pendingReveal, setPendingReveal] =
    createSignal<ReturnType<typeof fileListNavigation.pending>>(null);
  const loadingNodeIds = new Set<string>();
  let locationsLoadVersion = 0;
  let removeLocationsListener: (() => void) | undefined;
  let synchronizingSelection = false;

  const favoriteLocations = (): ExplorerLocation[] =>
    buildPinnedSection(workspaceStore.state.favorites).items;
  const recentLocations = (): ExplorerLocation[] =>
    buildRecentSection(workspaceStore.state.recentLocations).items;

  /**
   * Name the current platform gave the pinned section — "Favorites" on Linux
   * and macOS, "Quick Access" on Windows. Used anywhere the UI refers to it in
   * prose so the wording matches the section header.
   */
  const quickAccessLabel = (): string =>
    snapshot().sections.find((section) => section.id === "favorites")?.label ??
    "Favorites";

  const getFocusedTab = () => {
    const tabs =
      paneStore.state.focusedPane === "secondary"
        ? paneStore.getSecondaryTabs()
        : directoryTabsStore;
    return tabs.state.tabs.find((tab) => tab.id === tabs.state.activeTabId);
  };

  const navigateFromExplorer = (
    path: string,
    sectionId: string | undefined,
  ) => {
    const explorerSourceId = normalizeExplorerSourceId(sectionId);
    if (
      paneStore.state.orientation !== "single" &&
      paneStore.state.focusedPane === "secondary"
    ) {
      if (path === VIRTUAL_TRASH_PATH) {
        const tabs = paneStore.getSecondaryTabs();
        const activeTab = getFocusedTab();
        if (activeTab) {
          tabs.updateActiveTab(activeTab.path, {
            recordHistory: false,
            explorerSourceId: null,
          });
        }
        explorerStore.selectSecondaryPath(path);
      } else {
        paneStore.navigateSecondary(path, { explorerSourceId });
      }
      return;
    }
    explorerStore.selectPath(path, { explorerSourceId });
  };

  createEffect(() => {
    setRootNode((previousRoot) =>
      buildExplorerTree({
        snapshot: snapshot(),
        favorites: favoriteLocations(),
        recent: recentLocations(),
        libraries: workspaceStore.state.libraries,
        hiddenLibraryIds: workspaceStore.state.hiddenLibraryIds,
        explorerSectionConfig: settingsStore.state.explorerSectionConfig,
        previousRoot,
      }),
    );
  });

  /**
   * Library rows the platform published, forwarded to the shared store so the
   * file list can offer them as "Add to Library" targets too.
   */
  createEffect(() => {
    const items =
      snapshot().sections.find((section) => section.id === "libraries")?.items ??
      [];
    explorerStore.setPlatformLibraries(
      items.map((item) => ({
        id: item.id,
        label: item.label,
        path: item.path,
        icon: item.icon,
        target: item.target,
      })),
    );
  });

  /** Editable library rows currently rendered, in sidebar order. */
  const libraryTargets = (): LibraryMenuTarget[] =>
    libraryMenuTargets(
      mergeLibrarySection(
        explorerStore.state.platformLibraries,
        workspaceStore.state.libraries,
        workspaceStore.state.hiddenLibraryIds,
      ),
    );

  /**
   * Re-fetches the children of an already-expanded library whose membership
   * changed, so a folder added from the context menu appears immediately
   * instead of only after a collapse/expand round trip.
   */
  const refreshStaleLibraryNodes = () => {
    const stale: TreeNode<ExplorerNodeData>[] = [];
    const visit = (node: TreeNode<ExplorerNodeData>) => {
      if (node.data.libraryMembersStale) stale.push(node);
      node.children?.forEach(visit);
    };
    visit(rootNode());
    for (const node of stale) void loadChildrenForNode(node);
  };

  const refreshLocations = async () => {
    const version = ++locationsLoadVersion;
    if (!isTauriRuntime()) {
      const fallback = fallbackSnapshot();
      setSnapshot(fallback);
      explorerStore.setSections(fallback.sections);
      return;
    }
    try {
      const result = await invoke<SidebarLocationsSnapshot>(
        "get_sidebar_locations",
      );
      if (version !== locationsLoadVersion) return;
      setSnapshot(result);
      explorerStore.setSections(result.sections);
      setLoadError(result.warning);

      const selectedPath = explorerStore.state.selectedPath;
      // Every platform catalog leads with a Places section whose first entry is
      // the user's home, so this stays the safe fallback target.
      const knownRoots = result.sections.flatMap((section) => section.items);
      const home = knownRoots[0];
      if (
        selectedPath &&
        selectedPath !== VIRTUAL_TRASH_PATH &&
        home &&
        !knownRoots.some((item) => isWithinSidebarRoot(item.path, selectedPath))
      ) {
        toastStore.show({
          variant: "info",
          message:
            "The selected location is no longer available. Returned to Home.",
          durationMs: 4000,
        });
        explorerStore.selectPath(home.path);
      }
    } catch (error) {
      if (version !== locationsLoadVersion) return;
      const fallback = fallbackSnapshot();
      setLoadError(String(error));
      setSnapshot(fallback);
      explorerStore.setSections(fallback.sections);
    }
  };

  const loadingNodePromises = new Map<string, Promise<boolean>>();

  const loadChildrenForNode = (
    node: TreeNode<ExplorerNodeData>,
  ): Promise<boolean> => {
    const pending = loadingNodePromises.get(node.id);
    if (pending) return pending;
    if (node.data.disabled) return Promise.resolve(false);

    const load = (async () => {
      // A library is an explicit list of paths rather than a directory, so its
      // children come from `list_paths`. Only the folders among them are shown:
      // the tree navigates directories, the file list shows the rest.
      if (node.data.libraryId) {
        loadingNodeIds.add(node.id);
        try {
          const listing = await invoke<DirectoryListing>("list_paths", {
            paths: node.data.libraryMembers ?? [],
          });
          setRootNode((root) =>
            replaceNodeChildrenInTree(
              root,
              node.id,
              mapLibraryMembersToTreeNodes(
                listing.entries,
                node.data.idPrefix ?? node.id,
                node.data.sectionId,
              ),
            ),
          );
        } catch (error) {
          setLoadError(String(error));
          return false;
        } finally {
          loadingNodeIds.delete(node.id);
        }
        return true;
      }

      if (!node.data.path || isVirtualPath(node.data.path)) return false;
      loadingNodeIds.add(node.id);
      try {
        const dto = await invoke<DirTreeNodeDto>("read_dir_tree", {
          rootPath: node.data.path,
          maxDepth: TREE_FETCH_MAX_DEPTH,
        });
        const mapped = mapDirTreeDtoToTreeNode(
          dto,
          0,
          TREE_FETCH_MAX_DEPTH,
          node.data.idPrefix ?? node.id,
          node.data.sectionId,
        );
        if (tree.getNodeById(node.id)?.data.path !== node.data.path) {
          return false;
        }
        setRootNode((root) =>
          replaceNodeChildrenInTree(root, node.id, mapped.children ?? []),
        );
        setLoadError(null);
        return true;
      } catch (error) {
        setLoadError(String(error));
        return false;
      } finally {
        loadingNodeIds.delete(node.id);
      }
    })();

    loadingNodePromises.set(node.id, load);
    void load.finally(() => {
      if (loadingNodePromises.get(node.id) === load) {
        loadingNodePromises.delete(node.id);
      }
    });
    return load;
  };

  // Keeps expanded libraries in sync with their membership. Declared after the
  // loader it calls so the effect never observes it in its temporal dead zone.
  createEffect(refreshStaleLibraryNodes);

  // Seeded from the initial catalog only; the tree state keeps its own
  // expansion set afterwards, and section expand/collapse is persisted through
  // `explorerStore`.
  const defaultExpanded = snapshot()
    .sections.filter(
      (section) => !explorerStore.state.collapsedSections[section.id],
    )
    .map((section) => `section:${section.id}`);

  const tree = createTreeState<ExplorerNodeData>({
    rootNode,
    nodeIsLeaf: (node) =>
      node.data.kind === "status" ||
      (isVirtualPath(node.data.path) && !node.data.libraryId),
    nodeIsDisabled: (node) => node.data.disabled === true,
    defaultExpanded,
    selectionMode: "single",
    expandOnSelect: true,
    onSelect: (nodes) => {
      if (synchronizingSelection) return;
      const node = nodes[0];
      if (
        node?.data.path &&
        !node.data.disabled &&
        (node.data.kind === "location" || node.data.kind === "directory")
      ) {
        navigateFromExplorer(node.data.path, node.data.sectionId);
      }
    },
    onActivate: (node) => {
      if (node.data.path && !node.data.disabled) {
        navigateFromExplorer(node.data.path, node.data.sectionId);
      }
    },
    onExpand: (node) => {
      if (node.data.kind === "section" && node.data.sectionId) {
        explorerStore.setSectionCollapsed(node.data.sectionId, false);
        if (settingsStore.state.explorerTreeFollowMode === "respect-collapse") {
          const activeTab = getFocusedTab();
          if (activeTab?.explorerSourceId === node.data.sectionId) {
            fileListNavigation.request({
              pane: paneStore.state.focusedPane,
              tabId: activeTab.id,
              path: activeTab.path,
              explorerSourceId: activeTab.explorerSourceId,
            });
          }
        }
      } else if (needsLazyChildrenLoad(node)) {
        void loadChildrenForNode(node);
      }
    },
    onCollapse: (node) => {
      if (node.data.kind === "section" && node.data.sectionId) {
        explorerStore.setSectionCollapsed(node.data.sectionId, true);
      }
    },
  });

  // Platform sections that only exist once the real catalog arrives (Windows
  // "This PC", "Cloud Storage", …) are not in `defaultExpanded`, which was
  // captured from the fallback catalog. Re-apply the persisted collapse state
  // whenever the section list changes so nothing appears wrongly closed.
  createEffect(() => {
    const sections = snapshot().sections;
    untrack(() => {
      for (const section of sections) {
        const nodeId = `section:${section.id}`;
        if (explorerStore.state.collapsedSections[section.id]) {
          tree.collapseNode(nodeId);
        } else {
          tree.expandNode(nodeId);
        }
      }
    });
  });

  createEffect(() => {
    // Tab creation, restoration and pane focus can change the target without
    // publishing a file-list navigation event.
    void snapshot();
    const pane = paneStore.state.focusedPane;
    const activeTab = getFocusedTab();
    setPendingReveal(
      activeTab
        ? {
            pane,
            tabId: activeTab.id,
            path: activeTab.path,
            explorerSourceId: activeTab.explorerSourceId,
          }
        : null,
    );
  });

  createEffect(() => {
    const request = fileListNavigation.pending();
    if (request) {
      setPendingReveal(request);
      fileListNavigation.clear();
    }
  });

  let revealRunId = 0;

  const revealExplorerPath = async (
    request: ExplorerRevealRequest,
    runId: number,
  ) => {
    const requestIsCurrent = () =>
      runId === revealRunId && pendingReveal() === request;

    while (requestIsCurrent()) {
      const root = rootNode();
      const exact = findExplorerNodeByPath(
        root,
        request.path,
        request.explorerSourceId!,
      );
      if (exact) {
        synchronizingSelection = true;
        try {
          tree.selectNode(exact.id);
        } finally {
          synchronizingSelection = false;
        }
        tree.expandAncestors(exact.id);

        if (settingsStore.state.explorerTreeScrollIntoView) {
          for (let frame = 0; frame < 4 && requestIsCurrent(); frame += 1) {
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => resolve()),
            );
            const row = document.querySelector<HTMLElement>(
              `[data-tree-id="${CSS.escape(exact.id)}"]`,
            );
            if (row) {
              row.scrollIntoView({ block: "nearest" });
              break;
            }
          }
        }

        if (requestIsCurrent()) setPendingReveal(null);
        return;
      }

      const ancestor = findDeepestLoadedExplorerAncestor(
        root,
        request.path,
        request.explorerSourceId!,
      );
      if (!ancestor || !needsLazyChildrenLoad(ancestor)) {
        if (requestIsCurrent()) setPendingReveal(null);
        return;
      }

      tree.expandAncestors(ancestor.id);
      tree.expandNode(ancestor.id);
      if (!(await loadChildrenForNode(ancestor))) return;
    }
  };

  createEffect(() => {
    const request = pendingReveal();
    if (!request) return;
    const activeTab = getFocusedTab();
    if (
      !request.explorerSourceId ||
      request.pane !== paneStore.state.focusedPane ||
      request.tabId !== activeTab?.id ||
      request.path !== activeTab?.path
    ) {
      setPendingReveal(null);
      return;
    }
    const source = untrack(() =>
      resolveExplorerRevealSource(rootNode(), request.path, request.explorerSourceId!),
    );
    if (source !== request.explorerSourceId) {
      const tabs = request.pane === "secondary"
        ? paneStore.getSecondaryTabs()
        : directoryTabsStore;
      tabs.updateActiveTab(request.path, {
        recordHistory: false,
        explorerSourceId: source,
      });
      return;
    }
    if (
      settingsStore.state.explorerTreeFollowMode === "respect-collapse" &&
      explorerStore.state.collapsedSections[request.explorerSourceId]
    ) {
      return;
    }

    const runId = ++revealRunId;
    untrack(() => void revealExplorerPath(request, runId));
  });

  const keyboard = createTreeKeyboard(tree, {
    getLabel: (node) => node.data.name,
  });

  type ContextMenuState = {
    path: string;
    label: string;
    sectionId?: string;
    x: number;
    y: number;
    /** Set when the row is a user-created library. */
    libraryId?: string;
    /** True when the row is a platform-discovered library the user can hide. */
    platformLibrary?: boolean;
    /** Platform id of the row, needed to hide a platform library. */
    itemId?: string;
  } | null;
  const [treeContextMenu, setTreeContextMenu] =
    createSignal<ContextMenuState>(null);
  const [awaitingHotkeyFor, setAwaitingHotkeyFor] = createSignal<string | null>(
    null,
  );
  const [addToLibraryOpen, setAddToLibraryOpen] = createSignal(false);

  /** Create/rename prompt for libraries; `seedPath` is added on create. */
  type LibraryDialogState =
    | { mode: "create"; seedPath: string | null }
    | { mode: "rename"; libraryId: string }
    | null;
  const [libraryDialog, setLibraryDialog] =
    createSignal<LibraryDialogState>(null);
  const [libraryDialogName, setLibraryDialogName] = createSignal("");
  let libraryDialogInputRef: HTMLInputElement | undefined;
  let libraryDialogRef: HTMLDivElement | undefined;

  const handleTreeContextMenu = (
    node: TreeNode<ExplorerNodeData>,
    event: MouseEvent,
  ) => {
    if (!node.data.path || node.data.disabled) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    setAddToLibraryOpen(false);
    setTreeContextMenu({
      path: node.data.path,
      label: node.data.name,
      sectionId: node.data.sectionId,
      x: event.clientX,
      y: event.clientY,
      ...(node.data.libraryId ? { libraryId: node.data.libraryId } : {}),
      ...(node.data.platformLibrary ? { platformLibrary: true } : {}),
      // `location:<section>:<itemId>` — the platform id is everything after
      // the section, which itself never contains a colon.
      ...(node.data.platformLibrary
        ? { itemId: node.id.split(":").slice(2).join(":") }
        : {}),
    });
  };

  const openCreateLibraryDialog = (seedPath: string | null) => {
    setTreeContextMenu(null);
    setLibraryDialog({ mode: "create", seedPath });
    setLibraryDialogName("New Library");
    queueMicrotask(() => libraryDialogInputRef?.select());
  };

  const openRenameLibraryDialog = (libraryId: string, currentLabel: string) => {
    setTreeContextMenu(null);
    setLibraryDialog({ mode: "rename", libraryId });
    setLibraryDialogName(currentLabel);
    queueMicrotask(() => libraryDialogInputRef?.select());
  };

  const closeLibraryDialog = () => {
    setLibraryDialog(null);
    setLibraryDialogName("");
  };

  const submitLibraryDialog = () => {
    const dialog = libraryDialog();
    const name = libraryDialogName().trim();
    if (!dialog || name.length === 0) return;

    if (dialog.mode === "create") {
      const entry = workspaceStore.createLibrary(
        name,
        dialog.seedPath ? [dialog.seedPath] : [],
      );
      if (!entry) {
        toastStore.show({
          variant: "error",
          message: `A library named "${name}" already exists.`,
          durationMs: 4000,
        });
        return;
      }
      toastStore.show({
        variant: "success",
        message: dialog.seedPath
          ? `Created "${entry.label}" and added 1 item.`
          : `Created library "${entry.label}".`,
        durationMs: 3000,
      });
    } else if (!workspaceStore.renameLibrary(dialog.libraryId, name)) {
      toastStore.show({
        variant: "error",
        message: `A library named "${name}" already exists.`,
        durationMs: 4000,
      });
      return;
    }

    closeLibraryDialog();
  };

  const handleAddToLibrary = (target: LibraryMenuTarget) => {
    const menu = treeContextMenu();
    if (!menu) return;
    const added = workspaceStore.addToLibrary(
      target.id,
      [menu.path],
      target.seed,
    );
    setTreeContextMenu(null);
    toastStore.show({
      variant: added > 0 ? "success" : "info",
      message:
        added > 0
          ? `Added "${menu.label}" to ${target.label}.`
          : `"${menu.label}" is already in ${target.label}.`,
      durationMs: 3000,
    });
  };

  const handleRemoveLibrary = () => {
    const menu = treeContextMenu();
    if (!menu?.libraryId) return;
    workspaceStore.removeLibrary(menu.libraryId);
    setTreeContextMenu(null);
    toastStore.show({
      variant: "info",
      message: menu.platformLibrary
        ? `Reset "${menu.label}" to its default contents.`
        : `Removed library "${menu.label}". Its files were not deleted.`,
      durationMs: 4000,
    });
  };

  /**
   * Hides a platform-discovered library from Tycho's sidebar. The underlying
   * `.library-ms` descriptor is left untouched, so Windows Explorer and the
   * "Restore Default Libraries" action both still see it.
   */
  const handleHidePlatformLibrary = () => {
    const menu = treeContextMenu();
    if (!menu?.itemId) return;
    workspaceStore.toggleHiddenLibrary(menu.itemId);
    setTreeContextMenu(null);
    toastStore.show({
      variant: "info",
      message: `Removed "${menu.label}" from Libraries. Restore it from the section menu.`,
      durationMs: 4000,
    });
  };

  const restoreDefaultLibraries = () => {
    workspaceStore.restoreHiddenLibraries();
    setTreeContextMenu(null);
    toastStore.show({
      variant: "success",
      message: "Restored the default libraries.",
      durationMs: 3000,
    });
  };

  const openInNewTab = (path: string) => {
    const explorerSourceId = normalizeExplorerSourceId(
      treeContextMenu()?.sectionId,
    );
    if (
      paneStore.state.orientation !== "single" &&
      paneStore.state.focusedPane === "secondary"
    ) {
      const tabs = paneStore.getSecondaryTabs();
      const newTab = tabs.openTab(path, { explorerSourceId });
      tabs.activateTab(newTab.id);
      paneStore.navigateSecondary(path);
    } else {
      const newTab = directoryTabsStore.openTab(path, { explorerSourceId });
      directoryTabsStore.activateTab(newTab.id);
      fileListNavigation.navigate(path);
    }
    setTreeContextMenu(null);
  };

  const handleToggleFavorite = () => {
    const menu = treeContextMenu();
    if (!menu) return;
    workspaceStore.toggleFavorite(menu.path, menu.label);
    setTreeContextMenu(null);
  };

  const handleAssignHotkey = () => {
    const menu = treeContextMenu();
    if (!menu) return;
    setAwaitingHotkeyFor(menu.path);
    setTreeContextMenu(null);
    toastStore.show({
      variant: "info",
      message:
        "Press a letter or number key to assign a shortcut (Esc to cancel)…",
      durationMs: 6000,
    });
  };

  const handleClearHotkey = () => {
    const menu = treeContextMenu();
    if (!menu) return;
    const favorite = workspaceStore.state.favorites.find(
      (entry) => entry.path === menu.path,
    );
    if (favorite) workspaceStore.setFavoriteHotkey(favorite.id, null);
    setTreeContextMenu(null);
  };

  const dismissContextMenu = () => {
    setTreeContextMenu(null);
    setAddToLibraryOpen(false);
  };

  onMount(() => {
    void refreshLocations();

    if (isTauriRuntime()) {
      void import("@tauri-apps/api/event")
        .then(({ listen }) =>
          listen("sidebar-locations-changed", () => void refreshLocations()),
        )
        .then((unlisten) => {
          removeLocationsListener = unlisten;
        })
        .catch(() => {
          // Web-mode Tauri mocks intentionally implement invoke only.
        });
    }

    window.addEventListener("click", dismissContextMenu);
    window.addEventListener("contextmenu", dismissContextMenu, true);
    const handleHotkeyCapture = (event: KeyboardEvent) => {
      const path = awaitingHotkeyFor();
      if (!path) return;
      if (event.key === "Escape") {
        setAwaitingHotkeyFor(null);
        return;
      }
      const hotkey = buildHotkeyFromKey(event.key);
      if (!hotkey) return;
      event.preventDefault();
      const favorite = workspaceStore.state.favorites.find(
        (entry) => entry.path === path,
      );
      if (!favorite) {
        setAwaitingHotkeyFor(null);
        return;
      }
      const result = workspaceStore.setFavoriteHotkey(favorite.id, hotkey);
      if (result.reserved) {
        toastStore.show({
          variant: "error",
          message: `${formatHotkeyLabel(hotkey)} is reserved for the Secondary Side Bar`,
          durationMs: 5000,
        });
      } else if (result.conflict) {
        const conflicting = workspaceStore.state.favorites.find(
          (entry) => entry.id === result.conflict,
        );
        toastStore.show({
          variant: "error",
          message: `${formatHotkeyLabel(hotkey)} is already assigned to "${conflicting?.label ?? "another favorite"}"`,
          durationMs: 5000,
        });
      } else {
        toastStore.show({
          variant: "success",
          message: `Assigned ${formatHotkeyLabel(hotkey)} to "${favorite.label}"`,
          durationMs: 3000,
        });
      }
      setAwaitingHotkeyFor(null);
    };
    window.addEventListener("keydown", handleHotkeyCapture, true);
    onCleanup(() =>
      window.removeEventListener("keydown", handleHotkeyCapture, true),
    );

    const initialPath =
      explorerStore.state.selectedPath ?? snapshot().sections[0]?.items[0]?.path;
    if (initialPath) explorerStore.selectPath(initialPath);
  });

  onCleanup(() => {
    removeLocationsListener?.();
    window.removeEventListener("click", dismissContextMenu);
    window.removeEventListener("contextmenu", dismissContextMenu, true);
  });

  return (
    <>
      <Show when={treeContextMenu()}>
        {(menu) => (
          <ul
            class="tree-context-menu"
            role="menu"
            style={{ left: `${menu().x}px`, top: `${menu().y}px` }}
            onClick={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
          >
            <li
              role="menuitem"
              class="tree-context-menu-item"
              onClick={() => openInNewTab(menu().path)}
            >
              Open in New Tab
            </li>
            <li
              role="menuitem"
              class="tree-context-menu-item"
              onClick={handleToggleFavorite}
            >
              {isPathFavorited(workspaceStore.state.favorites, menu().path)
                ? `Remove from ${quickAccessLabel()}`
                : `Add to ${quickAccessLabel()}`}
            </li>
            <Show
              when={isPathFavorited(
                workspaceStore.state.favorites,
                menu().path,
              )}
            >
              <li
                role="menuitem"
                class="tree-context-menu-item"
                onClick={handleAssignHotkey}
              >
                Assign Keyboard Shortcut…
              </li>
              <Show
                when={
                  workspaceStore.state.favorites.find(
                    (entry) => entry.path === menu().path,
                  )?.hotkey
                }
              >
                <li
                  role="menuitem"
                  class="tree-context-menu-item"
                  onClick={handleClearHotkey}
                >
                  Clear Keyboard Shortcut
                </li>
              </Show>
            </Show>

            {/* Libraries collect arbitrary real paths, so anything that is not
                itself a virtual location can be added to one. */}
            <Show when={!isVirtualPath(menu().path)}>
              <li class="tree-context-menu-separator" role="separator" />
              <li
                role="menuitem"
                aria-haspopup="true"
                aria-expanded={addToLibraryOpen()}
                class="tree-context-menu-item tree-context-menu-item--expandable"
                onClick={() => setAddToLibraryOpen((open) => !open)}
              >
                Add to Library
                <span aria-hidden="true">{addToLibraryOpen() ? "▾" : "▸"}</span>
              </li>
              <Show when={addToLibraryOpen()}>
                <For each={libraryTargets()}>
                  {(target) => (
                    <li
                      role="menuitem"
                      class="tree-context-menu-item tree-context-menu-item--nested"
                      onClick={() => handleAddToLibrary(target)}
                    >
                      {target.label}
                    </li>
                  )}
                </For>
                <li
                  role="menuitem"
                  class="tree-context-menu-item tree-context-menu-item--nested"
                  onClick={() => openCreateLibraryDialog(menu().path)}
                >
                  New Library…
                </li>
              </Show>
            </Show>

            <Show when={menu().libraryId}>
              {(libraryId) => (
                <>
                  <li class="tree-context-menu-separator" role="separator" />
                  <li
                    role="menuitem"
                    class="tree-context-menu-item"
                    onClick={() =>
                      openRenameLibraryDialog(libraryId(), menu().label)
                    }
                  >
                    Rename Library…
                  </li>
                  <li
                    role="menuitem"
                    class="tree-context-menu-item"
                    onClick={handleRemoveLibrary}
                  >
                    {menu().platformLibrary
                      ? "Reset Library to Default"
                      : "Remove Library"}
                  </li>
                </>
              )}
            </Show>

            <Show when={menu().platformLibrary}>
              <li class="tree-context-menu-separator" role="separator" />
              <li
                role="menuitem"
                class="tree-context-menu-item"
                onClick={handleHidePlatformLibrary}
              >
                Remove from Libraries
              </li>
            </Show>

            <Show when={workspaceStore.state.hiddenLibraryIds.length > 0}>
              <li
                role="menuitem"
                class="tree-context-menu-item"
                onClick={restoreDefaultLibraries}
              >
                Restore Default Libraries
              </li>
            </Show>
          </ul>
        )}
      </Show>

      <Show when={libraryDialog()}>
        {(dialog) => (
          <div
            class="file-list-operation-dialog-overlay"
            role="presentation"
          >
            <div
              ref={(element) => {
                libraryDialogRef = element;
              }}
              class="file-list-operation-dialog"
              role="dialog"
              aria-modal="true"
              aria-label={
                dialog().mode === "create" ? "New library" : "Rename library"
              }
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  closeLibraryDialog();
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  submitLibraryDialog();
                } else {
                  trapModalFocus(event, libraryDialogRef);
                }
              }}
            >
              <div class="file-list-operation-dialog-heading">
                <div class="file-list-operation-dialog-title">
                  {dialog().mode === "create" ? "New Library" : "Rename Library"}
                </div>
                <ContextualHelpButton
                  topicId="navigating"
                  label={`Open ${dialog().mode === "create" ? "New Library" : "Rename Library"} help`}
                />
              </div>
              <p class="file-list-operation-dialog-description">
                A library is a collection of files and folders you gather from
                anywhere. Its members are never moved or copied.
              </p>
              <label
                class="file-list-operation-dialog-label"
                for="library-name-input"
              >
                Name
              </label>
              <input
                ref={(el) => {
                  libraryDialogInputRef = el;
                }}
                id="library-name-input"
                class="file-list-operation-dialog-input"
                autofocus
                value={libraryDialogName()}
                onInput={(event) =>
                  setLibraryDialogName(event.currentTarget.value)
                }
                aria-label="Library name"
              />
              <div class="file-list-operation-dialog-actions">
                <button
                  type="button"
                  class="file-list-op-dialog-cancel"
                  onClick={closeLibraryDialog}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  class="file-list-op-dialog-confirm"
                  disabled={libraryDialogName().trim().length === 0}
                  onClick={submitLibraryDialog}
                >
                  {dialog().mode === "create" ? "Create" : "Rename"}
                </button>
              </div>
            </div>
          </div>
        )}
      </Show>

      <Show when={loadError()}>
        <div class="panel-placeholder-text file-tree-load-error" role="alert">
          Some locations could not be loaded.
        </div>
      </Show>

      <TreeView
        state={tree}
        {...keyboard.treeProps()}
        class="file-tree explorer-inline-tree"
        aria-label="Explorer locations"
        nodeRenderer={(visibleNode, state) => {
          const data = visibleNode.node.data;
          const capacity = describeCapacity(data.totalBytes, data.freeBytes);
          const pinned = () =>
            isPathFavorited(workspaceStore.state.favorites, data.path);
          return (
            <div
              class={`explorer-inline-node explorer-inline-node--${data.kind ?? "directory"}`}
              onContextMenu={(event) =>
                handleTreeContextMenu(visibleNode.node, event)
              }
            >
              <TreeNodeRenderer
                node={visibleNode}
                state={state}
                indentSize={data.kind === "section" ? 0 : 14}
                label={(node) => (
                  <>
                    <Show
                      when={data.kind !== "section" && data.kind !== "status"}
                    >
                      <ExplorerLocationIcon icon={data.icon} />
                    </Show>
                    <span class="explorer-inline-label" title={data.target}>
                      {node.node.data.name}
                    </span>
                    <Show when={capacity}>
                      {(info) => (
                        <span
                          class="explorer-capacity"
                          classList={{ "explorer-capacity--low": info().low }}
                          title={info().summary}
                          aria-label={info().summary}
                        >
                          <span
                            class="explorer-capacity-fill"
                            style={{
                              width: `${Math.round(info().usedRatio * 100)}%`,
                            }}
                          />
                        </span>
                      )}
                    </Show>
                    <Show when={data.pinnable}>
                      <button
                        type="button"
                        class="explorer-pin-button"
                        aria-pressed={pinned()}
                        title={
                          pinned()
                            ? `Unpin ${data.name}`
                            : `Pin ${data.name} to ${quickAccessLabel()}`
                        }
                        aria-label={
                          pinned()
                            ? `Unpin ${data.name}`
                            : `Pin ${data.name} to ${quickAccessLabel()}`
                        }
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          workspaceStore.toggleFavorite(data.path, data.name);
                        }}
                      >
                        <ExplorerLocationIcon
                          icon={pinned() ? "star" : "star_border"}
                        />
                      </button>
                    </Show>
                    <Show
                      when={
                        data.kind === "section" &&
                        data.sectionId === "libraries"
                      }
                    >
                      <button
                        type="button"
                        class="explorer-section-action"
                        title="New library"
                        aria-label="New library"
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          openCreateLibraryDialog(null);
                        }}
                      >
                        <ExplorerLocationIcon icon="add" />
                      </button>
                    </Show>
                  </>
                )}
              />
            </div>
          );
        }}
      />
    </>
  );
}
