import { invoke } from "@tauri-apps/api/core";
import type { ThumbnailResult } from "../../types/tauri.types";

export const MAX_CONCURRENT_THUMBNAIL_REQUESTS = 4;

const THUMBNAIL_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "bmp",
  "ico",
  "svg",
]);

export function isThumbnailCandidate(name: string): boolean {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return false;
  return THUMBNAIL_EXTENSIONS.has(name.slice(dot + 1).toLowerCase());
}

export interface ThumbnailRequest {
  /** Resolves to `null` when cancelled before starting or when the fetch fails. */
  promise: Promise<ThumbnailResult | null>;
  cancel: () => void;
}

type ThumbnailFetcher = (path: string) => Promise<ThumbnailResult>;

interface PendingJob {
  path: string;
  resolve: (result: ThumbnailResult | null) => void;
  cancelled: boolean;
}

export function createThumbnailQueue(
  fetcher: ThumbnailFetcher,
  maxConcurrent = MAX_CONCURRENT_THUMBNAIL_REQUESTS,
) {
  const pending: PendingJob[] = [];
  let active = 0;

  const pump = () => {
    while (active < maxConcurrent && pending.length > 0) {
      const job = pending.shift()!;
      if (job.cancelled) continue;
      active += 1;
      fetcher(job.path)
        .then(
          (result) => job.resolve(job.cancelled ? null : result),
          () => job.resolve(null),
        )
        .finally(() => {
          active -= 1;
          pump();
        });
    }
  };

  return {
    request(path: string): ThumbnailRequest {
      let job!: PendingJob;
      const promise = new Promise<ThumbnailResult | null>((resolve) => {
        job = { path, resolve, cancelled: false };
      });
      pending.push(job);
      pump();
      return {
        promise,
        cancel: () => {
          if (job.cancelled) return;
          job.cancelled = true;
          const index = pending.indexOf(job);
          if (index >= 0) {
            pending.splice(index, 1);
            job.resolve(null);
          }
        },
      };
    },
    activeCount: () => active,
    pendingCount: () => pending.length,
  };
}

export const thumbnailQueue = createThumbnailQueue((path) =>
  invoke<ThumbnailResult>("get_thumbnail", { path }),
);
