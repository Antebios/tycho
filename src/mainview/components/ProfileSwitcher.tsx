import { For, JSX, Show, createSignal, onCleanup, onMount } from "solid-js";
import { manageProfilesDialogState } from "../state/manageProfilesDialogState";
import { workspaceProfileActions } from "../state/workspaceProfileActions";
import {
  DEFAULT_PROFILE_ACCENT_COLOR,
  DEFAULT_PROFILE_ICON,
} from "../utils/workspaceProfilesHelpers";
import { ProductIcon } from "./ProductIcon";

/**
 * Profile switcher — a compact control showing the active profile's accent
 * color/icon/name, opening a dropdown that lists every saved profile for
 * one-click switching plus a "Manage Profiles..." entry that opens the
 * full CRUD view (`ManageProfilesView.tsx`).
 *
 * Rendered in two places with different trigger styling:
 * - `variant="gutter"` (default): a small icon-only button at the bottom
 *   of the left Activity Bar (matches the "Account" gutter icon), with the
 *   dropdown anchored near that corner — this is the primary/only home for
 *   profile management.
 * - `variant="header"`: the original pill-style trigger with profile name
 *   text, kept available in case a future toolbar wants it, but not used
 *   by default.
 */
export function ProfileSwitcher(props: {
  variant?: "gutter" | "header";
}): JSX.Element {
  const variant = () => props.variant ?? "gutter";
  const [isOpen, setIsOpen] = createSignal(false);
  const [refreshTick, setRefreshTick] = createSignal(0);

  const profiles = () => {
    refreshTick();
    return workspaceProfileActions.listProfileRecords();
  };

  const activeName = () => {
    refreshTick();
    return workspaceProfileActions.getActiveProfileName();
  };

  const activeProfile = () =>
    profiles().find((p) => p.name === activeName()) ?? null;

  onMount(() => {
    const closeOnOutsideClick = () => setIsOpen(false);
    window.addEventListener("click", closeOnOutsideClick);
    onCleanup(() => window.removeEventListener("click", closeOnOutsideClick));
  });

  const handleSwitch = async (name: string) => {
    if (await workspaceProfileActions.switchToProfile(name) === undefined) return;
    setRefreshTick((n) => n + 1);
    setIsOpen(false);
  };

  return (
    <div
      class={`header-profile-switcher-wrapper${
        variant() === "gutter" ? " is-gutter" : ""
      }`}
    >
      <Show
        when={variant() === "gutter"}
        fallback={
          <button
            type="button"
            class="header-profile-switcher-btn"
            aria-label="Workspace profile switcher"
            aria-haspopup="menu"
            aria-expanded={isOpen()}
            onClick={(e) => {
              e.stopPropagation();
              setRefreshTick((n) => n + 1);
              setIsOpen((v) => !v);
            }}
          >
            <span
              class="header-profile-switcher-dot"
              style={{
                "background-color":
                  activeProfile()?.accentColor ?? DEFAULT_PROFILE_ACCENT_COLOR,
              }}
              aria-hidden="true"
            />
            <ProductIcon
              icon={activeProfile()?.icon ?? DEFAULT_PROFILE_ICON}
              class="header-profile-switcher-icon"
            />
            <span class="header-profile-switcher-name">
              {activeProfile()?.name ?? "No Profile"}
            </span>
          </button>
        }
      >
        <button
          type="button"
          class={`activity-btn${isOpen() ? " is-active" : ""}`}
          aria-label="Workspace profile switcher"
          aria-haspopup="menu"
          aria-expanded={isOpen()}
          title={activeProfile()?.name ?? "No Profile"}
          onClick={(e) => {
            e.stopPropagation();
            setRefreshTick((n) => n + 1);
            setIsOpen((v) => !v);
          }}
        >
          <span
            class="header-profile-switcher-dot header-profile-switcher-dot-gutter"
            style={{
              "background-color":
                activeProfile()?.accentColor ?? DEFAULT_PROFILE_ACCENT_COLOR,
            }}
            aria-hidden="true"
          />
          <ProductIcon icon={activeProfile()?.icon ?? "account"} />
        </button>
      </Show>

      <Show when={isOpen()}>
        <div
          class={`header-profile-switcher-menu${
            variant() === "gutter" ? " is-gutter" : ""
          }`}
          role="menu"
          aria-label="Workspace profiles"
          onClick={(e) => e.stopPropagation()}
        >
          <For each={profiles()}>
            {(profile) => (
              <button
                type="button"
                role="menuitem"
                class={`header-profile-switcher-menu-item${
                  activeName() === profile.name ? " is-active" : ""
                }`}
                onClick={() => handleSwitch(profile.name)}
              >
                <span
                  class="header-profile-switcher-dot"
                  style={{ "background-color": profile.accentColor }}
                  aria-hidden="true"
                />
                <ProductIcon icon={profile.icon} />
                <span class="header-profile-switcher-menu-item-name">
                  {profile.name}
                </span>
                <Show when={activeName() === profile.name}>
                  <ProductIcon
                    icon="check"
                    class="header-profile-switcher-check"
                  />
                </Show>
              </button>
            )}
          </For>

          <Show when={profiles().length === 0}>
            <div class="header-profile-switcher-empty">
              No saved profiles yet.
            </div>
          </Show>

          <div class="header-profile-switcher-divider" />

          <button
            type="button"
            role="menuitem"
            class="header-profile-switcher-menu-item"
            onClick={() => {
              setIsOpen(false);
              manageProfilesDialogState.open();
            }}
          >
            <ProductIcon icon="tools" />
            <span class="header-profile-switcher-menu-item-name">
              Manage Profiles...
            </span>
          </button>
        </div>
      </Show>
    </div>
  );
}
