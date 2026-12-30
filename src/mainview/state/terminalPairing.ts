import { createEffect, createRoot, createSignal, untrack } from "solid-js";
import type { TerminalDirectoryStatus } from "../../types/tauri.types";
import type { TerminalTab } from "../utils/terminalTabsHelpers";
import type { PaneId } from "./tabDragState";

export interface DirectoryEndpoint {
  pane: PaneId;
  id: string;
  label: string;
  path: string;
  active: boolean;
  loading: boolean;
  denied: boolean;
}

/** A verified adapter must stay subscribed when xterm is hidden, publish
 * exit/loss, and atomically revalidate the local folder, idle state and
 * revision before applying a request. PTY input is not such an adapter. */
export interface TerminalDirectoryIntegration {
  status(id: string): TerminalDirectoryStatus | undefined;
  changeDirectory(request: {
    id: string;
    cwd: string;
    expectedRevision: number;
  }): Promise<void>;
}

interface PairingContext {
  profile(): string | null;
  terminal(id: string): TerminalTab | undefined;
  directory(pane: PaneId, id: string): DirectoryEndpoint | undefined;
  navigate(tab: DirectoryEndpoint, path: string): void;
}

function localPath(path: string): boolean {
  return typeof path === "string" && !path.includes("\0") &&
    (/^\/(?!\/)/.test(path) || /^[a-z]:[\\/]/i.test(path));
}

function sameFolder(left: string, right: string): boolean {
  const key = (path: string) => /^[a-z]:/i.test(path)
    ? path.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()
    : path.replace(/\/+$/, "");
  return key(left) === key(right);
}

const unsupported = "Link unavailable: Tycho can’t verify folder changes and idle status for this shell.";

export function createTerminalPairing(
  context: PairingContext,
  integration: TerminalDirectoryIntegration | null,
) {
  const [pair, setPair] = createSignal<{
    terminalId: string;
    pane: PaneId;
    directoryId: string;
  } | null>(null);
  let dispose: (() => void) | undefined;

  function unlink() {
    dispose?.();
    dispose = undefined;
    setPair(null);
  }

  function verified(id: string) {
    const snapshot = context.terminal(id)?.directory;
    const status = integration?.status(id);
    if (
      snapshot?.id !== id || snapshot.state !== "verified" ||
      status?.id !== id || status.state !== "verified" ||
      !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 ||
      !Number.isSafeInteger(status.revision) || status.revision < snapshot.revision ||
      (status.replyTo !== null && (!Number.isSafeInteger(status.replyTo) ||
        status.replyTo < 0 || status.replyTo >= status.revision)) ||
      typeof status.idle !== "boolean" || !localPath(status.cwd)
    ) return null;
    return status;
  }

  function unavailable(id: string, tab?: DirectoryEndpoint): string | null {
    const state = context.terminal(id)?.directory?.state;
    if (state === "exited") return "The terminal process has exited.";
    if (state === "denied") return "The shell folder is not accessible.";
    const report = verified(id);
    if (!report) return unsupported;
    if (!report.idle) return "The shell is busy.";
    if (!tab?.active || tab.loading || tab.denied || !localPath(tab.path)) {
      return "Choose an accessible local folder tab.";
    }
    return null;
  }

  function link(terminalId: string, target: DirectoryEndpoint) {
    if (!integration || pair()) return;
    const { pane, id: directoryId } = target;
    const tab = context.directory(pane, directoryId);
    const initial = verified(terminalId);
    if (!tab || !initial || unavailable(terminalId, tab)) return;
    const profile = context.profile();
    const endpoints = { terminalId, pane, directoryId };
    let lastShell = initial;
    let lastFolder = tab.path;
    let pendingShell: string | null = null;
    let awaitingReply = false;
    setPair(endpoints);

    // Owned by the pair, not the mounted terminal or the focused pane.
    createRoot((stop) => {
      dispose = stop;
      createEffect(() => {
        const folder = context.directory(pane, directoryId);
        const shell = verified(terminalId);
        if (!folder || !shell || context.profile() !== profile) return unlink();
        if (shell.revision < lastShell.revision) return;
        if (shell.revision === lastShell.revision &&
            (shell.idle !== lastShell.idle || shell.cwd !== lastShell.cwd)) {
          return unlink();
        }
        if (shell.revision > lastShell.revision) {
          awaitingReply = false;
          if (shell.replyTo !== null) pendingShell = null;
          else if (!sameFolder(shell.cwd, lastShell.cwd)) pendingShell = shell.cwd;
          lastShell = shell;
        }
        if (!folder.active) return;
        if (folder.denied || !localPath(folder.path)) {
          pendingShell = null;
          lastFolder = folder.path;
          return;
        }
        if (folder.loading) return;
        if (!sameFolder(folder.path, lastFolder)) {
          lastFolder = folder.path;
          pendingShell = null;
          // Never queue a directory change for a busy foreground process.
          if (!shell.idle || awaitingReply || sameFolder(folder.path, shell.cwd)) return;
          awaitingReply = true;
          void integration.changeDirectory({
            id: terminalId, cwd: folder.path, expectedRevision: shell.revision,
          }).catch(() => {
            if (pair() === endpoints && lastShell.revision === shell.revision) unlink();
          });
        } else if (pendingShell && shell.idle) {
          const path = pendingShell;
          pendingShell = null;
          if (sameFolder(path, folder.path)) return;
          lastFolder = path;
          untrack(() => context.navigate(folder, path));
        }
      });
    });
  }

  return { pair, link, unlink, unavailable };
}
