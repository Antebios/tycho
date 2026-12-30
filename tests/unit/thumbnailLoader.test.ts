import { describe, expect, it, vi } from "vitest";
import {
  createThumbnailQueue,
  isThumbnailCandidate,
} from "../../src/mainview/utils/thumbnailLoader";
import type { ThumbnailResult } from "../../src/types/tauri.types";

function deferred() {
  let resolve!: (value: ThumbnailResult) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<ThumbnailResult>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const image = (path: string): ThumbnailResult => ({
  kind: "image",
  dataUrl: `data:image/png;base64,${path}`,
  width: 1,
  height: 1,
});

describe("isThumbnailCandidate", () => {
  it("accepts supported image extensions case-insensitively", () => {
    for (const name of ["a.png", "B.JPG", "c.jpeg", "d.gif", "e.webp", "f.bmp", "g.ico", "h.SVG"]) {
      expect(isThumbnailCandidate(name)).toBe(true);
    }
  });

  it("rejects other files, dotfiles, and extensionless names", () => {
    for (const name of ["notes.txt", ".png", "png", "archive.tar.gz", "photo."]) {
      expect(isThumbnailCandidate(name)).toBe(false);
    }
  });
});

describe("createThumbnailQueue", () => {
  it("never runs more than the configured number of requests at once", async () => {
    const jobs = new Map<string, ReturnType<typeof deferred>>();
    const fetcher = vi.fn((path: string) => {
      const job = deferred();
      jobs.set(path, job);
      return job.promise;
    });
    const queue = createThumbnailQueue(fetcher, 2);
    const requests = ["a", "b", "c", "d"].map((p) => queue.request(p));

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(queue.activeCount()).toBe(2);
    expect(queue.pendingCount()).toBe(2);

    jobs.get("a")!.resolve(image("a"));
    await expect(requests[0].promise).resolves.toEqual(image("a"));
    await flush();
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher).toHaveBeenLastCalledWith("c");
  });

  it("drops cancelled pending requests without fetching them", async () => {
    const first = deferred();
    const fetcher = vi.fn(() => first.promise);
    const queue = createThumbnailQueue(fetcher, 1);
    queue.request("a");
    const cancelled = queue.request("b");

    cancelled.cancel();
    await expect(cancelled.promise).resolves.toBeNull();
    expect(queue.pendingCount()).toBe(0);

    first.resolve(image("a"));
    await flush();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("resolves in-flight cancelled requests and failures to null", async () => {
    const job = deferred();
    const failing = deferred();
    const fetcher = vi
      .fn<(path: string) => Promise<ThumbnailResult>>()
      .mockReturnValueOnce(job.promise)
      .mockReturnValueOnce(failing.promise);
    const queue = createThumbnailQueue(fetcher, 2);
    const inFlight = queue.request("a");
    const failed = queue.request("b");

    inFlight.cancel();
    job.resolve(image("a"));
    failing.reject(new Error("boom"));

    await expect(inFlight.promise).resolves.toBeNull();
    await expect(failed.promise).resolves.toBeNull();
    await flush();
    expect(queue.activeCount()).toBe(0);
  });
});
