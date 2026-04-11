import { JSX, Show, createSignal, onMount } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import {
  createTreeKeyboard,
  createTreeState,
  TreeNodeRenderer,
  TreeView,
  type TreeNode,
} from "@tycho/solid-tree";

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

function createDemoRoot(): TreeNode<ExplorerNodeData> {
  return {
    id: "root",
    data: { name: "workspace", path: "/", isDirectory: true },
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
  const children = (dto.children ?? []).map(mapDtoToTreeNode);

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

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function FileTreeView(): JSX.Element {
  const [rootNode, setRootNode] =
    createSignal<TreeNode<ExplorerNodeData>>(createDemoRoot());
  const [loadError, setLoadError] = createSignal<string | null>(null);

  onMount(async () => {
    if (!isTauriRuntime()) {
      return;
    }

    try {
      const dto = await invoke<DirTreeNodeDto>("read_dir_tree", {
        rootPath: null,
        maxDepth: 4,
      });
      setRootNode(mapDtoToTreeNode(dto));
      setLoadError(null);
    } catch (error) {
      setLoadError(String(error));
      setRootNode(createDemoRoot());
    }
  });

  const tree = createTreeState<ExplorerNodeData>({
    rootNode,
    nodeIsLeaf: (node) => !node.data.isDirectory,
    defaultExpanded: ["/src", "/src/mainview", "/src/mainview/components"],
    selectionMode: "single",
    onActivate: (node) => {
      // Stage 2 integration point: route to open-file behavior once IPC is wired.
      if (!node.data.isDirectory) {
        console.log("activate", node.data.path);
      }
    },
  });

  const keyboard = createTreeKeyboard(tree, {
    getLabel: (node) => node.data.name,
  });

  return (
    <>
      <Show when={loadError()}>
        <div class="panel-placeholder-text file-tree-load-error">
          Explorer load failed in Tauri; showing demo tree fallback.
        </div>
      </Show>
      <TreeView
        state={tree}
        {...keyboard.treeProps()}
        class="file-tree"
        aria-label="Explorer"
        nodeRenderer={(visibleNode, state) => (
          <TreeNodeRenderer
            node={visibleNode}
            state={state}
            label={(vn) => (
              <>
                <span class="file-tree-icon" aria-hidden="true">
                  {vn.node.data.isDirectory ? "folder" : "description"}
                </span>
                <span>{vn.node.data.name}</span>
              </>
            )}
          />
        )}
      />
    </>
  );
}
