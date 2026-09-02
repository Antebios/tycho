import { JSX, Show, createSignal, onCleanup, onMount } from "solid-js";
import { isTauriRuntime } from "../utils/tauri";
import { ProductIcon } from "./ProductIcon";

/**
 * Custom window control buttons (minimize/maximize-restore/close) that
 * replace the native OS title bar. The app runs with `decorations: false`
 * (see src-tauri/tauri.conf.json) so this row — folded into the existing
 * menu/profile/panel-toggle header — is the only way to control the
 * window on desktop.
 */
export function WindowControls(): JSX.Element {
  const [isMaximized, setIsMaximized] = createSignal(false);
  let appWindow: Awaited<
    ReturnType<typeof import("@tauri-apps/api/window").getCurrentWindow>
  > | null = null;
  let unlisten: (() => void) | null = null;

  onMount(() => {
    if (!isTauriRuntime()) {
      return;
    }
    void (async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      appWindow = win;
      setIsMaximized(await win.isMaximized());
      unlisten = await win.onResized(() => {
        void win.isMaximized().then(setIsMaximized);
      });
    })();
  });

  onCleanup(() => {
    unlisten?.();
  });

  const minimize = () => void appWindow?.minimize();
  const toggleMaximize = () => void appWindow?.toggleMaximize();
  const close = () => void appWindow?.close();

  return (
    <Show when={isTauriRuntime()}>
      <div class="window-controls" aria-label="Window controls">
        <button
          class="window-control-btn"
          title="Minimize"
          aria-label="Minimize"
          onClick={minimize}
        >
          <ProductIcon icon="chrome-minimize" />
        </button>
        <button
          class="window-control-btn"
          title={isMaximized() ? "Restore" : "Maximize"}
          aria-label={isMaximized() ? "Restore" : "Maximize"}
          onClick={toggleMaximize}
        >
          <ProductIcon
            icon={isMaximized() ? "chrome-restore" : "chrome-maximize"}
          />
        </button>
        <button
          class="window-control-btn window-control-close"
          title="Close"
          aria-label="Close"
          onClick={close}
        >
          <ProductIcon icon="chrome-close" />
        </button>
      </div>
    </Show>
  );
}
