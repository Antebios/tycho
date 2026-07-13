import {
  For,
  JSX,
  Show,
  createEffect,
  createSignal,
  onMount,
  onCleanup,
} from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import {
  desktopDir,
  documentDir,
  downloadDir,
  homeDir,
  pictureDir,
} from "@tauri-apps/api/path";
import {
  createTreeKeyboard,
  createTreeState,
  TreeNodeRenderer,
  TreeView,
  type TreeNode,
} from "@tycho/solid-tree";
import {
  findDeepestAncestorNodeById,
  getBasename,
  isAncestorPath,
} from "@tycho/solid-tree";
import {
  SECTION_LABELS,
  SECTION_ORDER,
  explorerStore,
  type ExplorerLocation,
  type ExplorerSection,
  type ExplorerSectionId,
} from "../../state/explorerStore";
import { fileListNavigation } from "../../state/explorerStore";
import { directoryTabsStore } from "../../state/directoryTabsStore";
import { isTauriRuntime } from "../../utils/tauri";

type ExplorerNodeData = {
  name: string;
  path: string;
  isDirectory: boolean;
};

type DirTreeNodeDto = {
  name: string;
  path: string;
  isDirectory: boolean;
  children: DirTreeNodeDto[];
};

function createDemoRoot(
  rootPath = "/",
  rootName = "workspace",
): TreeNode<ExplorerNodeData> {
  return {
    id: `demo:${rootPath}`,
    data: { name: rootName, path: rootPath, isDirectory: true },
    childrenLoaded: true,
    children: [
      {
        id: "/src",
        data: { name: "src", path: "/src", isDirectory: true },
        childrenLoaded: true,
        children: [
          {
            id: "/src/mainview",
            data: {
              name: "mainview",
              path: "/src/mainview",
              isDirectory: true,
            },
            childrenLoaded: true,
            children: [
              {
                id: "/src/mainview/components",
                data: {
                  name: "components",
                  path: "/src/mainview/components",
                  isDirectory: true,
                },
                childrenLoaded: true,
                children: [
                  {
                    id: "/src/mainview/components/WorkspaceShell.tsx",
                    data: {
                      name: "WorkspaceShell.tsx",
                      path: "/src/mainview/components/WorkspaceShell.tsx",
                      isDirectory: false,
                    },
                    isLeaf: true,
                  },
                  {
                    id: "/src/mainview/components/ActivityBar.tsx",
                    data: {
                      name: "ActivityBar.tsx",
                      path: "/src/mainview/components/ActivityBar.tsx",
                      isDirectory: false,
                    },
                    isLeaf: true,
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "/docs",
        data: { name: "docs", path: "/docs", isDirectory: true },
        childrenLoaded: true,
        children: [
          {
            id: "/docs/MVP1",
            data: { name: "MVP1", path: "/docs/MVP1", isDirectory: true },
            childrenLoaded: true,
            children: [
              {
                id: "/docs/MVP1/README.md",
                data: {
                  name: "README.md",
                  path: "/docs/MVP1/README.md",
                  isDirectory: false,
                },
                isLeaf: true,
              },
            ],
          },
        ],
      },
      {
        id: "/package.json",
        data: {
          name: "package.json",
          path: "/package.json",
          isDirectory: false,
        },
        isLeaf: true,
      },
      {
        id: "/README.md",
        data: { name: "README.md", path: "/README.md", isDirectory: false },
        isLeaf: true,
      },
    ],
  };
}

function mapDtoToTreeNode(dto: DirTreeNodeDto): TreeNode<ExplorerNodeData> {
  const isDirectory = dto.isDirectory;
  // Only include children that are directories (filter out files)
  const directoryChildren = (dto.children ?? []).filter(
    (child) => child.isDirectory,
  );
  const children = directoryChildren.map(mapDtoToTreeNode);

  return {
    id: dto.path,
    data: {
      name: dto.name,
      path: dto.path,
      isDirectory,
    },
    isLeaf: !isDirectory,
    childrenLoaded: isDirectory,
    children,
  };
}

function inferRootPath(homePath: string): string {
  if (/^[A-Za-z]:\\/.test(homePath)) {
    return `${homePath.slice(0, 2)}\\`;
  }

  return "/";
}

function dedupeItems(items: ExplorerLocation[]): ExplorerLocation[] {
  return items.filter(
    (item, index, source) =>
      source.findIndex((other) => other.path === item.path) === index,
  );
}

export function FileTreeView(): JSX.Element {
  const [rootNode, setRootNode] =
    createSignal<TreeNode<ExplorerNodeData>>(createDemoRoot());
  const [loadError, setLoadError] = createSignal<string | null>(null);

  // Incremented on every loadTreeForPath call so stale async results are
  // discarded and never overwrite a newer tree load.
  let loadVersion = 0;

  const buildFallbackSections = (): ExplorerSection[] => {
    const fallbackPath = "/";
    return [
      {
        id: "quick-access",
        label: SECTION_LABELS["quick-access"],
        items: [
          { id: "qa-home", label: "Home", path: fallbackPath, icon: "home" },
          {
            id: "qa-docs",
            label: "Documents",
            path: fallbackPath,
            icon: "description",
          },
          {
            id: "qa-downloads",
            label: "Downloads",
            path: fallbackPath,
            icon: "download",
          },
        ],
      },
      {
        id: "home",
        label: SECTION_LABELS.home,
        items: [
          {
            id: "home-root",
            label: "Home",
            path: fallbackPath,
            icon: "home",
          },
        ],
      },
      {
        id: "user-folders",
        label: SECTION_LABELS["user-folders"],
        items: [
          {
            id: "user-docs",
            label: "Documents",
            path: fallbackPath,
            icon: "description",
          },
          {
            id: "user-downloads",
            label: "Downloads",
            path: fallbackPath,
            icon: "download",
          },
          {
            id: "user-desktop",
            label: "Desktop",
            path: fallbackPath,
            icon: "desktop_windows",
          },
          {
            id: "user-pictures",
            label: "Pictures",
            path: fallbackPath,
            icon: "photo_library",
          },
        ],
      },
      {
        id: "this-pc",
        label: SECTION_LABELS["this-pc"],
        items: [
          {
            id: "root",
            label: "Root",
            path: fallbackPath,
            icon: "computer",
          },
        ],
      },
      {
        id: "pinned",
        label: SECTION_LABELS.pinned,
        items: [
          {
            id: "pin-home",
            label: "Pin Home",
            path: fallbackPath,
            icon: "keep",
          },
        ],
      },
      {
        id: "recent",
        label: SECTION_LABELS.recent,
        items: [
          {
            id: "recent-home",
            label: "Recent: Home",
            path: fallbackPath,
            icon: "schedule",
          },
        ],
      },
    ];
  };

  const buildRuntimeSections = async (): Promise<ExplorerSection[]> => {
    const home = await homeDir();
    const docs = await documentDir();
    const downloads = await downloadDir();
    const desktop = await desktopDir();
    const pictures = await pictureDir();
    const root = inferRootPath(home);

    const definitions: ExplorerSection[] = [
      {
        id: "quick-access",
        label: SECTION_LABELS["quick-access"],
        items: [
          { id: "qa-home", label: "Home", path: home, icon: "home" },
          {
            id: "qa-docs",
            label: "Documents",
            path: docs,
            icon: "description",
          },
          {
            id: "qa-downloads",
            label: "Downloads",
            path: downloads,
            icon: "download",
          },
          {
            id: "qa-desktop",
            label: "Desktop",
            path: desktop,
            icon: "desktop_windows",
          },
        ],
      },
      {
        id: "home",
        label: SECTION_LABELS.home,
        items: [{ id: "home-root", label: "Home", path: home, icon: "home" }],
      },
      {
        id: "user-folders",
        label: SECTION_LABELS["user-folders"],
        items: [
          {
            id: "user-docs",
            label: "Documents",
            path: docs,
            icon: "description",
          },
          {
            id: "user-downloads",
            label: "Downloads",
            path: downloads,
            icon: "download",
          },
          {
            id: "user-desktop",
            label: "Desktop",
            path: desktop,
            icon: "desktop_windows",
          },
          {
            id: "user-pictures",
            label: "Pictures",
            path: pictures,
            icon: "photo_library",
          },
        ],
      },
      {
        id: "this-pc",
        label: SECTION_LABELS["this-pc"],
        items: [{ id: "root", label: "Root", path: root, icon: "computer" }],
      },
      {
        id: "pinned",
        label: SECTION_LABELS.pinned,
        items: [
          {
            id: "pin-docs",
            label: "Pinned: Documents",
            path: docs,
            icon: "keep",
          },
          {
            id: "pin-downloads",
            label: "Pinned: Downloads",
            path: downloads,
            icon: "keep",
          },
        ],
      },
      {
        id: "recent",
        label: SECTION_LABELS.recent,
        items: [
          {
            id: "recent-home",
            label: "Recent: Home",
            path: home,
            icon: "schedule",
          },
          {
            id: "recent-docs",
            label: "Recent: Documents",
            path: docs,
            icon: "schedule",
          },
        ],
      },
    ];

    const deduped = definitions.map((section) => ({
      ...section,
      items: dedupeItems(section.items),
    }));

    return SECTION_ORDER.map(
      (id) =>
        deduped.find((section) => section.id === id) ?? {
          id,
          label: SECTION_LABELS[id],
          items: [],
        },
    );
  };

  const loadTreeForPath = async (path: string, label: string) => {
    const version = ++loadVersion;

    if (!isTauriRuntime()) {
      if (version === loadVersion) {
        setRootNode(createDemoRoot(path, label));
        setLoadError(null);
      }
      return;
    }

    try {
      const dto = await invoke<DirTreeNodeDto>("read_dir_tree", {
        rootPath: path,
        maxDepth: 4,
      });
      if (version === loadVersion) {
        setRootNode(mapDtoToTreeNode(dto));
        setLoadError(null);
      }
    } catch (error) {
      if (version === loadVersion) {
        setLoadError(String(error));
        setRootNode(createDemoRoot(path, label));
      }
    }
  };

  const toggleSection = (sectionId: ExplorerSectionId) => {
    explorerStore.toggleSection(sectionId);
  };

  const handleSelectLocation = async (location: ExplorerLocation) => {
    console.log("[handleSelectLocation]", location.path);
    explorerStore.selectPath(location.path);
    await loadTreeForPath(location.path, location.label);
  };

  const handleNavKeyDown: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = (
    event,
  ) => {
    if (
      !["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)
    ) {
      return;
    }

    const host = event.currentTarget;
    const focusables = Array.from(
      host.querySelectorAll<HTMLElement>("button[data-explorer-nav='true']"),
    );
    if (focusables.length === 0) {
      return;
    }

    const current = document.activeElement as HTMLElement | null;
    const index = current ? focusables.indexOf(current) : -1;

    if (event.key === "ArrowDown") {
      const nextIndex =
        index < 0 ? 0 : Math.min(index + 1, focusables.length - 1);
      focusables[nextIndex]?.focus();
      event.preventDefault();
      return;
    }

    if (event.key === "ArrowUp") {
      const nextIndex = index <= 0 ? 0 : index - 1;
      focusables[nextIndex]?.focus();
      event.preventDefault();
      return;
    }

    if (!current) {
      return;
    }

    const sectionId = current.dataset.sectionId as
      | ExplorerSectionId
      | undefined;
    const isHeader = current.dataset.sectionHeader === "true";
    if (!sectionId || !isHeader) {
      return;
    }

    if (
      event.key === "ArrowRight" &&
      explorerStore.state.collapsedSections[sectionId]
    ) {
      toggleSection(sectionId);
      event.preventDefault();
      return;
    }

    if (
      event.key === "ArrowLeft" &&
      !explorerStore.state.collapsedSections[sectionId]
    ) {
      toggleSection(sectionId);
      event.preventDefault();
    }
  };

  onMount(async () => {
    if (!isTauriRuntime()) {
      const fallbackSections = buildFallbackSections();
      explorerStore.setSections(fallbackSections);
      const restoredPath = explorerStore.state.selectedPath;
      const restoredItem = fallbackSections
        .flatMap((section) => section.items)
        .find((item) => item.path === restoredPath);
      const initialPath =
        restoredPath ??
        restoredItem?.path ??
        fallbackSections[0]?.items[0]?.path;
      const initialLabel =
        restoredItem?.label ??
        (initialPath ? getBasename(initialPath) || initialPath : null);
      if (initialPath && initialLabel) {
        explorerStore.selectPath(initialPath);
        await loadTreeForPath(initialPath, initialLabel);
      }
      return;
    }

    try {
      const builtSections = await buildRuntimeSections();
      explorerStore.setSections(builtSections);

      const restoredPath = explorerStore.state.selectedPath;
      const restoredItem = builtSections
        .flatMap((section) => section.items)
        .find((item) => item.path === restoredPath);
      const initialPath =
        restoredPath ?? restoredItem?.path ?? builtSections[0]?.items[0]?.path;
      const initialLabel =
        restoredItem?.label ??
        (initialPath ? getBasename(initialPath) || initialPath : null);
      if (initialPath && initialLabel) {
        explorerStore.selectPath(initialPath);
        await loadTreeForPath(initialPath, initialLabel);
      }

      setLoadError(null);
    } catch (error) {
      setLoadError(String(error));
      const fallbackSections = buildFallbackSections();
      explorerStore.setSections(fallbackSections);
      const restoredPath = explorerStore.state.selectedPath;
      const restoredItem = fallbackSections
        .flatMap((section) => section.items)
        .find((item) => item.path === restoredPath);
      const initialPath =
        restoredPath ??
        restoredItem?.path ??
        fallbackSections[0]?.items[0]?.path;
      const initialLabel =
        restoredItem?.label ??
        (initialPath ? getBasename(initialPath) || initialPath : null);
      if (initialPath && initialLabel) {
        explorerStore.selectPath(initialPath);
        await loadTreeForPath(initialPath, initialLabel);
      }
    }
  });

  // Mutable ref so onActivate can call tree.toggleNode without a circular reference
  let treeToggleNode: ((id: string) => void) | undefined;

  const tree = createTreeState<ExplorerNodeData>({
    rootNode,
    nodeIsLeaf: (node) => !node.data.isDirectory,
    defaultExpanded: ["/src", "/src/mainview", "/src/mainview/components"],
    selectionMode: "single",
    expandOnSelect: true,
    onSelect: (nodes) => {
      console.log("[tree.onSelect]", nodes.length, "node(s) selected");
      const node = nodes[0];
      if (node?.data.isDirectory) {
        console.log("[tree.onSelect] Selecting directory:", node.data.path);
        explorerStore.selectPath(node.data.path);
      }
    },
    onActivate: (node) => {
      if (node.data.isDirectory) {
        // Double-click toggles expand/collapse
        treeToggleNode?.(node.id);
        explorerStore.selectPath(node.data.path);
      }
    },
  });

  // Assign after tree is created so onActivate closure can call it
  treeToggleNode = tree.toggleNode;

  // -------------------------------------------------------------------------
  // Sync tree selection when the file list navigates into a directory
  // -------------------------------------------------------------------------
  // fileListNavigation.pending() is a one-shot signal set by FileListView when
  // the user dbl-clicks or presses Enter on a directory.  Using a dedicated
  // signal (rather than watching explorerStore.selectedPath) avoids conflating
  // tree-click and section-click path changes.
  //
  // Priority:
  //  1. Exact match in tree → selectNode + scrollToNode (expands ancestors)
  //  2. Deepest loaded ancestor found → reveal it while reload is in flight
  //  3. Reload tree rooted at the new path (covers cases 2 and 3 both)
  createEffect(() => {
    const newPath = fileListNavigation.pending();
    if (!newPath) return;

    // Consume once — prevents the effect from re-firing on its own re-run.
    fileListNavigation.clear();

    // 1. Exact match inside the currently loaded tree.
    const exact = tree.getNodeById(newPath);
    if (exact) {
      tree.selectNode(newPath);
      tree.scrollToNode(newPath);
      return;
    }

    // 2 & 3. Node not in tree (navigated past maxDepth or different root).
    //   Reveal the closest loaded ancestor (if any) as an interim highlight.
    const ancestor = findDeepestAncestorNodeById(
      rootNode(),
      newPath,
      isAncestorPath,
      {},
    );
    if (ancestor) {
      tree.selectNode(ancestor.node.id);
      tree.scrollToNode(ancestor.node.id);
    }

    // Reload tree rooted at the new directory so it matches what the file
    // list is showing.  Version counter in loadTreeForPath prevents stale
    // IPC results from overwriting a later load.
    const label = getBasename(newPath) || newPath;
    void loadTreeForPath(newPath, label);
  });

  const keyboard = createTreeKeyboard(tree, {
    getLabel: (node) => node.data.name,
  });

  // -------------------------------------------------------------------------
  // Context menu
  // -------------------------------------------------------------------------
  type ContextMenuState = { path: string; x: number; y: number } | null;
  const [treeContextMenu, setTreeContextMenu] =
    createSignal<ContextMenuState>(null);

  const openInNewTab = (path: string) => {
    const newTab = directoryTabsStore.openTab(path);
    directoryTabsStore.activateTab(newTab.id);
    fileListNavigation.navigate(path);
    setTreeContextMenu(null);
  };

  const handleTreeContextMenu = (path: string, event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setTreeContextMenu({ path, x: event.clientX, y: event.clientY });
  };

  const dismissContextMenu = () => setTreeContextMenu(null);

  onMount(() => {
    window.addEventListener("click", dismissContextMenu);
    window.addEventListener("contextmenu", dismissContextMenu, true);
  });
  // Note: dismissContextMenu listeners are intentionally registered on mount
  // and removed on cleanup to avoid leaks.
  onCleanup(() => {
    window.removeEventListener("click", dismissContextMenu);
    window.removeEventListener("contextmenu", dismissContextMenu, true);
  });

  return (
    <>
      <Show when={treeContextMenu() !== null}>
        <ul
          class="tree-context-menu"
          role="menu"
          style={{
            left: `${treeContextMenu()!.x}px`,
            top: `${treeContextMenu()!.y}px`,
          }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => openInNewTab(treeContextMenu()!.path)}
          >
            Open in New Tab
          </li>
        </ul>
      </Show>
      <div class="explorer-sections" onKeyDown={handleNavKeyDown}>
        <For each={explorerStore.state.sections}>
          {(section) => {
            const collapsed = () =>
              explorerStore.state.collapsedSections[section.id];

            return (
              <section class="explorer-section">
                <button
                  type="button"
                  class="explorer-section-header"
                  aria-expanded={!collapsed()}
                  onClick={() => toggleSection(section.id)}
                  data-explorer-nav="true"
                  data-section-id={section.id}
                  data-section-header="true"
                >
                  <span
                    class={`explorer-section-caret${collapsed() ? "" : " is-expanded"}`}
                    aria-hidden="true"
                  >
                    ?
                  </span>
                  <span>{section.label}</span>
                </button>

                <Show when={!collapsed()}>
                  <div
                    class="explorer-section-items"
                    role="group"
                    aria-label={section.label}
                  >
                    <For each={section.items}>
                      {(item) => (
                        <button
                          type="button"
                          class={`explorer-location-btn ${explorerStore.state.selectedPath === item.path ? "is-active" : ""}`}
                          title={item.path}
                          onClick={() => handleSelectLocation(item)}
                          onContextMenu={(e) =>
                            handleTreeContextMenu(item.path, e)
                          }
                          data-explorer-nav="true"
                        >
                          <span
                            class="explorer-location-icon"
                            aria-hidden="true"
                          >
                            {item.icon}
                          </span>
                          <span class="explorer-location-label">
                            {item.label}
                          </span>
                        </button>
                      )}
                    </For>
                    <Show when={section.items.length === 0}>
                      <div class="explorer-empty">No items yet</div>
                    </Show>
                  </div>
                </Show>
              </section>
            );
          }}
        </For>
      </div>

      <Show when={loadError()}>
        <div class="panel-placeholder-text file-tree-load-error">
          Explorer load failed; showing fallback tree for selected location.
        </div>
      </Show>
      <TreeView
        state={tree}
        {...keyboard.treeProps()}
        class="file-tree"
        aria-label="Explorer"
        onNodeDblClick={() => {
          // Double-click handler registered but not logging (use for future features)
        }}
        nodeRenderer={(visibleNode, state) => (
          <div
            onContextMenu={(e) =>
              visibleNode.node.data.isDirectory
                ? handleTreeContextMenu(visibleNode.node.data.path, e)
                : e.preventDefault()
            }
          >
            <TreeNodeRenderer
              node={visibleNode}
              state={state}
              indentSize={16}
              label={(vn) => (
                <>
                  <span class="file-tree-icon" aria-hidden="true">
                    {vn.node.data.isDirectory ? "folder" : "description"}
                  </span>
                  <span>{vn.node.data.name}</span>
                </>
              )}
            />
          </div>
        )}
      />
    </>
  );
}
