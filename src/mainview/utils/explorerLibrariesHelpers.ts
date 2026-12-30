// Pure, framework-free logic for the editable Libraries section.
//
// A Tycho library is an explicit collection of files and folders gathered from
// anywhere on disk — closer to Directory Opus "File Collections" than to a
// Windows `.library-ms` descriptor, which only ever aggregates folders.
//
// The section itself is still platform-owned (see docs/DECISIONS.md ADR-016):
// Windows discovers the stock `.library-ms` entries and ships them as platform
// items. This module layers the user's edits on top of that catalog:
//
//   rendered items = (platform libraries − hidden ids, user overrides applied)
//                    ++ user libraries
//
// A platform library becomes editable the moment the user adds something to
// it: an entry keyed by the platform id is stored, seeded with the folder the
// platform resolved, and from then on the row renders as a collection just
// like a user-created one ("adopted"). Deleting that entry restores the
// platform default.
//
// Hiding and adopting are both deliberately non-destructive: neither ever
// touches the `.library-ms` file Windows Explorer also reads.

import { libraryVirtualPath } from "./virtualLocations";

export type LibraryEntry = {
  /** Stable id, unique across user libraries. Also forms the virtual path. */
  id: string;
  label: string;
  /** Absolute paths of the member files and folders, in insertion order. */
  members: string[];
};

/** Icon token used for every user-created library row. */
export const LIBRARY_ICON = "library_books";

export const MAX_LIBRARY_LABEL_LENGTH = 64;

function slugify(label: string): string {
  return (
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "library"
  );
}

/** Builds an id for `label` that collides with none of `taken`. */
export function makeLibraryId(label: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base = slugify(label);
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

export function normalizeLibraryLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, MAX_LIBRARY_LABEL_LENGTH);
  return trimmed.length > 0 ? trimmed : null;
}

/** Preserve POSIX case and literal backslashes; fold drive and UNC aliases only. */
export function libraryPathKey(path: string): string {
  const normalized = /^(?:[a-z]:[\\/]|[\\/]{2})/i.test(path)
    ? path.replace(/\\/g, "/").toLowerCase()
    : path;
  return normalized.replace(/\/+$/, "") || "/";
}

export function normalizeMembers(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const path = entry.trimStart();
    const key = libraryPathKey(path);
    if (!path || seen.has(key)) continue;
    seen.add(key);
    result.push(path);
  }
  return result;
}

/** Drops anything that is not a well-formed library, de-duplicating ids. */
export function normalizeLibraries(value: unknown): LibraryEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: LibraryEntry[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Partial<LibraryEntry>;
    const label = normalizeLibraryLabel(candidate.label);
    if (!label) continue;
    const id =
      typeof candidate.id === "string" && candidate.id.trim().length > 0
        ? candidate.id.trim()
        : makeLibraryId(label, seen);
    if (seen.has(id)) continue;
    seen.add(id);
    result.push({ id, label, members: normalizeMembers(candidate.members) });
  }
  return result;
}

export function normalizeHiddenLibraryIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (trimmed.length > 0) seen.add(trimmed);
  }
  return [...seen];
}

/**
 * Creates a library. Returns `conflict: true` (and the list unchanged) when a
 * library with the same label already exists, so the caller can surface a
 * message instead of silently producing two identical-looking rows.
 */
export function createLibrary(
  libraries: LibraryEntry[],
  label: string,
  members: string[] = [],
): { libraries: LibraryEntry[]; entry: LibraryEntry | null; conflict: boolean } {
  const normalizedLabel = normalizeLibraryLabel(label);
  if (!normalizedLabel) {
    return { libraries, entry: null, conflict: false };
  }
  const clash = libraries.some(
    (library) =>
      library.label.toLowerCase() === normalizedLabel.toLowerCase(),
  );
  if (clash) {
    return { libraries, entry: null, conflict: true };
  }
  const entry: LibraryEntry = {
    id: makeLibraryId(
      normalizedLabel,
      libraries.map((library) => library.id),
    ),
    label: normalizedLabel,
    members: normalizeMembers(members),
  };
  return { libraries: [...libraries, entry], entry, conflict: false };
}

export function renameLibrary(
  libraries: LibraryEntry[],
  id: string,
  label: string,
): { libraries: LibraryEntry[]; conflict: boolean } {
  const normalizedLabel = normalizeLibraryLabel(label);
  if (!normalizedLabel) return { libraries, conflict: false };
  const clash = libraries.some(
    (library) =>
      library.id !== id &&
      library.label.toLowerCase() === normalizedLabel.toLowerCase(),
  );
  if (clash) return { libraries, conflict: true };
  return {
    libraries: libraries.map((library) =>
      library.id === id ? { ...library, label: normalizedLabel } : library,
    ),
    conflict: false,
  };
}

export function removeLibrary(
  libraries: LibraryEntry[],
  id: string,
): LibraryEntry[] {
  return libraries.filter((library) => library.id !== id);
}

/**
 * Seed used to adopt a platform-discovered library the first time the user
 * adds something to it. `members` is normally the single folder the platform
 * resolved, so the adopted collection starts out showing what it showed
 * before.
 */
export type LibrarySeed = { label: string; members: string[] };

/**
 * Appends paths to a library, ignoring ones it already contains.
 *
 * When `id` is unknown and a `seed` is supplied, the library is created on the
 * spot — this is how a platform library is adopted into user-editable state.
 */
export function addLibraryMembers(
  libraries: LibraryEntry[],
  id: string,
  paths: string[],
  seed?: LibrarySeed,
): { libraries: LibraryEntry[]; added: number } {
  const target = libraries.find((library) => library.id === id);
  if (!target) {
    const label = seed ? normalizeLibraryLabel(seed.label) : null;
    if (!label) return { libraries, added: 0 };
    const seeded = normalizeMembers(seed?.members ?? []);
    const existing = new Set(seeded.map(libraryPathKey));
    const additions = normalizeMembers(paths).filter(
      (path) => !existing.has(libraryPathKey(path)),
    );
    if (additions.length === 0) return { libraries, added: 0 };
    return {
      libraries: [
        ...libraries,
        { id, label, members: [...seeded, ...additions] },
      ],
      added: additions.length,
    };
  }

  const existing = new Set(target.members.map(libraryPathKey));
  const additions = normalizeMembers(paths).filter(
    (path) => !existing.has(libraryPathKey(path)),
  );
  if (additions.length === 0) return { libraries, added: 0 };

  return {
    libraries: libraries.map((library) =>
      library.id === id
        ? { ...library, members: [...library.members, ...additions] }
        : library,
    ),
    added: additions.length,
  };
}

export function removeLibraryMember(
  libraries: LibraryEntry[],
  id: string,
  path: string,
): LibraryEntry[] {
  return libraries.map((library) =>
    library.id === id
      ? {
          ...library,
          members: library.members.filter((member) => libraryPathKey(member) !== libraryPathKey(path)),
        }
      : library,
  );
}

export function toggleHiddenLibrary(
  hiddenIds: string[],
  id: string,
): string[] {
  return hiddenIds.includes(id)
    ? hiddenIds.filter((hidden) => hidden !== id)
    : [...hiddenIds, id];
}

/** Shape shared by platform-discovered and user-created library rows. */
export type LibraryItem = {
  id: string;
  label: string;
  path: string;
  icon: string;
  kind: "library";
  /** Set on every editable row \u2014 user-created and adopted platform ones. */
  libraryId?: string;
  /** Members of an editable row, in insertion order. */
  members?: string[];
  /** True for a platform row the user has edited; removing it restores it. */
  adopted?: boolean;
  target?: string;
};

export type PlatformLibraryItem = {
  id: string;
  label: string;
  path: string;
  icon: string;
  target?: string | null;
};

/**
 * Overlays the user's libraries onto the platform-discovered ones.
 *
 * Platform entries the user removed are dropped. Platform entries the user has
 * edited render in place as editable collections. Everything else the user
 * created follows, sorted by label so the section stays stable across renames.
 */
export function mergeLibrarySection(
  platformItems: PlatformLibraryItem[],
  libraries: LibraryEntry[],
  hiddenIds: string[],
): LibraryItem[] {
  const hidden = new Set(hiddenIds);
  const platformIds = new Set(platformItems.map((item) => item.id));
  const overrides = new Map(libraries.map((library) => [library.id, library]));

  const platform: LibraryItem[] = platformItems
    .filter((item) => !hidden.has(item.id))
    .map((item) => {
      const override = overrides.get(item.id);
      if (override) {
        return {
          id: item.id,
          label: override.label,
          path: libraryVirtualPath(override.id),
          icon: item.icon,
          kind: "library",
          libraryId: override.id,
          members: override.members,
          adopted: true,
        };
      }
      return {
        id: item.id,
        label: item.label,
        path: item.path,
        icon: item.icon,
        kind: "library",
        ...(item.target ? { target: item.target } : {}),
      };
    });

  const custom: LibraryItem[] = libraries
    .filter((library) => !platformIds.has(library.id) && !hidden.has(library.id))
    .sort((a, b) => a.label.localeCompare(b.label))
    .map((library) => ({
      id: library.id,
      label: library.label,
      path: libraryVirtualPath(library.id),
      icon: LIBRARY_ICON,
      kind: "library",
      libraryId: library.id,
      members: library.members,
    }));

  return [...platform, ...custom];
}

/** A library the user can add the current selection to. */
export type LibraryMenuTarget = {
  id: string;
  label: string;
  /**
   * Present when the target is a platform library that has not been edited
   * yet; passing it to `addLibraryMembers` adopts the library rather than
   * silently dropping the paths.
   */
  seed?: LibrarySeed;
};

/**
 * Flattens a merged section into the entries an "Add to Library" menu offers.
 * Platform libraries appear alongside user-created ones so both are editable.
 */
export function libraryMenuTargets(items: LibraryItem[]): LibraryMenuTarget[] {
  return items.map((item) =>
    item.libraryId
      ? { id: item.libraryId, label: item.label }
      : {
          id: item.id,
          label: item.label,
          seed: { label: item.label, members: [item.path] },
        },
  );
}

/** Looks up the members of the library a virtual path refers to. */
export function findLibraryById(
  libraries: LibraryEntry[],
  id: string,
): LibraryEntry | undefined {
  return libraries.find((library) => library.id === id);
}
