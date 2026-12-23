import { onMount, onCleanup, createEffect, createRoot } from "solid-js";
import type { JSX } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import type { TerminalSnapshot } from "../../types/tauri.types";
import { appearanceStore } from "../state/appearanceStore";
import { settingsStore } from "../state/settingsStore";
import { terminalStore } from "../state/terminalStore";
import { TERMINAL_DEFAULT_FONT_STACK } from "../utils/settingsStoreHelpers";
import { isTauriRuntime } from "../utils/tauri";

interface TerminalPaneProps {
  sessionId: string;
}

interface TerminalEventPayload {
  id: string;
  seq?: number;
  data?: string;
}

/**
 * Renders one xterm.js instance attached to a backend PTY session (MVP2
 * Phase 3, §2). One `TerminalPane` per terminal tab; only the active tab's
 * pane is mounted at a time, matching how `WorkspaceShell.tsx` renders
 * other single-active-view panels.
 *
 * xterm.js (and its CSS/fit addon) are dynamically imported on mount
 * rather than statically, so the ~380KB library only loads once a user
 * actually opens the terminal panel, keeping it out of the main bundle.
 */
export function TerminalPane(props: TerminalPaneProps): JSX.Element {
  let containerRef: HTMLDivElement | undefined;

  onMount(() => {
    if (!isTauriRuntime()) return;
    const id = props.sessionId;
    let disposed = false;
    const cleanupFns: Array<() => void> = [];

    void Promise.all([
      import("@xterm/xterm"),
      import("@xterm/addon-fit"),
      import("@xterm/xterm/css/xterm.css"),
    ]).then(async ([{ Terminal }, { FitAddon }]) => {
      if (disposed || !containerRef) return;
      let lastSeq = -1;
      const terminalTheme = () => {
        const styles = getComputedStyle(document.documentElement);
        const color = (name: string) => styles.getPropertyValue(name).trim();
        return {
          background: color("--theme-terminal-background"),
          foreground: color("--theme-terminal-foreground"),
          cursor: color("--theme-terminal-cursor"),
          selectionBackground: color("--theme-terminal-selection"),
          black: color("--theme-terminal-ansi-black"),
          red: color("--theme-terminal-ansi-red"),
          green: color("--theme-terminal-ansi-green"),
          yellow: color("--theme-terminal-ansi-yellow"),
          blue: color("--theme-terminal-ansi-blue"),
          magenta: color("--theme-terminal-ansi-magenta"),
          cyan: color("--theme-terminal-ansi-cyan"),
          white: color("--theme-terminal-ansi-white"),
          brightBlack: color("--theme-terminal-ansi-bright-black"),
          brightRed: color("--theme-terminal-ansi-bright-red"),
          brightGreen: color("--theme-terminal-ansi-bright-green"),
          brightYellow: color("--theme-terminal-ansi-bright-yellow"),
          brightBlue: color("--theme-terminal-ansi-bright-blue"),
          brightMagenta: color("--theme-terminal-ansi-bright-magenta"),
          brightCyan: color("--theme-terminal-ansi-bright-cyan"),
          brightWhite: color("--theme-terminal-ansi-bright-white"),
        };
      };

      const term = new Terminal({
        fontSize: settingsStore.state.terminalFontSize,
        fontFamily:
          settingsStore.state.terminalFontFamily ?? TERMINAL_DEFAULT_FONT_STACK,
        lineHeight: settingsStore.state.terminalLineHeight,
        letterSpacing: 0,
        cursorBlink: true,
        convertEol: true,
        theme: terminalTheme(),
      });
      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      term.open(containerRef);
      fitAddon.fit();

      const dataDisposable = term.onData((data) => {
        void invoke("terminal_write", { id, data });
      });

      const resizeObserver = new ResizeObserver(() => {
        fitAddon.fit();
        void invoke("terminal_resize", {
          id,
          cols: term.cols,
          rows: term.rows,
        });
      });
      resizeObserver.observe(containerRef);

      createRoot((dispose) => {
        cleanupFns.push(dispose);
        createEffect(() => {
          term.options.fontSize = settingsStore.state.terminalFontSize;
          term.options.fontFamily =
            settingsStore.state.terminalFontFamily ?? TERMINAL_DEFAULT_FONT_STACK;
          term.options.lineHeight = settingsStore.state.terminalLineHeight;
          // Track CSS palette changes for xterm's canvas.
          void settingsStore.state.appearance.source;
          void settingsStore.state.appearance.themeId;
          void appearanceStore.state.resolvedThemeId;
          void appearanceStore.state.externalTheme;
          term.options.theme = terminalTheme();
          fitAddon.fit();
        });
      });

      cleanupFns.push(() => dataDisposable.dispose());
      cleanupFns.push(() => resizeObserver.disconnect());
      cleanupFns.push(() => term.dispose());

      let exited = false;
      const markExited = () => {
        if (disposed || exited) return;
        exited = true;
        terminalStore.recordDirectoryStatus(id, { id, state: "exited" });
        term.write("\r\n\x1b[2m[process exited]\x1b[0m\r\n");
      };
      const register = (stop: () => void) => {
        if (disposed) stop();
        else cleanupFns.push(stop);
      };
      try {
        const { listen } = await import("@tauri-apps/api/event");
        if (disposed) return;
        await Promise.all([
          listen<TerminalEventPayload>("terminal-output", ({ payload }) => {
            if (!disposed && payload.id === id && typeof payload.seq === "number" &&
                payload.seq > lastSeq && payload.data) {
              lastSeq = payload.seq;
              term.write(payload.data);
            }
          }).then(register),
          listen<TerminalEventPayload>("terminal-exit", ({ payload }) => {
            if (payload.id === id) markExited();
          }).then(register),
        ]);
      } catch {
        // Invoke-only web fixtures have no native event channel.
      }
      if (disposed) return;
      const snapshot = await invoke<TerminalSnapshot>("terminal_snapshot", { id }).catch(() => null);
      if (disposed) return;
      for (const chunk of snapshot?.output ?? []) {
        if (chunk.seq > lastSeq) {
          lastSeq = chunk.seq;
          term.write(chunk.data);
        }
      }
      if (snapshot?.exited) markExited();
      if (!exited) {
        terminalStore.recordDirectoryStatus(id, snapshot?.directory);
        term.focus();
      }
    });

    onCleanup(() => {
      disposed = true;
      for (const fn of cleanupFns) fn();
    });
  });

  return <div class="terminal-pane" ref={containerRef} />;
}
