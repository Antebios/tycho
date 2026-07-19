import { JSX, createSignal } from "solid-js";
import { workspaceProfileActions } from "../state/workspaceProfileActions";

interface HeaderProps {
  onPanelToggle?: (panel: "left" | "right" | "bottom") => void;
}

/**
 * "Find in project..." bar next to the app menu is a non-functional stub
 * (no search actually wired up yet) — hidden until it can be gated behind
 * a real user setting. Flip to `true` once that setting exists.
 */
const SHOW_FIND_IN_PROJECT = false;

export function Header(props: HeaderProps): JSX.Element {
  const [searchQuery, setSearchQuery] = createSignal("");
  const [activeMenu, setActiveMenu] = createSignal<string | null>(null);
  const [profileName, setProfileName] = createSignal("");
  const [profiles, setProfiles] = createSignal<string[]>(
    workspaceProfileActions.listProfiles(),
  );
  const [selectedProfile, setSelectedProfile] = createSignal("");
  const [profileStatus, setProfileStatus] = createSignal("");

  const menuItems = ["File", "Edit", "Selection", "View", "Go"];

  const refreshProfiles = (preferred?: string) => {
    const nextProfiles = workspaceProfileActions.listProfiles();
    setProfiles(nextProfiles);

    if (preferred && nextProfiles.includes(preferred)) {
      setSelectedProfile(preferred);
      return;
    }

    if (selectedProfile() && nextProfiles.includes(selectedProfile())) {
      return;
    }

    setSelectedProfile(nextProfiles[0] ?? "");
  };

  const handleSaveProfile = () => {
    const savedName = workspaceProfileActions.saveProfile(profileName());
    if (!savedName) {
      setProfileStatus("Enter a profile name to save.");
      return;
    }

    setProfileName("");
    refreshProfiles(savedName);
    setProfileStatus(`Saved profile: ${savedName}`);
  };

  const handleLoadProfile = () => {
    const name = selectedProfile();
    if (!name) {
      setProfileStatus("Select a profile to load.");
      return;
    }

    const snapshot = workspaceProfileActions.loadProfile(name);
    if (!snapshot) {
      setProfileStatus(`Could not load profile: ${name}`);
      refreshProfiles();
      return;
    }

    setProfileStatus(`Loaded profile: ${name}`);
  };

  const handleDeleteProfile = () => {
    const name = selectedProfile();
    if (!name) {
      setProfileStatus("Select a profile to delete.");
      return;
    }

    const deleted = workspaceProfileActions.deleteProfile(name);
    if (!deleted) {
      setProfileStatus(`Could not delete profile: ${name}`);
      refreshProfiles();
      return;
    }

    refreshProfiles();
    setProfileStatus(`Deleted profile: ${name}`);
  };

  return (
    <header class="workspace-header">
      {/* Brand and Menu */}
      <div class="header-brand">
        <span class="header-brand-logo">◆ Tycho</span>
      </div>

      {/* Menu Bar */}
      <nav class="header-menu">
        {menuItems.map((item) => (
          <button
            class={`header-menu-item ${activeMenu() === item ? "active" : ""}`}
            onClick={() => setActiveMenu(activeMenu() === item ? null : item)}
          >
            {item}
          </button>
        ))}
      </nav>

      {/* Search Bar — hidden until gated behind a real user setting; see SHOW_FIND_IN_PROJECT */}
      {SHOW_FIND_IN_PROJECT && (
        <div class="header-search">
          <span class="material-symbols-outlined header-search-icon">search</span>
          <input
            type="text"
            class="header-search-input"
            placeholder="Find in project..."
            value={searchQuery()}
            onInput={(e) => setSearchQuery(e.currentTarget.value)}
          />
        </div>
      )}

      <div class="header-profiles" aria-label="Workspace profiles">
        <input
          type="text"
          class="header-profile-input"
          value={profileName()}
          placeholder="Profile name"
          aria-label="Profile name"
          onInput={(e) => setProfileName(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSaveProfile();
            }
          }}
        />
        <button
          class="header-profile-btn"
          type="button"
          onClick={handleSaveProfile}
          aria-label="Save workspace profile"
        >
          Save
        </button>
        <select
          class="header-profile-select"
          value={selectedProfile()}
          aria-label="Saved workspace profiles"
          onChange={(e) => setSelectedProfile(e.currentTarget.value)}
        >
          <option value="">Profiles</option>
          {profiles().map((name) => (
            <option value={name}>{name}</option>
          ))}
        </select>
        <button
          class="header-profile-btn"
          type="button"
          onClick={handleLoadProfile}
          aria-label="Load workspace profile"
        >
          Load
        </button>
        <button
          class="header-profile-btn danger"
          type="button"
          onClick={handleDeleteProfile}
          aria-label="Delete workspace profile"
        >
          Delete
        </button>
        <span class="header-profile-status" aria-live="polite">
          {profileStatus()}
        </span>
      </div>

      {/* Action Buttons */}
      <div class="header-actions">
        <button
          class="header-action-btn"
          title="Toggle left panel"
          onClick={() => props.onPanelToggle?.("left")}
        >
          <span class="material-symbols-outlined">menu</span>
        </button>
        <button
          class="header-action-btn"
          title="Toggle bottom panel"
          onClick={() => props.onPanelToggle?.("bottom")}
        >
          <span class="material-symbols-outlined">terminal</span>
        </button>
        <button
          class="header-action-btn"
          title="Toggle right panel"
          onClick={() => props.onPanelToggle?.("right")}
        >
          <span class="material-symbols-outlined">info</span>
        </button>
      </div>
    </header>
  );
}
