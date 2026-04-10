# Session Resume Guide – How to Pick Up Tycho Work

## Latest Session Snapshot (April 9, 2026)

Use this section first when resuming tomorrow. It reflects the current UI shell state from the latest edits.

### What Was Completed Today
- Docking model is active and persisted by module: left = Primary, right = Secondary, bottom = tabbed.
- Right-click context menu for module relocation is wired in the activity gutter and workspace shell.
- Drag-to-dock is enabled with drop-zone highlighting for left, right, and bottom regions.
- Bottom panel duplicate header issue was resolved: bottom tabs now render in the panel header row.
- Duplicate panel sub-labels (internal view IDs such as `file-tree`, `search`, `home`) were removed from headers.
- Left activity gutter shortcuts now toggle their panel:
  - Click when closed -> opens panel and focuses module.
  - Click when open and already active -> closes panel.

### Current UX Decisions (Locked For Now)
- Settings and Account icons are in the left activity gutter (not in top header actions).
- Home icon remains in gutter for now as a center-view shortcut; defer redesign/removal until later.
- Bottom panel header uses tabs as the primary label/navigation surface.

### Files Touched For These Behaviors
- `src/mainview/state/panelStore.ts`
- `src/mainview/components/ActivityBar.tsx`
- `src/mainview/components/WorkspaceShell.tsx`
- `src/mainview/components/Panel.tsx`
- `src/App.css`

### Resume Tomorrow: Suggested First Steps
1. Run app and verify interaction flow manually:
  - Activity icon click toggle open/close
  - Right-click move menu
  - Drag module between docks
  - Bottom tab switching in header
2. Decide Home icon direction:
  - keep as center reset shortcut, or
  - remove from gutter and keep only initial landing behavior
3. Add behavior to Settings and Account icons (currently visual only).
4. Add targeted tests for `toggleModule` behavior in panel store to prevent regressions.

### Known Follow-Up Gaps
- No dedicated tests yet for the new gutter toggle behavior (`toggleModule`).
- Context menu and drag interactions are implemented but would benefit from component-level tests.

This guide helps you resume Tycho development after a break, ensuring you understand the current state, recent changes, and what's next on the roadmap.

## Quick Orientation (5 minutes)

### Current Status
- **MVP1: COMPLETE** (March 31, 2026)
  - 📋 Shell foundation (dockable panels, activity bar, resize)
  - 📋 File tree (virtualized, 50K+ nodes, keyboard accessible)
  - 📋 File list views (list, details, grid, gallery modes)
  - 📋 Tab system (create, close, reorder, persist)
  - 📋 Breadcrumb navigation
  - 📋 Context menus (cut, copy, paste, delete, rename)
  - 📋 Workspace persistence (localStorage + profiles)
  - 📋 200+ unit tests (>85% coverage)

- **MVP2: PLANNED** (Q2 2026)
  - 📋 Plugin host API
  - 📋 4 built-in plugins (Git, Search, Diff, Formatter)
  - 📋 Settings panel
  - 📋 Manifest validation

### Code Layout
```
/home/richard/dev/tycho-tauri/
├── docs/                    # ← YOU ARE HERE
│   ├── README.md           # Overview and quick nav
│   ├── ARCHITECTURE.md     # Detailed design
│   ├── ROADMAP.md          # MVP1–MVP4 timeline
│   ├── DECISIONS.md        # ADR log
│   ├── QUICK-START.md      # 5-min dev setup
│   ├── MVP1/               # Historical docs (4 stages)
│   ├── MVP2/MVP3/MVP4/     # Future milestone plans
│   └── HANDOFF/            # This file + checklists
├── src/                     # Frontend (SolidJS)
│   ├── App.tsx             # Root component
│   ├── mainview/           # Main UI (Shell, Panel, FileTree, etc.)
│   └── stores/             # State (panelStore, workspaceStore)
├── src-tauri/              # Rust backend
│   ├── src/lib.rs          # Tauri initialization
│   └── src/commands/       # IPC commands (files, git, etc.)
├── packages/solid-tree/    # Headless tree library (npm package)
├── docs-old/               # Legacy docs (reference only)
└── [config files: vite.config.ts, tauri.conf.json, tsconfig.json, etc.]
```

### Key Files to Know

| File | Purpose | Status |
|------|---------|--------|
| `src/App.tsx` | Root component | MVP1 📋 |
| `src/mainview/WorkspaceShell.tsx` | Layout orchestrator | MVP1 📋 |
| `src/stores/panelStore.ts` | Panel state | MVP1 📋 |
| `src/stores/workspaceStore.ts` | Workspace state | MVP1 📋 |
| `packages/solid-tree/src/index.ts` | Headless tree library | MVP1 📋 |
| `src/mainview/FileTree.tsx` | Tree UI wrapper | MVP1 📋 |
| `src/mainview/FileListView.tsx` | List/grid views | MVP1 📋 |
| `src-tauri/src/commands/` | IPC handlers | MVP1 📋 |

## Understanding MVP1

Read the MVP1 docs in order:
1. **[MVP1 Overview](../MVP1/README.md)** – Status, deliverables, testing
2. **[Stage 1: Shell](../MVP1/STAGE-1-SHELL-FOUNDATION.md)** – Layout, panels, CSS Grid
3. **[Stage 2: Tree](../MVP1/STAGE-2-TREE-NAVIGATION.md)** – Headless tree, virtualization, keyboard nav
4. **[Stage 3: UI](../MVP1/STAGE-3-FILE-UI.md)** – List views, tabs, breadcrumb, context menus
5. **[Stage 4: Persistence](../MVP1/STAGE-4-PERSISTENCE.md)** – localStorage, profiles, recovery

**Time investment:** ~30 minutes for skimming, ~2 hours for deep understanding.

## Building & Running

### Setup (First Time Only)
```bash
cd /home/richard/dev/tycho-tauri
bun install
```

### Development
```bash
bun run tauri dev
```
Launches Tauri + Vite dev server. Hot module reload enabled for TypeScript/SolidJS changes.

### Testing
```bash
bun test
# Runs all unit tests:
# - @tycho/solid-tree: 148 tests
# - panelStore: 24 tests
# - workspaceStore: 18 tests
# - UI components: 12+ tests
```

### Building
```bash
bun run tauri build
```
Produces platform-specific binaries (Windows, macOS, Linux).

## Architecture Essentials

### Three-Layer Design
1. **Desktop Shell (Tauri + Rust)** – File I/O, process spawning, system resource access
2. **UI Layer (SolidJS)** – Components rendering
3. **State Layer (Signals + Stores)** – Reactive state, persistence

### Data Flow
```
User Action → Component Event → Store Update → Signal fires → Component re-renders → UI changes
```

### Key Abstractions

| Abstraction | Location | Purpose |
|-------------|----------|---------|
| `panelStore` | `src/stores/panelStore.ts` | Panel layout state (visible, collapsed, size, active view) |
| `workspaceStore` | `src/stores/workspaceStore.ts` | Workspace state (active tab, files, selections, view mode) |
| `createTreeState()` | `packages/solid-tree/src/index.ts` | Headless tree state manager |
| `@tanstack/solid-virtual` | imported | Virtual rendering (50K+ nodes) |
| `createTreeKeyboard()` | `packages/solid-tree/src/index.ts` | WAI-ARIA keyboard navigation |

## Common Tasks

### Add a New View to the Sidebar
1. Create component in `src/mainview/NewView.tsx`
2. Register view in `ActivityBar.tsx` (icon + view name)
3. Add handler in `WorkspaceShell.tsx` `<Panel>` content switch
4. Update `panelStore` to track new view type (if needed)

### Add a File List Column
1. Edit `src/mainview/FileListView.tsx` DetailsList template
2. Add column header and cell renderer
3. Update sort logic if column is sortable
4. Test with large directories (10K+ files)

### Add a Keyboard Shortcut
1. Add key handler to `createTreeKeyboard()` or component `onkeydown`
2. Dispatch action via `workspaceStore` or plugin command
3. Test with keyboard-only user (no mouse)

### Fix a State Persistence Bug
1. Check serialization in `panelStore` and `workspaceStore`
2. Verify `localStorage` writes (browser DevTools → Application → localStorage)
3. Add validation to recovery code (Stage 4 docs)
4. Test: corrupt localStorage → reopen → should fallback to defaults

### Add a New Plugin Hook
1. Add method to `PluginHost` interface (MVP2)
2. Implement in plugin loader
3. Add test in `plugin.test.ts`
4. Document in `/docs/MVP2/README.md`

## Debugging Tips

### Frontend (TypeScript/SolidJS)
- **DevTools:** F12 → Console for errors
- **HMR:** Changes auto-reload; check console for build errors
- **Store state:** Browser console: `localStorage.getItem("tycho:panel-state")`
- **Component props:** Solid DevTools extension (install from Chrome Web Store)

### Backend (Rust)
- **IPC errors:** Check `src-tauri/src/lib.rs` command registration
- **File I/O:** Use `std::fs` with error handling
- **Logging:** Use `eprintln!()` or `tracing` crate (future)

### Performance
- **Tree slow?** Check virtual scroll overscan value (10 is default)
- **State updates slow?** Use SolidJS DevTools to profile renders
- **UI janky?** Check resize handler debouncing (100ms default)

## Testing

### Run All Tests
```bash
bun test
```

### Run Single Test File
```bash
bun test -- packages/solid-tree/src/tree.test.ts
```

### Watch Mode
```bash
bun test -- --watch
```

### Add a New Test
1. Create `*.test.ts` file next to source
2. Use vitest + solid-testing-library API
3. Run `bun test` to verify

## Code Style & Quality

- **TypeScript:** Strict mode enforced; 0 errors required
- **Linting:** ESLint + Prettier (auto-format on save)
- **Commit:** Follow conventional commits (feat:, fix:, docs:, etc.)
- **PR:** Link to GitHub issue, describe changes, ensure tests pass

## Git Workflow

### Branch Naming
- Feature: `feature/plugin-host`
- Bug fix: `fix/tree-scroll-bug`
- Docs: `docs/mvp2-roadmap`

### Commit Messages
```
feat: add PluginHost API for MVP2

- Implement registerView() and registerCommand() methods
- Add plugin manifest schema validation
- Update architecture docs

Fixes #42
```

### PR Process
1. Create feature branch
2. Make changes
3. Run tests: `bun test`
4. Run build: `bun run build`
5. Push and open PR
6. Wait for CI (GitLab) to pass
7. Get review approval
8. Merge to main

## Next Milestones

### MVP2 (Q2 2026) – Plugin Platform
- [ ] Design PluginHost API
- [ ] Implement plugin loader
- [ ] Build Git plugin (status, blame, history)
- [ ] Build Search plugin
- [ ] Build Diff provider
- [ ] Build Formatter plugin
- [ ] Create Settings panel
- [ ] Update architecture docs

### MVP3 (Q3/Q4 2026) – Power Workflows
- [ ] Implement dual-pane layout
- [ ] Build file operation queue
- [ ] Add advanced search (regex, filters)
- [ ] Implement workspace mode presets
- [ ] Deepen git integration (merge, stash)

### MVP4 (2026+) – Devices & Remote
- [ ] Create FS provider interface
- [ ] Implement USB device enumeration
- [ ] Implement SMB discovery
- [ ] Implement SFTP provider
- [ ] Test on all platforms

## Resources & References

- **[Architecture Deep Dive](../ARCHITECTURE.md)** – All layers explained
- **[Decision Log](../DECISIONS.md)** – Why we chose Tauri, SolidJS, etc.
- **[Roadmap](../ROADMAP.md)** – MVP1–MVP4 timeline
- **[MVP1 Stage Docs](../MVP1/)** – 4 historical stage documents
- **[Tauri Docs](https://tauri.app)** – Desktop framework reference
- **[SolidJS Docs](https://docs.solidjs.com)** – UI framework reference
- **[TypeScript Handbook](https://www.typescriptlang.org/docs)** – Type system

## Quick Reference

### Common Commands
```bash
bun run tauri dev        # Start dev server
bun run tauri build      # Build for production
bun test                 # Run all tests
bun run build            # TypeScript check + Vite build
bun run lint             # ESLint + Prettier check
bun run lint:fix         # Auto-fix style issues
```

### File Structure Cheat Sheet
```
Stores (state):    src/stores/*.ts
Components (UI):   src/mainview/*.tsx
Core lib:          packages/solid-tree/src/
Backend:           src-tauri/src/
Tests:             **/*.test.ts (colocated with source)
Docs:              docs/ (this folder)
Config:            vite.config.ts, tsconfig.json, tauri.conf.json
```

## Asking for Help

If stuck:
1. Check existing tests (they are examples)
2. Search [docs/](../) for related topics
3. Review prior stage docs (may have solved the same problem)
4. Check TypeScript errors first: `bun run build`

---

**Last Updated:** March 31, 2026  
**For:** Resuming development after break  
**Time to Understand:** 30 min (skim) – 2 hours (deep)  

**Next:** See [Implementation Readiness Checklist](IMPLEMENTATION-READY-CHECKLIST.md) before starting MVP2.
