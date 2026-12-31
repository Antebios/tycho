import { For, JSX, Show, createEffect, createSignal } from "solid-js";
import { manageProfilesDialogState } from "../state/manageProfilesDialogState";
import { workspaceProfileActions } from "../state/workspaceProfileActions";
import { Select } from "./Select";
import { ProductIcon } from "./ProductIcon";
import { ContextualHelpButton } from "./ContextualHelpButton";
import {
  PROFILE_ACCENT_COLORS,
  PROFILE_ICONS,
} from "../utils/workspaceProfilesHelpers";
import { trapModalFocus } from "../utils/modalFocusHelpers";

/**
 * "Manage Profiles" dedicated view (MVP2 §4) — VS Code-style workflow:
 * list all profiles with per-row actions (switch/rename/duplicate/
 * delete/export), plus "New Profile from Current State", "New Empty
 * Profile", and "Import Profile..." entry points. Reachable from the
 * header profile switcher and the "Manage Profiles..." command
 * (palette-searchable via `registerDefaultCommands.ts`).
 */
export function ManageProfilesView(): JSX.Element | null {
  const [refreshTick, setRefreshTick] = createSignal(0);
  const refresh = () => setRefreshTick((n) => n + 1);

  const [newProfileName, setNewProfileName] = createSignal("");
  const [renamingName, setRenamingName] = createSignal<string | null>(null);
  const [renameValue, setRenameValue] = createSignal("");
  const [duplicatingName, setDuplicatingName] = createSignal<string | null>(
    null,
  );
  const [duplicateValue, setDuplicateValue] = createSignal("");
  const [confirmingDeleteName, setConfirmingDeleteName] = createSignal<
    string | null
  >(null);
  const [status, setStatus] = createSignal("");
  let importInputRef: HTMLInputElement | undefined;
  let dialogRef: HTMLDivElement | undefined;

  createEffect(() => {
    if (manageProfilesDialogState.isOpen()) {
      queueMicrotask(() =>
        dialogRef?.querySelector<HTMLElement>("button, input, select")?.focus(),
      );
    }
  });

  const profiles = () => {
    refreshTick();
    return workspaceProfileActions.listProfileRecords();
  };

  const activeName = () => {
    refreshTick();
    return workspaceProfileActions.getActiveProfileName();
  };

  const closeAllInlineEditors = () => {
    setRenamingName(null);
    setDuplicatingName(null);
    setConfirmingDeleteName(null);
  };

  const handleCreateFromCurrentState = async () => {
    const name = newProfileName().trim();
    if (!name) {
      setStatus("Enter a name for the new profile.");
      return;
    }
    const saved = await workspaceProfileActions.createProfileFromCurrentState(name);
    if (saved === undefined) return;
    if (!saved) {
      setStatus("Could not create profile.");
      return;
    }
    setNewProfileName("");
    refresh();
    setStatus(`Created profile "${saved}" from current state.`);
  };

  const handleCreateEmpty = () => {
    const name = newProfileName().trim();
    if (!name) {
      setStatus("Enter a name for the new profile.");
      return;
    }
    const saved = workspaceProfileActions.createEmptyProfile(name);
    if (!saved) {
      setStatus(`A profile named "${name}" already exists.`);
      return;
    }
    setNewProfileName("");
    refresh();
    setStatus(`Created empty profile "${saved}".`);
  };

  const handleSwitch = async (name: string) => {
    const switched = await workspaceProfileActions.switchToProfile(name);
    if (switched === undefined) return;
    if (!switched) {
      setStatus(`Could not switch to profile: ${name}`);
      return;
    }
    refresh();
    setStatus(`Switched to profile: ${name}`);
  };

  const startRename = (name: string) => {
    closeAllInlineEditors();
    setRenamingName(name);
    setRenameValue(name);
  };

  const commitRename = async (oldName: string) => {
    const nextName = renameValue().trim();
    if (!nextName) {
      setStatus("Enter a new name.");
      return;
    }
    const result = await workspaceProfileActions.renameProfile(oldName, nextName);
    if (result === undefined) return;
    if (!result) {
      setStatus(
        `Could not rename "${oldName}" — the target name may already be in use.`,
      );
      return;
    }
    setRenamingName(null);
    refresh();
    setStatus(`Renamed "${oldName}" to "${result}".`);
  };

  const startDuplicate = (name: string) => {
    closeAllInlineEditors();
    setDuplicatingName(name);
    setDuplicateValue(`${name} Copy`);
  };

  const commitDuplicate = (sourceName: string) => {
    const nextName = duplicateValue().trim();
    if (!nextName) {
      setStatus("Enter a name for the duplicate.");
      return;
    }
    const result = workspaceProfileActions.duplicateProfile(
      sourceName,
      nextName,
    );
    if (!result) {
      setStatus(
        `Could not duplicate "${sourceName}" — the target name may already be in use.`,
      );
      return;
    }
    setDuplicatingName(null);
    refresh();
    setStatus(`Duplicated "${sourceName}" as "${result}".`);
  };

  const requestDelete = (name: string) => {
    closeAllInlineEditors();
    setConfirmingDeleteName(name);
  };

  const commitDelete = async (name: string) => {
    const result = await workspaceProfileActions.deleteProfile(name);
    if (result === undefined) return;
    setConfirmingDeleteName(null);
    if (!result.deleted) {
      setStatus(`Could not delete "${name}".`);
      return;
    }
    refresh();
    setStatus(
      result.fallbackProfile
        ? `Deleted "${name}". Switched to "${result.fallbackProfile}".`
        : `Deleted "${name}".`,
    );
  };

  const handleExport = (name: string) => {
    const json = workspaceProfileActions.exportProfile(name);
    if (!json) {
      setStatus(`Could not export "${name}".`);
      return;
    }
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${name}.tycho-profile.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setStatus(`Exported "${name}".`);
  };

  const handleImportFile = async (file: File) => {
    const text = await file.text();
    const imported = workspaceProfileActions.importProfile(text);
    if (!imported) {
      setStatus("Could not import profile — the file is not a valid export.");
      return;
    }
    refresh();
    setStatus(`Imported profile "${imported}".`);
  };

  return (
    <Show when={manageProfilesDialogState.isOpen()}>
      <div class="settings-dialog-overlay">
        <div
          ref={(element) => {
            dialogRef = element;
          }}
          class="manage-profiles-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="Manage Profiles"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              manageProfilesDialogState.close();
              return;
            }
            trapModalFocus(event, dialogRef);
          }}
        >
          <header class="settings-dialog-header">
            <h2 class="settings-dialog-title">Manage Profiles</h2>
            <div class="settings-dialog-header-actions">
              <ContextualHelpButton
                topicId="profiles"
                label="Open Manage Profiles help"
              />
              <button
                class="settings-dialog-close"
                type="button"
                aria-label="Close manage profiles"
                onClick={() => manageProfilesDialogState.close()}
              >
                <ProductIcon icon="close" />
              </button>
            </div>
          </header>

          <div class="manage-profiles-body">
            <ul class="manage-profiles-list">
              <For each={profiles()}>
                {(profile) => (
                  <li
                    class="manage-profiles-row"
                    data-profile-name={profile.name}
                  >
                    <div class="manage-profiles-row-main">
                      <span
                        class="manage-profiles-accent-dot"
                        style={{ "background-color": profile.accentColor }}
                        aria-hidden="true"
                      />
                      <ProductIcon
                        icon={profile.icon}
                        class="manage-profiles-icon"
                      />
                      <Show
                        when={renamingName() === profile.name}
                        fallback={
                          <span class="manage-profiles-name">
                            {profile.name}
                          </span>
                        }
                      >
                        <input
                          class="manage-profiles-rename-input"
                          value={renameValue()}
                          aria-label={`Rename profile ${profile.name}`}
                          onInput={(e) => setRenameValue(e.currentTarget.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              commitRename(profile.name);
                            } else if (e.key === "Escape") {
                              setRenamingName(null);
                            }
                          }}
                        />
                      </Show>
                      <Show when={activeName() === profile.name}>
                        <span class="manage-profiles-active-badge">Active</span>
                      </Show>
                    </div>

                    <Show when={renamingName() === profile.name}>
                      <div class="manage-profiles-inline-actions">
                        <button
                          type="button"
                          class="manage-profiles-btn"
                          onClick={() => commitRename(profile.name)}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          class="manage-profiles-btn"
                          onClick={() => setRenamingName(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </Show>

                    <Show when={duplicatingName() === profile.name}>
                      <div class="manage-profiles-inline-actions">
                        <input
                          class="manage-profiles-rename-input"
                          value={duplicateValue()}
                          aria-label={`New name for duplicate of ${profile.name}`}
                          onInput={(e) =>
                            setDuplicateValue(e.currentTarget.value)
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              commitDuplicate(profile.name);
                            } else if (e.key === "Escape") {
                              setDuplicatingName(null);
                            }
                          }}
                        />
                        <button
                          type="button"
                          class="manage-profiles-btn"
                          onClick={() => commitDuplicate(profile.name)}
                        >
                          Create
                        </button>
                        <button
                          type="button"
                          class="manage-profiles-btn"
                          onClick={() => setDuplicatingName(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </Show>

                    <Show when={confirmingDeleteName() === profile.name}>
                      <div class="manage-profiles-inline-actions">
                        <span class="manage-profiles-confirm-text">
                          Delete "{profile.name}"?
                        </span>
                        <button
                          type="button"
                          class="manage-profiles-btn danger"
                          onClick={() => commitDelete(profile.name)}
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          class="manage-profiles-btn"
                          onClick={() => setConfirmingDeleteName(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </Show>

                    <Show
                      when={
                        renamingName() !== profile.name &&
                        duplicatingName() !== profile.name &&
                        confirmingDeleteName() !== profile.name
                      }
                    >
                      <div class="manage-profiles-row-actions">
                        <Select
                          class="manage-profiles-accent-select"
                          ariaLabel={`Accent color for ${profile.name}`}
                          value={profile.accentColor}
                          options={PROFILE_ACCENT_COLORS.map((color) => ({
                            value: color,
                            label: color,
                          }))}
                          onChange={(value) => {
                            workspaceProfileActions.setProfileAppearance(
                              profile.name,
                              { accentColor: value },
                            );
                            refresh();
                          }}
                        />
                        <Select
                          class="manage-profiles-icon-select"
                          ariaLabel={`Icon for ${profile.name}`}
                          value={profile.icon}
                          options={PROFILE_ICONS.map((icon) => ({
                            value: icon,
                            label: icon,
                          }))}
                          onChange={(value) => {
                            workspaceProfileActions.setProfileAppearance(
                              profile.name,
                              { icon: value },
                            );
                            refresh();
                          }}
                        />
                        <button
                          type="button"
                          class="manage-profiles-btn"
                          disabled={activeName() === profile.name}
                          onClick={() => handleSwitch(profile.name)}
                        >
                          Switch
                        </button>
                        <button
                          type="button"
                          class="manage-profiles-btn"
                          onClick={() => startRename(profile.name)}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          class="manage-profiles-btn"
                          onClick={() => startDuplicate(profile.name)}
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          class="manage-profiles-btn"
                          onClick={() => handleExport(profile.name)}
                        >
                          Export
                        </button>
                        <button
                          type="button"
                          class="manage-profiles-btn danger"
                          onClick={() => requestDelete(profile.name)}
                        >
                          Delete
                        </button>
                      </div>
                    </Show>
                  </li>
                )}
              </For>

              <Show when={profiles().length === 0}>
                <li class="manage-profiles-empty">
                  No saved profiles yet. Create one below.
                </li>
              </Show>
            </ul>

            <div class="manage-profiles-footer">
              <input
                type="text"
                class="manage-profiles-new-input"
                placeholder="New profile name"
                aria-label="New profile name"
                value={newProfileName()}
                onInput={(e) => setNewProfileName(e.currentTarget.value)}
              />
              <button
                type="button"
                class="manage-profiles-btn"
                onClick={handleCreateFromCurrentState}
              >
                New from Current State
              </button>
              <button
                type="button"
                class="manage-profiles-btn"
                onClick={handleCreateEmpty}
              >
                New Empty Profile
              </button>
              <button
                type="button"
                class="manage-profiles-btn"
                onClick={() => importInputRef?.click()}
              >
                Import Profile...
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  if (file) {
                    void handleImportFile(file);
                  }
                  e.currentTarget.value = "";
                }}
              />
            </div>

            <p class="manage-profiles-status" aria-live="polite">
              {status()}
            </p>
          </div>
        </div>
      </div>
    </Show>
  );
}
