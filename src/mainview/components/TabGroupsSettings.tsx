import { For, Show, createSignal } from "solid-js";
import { closedTabsStore } from "../state/closedTabsStore";
import { paneStore } from "../state/paneStore";
import { settingsStore } from "../state/settingsStore";
import { workspaceStore } from "../state/workspaceStore";

export function TabGroupsSettings() {
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [editingName, setEditingName] = createSignal("");
  const [error, setError] = createSignal("");
  const [expandedGroupIds, setExpandedGroupIds] = createSignal<ReadonlySet<string>>(
    new Set(),
  );

  const setGroupExpanded = (id: string, expanded: boolean) => {
    setExpandedGroupIds((current) => {
      const next = new Set(current);
      if (expanded) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const beginRename = (id: string, name: string) => {
    setEditingId(id);
    setEditingName(name);
    setError("");
  };

  const commitRename = () => {
    const id = editingId();
    if (!id) return;
    if (!workspaceStore.renameTabGroup(id, editingName())) {
      setError("Enter a unique group name.");
      return;
    }
    setEditingId(null);
    setError("");
  };

  return (
    <>
      <section class="settings-dialog-section">
        <h3 class="settings-dialog-section-title">Tab bar</h3>
        <label class="settings-dialog-checkbox">
          <input
            type="checkbox"
            checked={settingsStore.state.showTabActionsButton}
            onChange={(event) =>
              settingsStore.setShowTabActionsButton(event.currentTarget.checked)
            }
          />
          Show Tab actions button in each tab bar
        </label>
      </section>

      <section class="settings-dialog-section">
        <h3 class="settings-dialog-section-title">Saved groups</h3>
        <Show
          when={workspaceStore.state.tabGroups.length > 0}
          fallback={<p class="settings-dialog-hint">No saved tab groups.</p>}
        >
          <For each={workspaceStore.state.tabGroups}>
            {(group) => (
              <details
                class="settings-dialog-section"
                open={expandedGroupIds().has(group.id)}
                onToggle={(event) =>
                  setGroupExpanded(group.id, event.currentTarget.open)
                }
              >
                <summary>
                  {group.name} ({group.tabs.length})
                </summary>
                <Show
                  when={editingId() === group.id}
                  fallback={
                    <div class="settings-dialog-row settings-dialog-row-actions">
                      <button
                        type="button"
                        class="settings-dialog-secondary-button"
                        onClick={() => beginRename(group.id, group.name)}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        class="settings-dialog-secondary-button"
                        onClick={() => workspaceStore.removeTabGroup(group.id)}
                      >
                        Delete
                      </button>
                    </div>
                  }
                >
                  <label class="settings-dialog-field">
                    <span>Group name</span>
                    <input
                      value={editingName()}
                      onInput={(event) => setEditingName(event.currentTarget.value)}
                    />
                  </label>
                  <div class="settings-dialog-row settings-dialog-row-actions">
                    <button
                      type="button"
                      class="settings-dialog-secondary-button"
                      onClick={commitRename}
                    >
                      Save name
                    </button>
                    <button
                      type="button"
                      class="settings-dialog-secondary-button"
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                  <Show when={error()}>
                    <p class="settings-dialog-hint" role="alert">{error()}</p>
                  </Show>
                </Show>

                <div class="settings-dialog-row settings-dialog-row-actions">
                  <button type="button" class="settings-dialog-secondary-button" onClick={() => paneStore.openTabGroup(group.id, "primary", "add")}>Add to Primary</button>
                  <button type="button" class="settings-dialog-secondary-button" onClick={() => paneStore.openTabGroup(group.id, "secondary", "add")}>Add to Secondary</button>
                  <button type="button" class="settings-dialog-secondary-button" onClick={() => paneStore.openTabGroup(group.id, "primary", "replace")}>Replace Primary</button>
                  <button type="button" class="settings-dialog-secondary-button" onClick={() => paneStore.openTabGroup(group.id, "secondary", "replace")}>Replace Secondary</button>
                </div>
                <div class="settings-dialog-row settings-dialog-row-actions">
                  <button type="button" class="settings-dialog-secondary-button" onClick={() => paneStore.refreshTabGroup(group.id, "primary")}>Refresh from Primary</button>
                  <Show when={paneStore.state.orientation !== "single"}>
                    <button type="button" class="settings-dialog-secondary-button" onClick={() => paneStore.refreshTabGroup(group.id, "secondary")}>Refresh from Secondary</button>
                  </Show>
                </div>

                <ul>
                  <For each={group.tabs}>
                    {(tab, index) => (
                      <li>
                        <span title={tab.path}>{tab.path}</span>{" "}
                        <button
                          type="button"
                          class="settings-dialog-secondary-button"
                          disabled={group.tabs.length <= 1}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            workspaceStore.removeTabFromGroup(group.id, index());
                          }}
                        >
                          Remove
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </details>
            )}
          </For>
        </Show>
      </section>

      <section class="settings-dialog-section">
        <h3 class="settings-dialog-section-title">Recently closed</h3>
        <p class="settings-dialog-hint">
          {closedTabsStore.state.entries.length} tab(s) retained for this session.
        </p>
        <div class="settings-dialog-row settings-dialog-row-actions">
          <button type="button" class="settings-dialog-secondary-button" onClick={() => closedTabsStore.clear("primary")}>Clear Primary</button>
          <button type="button" class="settings-dialog-secondary-button" onClick={() => closedTabsStore.clear("secondary")}>Clear Secondary</button>
          <button type="button" class="settings-dialog-secondary-button" onClick={() => closedTabsStore.clear()}>Clear All</button>
        </div>
      </section>
    </>
  );
}
