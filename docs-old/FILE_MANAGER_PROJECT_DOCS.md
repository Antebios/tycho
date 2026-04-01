# Tycho Modular File Manager (Electrobun + SolidJS)

## Project Mission

Build a cross-platform, highly modular file manager inspired by Directory Opus and Total Commander using Electrobun and SolidJS. This application will prioritize:

- modern UX (clean, responsive, multi-mode)
- extensibility through VS Code extension style plugins (VSX)
- progressive complexity (simple → advanced)
- workspace persistence (tabs, layouts, groups, history)

## Core Vision

Users should feel powerful and in control, whether they use the app in:

- **Simple mode** (minimal panels, no clutter)
- **Intermediate mode** (core features, moderate UI)
- **Advanced/Complex mode** (power user toolbars, multi-pane, automation)

## Example Top-level App Modules

1. `Launcher` / `Shell` — global state, config, view mode selection
2. `PanelManager` — active panels, split layouts, tabs, tab groups
3. `DirectoryTree` — file tree (local, network shares, devices)
4. `FileViewer` — preview/edit for text/binary/image etc.
5. `CommandBar` — path input, search, command palette
6. `SideBar` — modules (Explorer, Search, Favorites, Devices, Network, Extensions)
7. `WorkspaceService` — save/restore workspace (layout + tabs + state)
8. `PluginManager` — VSX plugin loading, lifecycle, context injection

## Plugin Integration Goals

Each plugin can:

- register new side pane items
- augment file context menu
- provide additional tree views (e.g., GitLens repo tree)
- add custom toolbars/action buttons
- hook into `openFile`, `focusedDir`, `search` events

Core plugin examples:

- GitLens for repo actions / inline status / blame
- Prettier format providers for code files
- Diff providers (built-in or Beyond Compare wrapper)
- Ripgrep search panel
- Explorer variants (hex viewer, split viewer, path history)

## UI/UX Requirements

- Multi-pane split view (horizontal, vertical) + undocking in future
- Tabbed file views: open file tabs + folder tabs
- Tab groups: save as persistent group and ephemeral mode
- Side bar icons (VS Code style) for quick mode switch
- Top-level command palette (like VS Code) for power actions
- Keyboard shortcuts by mode
- Theme support (light/dark + accent palettes)

## State and Persistence

- `workspaces/*.json` store session state:
  - open tabs, active tab group
  - panel splits and sizes
  - current working directory per panel
  - visible extensions and activated features
- `profiles` for user mode (Simple/Advanced preset configurations)

## Project Dependencies (initial)

- `electrobun` for desktop app bootstrap
- `solid-js` for UI + `solid-router` maybe
- `solid-styled-components` or CSS Modules
- `nanoevents` / auto event emitter for plugin communication
- `chokidar` for file system watch
- `fs-extra` / `path` from Node
- `better-sqlite3` (optional) for indexing/workspaces

## Folder Structure (proposal)

- `/src/mainview` — app shell + desktop window
- `/src/bun` — backend process, shell integration
- `/src/plugins` — plugin API + loader + built-in plugins
- `/src/components` — UI components
- `/src/state` — stores and services
- `/stitch` — existing Stitch examples + templates to port fast

## Initial Work Streams

1. **Scaffold UI**: implement split pane + tab panel + sidebar + status bar
2. **Directory Explorer**: local disk tree + file list + hover/context menu
3. **Workspace engine**: save and load layout + session
4. **Plugin API**: registry, manifest, extension points
5. **Built-in plugin set**: GitLens, search, diff, format commands
6. **Mode presets**: simple/intermediate/advanced/complex
7. **Device & network mount support** (abstract FS providers)

## Sonar for Copilot prompts

Use this doc as the first context file for Copilot:

- `FILE_MANAGER_PROJECT_DOCS.md` (this file)
- `WORKSPACE_SHELL_UX_CONTEXT.md` (source of truth for shell UX goals and interaction contracts)
- `STITCH_PORTING_GUIDE.md` (see below)
- `PLUGIN_API.md` (generated separately)

## Context for AI Agent

- goal: produce a modern file manager using Electrobun and SolidJS with plugin extension model.
- avoid locking into specific directory structure; everything should be modular.
- plan with incremental MVP in months:
  - MVP1: basic file tree + list view + open tabs + workspace save
  - MVP2: plugin architecture + built-ins
  - MVP3: advanced ops (git, compare, search, remote shares)

---

# Stitch Export Overview

Source: `/home/richard/dev/tycho/stitch`.
These are template views that should be reviewed and ported as UI patterns.

- `simple_view_modern_explorer` — minimal tree/list as starting point
- `advanced_view_dual_pane` — dual pane logic for file operations
- `complex_view_tabs_git` — tab grouping and git integration

> Next step: convert each Stitch code.html into reusable SolidJS components by extracting HTML structure, CSS, JS behavior.
