import { describe, expect, it } from "vitest";
import {
  mapDirTreeDtoToTreeNode,
  buildExplorerTree,
  describeCapacity,
  findDeepestLoadedExplorerAncestor,
  findExplorerNodeByPath,
  formatCapacity,
  isWithinSidebarRoot,
  mapLibraryMembersToTreeNodes,
  needsLazyChildrenLoad,
  replaceNodeChildrenInTree,
  resolveExplorerRevealSource,
  TREE_FETCH_MAX_DEPTH,
  type DirTreeNodeDto,
} from "../../src/mainview/utils/fileTreeViewHelpers";
import type {
  SidebarLocation,
  SidebarSection,
} from "../../src/types/tauri.types";

function dto(
  path: string,
  isDirectory: boolean,
  children: DirTreeNodeDto[] = [],
): DirTreeNodeDto {
  const name = path.split("/").filter(Boolean).pop() ?? path;
  return { name, path, isDirectory, children };
}

function item(
  overrides: Partial<SidebarLocation> & Pick<SidebarLocation, "id" | "label" | "path">,
): SidebarLocation {
  return {
    uri: null,
    icon: "folder",
    kind: "place",
    removable: false,
    readOnly: false,
    totalBytes: null,
    freeBytes: null,
    target: null,
    ...overrides,
  };
}

function platformSection(
  id: string,
  label: string,
  items: SidebarLocation[] = [],
  hideWhenEmpty = false,
): SidebarSection {
  return { id, label, source: "platform", hideWhenEmpty, items };
}

function workspaceSection(id: string, label: string): SidebarSection {
  return { id, label, source: "workspace", hideWhenEmpty: false, items: [] };
}

describe("fileTreeViewHelpers", () => {
  describe("mapDirTreeDtoToTreeNode", () => {
    it("maps a shallow directory tree, filtering out file children", () => {
      const input = dto("/root", true, [
        dto("/root/sub", true, []),
        dto("/root/file.txt", false),
      ]);
      const node = mapDirTreeDtoToTreeNode(input);
      expect(node.id).toBe("/root");
      expect(node.data).toMatchObject({
        name: "root",
        path: "/root",
        isDirectory: true,
        kind: "directory",
      });
      expect(node.children).toHaveLength(1);
      expect(node.children![0].id).toBe("/root/sub");
    });

      it("propagates section identity through lazy directory descendants", () => {
        const node = mapDirTreeDtoToTreeNode(
          dto("/root", true, [dto("/root/child", true)]),
          0,
          4,
          "location:places:root",
          "places",
        );
        expect(node.data.sectionId).toBe("places");
        expect(node.children?.[0].data.sectionId).toBe("places");
      });

    it("marks directories above the fetch-depth boundary as fully loaded, even when empty", () => {
      const input = dto("/root", true, []); // depth 0, genuinely empty
      const node = mapDirTreeDtoToTreeNode(input, 0, 4);
      expect(node.childrenLoaded).toBe(true);
    });

    it("marks directories at the fetch-depth boundary as not-yet-loaded (unknown), regardless of empty children", () => {
      const input = dto("/root/a/b/c", true, []); // depth 4 === maxDepth
      const node = mapDirTreeDtoToTreeNode(input, 4, 4);
      expect(node.childrenLoaded).toBe(false);
    });

    it("marks leaf (file) nodes as loaded/non-directory regardless of depth", () => {
      const input = dto("/root/a/b/c/file.txt", false);
      const node = mapDirTreeDtoToTreeNode(input, 4, 4);
      expect(node.childrenLoaded).toBe(false); // isDirectory is false, so `isDirectory && ...` is false
      expect(node.isLeaf).toBe(true);
    });

    it("uses TREE_FETCH_MAX_DEPTH as the default boundary", () => {
      expect(TREE_FETCH_MAX_DEPTH).toBe(1);
      const input = dto("/deep", true, []);
      const node = mapDirTreeDtoToTreeNode(input, TREE_FETCH_MAX_DEPTH);
      expect(node.childrenLoaded).toBe(false);
    });
  });

  describe("needsLazyChildrenLoad", () => {
    it("is true for a directory node with childrenLoaded === false", () => {
      const node = mapDirTreeDtoToTreeNode(dto("/deep", true, []), 4, 4);
      expect(needsLazyChildrenLoad(node)).toBe(true);
    });

    it("is false for a directory node that has already loaded", () => {
      const node = mapDirTreeDtoToTreeNode(dto("/shallow", true, []), 0, 4);
      expect(needsLazyChildrenLoad(node)).toBe(false);
    });

    it("is false for file (leaf) nodes", () => {
      const node = mapDirTreeDtoToTreeNode(dto("/file.txt", false), 4, 4);
      expect(needsLazyChildrenLoad(node)).toBe(false);
    });
  });

  describe("replaceNodeChildrenInTree", () => {
    it("replaces the root node's own children and marks it loaded", () => {
      const root = mapDirTreeDtoToTreeNode(dto("/root", true, []), 4, 4);
      expect(root.childrenLoaded).toBe(false);

      const newChild = mapDirTreeDtoToTreeNode(dto("/root/newly-loaded", true, []));
      const result = replaceNodeChildrenInTree(root, "/root", [newChild]);

      expect(result.childrenLoaded).toBe(true);
      expect(result.children).toEqual([newChild]);
    });

    it("replaces a deeply-nested node's children without touching sibling subtree identity", () => {
      const target = mapDirTreeDtoToTreeNode(dto("/root/a/deep", true, []), 4, 4);
      const sibling = mapDirTreeDtoToTreeNode(dto("/root/b", true, []), 1, 4);
      const branchA = mapDirTreeDtoToTreeNode(dto("/root/a", true, []), 1, 4);
      const root = {
        ...mapDirTreeDtoToTreeNode(dto("/root", true, []), 0, 4),
        children: [{ ...branchA, children: [target] }, sibling],
      };

      const newChild = mapDirTreeDtoToTreeNode(dto("/root/a/deep/found", true, []));
      const result = replaceNodeChildrenInTree(root, "/root/a/deep", [newChild]);

      // sibling subtree reference is untouched (same object identity)
      expect(result.children![1]).toBe(sibling);

      // target's children were replaced along the "a" branch
      const updatedA = result.children![0];
      expect(updatedA.children![0].children).toEqual([newChild]);
      expect(updatedA.children![0].childrenLoaded).toBe(true);
    });

    it("returns the original root reference unchanged when the id is not found", () => {
      const root = mapDirTreeDtoToTreeNode(dto("/root", true, [dto("/root/a", true, [])]));
      const result = replaceNodeChildrenInTree(root, "/does-not-exist", []);
      expect(result).toBe(root);
    });
  });

  describe("buildExplorerTree", () => {
    const home = item({
      id: "place:home",
      label: "Home",
      path: "/home/tester",
      icon: "home",
    });

    const linuxSnapshot = {
      platform: "linux",
      sections: [
        platformSection("places", "Places", [home]),
        workspaceSection("favorites", "Favorites"),
        platformSection("devices", "Devices"),
        platformSection("network", "Network"),
        workspaceSection("recent", "Recent"),
        workspaceSection("trash", "Trash"),
      ],
      warning: null,
    };

    it("builds the platform's section catalog with a virtual Trash location", () => {
      const root = buildExplorerTree({
        snapshot: linuxSnapshot,
        favorites: [],
        recent: [],
      });
      expect(root.children?.map((node) => node.id)).toEqual([
        "section:places",
        "section:favorites",
        "section:devices",
        "section:network",
        "section:recent",
        "section:trash",
      ]);
      expect(root.children?.[5].children?.[0]).toMatchObject({
        id: "location:trash:trash",
        isLeaf: true,
        data: { name: "Trash", path: "tycho://trash", kind: "location" },
      });
    });

    it("applies profile ordering and visibility without changing platform labels", () => {
      const root = buildExplorerTree({
        snapshot: linuxSnapshot,
        favorites: [],
        recent: [],
        explorerSectionConfig: {
          order: ["trash", "places", "future-section"],
          hidden: ["recent", "network"],
        },
      });

      expect(root.children?.map((node) => [node.id, node.data.name])).toEqual([
        ["section:trash", "Trash"],
        ["section:places", "Places"],
        ["section:favorites", "Favorites"],
        ["section:devices", "Devices"],
      ]);
    });

    it("supports an intentionally empty Explorer section list", () => {
      const root = buildExplorerTree({
        snapshot: linuxSnapshot,
        favorites: [],
        recent: [],
        explorerSectionConfig: {
          order: [],
          hidden: linuxSnapshot.sections.map((section) => section.id),
        },
      });

      expect(root.children).toEqual([]);
    });

    it("labels sections from the platform catalog rather than the section id", () => {
      const root = buildExplorerTree({
        snapshot: {
          platform: "windows",
          sections: [
            platformSection("this-pc", "This PC", [
              item({ id: "device:C", label: "Windows (C:)", path: "C:\\" }),
            ]),
            workspaceSection("favorites", "Quick Access"),
            workspaceSection("trash", "Recycle Bin"),
          ],
          warning: null,
        },
        favorites: [],
        recent: [],
      });

      expect(root.children?.map((node) => node.data.name)).toEqual([
        "This PC",
        "Quick Access",
        "Recycle Bin",
      ]);
      // The workspace-owned Trash entry adopts the platform's wording too.
      expect(root.children?.[2].children?.[0].data.name).toBe("Recycle Bin");
    });

    it("keeps mounted devices and network locations in their own sections", () => {
      const root = buildExplorerTree({
        snapshot: {
          ...linuxSnapshot,
          sections: [
            platformSection("places", "Places", [home]),
            workspaceSection("favorites", "Favorites"),
            platformSection("devices", "Devices", [
              item({
                id: "device:usb-123",
                label: "Tycho USB",
                path: "/run/media/tester/Tycho USB",
                uri: "file:///run/media/tester/Tycho%20USB",
                icon: "usb",
                kind: "device",
                removable: true,
              }),
            ]),
            platformSection("network", "Network", [
              item({
                id: "network:share",
                label: "Engineering Share",
                path: "/mnt/engineering",
                uri: "file:///mnt/engineering",
                icon: "lan",
                kind: "network",
                readOnly: true,
              }),
            ]),
            workspaceSection("recent", "Recent"),
            workspaceSection("trash", "Trash"),
          ],
        },
        favorites: [],
        recent: [],
      });

      expect(root.children?.[2].children?.[0]).toMatchObject({
        id: "location:devices:device:usb-123",
        data: {
          name: "Tycho USB",
          path: "/run/media/tester/Tycho USB",
          kind: "location",
          sectionId: "devices",
        },
      });
      expect(root.children?.[3].children?.[0]).toMatchObject({
        id: "location:network:network:share",
        data: {
          name: "Engineering Share",
          path: "/mnt/engineering",
          kind: "location",
          sectionId: "network",
        },
      });
    });

    it("carries drive capacity and backing targets onto location nodes", () => {
      const root = buildExplorerTree({
        snapshot: {
          platform: "windows",
          sections: [
            platformSection("this-pc", "This PC", [
              item({
                id: "device:C",
                label: "Windows (C:)",
                path: "C:\\",
                icon: "hard_drive",
                kind: "device",
                totalBytes: 1000,
                freeBytes: 250,
              }),
            ]),
            platformSection("network", "Network", [
              item({
                id: "network:Z",
                label: "team (Z:)",
                path: "Z:\\",
                icon: "lan",
                kind: "network",
                target: "\\\\server\\team",
              }),
            ]),
          ],
          warning: null,
        },
        favorites: [],
        recent: [],
      });

      expect(root.children?.[0].children?.[0].data).toMatchObject({
        totalBytes: 1000,
        freeBytes: 250,
      });
      expect(root.children?.[1].children?.[0].data.target).toBe(
        "\\\\server\\team",
      );
    });

    it("marks only user folders, cloud roots and libraries as pinnable", () => {
      const root = buildExplorerTree({
        snapshot: {
          platform: "windows",
          sections: [
            platformSection("places", "Places", [home]),
            platformSection("cloud", "Cloud Storage", [
              item({
                id: "cloud:onedrive",
                label: "OneDrive",
                path: "C:\\Users\\t\\OneDrive",
                kind: "cloud",
              }),
            ]),
            platformSection("this-pc", "This PC", [
              item({
                id: "device:C",
                label: "Windows (C:)",
                path: "C:\\",
                kind: "device",
              }),
            ]),
          ],
          warning: null,
        },
        favorites: [],
        recent: [],
      });

      expect(root.children?.[0].children?.[0].data.pinnable).toBe(true);
      expect(root.children?.[1].children?.[0].data.pinnable).toBe(true);
      expect(root.children?.[2].children?.[0].data.pinnable).toBeUndefined();
    });

    it("drops hideWhenEmpty platform sections but keeps required ones", () => {
      const root = buildExplorerTree({
        snapshot: {
          platform: "windows",
          sections: [
            platformSection("this-pc", "This PC", []),
            platformSection("cloud", "Cloud Storage", [], true),
            platformSection("libraries", "Libraries", [], true),
            platformSection("wsl", "Linux", [], true),
          ],
          warning: null,
        },
        favorites: [],
        recent: [],
      });

      expect(root.children?.map((node) => node.id)).toEqual(["section:this-pc"]);
      expect(root.children?.[0].children?.[0].data.name).toBe(
        "No drives available",
      );
    });

    it("falls back to neutral empty copy for unknown sections", () => {
      const root = buildExplorerTree({
        snapshot: {
          platform: "haiku",
          sections: [platformSection("volumes", "Volumes", [])],
          warning: null,
        },
        favorites: [],
        recent: [],
      });

      expect(root.children?.[0].children?.[0]).toMatchObject({
        isDisabled: true,
        data: { name: "Nothing here yet" },
      });
    });

    it("renders disabled, section-specific empty states", () => {
      const root = buildExplorerTree({
        snapshot: linuxSnapshot,
        favorites: [],
        recent: [],
      });
      const statusNames = root.children?.map(
        (section) => section.children?.[0].data.name,
      );

      expect(statusNames).toEqual([
        "Home",
        "No favorites yet",
        "No devices available",
        "No network locations",
        "No recent locations",
        "Trash",
      ]);
      expect(
        root.children?.slice(1, 5).every((section) => section.children?.[0].isDisabled),
      ).toBe(true);
    });

    it("namespaces the same path independently across sections", () => {
      const root = buildExplorerTree({
        snapshot: linuxSnapshot,
        favorites: [
          { id: "fav:home", label: "Home", path: "/home/tester", icon: "star" },
        ],
        recent: [
          {
            id: "recent:home",
            label: "Home",
            path: "/home/tester",
            icon: "schedule",
          },
        ],
      });
      const ids = root.children
        ?.flatMap((section) => section.children ?? [])
        .filter((node) => node.data.path === "/home/tester")
        .map((node) => node.id);
      expect(new Set(ids).size).toBe(3);
      expect(
        findExplorerNodeByPath(root, "/home/tester", "recent")?.data.sectionId,
      ).toBe("recent");
      expect(
        findExplorerNodeByPath(root, "/home/tester", "places")?.data.sectionId,
      ).toBe("places");
      expect(
        findDeepestLoadedExplorerAncestor(
          root,
          "/home/tester/project/src",
          "favorites",
        )?.data.sectionId,
      ).toBe("favorites");
    });

    it("discards root children when the same Home ID resolves to a different directory", () => {
      const initial = buildExplorerTree({
        snapshot: {
          ...linuxSnapshot,
          sections: [platformSection("places", "Places", [{ ...home, path: "/" }])],
        },
        favorites: [],
        recent: [],
      });
      const homeId = initial.children![0].children![0].id;
      const loaded = replaceNodeChildrenInTree(initial, homeId, [
        mapDirTreeDtoToTreeNode(dto("/boot", true), 1, 1, homeId),
      ]);
      const rebuilt = buildExplorerTree({
        snapshot: linuxSnapshot,
        favorites: [],
        recent: [],
        previousRoot: loaded,
      });
      const actualHome = rebuilt.children![0].children![0];
      expect(actualHome.data.path).toBe(home.path);
      expect(actualHome.children).toEqual([]);
      expect(needsLazyChildrenLoad(actualHome)).toBe(true);
    });

    it("preserves loaded location descendants across live section rebuilds", () => {
      const initial = buildExplorerTree({
        snapshot: linuxSnapshot,
        favorites: [],
        recent: [],
      });
      const homeNode = initial.children?.[0].children?.[0];
      const loaded = replaceNodeChildrenInTree(initial, homeNode!.id, [
        mapDirTreeDtoToTreeNode(
          dto("/home/tester/project", true),
          1,
          4,
          homeNode!.id,
        ),
      ]);
      const rebuilt = buildExplorerTree({
        snapshot: linuxSnapshot,
        favorites: [],
        recent: [],
        previousRoot: loaded,
      });
      expect(rebuilt.children?.[0].children?.[0].children?.[0].data.path).toBe(
        "/home/tester/project",
      );
    });
  });

  describe("library rows", () => {
    const librarySnapshot = {
      platform: "windows",
      sections: [
        platformSection("libraries", "Libraries", [
          item({
            id: "library:Documents",
            label: "Documents",
            path: "C:/Users/tester/Documents",
            icon: "library_books",
            kind: "library",
          }),
        ]),
      ],
      warning: null,
    };

    const buildWithLibraries = (
      libraries: { id: string; label: string; members: string[] }[],
      previousRoot?: ReturnType<typeof buildExplorerTree>,
    ) =>
      buildExplorerTree({
        snapshot: librarySnapshot,
        favorites: [],
        recent: [],
        libraries,
        hiddenLibraryIds: [],
        previousRoot,
      });

    it("renders an editable library as an expandable branch awaiting its members", () => {
      const root = buildWithLibraries([
        { id: "test123", label: "test123", members: ["C:/work"] },
      ]);
      const node = root.children?.[0].children?.[1];
      expect(node).toMatchObject({
        isLeaf: false,
        childrenLoaded: false,
        data: {
          libraryId: "test123",
          libraryMembers: ["C:/work"],
          path: "tycho://library/test123",
        },
      });
      expect(needsLazyChildrenLoad(node!)).toBe(true);
    });

    it("keeps loaded members across rebuilds while the membership is unchanged", () => {
      const initial = buildWithLibraries([
        { id: "test123", label: "test123", members: ["C:/work"] },
      ]);
      const libraryNode = initial.children?.[0].children?.[1];
      const loaded = replaceNodeChildrenInTree(initial, libraryNode!.id, [
        mapLibraryMembersToTreeNodes(
          [{ name: "work", path: "C:/work", isDirectory: true }],
          libraryNode!.id,
        )[0],
      ]);
      const rebuilt = buildWithLibraries(
        [{ id: "test123", label: "test123", members: ["C:/work"] }],
        loaded,
      );
      const rebuiltNode = rebuilt.children?.[0].children?.[1];
      expect(rebuiltNode?.childrenLoaded).toBe(true);
      expect(rebuiltNode?.children?.[0].data.path).toBe("C:/work");
      expect(needsLazyChildrenLoad(rebuiltNode!)).toBe(false);
    });

    it("requires a new listing when a member is added to an expanded library", () => {
      const initial = buildWithLibraries([
        { id: "test123", label: "test123", members: ["C:/work"] },
      ]);
      const libraryNode = initial.children?.[0].children?.[1];
      const loaded = replaceNodeChildrenInTree(initial, libraryNode!.id, []);
      const rebuilt = buildWithLibraries(
        [{ id: "test123", label: "test123", members: ["C:/work", "C:/notes"] }],
        loaded,
      );
      const rebuiltNode = rebuilt.children?.[0].children?.[1];
      expect(rebuiltNode?.childrenLoaded).toBe(false);
      expect(needsLazyChildrenLoad(rebuiltNode!)).toBe(true);
      expect(rebuiltNode?.data.libraryMembers).toEqual(["C:/work", "C:/notes"]);
    });

    it("turns a pre-defined library into an editable branch once adopted", () => {
      const root = buildWithLibraries([
        {
          id: "library:Documents",
          label: "Documents",
          members: ["C:/Users/tester/Documents", "C:/photos"],
        },
      ]);
      const node = root.children?.[0].children?.[0];
      expect(node).toMatchObject({
        isLeaf: false,
        data: {
          libraryId: "library:Documents",
          libraryMembers: ["C:/Users/tester/Documents", "C:/photos"],
          platformLibrary: true,
        },
      });
    });
  });

  describe("mapLibraryMembersToTreeNodes", () => {
    it("keeps only directory members and namespaces them under the library", () => {
      const nodes = mapLibraryMembersToTreeNodes(
        [
          { name: "work", path: "C:/work", isDirectory: true },
          { name: "note.txt", path: "C:/note.txt", isDirectory: false },
        ],
        "location:libraries:test123",
        "libraries",
      );
      expect(nodes).toHaveLength(1);
      expect(nodes[0]).toMatchObject({
        id: "location:libraries:test123:C:/work",
        isLeaf: false,
        childrenLoaded: false,
              data: {
                path: "C:/work",
                isDirectory: true,
                kind: "directory",
                sectionId: "libraries",
              },
      });
    });
  });

  describe("Library source handoff", () => {
    const build = (members?: string[], hidden: string[] = []) => buildExplorerTree({
      snapshot: {
        platform: "windows",
        sections: [
          platformSection("libraries", "Libraries", [
            item({ id: "documents", label: "Documents", path: "C:\\Users\\tester\\Documents", kind: "library" }),
          ]),
          platformSection("this-pc", "This PC", [
            item({ id: "drive:c", label: "C:", path: "C:\\", kind: "device" }),
          ]),
        ],
        warning: null,
      },
      favorites: [],
      recent: [],
      libraries: members ? [{ id: "work", label: "Work", members }] : [],
      explorerSectionConfig: { order: [], hidden },
    });

    it("switches an outside ancestor to This PC without loading the drive", () => {
      expect(resolveExplorerRevealSource(build(), "C:\\Users\\", "libraries")).toBe("this-pc");
    });

    it("keeps Libraries for its roots and descendants", () => {
      const root = build();
      expect(resolveExplorerRevealSource(root, "C:\\Users\\tester\\Documents\\", "libraries")).toBe("libraries");
      expect(resolveExplorerRevealSource(root, "C:\\Users\\tester\\Documents\\Templates", "libraries")).toBe("libraries");
    });

    it("keeps unloaded custom Library members and virtual Library locations", () => {
      const root = build(["C:\\work"]);
      expect(resolveExplorerRevealSource(root, "C:\\work\\project", "libraries")).toBe("libraries");
      expect(resolveExplorerRevealSource(root, "tycho://library/work", "libraries")).toBe("libraries");
    });

    it("does not change other sources or choose an unavailable drive", () => {
      const root = build();
      expect(resolveExplorerRevealSource(root, "C:\\Users", "favorites")).toBe("favorites");
      expect(resolveExplorerRevealSource(root, "Z:\\remote", "libraries")).toBe("libraries");
      expect(resolveExplorerRevealSource(build(undefined, ["this-pc"]), "C:\\Users", "libraries")).toBe("libraries");
    });

    it("matches Windows breadcrumb paths despite trailing separators and casing", () => {
      const node = findExplorerNodeByPath(build(), "c:\\users\\tester\\documents\\", "libraries");
      expect(node?.id).toBe("location:libraries:documents");
      expect(findExplorerNodeByPath(build(), "C:\\Users", "libraries")).toBeUndefined();
    });
  });

  describe("drive capacity", () => {
    it("formats byte counts the way file managers do", () => {
      expect(formatCapacity(0)).toBe("0 B");
      expect(formatCapacity(512)).toBe("512 B");
      expect(formatCapacity(1024)).toBe("1.0 KB");
      expect(formatCapacity(1024 ** 3 * 931)).toBe("931 GB");
    });

    it("summarises free space and flags low-space drives", () => {
      const healthy = describeCapacity(1000, 400);
      expect(healthy?.usedRatio).toBeCloseTo(0.6);
      expect(healthy?.low).toBe(false);
      expect(healthy?.summary).toBe("400 B free of 1000 B");

      expect(describeCapacity(1000, 50)?.low).toBe(true);
    });

    it("returns null when the platform reported no capacity", () => {
      expect(describeCapacity(undefined, undefined)).toBeNull();
      expect(describeCapacity(0, 0)).toBeNull();
      expect(describeCapacity(1000, undefined)).toBeNull();
    });

    it("clamps free space that exceeds the reported total", () => {
      expect(describeCapacity(1000, 5000)?.usedRatio).toBe(0);
    });
  });
});

describe("isWithinSidebarRoot", () => {
  it("treats an exact root, including the filesystem root, as inside", () => {
    expect(isWithinSidebarRoot("/", "/")).toBe(true);
    expect(isWithinSidebarRoot("/home/alice", "/home/alice")).toBe(true);
    expect(isWithinSidebarRoot("C:\\", "c:\\")).toBe(true);
  });

  it("accepts descendants and rejects siblings with a shared prefix", () => {
    expect(isWithinSidebarRoot("/", "/etc")).toBe(true);
    expect(isWithinSidebarRoot("/home/alice", "/home/alice/docs")).toBe(true);
    expect(isWithinSidebarRoot("/home/alice", "/home/alicia")).toBe(false);
    expect(isWithinSidebarRoot("D:\\", "C:\\Temp")).toBe(false);
  });
});
