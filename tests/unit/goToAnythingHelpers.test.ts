import { describe, expect, it } from "vitest";
import {
  filterGoToAnythingSources,
  deleteProfileFolderVisitHistory,
  FOLDER_VISIT_HISTORY_STORAGE_KEY,
  moveProfileFolderVisitHistory,
  normalizeFolderVisitHistory,
  parseGoToAnythingQuery,
  readProfileFolderVisitHistory,
  recordFolderVisit,
  recordProfileFolderVisit,
  rankGoToAnythingCandidates,
  scoreFolderFrecency,
  trimFolderVisitHistory,
  MAX_FOLDER_VISIT_HISTORY,
  type GoToAnythingCandidate,
} from "../../src/mainview/utils/goToAnythingHelpers";

const NOW = Date.UTC(2026, 9, 16);

function candidate(
  id: string,
  label: string,
  source: GoToAnythingCandidate["source"],
  overrides: Partial<GoToAnythingCandidate> = {},
): GoToAnythingCandidate {
  return {
    id,
    label,
    source,
    path: null,
    ...overrides,
  };
}

describe("parseGoToAnythingQuery", () => {
  it.each([
    [">rename", { mode: "commands", text: "rename" }],
    ["@work", { mode: "favorites", text: "work" }],
    ["C:\\Users\\", { mode: "path", text: "C:\\Users\\" }],
    ["\\\\server\\share", { mode: "path", text: "\\\\server\\share" }],
    ["/home/user", { mode: "path", text: "/home/user" }],
    ["~/Documents", { mode: "path", text: "~/Documents" }],
    ["documents", { mode: "fuzzy", text: "documents" }],
  ] as const)("parses %s", (query, expected) => {
    expect(parseGoToAnythingQuery(query)).toEqual(expected);
  });
});

describe("scoreFolderFrecency", () => {
  it("decays visits with a 30-day half-life and caps the boost", () => {
    const visits = 16;
    const recent = scoreFolderFrecency(visits, NOW, NOW);
    const oneHalfLifeAgo = scoreFolderFrecency(
      visits,
      NOW - 30 * 24 * 60 * 60 * 1000,
      NOW,
    );

    expect(recent).toBeCloseTo(Math.log2(17));
    expect(oneHalfLifeAgo).toBeCloseTo(Math.log2(9));
    expect(scoreFolderFrecency(1000, NOW, NOW)).toBeCloseTo(Math.log2(201));
    expect(scoreFolderFrecency(0, NOW, NOW)).toBe(0);
  });
});

describe("rankGoToAnythingCandidates", () => {
  it("uses source order by default and fuzzy match score before frecency", () => {
    const candidates = [
      candidate("recent", "Documents", "recent", {
        path: "/home/richard/Documents",
        visitCount: 100,
        lastVisitedAt: NOW,
      }),
      candidate("tab", "Documents", "open-tab"),
      candidate("favorite", "Work Documents", "favorite"),
    ];

    expect(rankGoToAnythingCandidates(candidates, "", NOW).map((item) => item.id))
      .toEqual(["tab", "favorite", "recent"]);
    expect(
      rankGoToAnythingCandidates(candidates, "documents", NOW).map(
        (item) => item.id,
      ),
    ).toEqual(["recent", "tab", "favorite"]);
  });

  it("keeps source order while ranking Recent entries by frecency without a query", () => {
    const candidates = [
      candidate("newer", "Newer", "recent", {
        path: "/newer",
        visitCount: 1,
        lastVisitedAt: NOW,
      }),
      candidate("frequent", "Frequent", "recent", {
        path: "/frequent",
        visitCount: 20,
        lastVisitedAt: NOW,
      }),
      candidate("tab", "Current", "open-tab"),
    ];

    expect(
      rankGoToAnythingCandidates(candidates, "", NOW).map((item) => item.id),
    ).toEqual(["tab", "frequent", "newer"]);
  });

  it("matches path/detail text below a label match and omits non-matches", () => {
    const candidates = [
      candidate("path", "Home", "place", { path: "/home/workspace" }),
      candidate("label", "Workspace", "favorite"),
      candidate("other", "Downloads", "recent"),
    ];

    expect(
      rankGoToAnythingCandidates(candidates, "workspace", NOW).map(
        (item) => item.id,
      ),
    ).toEqual(["label", "path"]);
  });
});

describe("filterGoToAnythingSources", () => {
  it("filters configurable @ sources without hiding other navigation sources", () => {
    const candidates = [
      candidate("tab", "Current", "open-tab"),
      candidate("favorite", "Work", "favorite"),
      candidate("recent", "Recent", "recent"),
      candidate("place", "Home", "place"),
      candidate("library", "Media", "library"),
      candidate("group", "Project", "tab-group"),
    ];

    expect(
      filterGoToAnythingSources(candidates, {
        favorites: false,
        libraries: true,
        tabGroups: false,
      }).map((item) => item.id),
    ).toEqual(["tab", "recent", "place", "library"]);
  });
});

describe("folder visit history", () => {
  it("normalizes valid entries and rejects malformed or virtual paths", () => {
    expect(
      normalizeFolderVisitHistory({
        "C:\\Work": {
          path: "C:\\Work",
          visitCount: 3.8,
          lastVisitedAt: NOW,
        },
        mismatch: {
          path: "C:\\Other",
          visitCount: 2,
          lastVisitedAt: NOW,
        },
        invalid: { path: "invalid", visitCount: 0, lastVisitedAt: NOW },
      }),
    ).toEqual({
      "C:\\Work": {
        path: "C:\\Work",
        visitCount: 3,
        lastVisitedAt: NOW,
      },
    });
    expect(recordFolderVisit({}, "tycho://trash", NOW)).toEqual({});
    expect(recordFolderVisit({}, "tycho://library/media", NOW)).toEqual({});
  });

  it("increments visit counts and trims history by frecency", () => {
    const next = recordFolderVisit(
      {
        "/old": { path: "/old", visitCount: 1, lastVisitedAt: NOW - 90 * 86400000 },
      },
      "/new",
      NOW,
    );
    expect(next["/new"]).toEqual({
      path: "/new",
      visitCount: 1,
      lastVisitedAt: NOW,
    });
    expect(
      recordFolderVisit(next, "/new", NOW + 1)["/new"]?.visitCount,
    ).toBe(2);

    const crowded = Object.fromEntries(
      Array.from({ length: MAX_FOLDER_VISIT_HISTORY + 1 }, (_, index) => {
        const path = `/folder-${index}`;
        return [
          path,
          { path, visitCount: 1, lastVisitedAt: NOW - index * 1000 },
        ];
      }),
    );
    const trimmed = trimFolderVisitHistory(crowded, NOW);
    expect(Object.keys(trimmed)).toHaveLength(MAX_FOLDER_VISIT_HISTORY);
    expect(trimmed["/folder-0"]).toBeDefined();
    expect(trimmed["/folder-200"]).toBeUndefined();
  });
});

describe("profile folder visit history storage", () => {
  it("isolates profiles and follows profile renames and deletion", () => {
    localStorage.removeItem(FOLDER_VISIT_HISTORY_STORAGE_KEY);
    recordProfileFolderVisit("Work", "/workspace", NOW);
    recordProfileFolderVisit("Personal", "/home", NOW);

    expect(readProfileFolderVisitHistory("Work")["/workspace"]).toMatchObject({
      visitCount: 1,
      lastVisitedAt: NOW,
    });
    expect(readProfileFolderVisitHistory("Work")["/home"]).toBeUndefined();

    moveProfileFolderVisitHistory("Work", "Renamed Work");
    expect(readProfileFolderVisitHistory("Work")).toEqual({});
    expect(
      readProfileFolderVisitHistory("Renamed Work")["/workspace"],
    ).toMatchObject({ visitCount: 1 });

    deleteProfileFolderVisitHistory("Personal");
    expect(readProfileFolderVisitHistory("Personal")).toEqual({});
    localStorage.removeItem(FOLDER_VISIT_HISTORY_STORAGE_KEY);
  });
});
