import { For, Show, createEffect, createSignal, onCleanup, onMount } from "solid-js";
import { closedTabsStore } from "../state/closedTabsStore";
import { paneStore } from "../state/paneStore";
import { settingsDialogState } from "../state/settingsDialogState";
import { tabGroupUiState } from "../state/tabGroupUiState";
import { workspaceStore } from "../state/workspaceStore";
import type { PaneId } from "../state/tabDragState";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { ProductIcon } from "./ProductIcon";
import { ContextualHelpButton } from "./ContextualHelpButton";

export function TabActionsButton(props: { pane: PaneId }) {
  return (
    <button
      type="button"
      class="file-list-tab-add"
      title="Tab actions"
      aria-label={`${props.pane === "primary" ? "Primary" : "Secondary"} tab actions`}
      onClick={(event) => {
        event.stopPropagation();
        const rect = event.currentTarget.getBoundingClientRect();
        tabGroupUiState.openMenu(props.pane, rect.left, rect.bottom);
      }}
    >
      <ProductIcon icon="ellipsis" size={16} />
    </button>
  );
}

export function TabActionsMenu() {
  const invoke = (action: "save" | "save-and-close" | "open") => {
    const menu = tabGroupUiState.menu();
    if (menu) tabGroupUiState.openDialog(action, menu.pane);
  };

  const openNewTab = (pane: PaneId) => {
    const tabs = paneStore.getTabsForPane(pane);
    const path = tabs.state.tabs.find((tab) => tab.id === tabs.state.activeTabId)?.path ?? "/";
    tabs.openTab(path);
    paneStore.setFocusedPane(pane);
    tabGroupUiState.closeMenu();
  };

  onMount(() => {
    const dismiss = () => tabGroupUiState.closeMenu();
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", dismissOnEscape);
    onCleanup(() => {
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", dismissOnEscape);
    });
  });

  return (
    <Show when={tabGroupUiState.menu()}>
      {(menu) => (
        <ul
          class="tree-context-menu"
          role="menu"
          style={{ left: `${menu().x}px`, top: `${menu().y}px` }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          <li role="menuitem" class="tree-context-menu-item" onClick={() => openNewTab(menu().pane)}>New Tab</li>
          <li role="menuitem" class="tree-context-menu-item" onClick={() => invoke("save")}>Save Tab Group...</li>
          <li role="menuitem" class="tree-context-menu-item" onClick={() => invoke("save-and-close")}>Save Tab Group and Close...</li>
          <li role="menuitem" class="tree-context-menu-item" onClick={() => invoke("open")}>Open Saved Tab Group...</li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            classList={{ disabled: !closedTabsStore.state.entries.some((entry) => entry.pane === menu().pane) }}
            onClick={() => {
              if (!closedTabsStore.state.entries.some((entry) => entry.pane === menu().pane)) return;
              paneStore.reopenClosedTab(menu().pane);
              tabGroupUiState.closeMenu();
            }}
          >
            Reopen Closed Tab
          </li>
          <li
            role="menuitem"
            class="tree-context-menu-item"
            onClick={() => {
              tabGroupUiState.closeMenu();
              settingsDialogState.open("tabGroups");
            }}
          >
            Manage Tab Groups...
          </li>
          <Show when={paneStore.state.orientation === "single"}>
            <li role="menuitem" class="tree-context-menu-item" onClick={() => { paneStore.splitVertical(paneStore.getTabsForPane(menu().pane).state.tabs[0]?.path ?? null); tabGroupUiState.closeMenu(); }}>Split Right</li>
            <li role="menuitem" class="tree-context-menu-item" onClick={() => { paneStore.splitHorizontal(paneStore.getTabsForPane(menu().pane).state.tabs[0]?.path ?? null); tabGroupUiState.closeMenu(); }}>Split Down</li>
          </Show>
          <Show when={paneStore.state.orientation !== "single"}>
            <li role="menuitem" class="tree-context-menu-item" onClick={() => { paneStore.closeSplit(); tabGroupUiState.closeMenu(); }}>Close Split</li>
          </Show>
        </ul>
      )}
    </Show>
  );
}

export function TabGroupDialog() {
  let dialogRef: HTMLDivElement | undefined;
  let nameInput: HTMLInputElement | undefined;
  const [name, setName] = createSignal("");
  const [groupId, setGroupId] = createSignal("");
  const [targetPane, setTargetPane] = createSignal<PaneId>("primary");
  const [restoreMode, setRestoreMode] = createSignal<"add" | "replace">("add");
  const [error, setError] = createSignal("");

  const sourceTabCount = () => {
    const state = tabGroupUiState.dialog();
    return state ? paneStore.getTabsForPane(state.pane).state.tabs.length : 0;
  };

  const closeOutcomeDescription = () => {
    const state = tabGroupUiState.dialog();
    if (!state || state.mode !== "save-and-close") return null;
    if (state.pane === "secondary") {
      return "The secondary pane will close after saving.";
    }
    if (paneStore.state.orientation !== "single") {
      return "The secondary pane will become the primary pane after saving.";
    }
    return "The active tab will stay open because the primary pane cannot be empty.";
  };

  createEffect(() => {
    const state = tabGroupUiState.dialog();
    if (!state) return;
    setName("");
    setGroupId(workspaceStore.state.tabGroups[0]?.id ?? "");
    setTargetPane(state.pane);
    setRestoreMode("add");
    setError("");
    queueMicrotask(() => nameInput?.focus());
  });

  const submit = () => {
    const state = tabGroupUiState.dialog();
    if (!state) return;
    if (state.mode === "open") {
      if (!groupId() || !paneStore.openTabGroup(groupId(), targetPane(), restoreMode())) {
        setError("Choose a saved tab group.");
        return;
      }
    } else {
      const result = state.mode === "save-and-close"
        ? paneStore.saveAndCloseTabGroup(name(), state.pane)
        : paneStore.saveTabGroup(name(), state.pane);
      if (!result) {
        setError("Enter a unique group name.");
        return;
      }
    }
    tabGroupUiState.closeDialog();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!tabGroupUiState.dialog()) return;
    if (event.key === "Escape") {
      event.preventDefault();
      tabGroupUiState.closeDialog();
    }
  };

  onMount(() => {
    window.addEventListener("keydown", handleKeyDown);
    onCleanup(() => window.removeEventListener("keydown", handleKeyDown));
  });

  return (
    <Show when={tabGroupUiState.dialog()}>
      {(dialog) => (
        <div class="settings-dialog-overlay">
          <div
            ref={dialogRef}
            class="settings-dialog tab-group-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tab-group-dialog-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => trapModalFocus(event, dialogRef)}
          >
            <header class="settings-dialog-header">
              <h2 id="tab-group-dialog-title" class="settings-dialog-title">
                {dialog().mode === "open" ? "Open Saved Tab Group" : dialog().mode === "save-and-close" ? "Save Tab Group and Close" : "Save Tab Group"}
              </h2>
              <div class="settings-dialog-header-actions">
                <ContextualHelpButton
                  topicId="tabs-and-split-panes"
                  label="Open Tab Groups help"
                />
                <button class="settings-dialog-close" type="button" aria-label="Close" onClick={() => tabGroupUiState.closeDialog()}>
                  <ProductIcon icon="close" />
                </button>
              </div>
            </header>
            <div class="tab-group-dialog-content">
              <Show
                when={dialog().mode === "open"}
                fallback={
                  <>
                    <p class="tab-group-dialog-description">
                      Save all {sourceTabCount()} tabs from the {dialog().pane} pane.
                    </p>
                    <Show when={closeOutcomeDescription()}>
                      {(description) => (
                        <p class="tab-group-dialog-description">{description()}</p>
                      )}
                    </Show>
                    <label class="settings-dialog-field tab-group-dialog-field">
                      <span>Group name</span>
                      <input ref={nameInput} value={name()} placeholder="Enter a descriptive name" onInput={(event) => setName(event.currentTarget.value)} onKeyDown={(event) => event.key === "Enter" && submit()} />
                    </label>
                  </>
                }
              >
                <div class="tab-group-dialog-fields">
                  <label class="settings-dialog-field tab-group-dialog-field">
                    <span>Saved group</span>
                    <select value={groupId()} onChange={(event) => setGroupId(event.currentTarget.value)}>
                      <For each={workspaceStore.state.tabGroups}>{(group) => <option value={group.id}>{group.name} ({group.tabs.length} tabs)</option>}</For>
                    </select>
                  </label>
                  <label class="settings-dialog-field tab-group-dialog-field">
                    <span>Target pane</span>
                    <select value={targetPane()} onChange={(event) => setTargetPane(event.currentTarget.value as PaneId)}>
                      <option value="primary">Primary</option>
                      <option value="secondary">Secondary</option>
                    </select>
                  </label>
                  <label class="settings-dialog-field tab-group-dialog-field">
                    <span>Open mode</span>
                    <select value={restoreMode()} onChange={(event) => setRestoreMode(event.currentTarget.value as "add" | "replace")}>
                      <option value="add">Add to existing tabs</option>
                      <option value="replace">Replace existing tabs</option>
                    </select>
                  </label>
                </div>
              </Show>
              <Show when={error()}><p class="settings-dialog-error tab-group-dialog-error" role="alert">{error()}</p></Show>
              <div class="tab-group-dialog-actions">
                <button type="button" class="settings-dialog-secondary-button" onClick={() => tabGroupUiState.closeDialog()}>Cancel</button>
                <button
                  type="button"
                  class="tab-group-dialog-primary-button"
                  aria-label={dialog().mode === "open" ? "Open group" : dialog().mode === "save-and-close" ? "Save and close" : "Save group"}
                  onClick={submit}
                >
                  {dialog().mode === "open" ? "Open group" : dialog().mode === "save-and-close" ? "Save and close" : "Save group"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Show>
  );
}
