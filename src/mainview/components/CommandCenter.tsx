import { Show, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { ProductIcon } from "./ProductIcon";
import { commandPaletteState } from "../state/commandPaletteState";
import { commandRegistry } from "../state/commandRegistry";
import { paneCommandHandlers } from "../state/paneCommandHandlers";
import {
  commandCenterLabel,
  middleTruncatePath,
  tildifyPath,
} from "../utils/commandCenterHelpers";

/** Approximate width of one path character at the title bar's font size. */
const PATH_CHARACTER_WIDTH = 6.5;
/** Room for the icon, folder name, separator, shortcut hint, and padding. */
const RESERVED_WIDTH = 150;
const DEFAULT_WIDTH = 470;

/**
 * Title-bar Command Center (Alpha UX R8; renders 02 and 03). Shows the
 * focused pane's folder and its parent path, and opens Go to Anything. It
 * shrinks with the title bar and shows only its icon when `iconOnly` is set.
 */
export function CommandCenter(props: { iconOnly?: boolean }): JSX.Element {
  let buttonRef: HTMLButtonElement | undefined;
  const [width, setWidth] = createSignal(DEFAULT_WIDTH);
  const [home, setHome] = createSignal<string | null>(null);

  onMount(() => {
    invoke<string>("get_home_directory")
      .then((path) => setHome(typeof path === "string" ? path : null))
      .catch(() => setHome(null));
    if (!buttonRef || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(buttonRef);
    onCleanup(() => observer.disconnect());
  });

  const folder = () => paneCommandHandlers.handlers()?.focusedDirectory() ?? null;
  const label = () => {
    const path = folder();
    return path ? commandCenterLabel(path) : null;
  };
  const parentPath = () => {
    const parent = label()?.parent;
    if (!parent) return null;
    const maxLength = Math.max(8, Math.floor((width() - RESERVED_WIDTH) / PATH_CHARACTER_WIDTH));
    return middleTruncatePath(tildifyPath(parent, home()), maxLength);
  };
  const shortcut = () => commandRegistry.get("go.toAnything")?.keybinding;
  const title = () => {
    const action = shortcut() ? `Go to Anything (${shortcut()})` : "Go to Anything";
    const path = folder();
    return path ? `${action}\n${path}` : action;
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      class="command-center"
      classList={{
        "is-icon-only": props.iconOnly === true,
        "is-active": commandPaletteState.isOpen(),
      }}
      aria-label="Go to Anything"
      title={title()}
      onClick={() => commandPaletteState.open()}
    >
      <ProductIcon icon="search" class="command-center-icon" />
      <Show when={!props.iconOnly}>
        <span class="command-center-text">
          <Show when={label()} fallback="Go to Anything">
            {(current) => (
              <>
                <strong>{current().name}</strong>
                <Show when={parentPath()}>
                  {(path) => <span class="command-center-path"> — {path()}</span>}
                </Show>
              </>
            )}
          </Show>
        </span>
        <Show when={shortcut()}>
          {(key) => <kbd class="command-center-kbd">{key()}</kbd>}
        </Show>
      </Show>
    </button>
  );
}
