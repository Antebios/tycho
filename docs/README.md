# Tycho File Manager – Documentation

## What is Tycho?

**Tycho** is a cross-platform, modular file manager designed for power users who demand extensibility, keyboard-first navigation, and modern panel-based workflows inspired by Directory Opus, Total Commander, and VS Code.

**Current Status:** MVP1 complete (July 2026). MVP2 (Base File Manager Hardening) is the active milestone.

## Quick Navigation

### For New Developers
- **[Current Status](STATUS.md)** – Single source of truth for active milestone status and implementation scope
- **[Quick Start Guide](QUICK-START.md)** – Clone, install, and run dev server in 5 minutes
- **[Architecture Overview](ARCHITECTURE.md)** – High-level component relationships and data flow
- **[Development Tools And Packages](DEVELOPMENT-TOOLS.md)** – Preferred toolchain and dependency guidance
- **[Script Commands Reference](SCRIPT-COMMANDS.md)** – Script purpose and execution examples
- **[Contributing Guide](CONTRIBUTING.md)** – Code style, PR process, commit conventions

### For Coding Agents
- **[Agent Context Index](AGENTS/README.md)** – Shared markdown entry point for Copilot and other coding agents
- **[Current Status](STATUS.md)** – Active milestone and implementation reality
- **[Coding Guardrails](AGENTS/CODING-GUARDRAILS.md)** – Stable engineering rules for agent-driven changes

### For Product Owners / Planning
- **[Roadmap](ROADMAP.md)** – MVP2 through MVP5 milestones with timelines and deliverables
- **[Feature Requests](../docs-old/FEATURE_WISHLIST.md)** – Complete wish list and prioritization rules

### For Future Implementers (Resuming Work)
- **[Session Resume Guide](HANDOFF/SESSION-RESUME.md)** – How to pick up work from a previous session
- **[Implementation Readiness Checklist](HANDOFF/IMPLEMENTATION-READY-CHECKLIST.md)** – Entry gate criteria for starting a new phase
- **[Decision Log](DECISIONS.md)** – Major architectural decisions and rationale

## MVP Status by Version

| Milestone |   Status   | Completion |                    Key Deliverable             |
|-----------|------------|------------|------------------------------------------------|
| **MVP1**  | ✅ Complete | July 2026 | Shell foundation, tree, file-list UX, tabs/breadcrumb, multi-select, workspace persistence |
| **MVP2**  | 🚧 In Progress | TBD | Menu bar, terminal panel, activity history, customizable activity bar/toolbar/status bar, profile management, settings, metadata panel, side-panel sections, tree-view fix, UX polish |
| **MVP3**  | 📋 Planned | TBD | Plugin system, selective VSX compatibility, git integration |
| **MVP4**  | 📋 Planned | TBD | Dual-pane, file operation queue, advanced search, deeper git |
| **MVP5**  | 📋 Planned | TBD | Devices, network shares, SFTP, cloud storage |

## Architecture at a Glance

```
┌─────────────────────────────────────────────────────────────┐
│                  Tauri Desktop Shell (Rust)                 │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐    │
│  │         SolidJS Reactive UI Layer                   │    │
│  │                                                     │    │
│  │  ┌───────────────┐  ┌──────────────┐  ┌──────────┐  │    │
│  │  │ WorkspaceShell│  │ FileTree     │  │ FileList │  │    │
│  │  │ (Layout)      │  │ (Tree View)  │  │ (Views)  │  │    │
│  │  └───────────────┘  └──────────────┘  └──────────┘  │    │
│  │                                                     │    │
│  └─────────────────────────────────────────────────────┘    │
│                            ↓                                │
│  ┌─────────────────────────────────────────────────────┐    │
│  │    State Management (Signals & Stores)              │    │
│  │                                                     │    │
│  │  • panelStore (layout state)                        │    │
│  │  • workspaceStore (active files, tabs)              │    │
│  │  • Selection & navigation state                     │    │
│  │  • Persistence (localStorage)                       │    │
│  └─────────────────────────────────────────────────────┘    │
│                            ↓                                │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  Core Libraries (@tycho/solid-tree)                 │    │
│  │                                                     │    │
│  │  • Headless tree state management                   │    │
│  │  • Virtual rendering (TanStack Virtual)             │    │
│  │  • Keyboard navigation (WAI-ARIA)                   │    │
│  │  • Drag-and-drop, icons, selection                  │    │
│  └─────────────────────────────────────────────────────┘    │
│                            ↓                                │
│  ┌─────────────────────────────────────────────────────┐    │
│  │    Tauri IPC Commands (Rust Backend)                │    │
│  │                                                     │    │
│  │  • File system operations                           │    │
│  │  • Directory watching (chokidar)                    │    │
│  │  • Git operations (simple-git)                      │    │
│  │  • Process management & spawn                       │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## Key Concepts

### Panel System
The UI is divided into **dockable regions**: left sidebar, right sidebar, center (main), top, bottom, and status bar. Each region can host a **view** (file tree, file list, search results, git history). Views swap within a region; the layout itself is CSS Grid–based and persistent.

### File Tree (@tycho/solid-tree)
A headless, high-performance tree component supporting:
- Virtualization (50K+ nodes at 60 fps)
- Single-click selection
- Full WAI-ARIA keyboard navigation (arrow keys, Enter, Space, Home/End, Delete, F2, type-ahead)
- File icons and drag-and-drop
- Async node expansion

### Workspace State
All shell state (panel layout, active tabs, view modes, filter/search state) is stored in a normalized JSON structure and persisted to `localStorage`. On app boot, the state is restored automatically with safe fallbacks for missing or corrupted data.

### Plugins (MVP3+)
Plugins are runtime-loaded JavaScript modules that register views, commands, and file decorators via a manifest-driven API. Early phases use a curated allowlist for VSX compatibility.

## Document Map

- **[STATUS.md](STATUS.md)** – Canonical current milestone and implementation status
- **[ARCHITECTURE.md](ARCHITECTURE.md)** – Detailed architecture and design patterns
- **[DECISIONS.md](DECISIONS.md)** – Architecture decisions (ADR-style) for future reference
- **[ROADMAP.md](ROADMAP.md)** – Full timeline and feature roadmap MVP1 through MVP5
- **[DEVELOPMENT-TOOLS.md](DEVELOPMENT-TOOLS.md)** – Preferred development tools, packages, and dependency policy
- **[SCRIPT-COMMANDS.md](SCRIPT-COMMANDS.md)** – Script descriptions and run examples
- **[AGENTS/](AGENTS/)** – Shared agent-facing context and workflow guidance
- **[MVP1/](MVP1/)** – Historical documentation for completed MVP1
  - [Stage 1: Shell Foundation](MVP1/STAGE-1-SHELL-FOUNDATION.md)
  - [Stage 2: Tree & Navigation](MVP1/STAGE-2-TREE-NAVIGATION.md)
  - [Stage 3: File Management UI](MVP1/STAGE-3-FILE-UI.md)
  - [Stage 4: Persistence](MVP1/STAGE-4-PERSISTENCE.md)
- **[MVP2/](MVP2/)** – Base file manager hardening (menu bar, terminal, settings, metadata, side panel)
- **[MVP3/](MVP3/)** – Plugin platform and selective VSX integration
- **[MVP4/](MVP4/)** – Dual-pane, file operations queue, advanced search
- **[MVP5/](MVP5/)** – Devices, network shares, and remote file systems
- **[HANDOFF/](HANDOFF/)** – Session resume and implementation readiness guides

## Key Files in the Repository

| Path | Purpose |
|------|---------|
| `src/App.tsx` | Root SolidJS component; launches WorkspaceShell |
| `src-tauri/src/lib.rs` | Rust command registration and Tauri setup |
| `src-tauri/Cargo.toml` | Rust dependencies (chokidar, simple-git, etc.) |
| `package.json` | Frontend dependencies (SolidJS, solid-icons, Vite, Tailwind, Tauri web APIs) |
| `docs-old/` | Legacy documentation (being migrated to `/docs`) |
| `docs/` | Current source of truth for all documentation |

## Getting Help

- **Build or dev server issues?** → [Debugging Guide](CONTRIBUTING.md#debugging)
- **TypeScript errors?** → Ensure `bun run build` passes; check strict mode rules
- **Tree performance slow?** → Check [solid-tree VIRTUAL-RENDERING docs](../../docs-old/plans/solid-tree-implementation-status.md)
- **Panel state not persisting?** → Check [PERSISTENCE.md](MVP1/STAGE-4-PERSISTENCE.md) and browser localStorage

---

**Last Updated:** April 13, 2026  
**Maintained By:** Richard (tycho-tauri team)  
**Contact:** See [CONTRIBUTING.md](CONTRIBUTING.md) for PR process and code review guidelines
