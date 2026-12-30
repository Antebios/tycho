import { For, Show, createSignal, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { terminalStore } from "../../state/terminalStore";
import { settingsStore } from "../../state/settingsStore";
import { explorerStore } from "../../state/explorerStore";
import { panelStore } from "../../state/panelStore";
import { paneStore } from "../../state/paneStore";
import { isTauriRuntime } from "../../utils/tauri";
import { TerminalPane } from "../TerminalPane";
import { Select } from "../Select";
import { HorizontalTabStrip } from "../HorizontalTabStrip";
import { ProductIcon } from "../ProductIcon";

/**
 * Terminal panel (MVP2 Phase 3, §2): tabbed real shell sessions backed by
 * `terminal_spawn`/`terminal_write`/`terminal_resize`/`terminal_close`
 * (see `src-tauri/src/terminal.rs`) and rendered with xterm.js
 * (`TerminalPane.tsx`). Tab state lives in `terminalStore.ts` (module
 * scope, not this component) so backend shell processes keep running
 * while this view is unmounted (e.g. the user switches to another
 * activity-bar module and back).
 */
export function TasksView(): JSX.Element {
  const { pair, link, unlink, unavailable } = terminalStore.pairing;
  const [showLink, setShowLink] = createSignal(false);
  const terminalId = () => pair()?.terminalId ?? terminalStore.activeTabId() ?? "";
  const folder = () => {
    const linked = pair();
    return linked
      ? terminalStore.directory(linked.pane, linked.directoryId)
      : terminalStore.directory(paneStore.state.focusedPane);
  };
  const reason = () => unavailable(terminalId(), folder());

  const [launchProfileId, setLaunchProfileId] = createSignal(
    settingsStore.state.activeTerminalProfileId,
  );

  const launchProfile = () =>
    settingsStore.state.terminalProfiles.find(
      (profile) => profile.id === launchProfileId(),
    ) ?? settingsStore.getActiveTerminalProfile();

  onMount(() => {
    if (isTauriRuntime() && terminalStore.tabs().length === 0) {
      const profile = launchProfile();
      void terminalStore.openTab(
        explorerStore.state.selectedPath,
        {
          shellPath: profile.shellPath,
          shellArgs: profile.shellArgs,
        },
      );
    }
  });

  const handleNewTab = () => {
    const profile = launchProfile();
    void terminalStore.openTab(
      explorerStore.state.selectedPath,
      {
        shellPath: profile.shellPath,
        shellArgs: profile.shellArgs,
      },
    );
  };

  const closeTab = async (id: string) => {
    await terminalStore.closeTab(id);
    if (
      settingsStore.state.closeTerminalPanelWhenEmpty &&
      terminalStore.tabs().length === 0
    ) {
      panelStore.closeModule("tasks");
    }
  };

  const handleCloseTab = (e: MouseEvent, id: string) => {
    e.stopPropagation();
    void closeTab(id);
  };

  const handleCloseActiveTab = () => {
    const id = terminalStore.activeTabId();
    if (!id) return;
    void closeTab(id);
  };

  return (
    <Show
      when={isTauriRuntime()}
      fallback={
        <div class="panel-placeholder">
          <div class="panel-placeholder-text">
            Terminal is only available in the desktop app.
          </div>
        </div>
      }
    >
      <div class="terminal-view">
        <div class="terminal-tabs">
          <HorizontalTabStrip
            class="terminal-tabs-strip"
            viewportClass="terminal-tabs-list"
            ariaLabel="Terminal sessions"
            activeKey={terminalStore.activeTabId()}
          >
            <For each={terminalStore.tabs()}>
              {(tab) => (
                <button
                  type="button"
                  class={`terminal-tab ${terminalStore.activeTabId() === tab.id ? "is-active" : ""}`}
                  role="tab"
                  aria-selected={terminalStore.activeTabId() === tab.id}
                  onClick={() => terminalStore.setActiveTab(tab.id)}
                >
                  <span class="terminal-tab-label">{tab.title}</span>
                  <span
                    class="terminal-tab-close"
                    role="button"
                    aria-label={`Close ${tab.title}`}
                    onClick={(e) => handleCloseTab(e, tab.id)}
                  >
                    <ProductIcon icon="close" />
                  </span>
                </button>
              )}
            </For>
          </HorizontalTabStrip>

          <div class="terminal-tab-controls">
            <Show when={terminalStore.activeTabId() && !pair()}>
              <button
                type="button"
                class="terminal-tab-add"
                aria-label="Link terminal and folder tabs"
                aria-expanded={showLink()}
                title={reason() ?? "Link terminal and folder tabs"}
                onClick={() => setShowLink(!showLink())}
              >
                <ProductIcon icon="sync" />
              </button>
            </Show>
            <label
              class="terminal-launch-profile"
              title="Profile used for new terminal tabs"
            >
              <span>Profile</span>
              <Select
                ariaLabel="Profile used for new terminal tabs"
                value={launchProfileId()}
                options={settingsStore.state.terminalProfiles.map(
                  (profile) => ({ value: profile.id, label: profile.name }),
                )}
                onChange={(value) => {
                  setLaunchProfileId(value);
                  settingsStore.setActiveTerminalProfile(value);
                }}
              />
            </label>

            <button
              type="button"
              class="terminal-tab-add"
              aria-label="New terminal"
              title="New terminal"
              onClick={handleNewTab}
            >
              <ProductIcon icon="add" />
            </button>

            <button
              type="button"
              class="terminal-tab-add"
              aria-label="Close active terminal"
              title="Close active terminal"
              disabled={!terminalStore.activeTabId()}
              onClick={handleCloseActiveTab}
            >
              <ProductIcon icon="close" />
            </button>
          </div>
        </div>
        <Show when={pair() || (showLink() && terminalStore.activeTabId())}>
          <div class="flex min-w-0 flex-wrap items-center gap-2 px-2 py-1 text-xs">
            <span class="min-w-0 truncate" title={folder()?.path}>
              {terminalStore.terminal(terminalId())?.title}
              {pair() ? " ↔ " : " · "}
              {folder() ? `${folder()?.pane} · ${folder()?.label}` : "No folder tab"}
            </span>
            <Show
              when={pair()}
              fallback={
                <>
                  <button
                    type="button"
                    class="rounded border px-2 disabled:opacity-50"
                    disabled={!!reason()}
                    onClick={() => {
                      const target = folder();
                      if (target) link(terminalId(), target);
                    }}
                  >
                    Link tabs
                  </button>
                  <span role="status">{reason()}</span>
                </>
              }
            >
              <button
                type="button"
                class="rounded border px-2"
                onClick={() => {
                  setShowLink(false);
                  unlink();
                }}
              >
                Unlink
              </button>
            </Show>
          </div>
        </Show>
        <div class="terminal-body">
          <Show
            when={terminalStore.activeTabId()}
            keyed
            fallback={
              <div class="panel-placeholder">
                <div class="panel-placeholder-text">
                  No terminal sessions. Click "+" to start one.
                </div>
              </div>
            }
          >
            {(id) => <TerminalPane sessionId={id} />}
          </Show>
        </div>
      </div>
    </Show>
  );
}
