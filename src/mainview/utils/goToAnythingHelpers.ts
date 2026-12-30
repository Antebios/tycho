import { fuzzyScoreMatch } from "./commandPaletteHelpers";
import { isVirtualPath } from "./virtualLocations";

export type GoToAnythingMode =
  | "fuzzy"
  | "commands"
  | "favorites"
  | "path";

export type GoToAnythingSource =
  | "open-tab"
  | "favorite"
  | "recent"
  | "place"
  | "library"
  | "tab-group";

export interface GoToAnythingCandidate {
  id: string;
  label: string;
  source: GoToAnythingSource;
  path: string | null;
  detail?: string;
  visitCount?: number;
  lastVisitedAt?: number;
}

export interface ParsedGoToAnythingQuery {
  mode: GoToAnythingMode;
  text: string;
}

export interface RankedGoToAnythingCandidate {
  candidate: GoToAnythingCandidate;
  score: number;
}

export interface GoToAnythingSourcePreferences {
  favorites: boolean;
  libraries: boolean;
  tabGroups: boolean;
}

const SOURCE_ORDER: Record<GoToAnythingSource, number> = {
  "open-tab": 0,
  favorite: 1,
  recent: 2,
  place: 3,
  library: 4,
  "tab-group": 5,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const FRECENCY_HALF_LIFE_DAYS = 30;
const MAX_FRECENCY_BOOST = 8;

export interface FolderVisit {
  path: string;
  visitCount: number;
  lastVisitedAt: number;
}

export type FolderVisitHistory = Record<string, FolderVisit>;

export const MAX_FOLDER_VISIT_HISTORY = 200;
export const FOLDER_VISIT_HISTORY_STORAGE_KEY =
  "tycho:go-to-anything-visit-history";

export function normalizeFolderVisitHistory(value: unknown): FolderVisitHistory {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const history: FolderVisitHistory = {};
  for (const [key, rawVisit] of Object.entries(value as Record<string, unknown>)) {
    if (!rawVisit || typeof rawVisit !== "object" || Array.isArray(rawVisit)) {
      continue;
    }
    const candidate = rawVisit as Partial<FolderVisit>;
    const path = typeof candidate.path === "string" ? candidate.path.trim() : "";
    if (
      !path ||
      path !== key ||
      typeof candidate.visitCount !== "number" ||
      !Number.isFinite(candidate.visitCount) ||
      candidate.visitCount < 1 ||
      typeof candidate.lastVisitedAt !== "number" ||
      !Number.isFinite(candidate.lastVisitedAt)
    ) {
      continue;
    }
    history[path] = {
      path,
      visitCount: Math.min(1_000_000, Math.trunc(candidate.visitCount)),
      lastVisitedAt: Math.max(0, Math.trunc(candidate.lastVisitedAt)),
    };
  }
  return trimFolderVisitHistory(history);
}

export function trimFolderVisitHistory(
  history: FolderVisitHistory,
  now = Date.now(),
): FolderVisitHistory {
  const ranked = Object.values(history).sort(
    (a, b) =>
      scoreFolderFrecency(b.visitCount, b.lastVisitedAt, now) -
        scoreFolderFrecency(a.visitCount, a.lastVisitedAt, now) ||
      b.lastVisitedAt - a.lastVisitedAt,
  );
  return Object.fromEntries(
    ranked.slice(0, MAX_FOLDER_VISIT_HISTORY).map((visit) => [visit.path, visit]),
  );
}

export function recordFolderVisit(
  history: FolderVisitHistory,
  path: string,
  now = Date.now(),
): FolderVisitHistory {
  const normalizedPath = path.trim();
  if (
    !normalizedPath ||
    isVirtualPath(normalizedPath)
  ) {
    return history;
  }
  const previous = history[normalizedPath];
  const next = {
    ...history,
    [normalizedPath]: {
      path: normalizedPath,
      visitCount: Math.min(1_000_000, (previous?.visitCount ?? 0) + 1),
      lastVisitedAt: Math.max(0, Math.trunc(now)),
    },
  };
  return trimFolderVisitHistory(next, now);
}

export function readProfileFolderVisitHistory(profileName: string): FolderVisitHistory {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = JSON.parse(
      localStorage.getItem(FOLDER_VISIT_HISTORY_STORAGE_KEY) ?? "{}",
    ) as Record<string, unknown>;
    return normalizeFolderVisitHistory(raw?.[profileName]);
  } catch (error) {
    console.error("Could not read Go to Anything visit history:", error);
    return {};
  }
}

export function recordProfileFolderVisit(
  profileName: string,
  path: string,
  now = Date.now(),
): void {
  if (typeof localStorage === "undefined") return;
  try {
    const rawValue = localStorage.getItem(FOLDER_VISIT_HISTORY_STORAGE_KEY);
    let profiles: Record<string, unknown> = {};
    if (rawValue) {
      const parsed: unknown = JSON.parse(rawValue);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new TypeError("Stored visit history is not a profile map");
      }
      profiles = parsed as Record<string, unknown>;
    }
    profiles[profileName] = recordFolderVisit(
      normalizeFolderVisitHistory(profiles[profileName]),
      path,
      now,
    );
    localStorage.setItem(FOLDER_VISIT_HISTORY_STORAGE_KEY, JSON.stringify(profiles));
  } catch (error) {
    console.error("Could not update Go to Anything visit history:", error);
  }
}

export function moveProfileFolderVisitHistory(
  previousName: string,
  nextName: string,
): void {
  updateStoredProfileVisitHistory((profiles) => {
    if (profiles[previousName] !== undefined) {
      profiles[nextName] = profiles[previousName];
      delete profiles[previousName];
    }
    return profiles;
  });
}

export function deleteProfileFolderVisitHistory(profileName: string): void {
  updateStoredProfileVisitHistory((profiles) => {
    delete profiles[profileName];
    return profiles;
  });
}

function updateStoredProfileVisitHistory(
  update: (profiles: Record<string, unknown>) => Record<string, unknown>,
): void {
  if (typeof localStorage === "undefined") return;
  let profiles: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(FOLDER_VISIT_HISTORY_STORAGE_KEY) ?? "{}",
    );
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      profiles = parsed as Record<string, unknown>;
    }
  } catch (error) {
    console.error("Could not update Go to Anything visit history:", error);
    return;
  }
  localStorage.setItem(
    FOLDER_VISIT_HISTORY_STORAGE_KEY,
    JSON.stringify(update(profiles)),
  );
}

export function filterGoToAnythingSources(
  candidates: readonly GoToAnythingCandidate[],
  preferences: GoToAnythingSourcePreferences,
): GoToAnythingCandidate[] {
  return candidates.filter((candidate) => {
    if (candidate.source === "favorite") return preferences.favorites;
    if (candidate.source === "library") return preferences.libraries;
    if (candidate.source === "tab-group") return preferences.tabGroups;
    return true;
  });
}

export function parseGoToAnythingQuery(
  rawQuery: string,
): ParsedGoToAnythingQuery {
  const query = rawQuery.trimStart();
  if (query.startsWith(">")) {
    return { mode: "commands", text: query.slice(1).trimStart() };
  }
  if (query.startsWith("@")) {
    return { mode: "favorites", text: query.slice(1).trimStart() };
  }
  if (/^(?:[a-z]:[\\/]|\\\\|\/|~\/)/i.test(query)) {
    return { mode: "path", text: query };
  }
  return { mode: "fuzzy", text: query.trim() };
}

export function scoreFolderFrecency(
  visitCount: number | undefined,
  lastVisitedAt: number | undefined,
  now: number,
): number {
  const count = visitCount;
  const timestamp = lastVisitedAt;
  if (
    typeof count !== "number" ||
    !Number.isFinite(count) ||
    typeof timestamp !== "number" ||
    !Number.isFinite(timestamp) ||
    count <= 0
  ) {
    return 0;
  }

  const ageDays = Math.max(0, now - timestamp) / DAY_MS;
  const decayedVisits =
    Math.min(200, count) * 2 ** (-ageDays / FRECENCY_HALF_LIFE_DAYS);
  return Math.min(MAX_FRECENCY_BOOST, Math.log2(1 + decayedVisits));
}

function candidateMatchScore(
  query: string,
  candidate: GoToAnythingCandidate,
): number | null {
  const labelScore = fuzzyScoreMatch(query, candidate.label);
  if (labelScore !== null) return labelScore;

  const pathScore = candidate.path
    ? fuzzyScoreMatch(query, candidate.path)
    : null;
  const detailScore = candidate.detail
    ? fuzzyScoreMatch(query, candidate.detail)
    : null;
  const secondaryScore = Math.max(pathScore ?? -1, detailScore ?? -1);
  return secondaryScore < 0 ? null : secondaryScore * 0.3;
}

export function rankGoToAnythingCandidates(
  candidates: readonly GoToAnythingCandidate[],
  rawQuery: string,
  now = Date.now(),
): GoToAnythingCandidate[] {
  const query = rawQuery.trim();
  if (!query) {
    return candidates
      .map((candidate, index) => ({ candidate, index }))
      .sort(
        (a, b) =>
          SOURCE_ORDER[a.candidate.source] -
            SOURCE_ORDER[b.candidate.source] ||
          (a.candidate.source === "recent" &&
          b.candidate.source === "recent"
            ? scoreFolderFrecency(
                b.candidate.visitCount,
                b.candidate.lastVisitedAt,
                now,
              ) -
              scoreFolderFrecency(
                a.candidate.visitCount,
                a.candidate.lastVisitedAt,
                now,
              )
            : 0) ||
          a.index - b.index,
      )
      .map(({ candidate }) => candidate);
  }

  return candidates
    .map((candidate, index) => {
      const matchScore = candidateMatchScore(query, candidate);
      if (matchScore === null) return null;
      const frecencyBoost = scoreFolderFrecency(
        candidate.visitCount,
        candidate.lastVisitedAt,
        now,
      );
      return {
        candidate,
        index,
        score: matchScore * 100 + frecencyBoost,
      };
    })
    .filter(
      (
        result,
      ): result is {
        candidate: GoToAnythingCandidate;
        index: number;
        score: number;
      } => result !== null,
    )
    .sort(
      (a, b) =>
        b.score - a.score ||
        SOURCE_ORDER[a.candidate.source] - SOURCE_ORDER[b.candidate.source] ||
        a.index - b.index,
    )
    .map(({ candidate }) => candidate);
}
