import type { DirectoryListing } from "../../types/tauri.types";

const generations = new WeakMap<object, number>();

/** Share work, not cached results. A refresh starts a new generation for both panes. */
export function createDirectoryReader(read: (path: string) => Promise<DirectoryListing>) {
  const pending = new Map<string, { refresh?: symbol; result: Promise<DirectoryListing> }>();
  return (path: string, refresh?: symbol) => {
    const existing = pending.get(path);
    if (existing && (!refresh || existing.refresh === refresh)) return existing.result;
    const result = read(path).finally(() => {
      if (pending.get(path)?.result === result) pending.delete(path);
    });
    pending.set(path, { refresh, result });
    return result;
  };
}

export function beginDirectoryLoad(owner: object): number {
  const generation = (generations.get(owner) ?? 0) + 1;
  generations.set(owner, generation);
  return generation;
}

export function isCurrentDirectoryLoad(
  owner: object,
  generation: number,
): boolean {
  return generations.get(owner) === generation;
}

export function invalidateDirectoryLoad(owner: object): void {
  beginDirectoryLoad(owner);
}
