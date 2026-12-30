import { Show, onCleanup, onMount } from "solid-js";
import type { JSX } from "solid-js";
import { aboutDialogState } from "../state/aboutDialogState";
import { trapModalFocus } from "../utils/modalFocusHelpers";
import { ContextualHelpButton } from "./ContextualHelpButton";
import { ProductIcon } from "./ProductIcon";
import tychoLogo from "../../assets/logo.svg";
import compareCraftLicense from "../../assets/comparecraft-LICENSE.txt?raw";

const buildFields = [
  ["Version", __TYCHO_BUILD_INFO__.version],
  ["Commit", __TYCHO_BUILD_INFO__.commit],
  ["Built", new Date(__TYCHO_BUILD_INFO__.builtAt).toLocaleString()],
  ["Target", __TYCHO_BUILD_INFO__.target],
  ["Profile", __TYCHO_BUILD_INFO__.profile],
  ["CompareCraft", __TYCHO_BUILD_INFO__.comparecraft],
  ["License", "GPL-3.0-only"],
] as const;

export function AboutDialog(): JSX.Element {
  let closeButton: HTMLButtonElement | undefined;
  let dialogRef: HTMLDivElement | undefined;

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      aboutDialogState.close();
    }
  };

  onMount(() => {
    window.addEventListener("keydown", handleKeyDown);
    onCleanup(() => window.removeEventListener("keydown", handleKeyDown));
  });

  return (
    <Show when={aboutDialogState.isOpen()}>
      <div
        class="settings-dialog-overlay"
        onClick={(event) => {
          if (event.currentTarget === event.target) {
            aboutDialogState.close();
          }
        }}
      >
        <div
          ref={(element) => {
            dialogRef = element;
          }}
          class="settings-dialog about-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-dialog-title"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => trapModalFocus(event, dialogRef)}
        >
          <header class="settings-dialog-header">
            <h2 id="about-dialog-title" class="settings-dialog-title">
              About Tycho
            </h2>
            <div class="settings-dialog-header-actions">
              <ContextualHelpButton
                topicId="getting-started"
                label="Open About Tycho help"
              />
              <button
                ref={(element) => {
                  closeButton = element;
                  queueMicrotask(() => closeButton?.focus());
                }}
                class="settings-dialog-close"
                type="button"
                aria-label="Close About Tycho"
                onClick={() => aboutDialogState.close()}
              >
                <ProductIcon icon="close" />
              </button>
            </div>
          </header>
          <div class="about-dialog-content overflow-y-auto">
            <div class="about-dialog-brand">
              <img class="about-dialog-logo" src={tychoLogo} alt="" />
              <span>Tycho</span>
            </div>
            <dl class="about-dialog-build-info">
              {buildFields.map(([label, value]) => (
                <div class="about-dialog-build-row">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <details class="mt-3 text-xs">
              <summary class="cursor-pointer" tabIndex={0}>CompareCraft — MIT License</summary>
              <pre class="mt-2 whitespace-pre-wrap select-text">{compareCraftLicense}</pre>
            </details>
          </div>
        </div>
      </div>
    </Show>
  );
}
