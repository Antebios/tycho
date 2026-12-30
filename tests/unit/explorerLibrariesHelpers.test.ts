import { describe, expect, it } from "vitest";
import {
  addLibraryMembers,
  createLibrary,
  findLibraryById,
  libraryMenuTargets,
  makeLibraryId,
  mergeLibrarySection,
  normalizeHiddenLibraryIds,
  normalizeLibraries,
  removeLibrary,
  removeLibraryMember,
  renameLibrary,
  toggleHiddenLibrary,
  type LibraryEntry,
} from "../../src/mainview/utils/explorerLibrariesHelpers";
import { libraryVirtualPath } from "../../src/mainview/utils/virtualLocations";
import {
  normalizeWorkspaceSnapshot,
  WORKSPACE_STATE_VERSION,
} from "../../src/mainview/utils/workspaceStoreHelpers";

const platformItem = (id: string, label: string) => ({
  id,
  label,
  path: `C:/Users/tester/${label}`,
  icon: "library_books",
  target: null,
});

describe("makeLibraryId", () => {
  it("slugifies the label and de-duplicates against existing ids", () => {
    expect(makeLibraryId("Work Docs", [])).toBe("work-docs");
    expect(makeLibraryId("Work Docs", ["work-docs"])).toBe("work-docs-2");
    expect(makeLibraryId("Work Docs", ["work-docs", "work-docs-2"])).toBe(
      "work-docs-3",
    );
  });

  it("falls back to a usable id when the label has no alphanumerics", () => {
    expect(makeLibraryId("***", [])).toBe("library");
  });
});

describe("createLibrary", () => {
  it("creates a library with normalized members", () => {
    const result = createLibrary([], "  Work  ", [
      "C:/a",
      "C:/a",
      "  ",
      "C:/b",
    ]);

    expect(result.conflict).toBe(false);
    expect(result.entry).toEqual({
      id: "work",
      label: "Work",
      members: ["C:/a", "C:/b"],
    });
    expect(result.libraries).toHaveLength(1);
  });

  it("refuses a duplicate label without mutating the list", () => {
    const existing = createLibrary([], "Work").libraries;
    const result = createLibrary(existing, "work");

    expect(result.conflict).toBe(true);
    expect(result.entry).toBeNull();
    expect(result.libraries).toBe(existing);
  });

  it("ignores a blank label", () => {
    const result = createLibrary([], "   ");
    expect(result.entry).toBeNull();
    expect(result.conflict).toBe(false);
  });
});

describe("renameLibrary", () => {
  const base: LibraryEntry[] = [
    { id: "work", label: "Work", members: [] },
    { id: "home", label: "Home", members: [] },
  ];

  it("renames the target library", () => {
    const result = renameLibrary(base, "work", "Projects");
    expect(result.conflict).toBe(false);
    expect(result.libraries[0].label).toBe("Projects");
    // The id is stable so persisted virtual paths keep resolving.
    expect(result.libraries[0].id).toBe("work");
  });

  it("refuses to collide with another library's label", () => {
    const result = renameLibrary(base, "work", "home");
    expect(result.conflict).toBe(true);
    expect(result.libraries).toBe(base);
  });
});

describe("library membership", () => {
  it("compares full paths with drive and UNC equivalents but retains distinct POSIX names", () => {
    const docs = createLibrary([], "Docs", ["C:\\A\\x", "\\\\pc\\share\\x", "/a/x"]);
    const result = addLibraryMembers(docs.libraries, "docs", [
      "c:/a/X", "//PC/SHARE/x", "/a/x", "/b/x", "/a/X", "/a/x ", "C:\\B\\x",
    ]);
    expect(result.added).toBe(4);
    expect(result.libraries[0].members).toEqual([
      "C:\\A\\x", "\\\\pc\\share\\x", "/a/x", "/b/x", "/a/X", "/a/x ", "C:\\B\\x",
    ]);
    expect(removeLibraryMember(result.libraries, "docs", "c:/a/x")[0].members).not.toContain("C:\\A\\x");
  });

  it("keeps hidden adopted libraries hidden when the platform catalog is absent", () => {
    expect(mergeLibrarySection([], [{ id: "library:Work", label: "Work", members: ["/a"] }], ["library:Work"])).toEqual([]);
  });

  const base: LibraryEntry[] = [
    { id: "work", label: "Work", members: ["C:/a"] },
  ];

  it("appends only members it does not already contain", () => {
    const result = addLibraryMembers(base, "work", ["C:/a", "C:/b", "C:/b"]);
    expect(result.added).toBe(1);
    expect(result.libraries[0].members).toEqual(["C:/a", "C:/b"]);
  });

  it("is a no-op when every path is already a member", () => {
    const result = addLibraryMembers(base, "work", ["C:/a"]);
    expect(result.added).toBe(0);
    expect(result.libraries).toBe(base);
  });

  it("is a no-op for an unknown library", () => {
    const result = addLibraryMembers(base, "missing", ["C:/b"]);
    expect(result.added).toBe(0);
    expect(result.libraries).toBe(base);
  });

  it("adopts an unknown library when given a seed", () => {
    const result = addLibraryMembers(
      base,
      "library:Documents",
      ["C:/photos"],
      { label: "Documents", members: ["C:/Users/tester/Documents"] },
    );
    expect(result.added).toBe(1);
    expect(result.libraries[1]).toEqual({
      id: "library:Documents",
      label: "Documents",
      members: ["C:/Users/tester/Documents", "C:/photos"],
    });
  });

  it("does not adopt when the seed already covers every path", () => {
    const result = addLibraryMembers(base, "library:Documents", ["C:/docs"], {
      label: "Documents",
      members: ["C:/docs"],
    });
    expect(result.added).toBe(0);
    expect(result.libraries).toBe(base);
  });

  it("removes a single member", () => {
    expect(removeLibraryMember(base, "work", "C:/a")[0].members).toEqual([]);
  });
});

describe("removeLibrary", () => {
  it("drops the matching library only", () => {
    const libraries: LibraryEntry[] = [
      { id: "work", label: "Work", members: [] },
      { id: "home", label: "Home", members: [] },
    ];
    expect(removeLibrary(libraries, "work").map((l) => l.id)).toEqual(["home"]);
  });
});

describe("toggleHiddenLibrary", () => {
  it("hides then restores a platform library id", () => {
    const hidden = toggleHiddenLibrary([], "library:Documents");
    expect(hidden).toEqual(["library:Documents"]);
    expect(toggleHiddenLibrary(hidden, "library:Documents")).toEqual([]);
  });
});

describe("mergeLibrarySection", () => {
  const platform = [
    platformItem("library:Documents", "Documents"),
    platformItem("library:Pictures", "Pictures"),
  ];

  it("keeps platform libraries the user has not removed", () => {
    const merged = mergeLibrarySection(platform, [], []);
    expect(merged.map((item) => item.id)).toEqual([
      "library:Documents",
      "library:Pictures",
    ]);
    expect(merged[0].libraryId).toBeUndefined();
  });

  it("drops hidden platform libraries", () => {
    const merged = mergeLibrarySection(platform, [], ["library:Documents"]);
    expect(merged.map((item) => item.id)).toEqual(["library:Pictures"]);
  });

  it("appends user libraries sorted by label with virtual paths", () => {
    const merged = mergeLibrarySection(
      platform,
      [
        { id: "zeta", label: "Zeta", members: [] },
        { id: "alpha", label: "Alpha", members: ["C:/a"] },
      ],
      [],
    );

    expect(merged.map((item) => item.label)).toEqual([
      "Documents",
      "Pictures",
      "Alpha",
      "Zeta",
    ]);
    expect(merged[2]).toMatchObject({
      libraryId: "alpha",
      path: libraryVirtualPath("alpha"),
      kind: "library",
    });
  });

  it("can end up with only user libraries when every default is hidden", () => {
    const merged = mergeLibrarySection(
      platform,
      [{ id: "alpha", label: "Alpha", members: [] }],
      ["library:Documents", "library:Pictures"],
    );
    expect(merged.map((item) => item.id)).toEqual(["alpha"]);
  });

  it("renders an adopted platform library in place as an editable row", () => {
    const merged = mergeLibrarySection(
      platform,
      [
        {
          id: "library:Documents",
          label: "Documents",
          members: ["C:/Users/tester/Documents", "C:/photos"],
        },
      ],
      [],
    );

    expect(merged.map((item) => item.id)).toEqual([
      "library:Documents",
      "library:Pictures",
    ]);
    expect(merged[0]).toMatchObject({
      libraryId: "library:Documents",
      adopted: true,
      path: libraryVirtualPath("library:Documents"),
      members: ["C:/Users/tester/Documents", "C:/photos"],
    });
  });

  it("still drops an adopted platform library once hidden", () => {
    const merged = mergeLibrarySection(
      platform,
      [{ id: "library:Documents", label: "Documents", members: ["C:/a"] }],
      ["library:Documents"],
    );
    expect(merged.map((item) => item.id)).toEqual(["library:Pictures"]);
  });
});

describe("libraryMenuTargets", () => {
  it("seeds pristine platform rows and leaves editable rows unseeded", () => {
    const targets = libraryMenuTargets(
      mergeLibrarySection(
        [platformItem("library:Documents", "Documents")],
        [{ id: "alpha", label: "Alpha", members: [] }],
        [],
      ),
    );

    expect(targets).toEqual([
      {
        id: "library:Documents",
        label: "Documents",
        seed: {
          label: "Documents",
          members: ["C:/Users/tester/Documents"],
        },
      },
      { id: "alpha", label: "Alpha" },
    ]);
  });
});

describe("normalizeLibraries", () => {
  it("drops malformed entries and de-duplicates ids", () => {
    expect(
      normalizeLibraries([
        { id: "work", label: "Work", members: ["C:/a", 7, "C:/a"] },
        { id: "work", label: "Duplicate", members: [] },
        { label: "", members: [] },
        { id: "no-label" },
        "nonsense",
        { label: "Derived", members: null },
      ]),
    ).toEqual([
      { id: "work", label: "Work", members: ["C:/a"] },
      { id: "derived", label: "Derived", members: [] },
    ]);
  });

  it("returns an empty list for non-array input", () => {
    expect(normalizeLibraries(undefined)).toEqual([]);
  });
});

describe("normalizeHiddenLibraryIds", () => {
  it("keeps unique non-empty strings only", () => {
    expect(
      normalizeHiddenLibraryIds(["a", "a", " ", 3, "  b  "]),
    ).toEqual(["a", "b"]);
  });
});

describe("findLibraryById", () => {
  it("resolves the library behind a virtual path id", () => {
    const libraries: LibraryEntry[] = [
      { id: "work", label: "Work", members: ["C:/a"] },
    ];
    expect(findLibraryById(libraries, "work")?.members).toEqual(["C:/a"]);
    expect(findLibraryById(libraries, "missing")).toBeUndefined();
  });
});

describe("workspace snapshot migration through v5", () => {
  it("adds empty library state to a v3 snapshot", () => {
    const migrated = normalizeWorkspaceSnapshot({
      version: 3,
      openPaths: ["C:/docs"],
      activePath: "C:/docs",
      selectedPath: "C:/docs",
      tabViewState: {},
      favorites: [],
      recentLocations: [],
    });

    expect(migrated.version).toBe(WORKSPACE_STATE_VERSION);
    expect(migrated.libraries).toEqual([]);
    expect(migrated.hiddenLibraryIds).toEqual([]);
    expect(migrated.tabs.map((tab) => tab.path)).toEqual(["C:/docs"]);
  });

  it("preserves and normalizes library state already present", () => {
    const migrated = normalizeWorkspaceSnapshot({
      version: 4,
      openPaths: [],
      activePath: null,
      selectedPath: null,
      tabViewState: {},
      favorites: [],
      recentLocations: [],
      libraries: [{ id: "work", label: "Work", members: ["C:/a", "C:/a"] }],
      hiddenLibraryIds: ["library:Documents", "library:Documents"],
    });

    expect(migrated.libraries).toEqual([
      { id: "work", label: "Work", members: ["C:/a"] },
    ]);
    expect(migrated.hiddenLibraryIds).toEqual(["library:Documents"]);
  });
});
