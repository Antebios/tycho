import { createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import type { TerminalDirectoryStatus } from "../../src/types/tauri.types";
import {
  createTerminalPairing,
  type DirectoryEndpoint,
} from "../../src/mainview/state/terminalPairing";

const endpoint: DirectoryEndpoint = {
  id: "folder-1", pane: "secondary", label: "Work", path: "/Work",
  active: true, loading: false, denied: false,
};
const initial = {
  id: "shell-1", state: "verified", cwd: "/Home", idle: true, revision: 1, replyTo: null,
} as const;

function setup(withAdapter = true) {
  const [profile, setProfile] = createSignal("Default");
  const [closed, setClosed] = createSignal(false);
  const [directory, setDirectory] = createSignal<DirectoryEndpoint | undefined>(endpoint);
  const [status, setStatus] = createSignal<TerminalDirectoryStatus | undefined>(initial);
  const changeDirectory = vi.fn(async () => {});
  const navigate = vi.fn((tab: DirectoryEndpoint, path: string) => {
    setDirectory({ ...tab, path });
  });
  const pairing = createTerminalPairing({
    profile,
    terminal: (id) => !closed() && id === initial.id
      ? { id, title: "Terminal 1", directory: initial }
      : undefined,
    directory: (pane, id) => pane === endpoint.pane && id === endpoint.id
      ? directory()
      : undefined,
    navigate,
  }, withAdapter ? { status, changeDirectory } : null);
  return {
    ...pairing, setProfile, setClosed, setDirectory, setStatus, navigate, changeDirectory,
    connect: () => pairing.link(initial.id, endpoint),
  };
}

describe("session-only terminal pairing", () => {
  it("cannot link from a snapshot alone, a different session, or a busy shell", () => {
    const plain = setup(false);
    plain.connect();
    expect(plain.pair()).toBeNull();
    expect(plain.unavailable(initial.id, endpoint)).toContain("Link unavailable");
    const t = setup();
    t.setStatus({ ...initial, id: "other" });
    t.connect();
    expect(t.pair()).toBeNull();
    t.setStatus({ ...initial, idle: false });
    t.connect();
    expect(t.pair()).toBeNull();
  });

  it("routes only fresh confirmed changes, without initial movement, echoes or duplicate history", () => {
    const t = setup();
    expect(t.pair()).toBeNull();
    t.connect();
    expect(t.navigate).not.toHaveBeenCalled();
    expect(t.changeDirectory).not.toHaveBeenCalled();
    t.setDirectory({ ...endpoint, path: "/Next", loading: true });
    expect(t.changeDirectory).not.toHaveBeenCalled();
    t.setDirectory({ ...endpoint, path: "/Next" });
    expect(t.changeDirectory).toHaveBeenCalledWith({
      id: initial.id, cwd: "/Next", expectedRevision: 1,
    });
    t.setStatus({ ...initial, revision: 2, cwd: "/Canonical", replyTo: 1 });
    expect(t.navigate).not.toHaveBeenCalled();
    t.setStatus({ ...initial, revision: 3, cwd: "/FromShell" });
    t.setStatus({ ...initial, revision: 4, cwd: "/FromShell/" });
    t.setStatus({ ...initial, revision: 2, cwd: "/Stale" });
    expect(t.navigate).toHaveBeenCalledTimes(1);
    expect(t.navigate).toHaveBeenCalledWith(expect.objectContaining({ id: endpoint.id }), "/FromShell");
    expect(t.changeDirectory).toHaveBeenCalledTimes(1);
    t.unlink();
  });

  it("never queues a command while busy, or forwards virtual or denied navigation", () => {
    const t = setup();
    t.connect();
    t.setStatus({ ...initial, revision: 2, idle: false });
    t.setDirectory({ ...endpoint, path: "/Busy" });
    t.setStatus({ ...initial, revision: 3 });
    t.setDirectory({ ...endpoint, path: "tycho://library/docs" });
    t.setDirectory({ ...endpoint, path: "/Denied", denied: true });
    t.setStatus({ ...initial, revision: 4, cwd: "/New" });
    expect(t.changeDirectory).not.toHaveBeenCalled();
    expect(t.navigate).not.toHaveBeenCalled();
    t.setStatus({ ...initial, revision: 5, cwd: "tycho://trash" });
    expect(t.pair()).toBeNull();
  });

  it("waits for its named tab rather than navigating another tab", () => {
    const t = setup();
    t.connect();
    t.setDirectory({ ...endpoint, active: false });
    t.setStatus({ ...initial, revision: 2, cwd: "/Next" });
    expect(t.navigate).not.toHaveBeenCalled();
    t.setDirectory(endpoint);
    expect(t.navigate).toHaveBeenCalledWith(endpoint, "/Next");
    t.unlink();
  });

  it("fails closed on contradictory readiness or a rejected guarded request", async () => {
    const t = setup();
    t.connect();
    t.setStatus({ ...initial, idle: false });
    expect(t.pair()).toBeNull();
    t.setStatus({ ...initial, revision: 2 });
    t.connect();
    t.changeDirectory.mockRejectedValueOnce(new Error("no longer idle"));
    t.setDirectory({ ...endpoint, path: "/Next" });
    await Promise.resolve();
    expect(t.pair()).toBeNull();
    expect(t.navigate).not.toHaveBeenCalled();
    expect(t.changeDirectory).toHaveBeenCalledTimes(1);
  });

  it.each(["unlink", "profile", "directory", "terminal", "exit", "lost"])(
    "disposes both directions on %s",
    (event) => {
      const t = setup();
      t.connect();
      expect(t.pair()?.directoryId).toBe(endpoint.id);
      if (event === "unlink") t.unlink();
      if (event === "profile") t.setProfile("Other");
      if (event === "directory") t.setDirectory(undefined);
      if (event === "terminal") t.setClosed(true);
      if (event === "exit") t.setStatus({ id: initial.id, state: "exited" });
      if (event === "lost") t.setStatus(undefined);
      expect(t.pair()).toBeNull();
      t.setStatus({ ...initial, revision: 2, cwd: "/Later" });
      t.setDirectory({ ...endpoint, path: "/Other" });
      expect(t.changeDirectory).not.toHaveBeenCalled();
      expect(t.navigate).not.toHaveBeenCalled();
    },
  );
});
