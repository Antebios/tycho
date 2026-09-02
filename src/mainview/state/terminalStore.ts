import { createSignal } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../utils/tauri";
import {
  addTerminalTab,
  nextTerminalTitle,
  removeTerminalTab,
  type TerminalTab,
} from "../utils/terminalTabsHelpers";

interface TerminalSpawnOptions {
  shellPath: string | null;
  shellArgs: string[];
}

/**
 * Session-only terminal tab list (MVP2 Phase 3, §2) — deliberately not
 * persisted to localStorage/workspace profiles, mirroring the existing
 * secondary-pane precedent (`paneStore`'s `getSecondaryTabs()`): shell
 * sessions are inherently process-scoped and shouldn't be "restored" as
 * if they were still running after an app restart.
 *
 * Lives at module scope (not inside `TasksView.tsx`) so backend PTY
 * sessions keep running when the user switches away from the Tasks
 * activity-bar module and back — only an explicit tab close (or app exit)
 * kills the underlying shell process. Note: since `TasksView.tsx` itself
 * unmounts when not the active module (see `WorkspaceShell.tsx`'s
 * single-active-view rendering), the xterm.js DOM/scrollback for a
 * backgrounded tab is *not* preserved across a remount — only the backend
 * process survives. Restoring visual scrollback across remounts is a
 * documented fast-follow (`docs/MVP2/README.md` §2).
 */
const [tabs, setTabs] = createSignal<TerminalTab[]>([]);
const [activeTabId, setActiveTabId] = createSignal<string | null>(null);

async function spawnSession(
  cwd: string | null,
  options: TerminalSpawnOptions,
): Promise<string> {
  return invoke<string>("terminal_spawn", {
    cwd,
    shell: options.shellPath,
    shellArgs: options.shellArgs,
    cols: 80,
    rows: 24,
  });
}

export const terminalStore = {
  tabs,
  activeTabId,

  async openTab(cwd: string | null, options: TerminalSpawnOptions): Promise<void> {
    if (!isTauriRuntime()) {
      return;
    }
    const id = await spawnSession(cwd, options);
    const tab: TerminalTab = { id, title: nextTerminalTitle(tabs()) };
    setTabs((list) => addTerminalTab(list, tab));
    setActiveTabId(id);
  },

  setActiveTab(id: string): void {
    setActiveTabId(id);
  },

  async closeTab(id: string): Promise<void> {
    if (isTauriRuntime()) {
      await invoke("terminal_close", { id }).catch(() => undefined);
    }
    const result = removeTerminalTab(tabs(), activeTabId(), id);
    setTabs(result.tabs);
    setActiveTabId(result.activeTabId);
  },
};
