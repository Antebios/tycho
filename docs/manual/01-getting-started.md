# Getting Started

## What Tycho is

Tycho is a cross-platform, keyboard-first file manager. It borrows the panel and
command model from VS Code and the dual-pane workflow from Directory Opus and
Total Commander. If you are comfortable in either of those, you already know most
of Tycho.

## Requirements

- Windows 11, macOS, or Linux
- For source builds: [Bun](https://bun.sh) 1.4.5, Node.js 22.12+, the
  Rust toolchain and the Tauri prerequisites for your platform

## Running from source

From the root of your Tycho checkout, run:

```bash
bun install --frozen-lockfile
bun run dev:tauri
```

`bun run dev:tauri` builds the Rust shell and opens the desktop window with hot
reload for the UI. You do not need a separate CompareCraft installation.

## Startup

At launch, Tycho briefly shows a compact loading window before the main file
manager is ready. It closes automatically once the main window appears; no
action is required.

The first time, the main window opens centered at about 80% of your screen.
After that, Tycho reopens at the size and position you left it, maximized if
it was maximized. If that position is on a monitor that is no longer
connected, it opens centered on a connected one instead.

## Your first two minutes

1. The window opens on a file lister showing your starting directory, with
   the Explorer on the left.
2. Press `Ctrl+Shift+P` to open the Command Palette — this is the fastest way to
   discover everything Tycho can do.
3. Press `Ctrl+B` to show or hide the primary side bar.
4. Press `` Ctrl+` `` to open the terminal, or `Ctrl+J` to show or hide the
   bottom panel it lives in. Both start closed.
5. Choose **Help → User Manual** to search offline. Use the question mark
   in a dialog to open the relevant topic without losing your work.

On macOS, see the [shortcut exceptions](20-platform-notes.md).
