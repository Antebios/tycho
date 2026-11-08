import type { TreeNode } from "@tycho/solid-tree";
import { isAncestorPath } from "@tycho/solid-tree";
import type {
  ExplorerLocation,
  ExplorerSectionId,
} from "../state/explorerStore";
import { isVirtualPath, VIRTUAL_TRASH_PATH } from "./virtualLocations";
import {
  mergeLibrarySection,
  type LibraryEntry,
} from "./explorerLibrariesHelpers";
import {
  createDefaultExplorerSectionConfig,
  resolveExplorerSectionOrder,
  type ExplorerSectionConfig,
} from "./explorerSectionConfigHelpers";
import type {
  SidebarLocation,
  SidebarLocationsSnapshot,
} from "../../types/tauri.types";

export type ExplorerNodeData = {
  name: string;
  path: string;
  isDirectory: boolean;
  kind?: "section" | "location" | "directory" | "status";
  sectionId?: ExplorerSectionId;
  icon?: string;
  disabled?: boolean;
  idPrefix?: string;
  /** Total capacity in bytes — drive roots only, drives the capacity bar. */
  totalBytes?: number;
  /** Free capacity in bytes — drive roots only, drives the capacity bar. */
  freeBytes?: number;
  /** Backing target (UNC share, library source folder) shown as a tooltip. */
  target?: string;
  /** True when the row can be pinned to the Favorites / Quick Access section. */
  pinnable?: boolean;
  /** Set on an editable library row; identifies which library it is. */
  libraryId?: string;
  /** Member paths of an editable library row, used to fetch its children. */
  libraryMembers?: string[];
  /**
   * True when a rebuild dropped the row's cached children because its library
   * membership changed, so they must be re-fetched even though the node is
   * already expanded. Also set when a pre-defined library is adopted or reset,
   * because its children switch between a folder listing and a member listing.
   */
  libraryMembersStale?: boolean;
  /** True for a platform-discovered library row, which the user can hide. */
  platformLibrary?: boolean;
};

export type DirTreeNodeDto = {
  name: string;
  path: string;
  isDirectory: boolean;
  children: DirTreeNodeDto[];
};

/** Must match the `maxDepth` passed to the `read_dir_tree` Tauri command. */
export const TREE_FETCH_MAX_DEPTH = 1;

/**
 * Maps a `read_dir_tree` DTO into `@tycho/solid-tree`'s `TreeNode` shape,
 * keeping only directory children (files are shown by the file list, not
 * the tree).
 *
 * `read_dir_tree` truncates recursion at `maxDepth` — a directory sitting
 * exactly at that boundary will always come back with an empty `children`
 * array, indistinguishable at that point from a genuinely empty directory.
 * To tell these apart (and let the tree lazily fetch on expand instead of
 * silently showing no caret / a caret that does nothing), nodes at the
 * fetched depth boundary are marked `childrenLoaded: false` regardless of
 * their (possibly-truncated) children count; nodes above the boundary,
 * whose recursion definitely completed, are always marked `true`.
 */
export function mapDirTreeDtoToTreeNode(
  dto: DirTreeNodeDto,
  depth = 0,
  maxDepth: number = TREE_FETCH_MAX_DEPTH,
  idPrefix = "",
  sectionId?: ExplorerSectionId,
): TreeNode<ExplorerNodeData> {
  const isDirectory = dto.isDirectory;
  const directoryChildren = (dto.children ?? []).filter(
    (child) => child.isDirectory,
  );
  const children = directoryChildren.map((child) =>
    mapDirTreeDtoToTreeNode(
      child,
      depth + 1,
      maxDepth,
      idPrefix,
      sectionId,
    ),
  );

  const atFetchBoundary = isDirectory && depth >= maxDepth;

  return {
    id: idPrefix ? `${idPrefix}:${dto.path}` : dto.path,
    data: {
      name: dto.name,
      path: dto.path,
      isDirectory,
      kind: "directory",
      idPrefix,
      sectionId,
    },
    isLeaf: !isDirectory,
    childrenLoaded: isDirectory && !atFetchBoundary,
    children,
  };
}

/**
 * A sidebar row before it becomes a tree node. Workspace sections contribute
 * the bare `ExplorerLocation` shape; platform sections may additionally carry
 * capacity and backing-target metadata.
 */
export type ExplorerItem = ExplorerLocation &
  Partial<Pick<SidebarLocation, "kind" | "totalBytes" | "freeBytes" | "target">> & {
    /** Present on editable library rows (user-created and adopted). */
    libraryId?: string;
    /** Present on editable library rows. */
    members?: string[];
    /** True for a platform library the user has edited. */
    adopted?: boolean;
  };

/** Location kinds a user can pin into Favorites / Quick Access. */
const PINNABLE_KINDS = new Set(["place", "cloud", "library"]);

function locationNode(
  sectionId: ExplorerSectionId,
  item: ExplorerItem,
  previousById: Map<string, TreeNode<ExplorerNodeData>>,
): TreeNode<ExplorerNodeData> {
  const id = `location:${sectionId}:${item.id}`;
  const previous = previousById.get(id);
  const isTrash = item.path === VIRTUAL_TRASH_PATH;
  // An editable library has no directory behind it, so its children come from
  // its member list rather than from `read_dir_tree`.
  const isLibrary = item.libraryId !== undefined;
  const isLeaf = isTrash;
  const members = item.members ?? [];
  // Cached children only stay valid while the membership is unchanged; a newly
  // added folder has to show up without the user collapsing the row first.
  const membersUnchanged =
    membersKey(previous?.data.libraryMembers) === membersKey(members);
  // Cached children survive a rebuild only while they still describe the same
  // thing. Membership edits — including adopting or resetting a pre-defined
  // library, which swaps a folder listing for a member listing — invalidate
  // them.
  const reusePrevious = previous?.childrenLoaded === true && membersUnchanged;
  return {
    id,
    data: {
      name: item.label,
      path: item.path,
      isDirectory: !isLeaf,
      kind: "location",
      sectionId,
      icon: item.icon,
      idPrefix: id,
      ...(item.totalBytes != null ? { totalBytes: item.totalBytes } : {}),
      ...(item.freeBytes != null ? { freeBytes: item.freeBytes } : {}),
      ...(item.target ? { target: item.target } : {}),
      ...(item.kind && PINNABLE_KINDS.has(item.kind) ? { pinnable: true } : {}),
      ...(item.libraryId ? { libraryId: item.libraryId } : {}),
      ...(isLibrary ? { libraryMembers: members } : {}),
      ...(previous?.childrenLoaded === true && !membersUnchanged
        ? { libraryMembersStale: true }
        : {}),
      ...(sectionId === "libraries" && (!isLibrary || item.adopted)
        ? { platformLibrary: true }
        : {}),
    },
    isLeaf,
    childrenLoaded: isLeaf || reusePrevious,
    children: reusePrevious ? previous.children : [],
  };
}

function membersKey(members: string[] | undefined): string {
  return (members ?? []).join("\u0000");
}

/**
 * Maps the members of a library into tree nodes. Only directories are kept:
 * the tree navigates folders, and a library's files are shown by the file
 * list. Each node starts unloaded so its own subtree is fetched on expand.
 */
export function mapLibraryMembersToTreeNodes(
  entries: { name: string; path: string; isDirectory: boolean }[],
  idPrefix: string,
  sectionId?: ExplorerSectionId,
): TreeNode<ExplorerNodeData>[] {
  return entries
    .filter((entry) => entry.isDirectory)
    .map((entry) => ({
      id: `${idPrefix}:${entry.path}`,
      data: {
        name: entry.name,
        path: entry.path,
        isDirectory: true,
        kind: "directory" as const,
        idPrefix,
        sectionId,
      },
      isLeaf: false,
      childrenLoaded: false,
      children: [],
    }));
}

function statusNode(
  sectionId: ExplorerSectionId,
  name: string,
): TreeNode<ExplorerNodeData> {
  return {
    id: `status:${sectionId}`,
    data: {
      name,
      path: "",
      isDirectory: false,
      kind: "status",
      sectionId,
      disabled: true,
    },
    isLeaf: true,
    isDisabled: true,
    childrenLoaded: true,
  };
}

function collectNodes(
  root: TreeNode<ExplorerNodeData> | undefined,
): Map<string, TreeNode<ExplorerNodeData>> {
  const result = new Map<string, TreeNode<ExplorerNodeData>>();
  const visit = (node: TreeNode<ExplorerNodeData>) => {
    result.set(node.id, node);
    node.children?.forEach(visit);
  };
  if (root) visit(root);
  return result;
}

export type BuildExplorerTreeInput = {
  snapshot: SidebarLocationsSnapshot;
  favorites: ExplorerLocation[];
  recent: ExplorerLocation[];
  /** User-created libraries, overlaid onto the platform Libraries section. */
  libraries?: LibraryEntry[];
  /** Platform library ids the user removed from the sidebar. */
  hiddenLibraryIds?: string[];
  /** Profile-owned presentation overrides for the platform catalog. */
  explorerSectionConfig?: ExplorerSectionConfig;
  previousRoot?: TreeNode<ExplorerNodeData>;
};

/**
 * Empty-state copy per section id. Sections the frontend has never heard of
 * (a future platform catalog) fall back to a neutral message rather than
 * being dropped.
 */
const EMPTY_SECTION_MESSAGES: Record<string, string> = {
  places: "No places available",
  favorites: "No favorites yet",
  devices: "No devices available",
  "this-pc": "No drives available",
  network: "No network locations",
  cloud: "No cloud folders",
  libraries: "No libraries yet",
  wsl: "No Linux distributions",
  locations: "No volumes available",
  icloud: "iCloud Drive is unavailable",
  recent: "No recent locations",
  trash: "Trash is unavailable",
};

/**
 * Builds the single synthetic-root tree rendered by the explorer sidebar.
 *
 * The section catalog, labels, and default order come from the platform in
 * `snapshot.sections`; a profile may override visibility and presentation
 * order. This function also substitutes items for the sections
 * the platform declared as workspace-owned (Favorites/Quick Access, Recent,
 * and the virtual Trash/Recycle Bin entry), overlays the user's edits onto the
 * Libraries section, and drops `hideWhenEmpty` platform sections that ended up
 * with nothing to show.
 */
export function buildExplorerTree({
  snapshot,
  favorites,
  recent,
  libraries = [],
  hiddenLibraryIds = [],
  explorerSectionConfig = createDefaultExplorerSectionConfig(),
  previousRoot,
}: BuildExplorerTreeInput): TreeNode<ExplorerNodeData> {
  const previousById = collectNodes(previousRoot);

  const workspaceItems = (section: {
    id: string;
    label: string;
  }): ExplorerItem[] => {
    switch (section.id) {
      case "favorites":
        return favorites;
      case "recent":
        return recent;
      case "trash":
        return [
          {
            id: "trash",
            label: section.label,
            path: VIRTUAL_TRASH_PATH,
            icon: "delete",
          },
        ];
      default:
        return [];
    }
  };

  const preparedSections = snapshot.sections
    .map((section) => ({
      ...section,
      items:
        section.id === "libraries"
          ? mergeLibrarySection(section.items, libraries, hiddenLibraryIds)
          : section.source === "workspace"
            ? workspaceItems(section)
            : section.items.map((item) => ({ ...item })),
    }));
  const sectionsById = new Map(
    preparedSections.map((section) => [section.id, section]),
  );
  const hiddenSections = new Set(explorerSectionConfig.hidden);
  const sections = resolveExplorerSectionOrder(
    explorerSectionConfig,
    preparedSections.map((section) => section.id),
  )
    .map((sectionId) => sectionsById.get(sectionId))
    .filter(
      (section): section is (typeof preparedSections)[number] =>
        section !== undefined &&
        !hiddenSections.has(section.id) &&
        !(section.hideWhenEmpty && section.items.length === 0),
    );

  return {
    id: "explorer-root",
    data: { name: "Explorer", path: "", isDirectory: false },
    childrenLoaded: true,
    children: sections.map((section) => ({
      id: `section:${section.id}`,
      data: {
        name: section.label,
        path: "",
        isDirectory: false,
        kind: "section" as const,
        sectionId: section.id,
      },
      childrenLoaded: true,
      children:
        section.items.length > 0
          ? section.items.map((item) =>
              locationNode(section.id, item, previousById),
            )
          : [
              statusNode(
                section.id,
                EMPTY_SECTION_MESSAGES[section.id] ?? "Nothing here yet",
              ),
            ],
    })),
  };
}

/**
 * True when `path` is a sidebar root itself or lies beneath one. Unlike the
 * strict `isAncestorPath`, an exact root (for example `/` or `C:\`) counts.
 */
export function isWithinSidebarRoot(rootPath: string, path: string): boolean {
  const normalize = (value: string) =>
    value.replace(/\\/g, "/").replace(/\/+$/, "");
  const root = normalize(rootPath);
  const target = normalize(path);
  const samePath = /^[a-z]:/i.test(root)
    ? root.toLowerCase() === target.toLowerCase()
    : root === target;
  return samePath || isAncestorPath(rootPath, path);
}

export function findExplorerNodeByPath(
  root: TreeNode<ExplorerNodeData>,
  path: string,
  sectionId?: ExplorerSectionId,
): TreeNode<ExplorerNodeData> | undefined {
  const searchRoot = sectionId
    ? root.children?.find((node) => node.id === `section:${sectionId}`)
    : root;
  if (!searchRoot) return undefined;
  let exact: TreeNode<ExplorerNodeData> | undefined;
  const visit = (node: TreeNode<ExplorerNodeData>) => {
    if (
      !exact &&
      node.data.path &&
      !node.data.disabled &&
      isWithinSidebarRoot(node.data.path, path) &&
      isWithinSidebarRoot(path, node.data.path)
    ) {
      exact = node;
    }
    node.children?.forEach(visit);
  };
  visit(searchRoot);
  return exact;
}

export function findDeepestLoadedExplorerAncestor(
  root: TreeNode<ExplorerNodeData>,
  path: string,
  sectionId: ExplorerSectionId,
): TreeNode<ExplorerNodeData> | undefined {
  const section = root.children?.find(
    (node) => node.id === `section:${sectionId}`,
  );
  if (!section) return undefined;

  let best: TreeNode<ExplorerNodeData> | undefined;
  const visit = (node: TreeNode<ExplorerNodeData>) => {
    if (
      node.data.path &&
      isAncestorPath(node.data.path, path) &&
      (!best || node.data.path.length > best.data.path.length)
    ) {
      best = node;
    }
    node.children?.forEach(visit);
  };
  visit(section);
  return best;
}

/** Leaving Libraries transfers following to a visible, containing This PC drive. */
export function resolveExplorerRevealSource(
  root: TreeNode<ExplorerNodeData>,
  path: string,
  sectionId: ExplorerSectionId,
): ExplorerSectionId {
  if (sectionId !== "libraries" || isVirtualPath(path)) return sectionId;
  const libraries = root.children?.find((node) => node.id === "section:libraries");
  if (!libraries) return sectionId;
  const withinLibrary = libraries.children?.some((node) =>
    (node.data.libraryMembers ?? [node.data.path]).some(
      (member) => member && isWithinSidebarRoot(member, path),
    ),
  );
  if (withinLibrary) return sectionId;
  const drives = root.children?.find((node) => node.id === "section:this-pc");
  const withinDrive = drives?.children?.some(
    (node) =>
      !node.data.disabled &&
      node.data.path &&
      isWithinSidebarRoot(node.data.path, path),
  );
  return withinDrive ? "this-pc" : sectionId;
}

/**
 * Whether a node's children are unknown and should be fetched lazily on
 * expand (i.e. it's a directory whose recursion was truncated by the
 * fetch's `maxDepth`, per `mapDirTreeDtoToTreeNode`).
 */
export function needsLazyChildrenLoad(
  node: TreeNode<ExplorerNodeData>,
): boolean {
  return node.data.isDirectory && node.childrenLoaded === false;
}

/**
 * Immutably replaces a node's `children` (and marks it `childrenLoaded:
 * true`) anywhere in the tree, cloning only the path from `root` down to
 * the target node so sibling subtrees keep their existing object identity
 * (avoids unnecessary re-renders of unrelated branches).
 *
 * Returns the original `root` reference unchanged if `nodeId` isn't found.
 */
export function replaceNodeChildrenInTree(
  root: TreeNode<ExplorerNodeData>,
  nodeId: string,
  children: TreeNode<ExplorerNodeData>[],
): TreeNode<ExplorerNodeData> {
  if (root.id === nodeId) {
    return { ...root, children, childrenLoaded: true };
  }

  if (!root.children || root.children.length === 0) {
    return root;
  }

  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = replaceNodeChildrenInTree(child, nodeId, children);
    if (updated !== child) {
      changed = true;
    }
    return updated;
  });

  return changed ? { ...root, children: nextChildren } : root;
}

// ---------------------------------------------------------------------------
// Drive capacity presentation
// ---------------------------------------------------------------------------

const CAPACITY_UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

/**
 * Formats a byte count the way file managers do: base-1024 magnitudes with a
 * single decimal below 10 and none above, so "931 GB" instead of "930.9 GB".
 */
export function formatCapacity(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < CAPACITY_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = value < 10 && unit > 0 ? value.toFixed(1) : Math.round(value).toString();
  return `${rounded} ${CAPACITY_UNITS[unit]}`;
}

export type DriveCapacity = {
  /** Fraction of the drive in use, clamped to 0..1. */
  usedRatio: number;
  /** Explorer-style summary, e.g. "120 GB free of 931 GB". */
  summary: string;
  /** True past the point where Explorer turns its capacity bar red. */
  low: boolean;
};

/** Low-space threshold — matches Explorer's red capacity bar at 90% used. */
const LOW_SPACE_RATIO = 0.9;

/**
 * Derives capacity-bar state from a location's reported totals. Returns null
 * when the platform could not report capacity (network shares, empty optical
 * drives), so callers can simply skip rendering the bar.
 */
export function describeCapacity(
  totalBytes: number | undefined,
  freeBytes: number | undefined,
): DriveCapacity | null {
  if (
    totalBytes == null ||
    freeBytes == null ||
    !Number.isFinite(totalBytes) ||
    !Number.isFinite(freeBytes) ||
    totalBytes <= 0
  ) {
    return null;
  }

  const free = Math.min(Math.max(freeBytes, 0), totalBytes);
  const usedRatio = (totalBytes - free) / totalBytes;
  return {
    usedRatio,
    summary: `${formatCapacity(free)} free of ${formatCapacity(totalBytes)}`,
    low: usedRatio >= LOW_SPACE_RATIO,
  };
}
