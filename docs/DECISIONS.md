# Tycho – Architectural Decisions (ADR)

This log documents major architectural and technology decisions made during Tycho development and the rationale behind each.

## ADR-001: Desktop Framework Selection – Tauri (Not Electron)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** Entire desktop shell, IPC layer

### Problem
Needed to select a cross-platform desktop framework for a file manager targeting Windows, macOS, and Linux.

### Options Considered
1. **Electron** – Mature, large community, heavy bundle (~150MB)
2. **Tauri** – Lightweight, native-adjacent, smaller bundle (~20–40MB)
3. **Theia** – IDE platform, over-scoped for file manager
4. **Bun desktop** (Electrobun) – Immature, limited ecosystem

### Decision
**Use Tauri 2 + Rust backend.**

### Rationale
- **Bundle size:** Tauri produces 20–40MB installers vs Electron's 150MB+
- **Performance:** Direct Rust I/O vs Node.js/V8 overhead
- **Security model:** Tauri's capability-based IPC is stronger than Electron's
- **Cross-platform:** Excellent Windows/macOS/Linux support
- **Extensibility:** Rust async/await for complex file operations
- **Learning:** Team familiarity with Rust; good investment

### Tradeoffs
- Smaller ecosystem compared to Electron (fewer plug-and-play libraries)
- Rust backend requires more careful API design than Node.js
- Build times slightly longer due to Rust compilation

### Future Reconsideration
Only if moving to web-first or multi-platform (e.g., mobile) strategy.

---

## ADR-002: Frontend Framework – SolidJS (Not React/Vue)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** All UI components, state management

### Problem
Needed a lightweight, reactive UI framework for high-performance file tree rendering and state management.

### Options Considered
1. **React** – Mature, large community, but extra bundle overhead via hooks and reconciliation
2. **Vue** – Good reactivity model, but similar bundle size to React
3. **SolidJS** – Fine-grained reactivity, minimal bundle, signals-based
4. **Svelte** – Compiler-based, small bundles, but less mature ecosystem

### Decision
**Use SolidJS 1.9+ with signals for state.**

### Rationale
- **Bundle size:** ~30KB minified (vs React's ~40KB)
- **Performance:** Fine-grained reactivity (no virtual diff like React)
- **Type safety:** Excellent TypeScript support
- **Signals model:** Perfect for file tree state (no context hell)
- **Vite integration:** Fast HMR, instant feedback during dev
- **Learning:** Good for new team members learning reactivity

### Tradeoffs
- Smaller ecosystem than React (fewer pre-built components)
- Less Stack Overflow discussions for common patterns
- Requires discipline to avoid mixing signals and computed values

### Future Reconsideration
React or Vue only if hiring needs demand it or if community standards shift.

---

## ADR-003: File Tree Architecture – Headless Component + Virtual Rendering

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q3  
**Affected Components:** @tycho/solid-tree, FileTree.tsx

### Problem
Needed to render file trees with 50K+ nodes without performance degradation.

### Options Considered
1. **Full DOM tree** – Simple, but O(n) memory and render time
2. **Virtual scrolling + regular component** – Common pattern, but couples logic to rendering
3. **Headless state + virtual list** – Separates concerns, reusable

### Decision
**Implement @tycho/solid-tree as headless library + wrap with virtual rendering (TanStack Virtual).**

### Rationale
- **Testing:** Pure functions can be tested without DOM
- **Reusability:** Logic works in any UI framework (React, Vue, etc. in future)
- **Performance:** Only visible nodes in DOM at any time (50K+ nodes = ~30–50 visible)
- **Separation:** Business logic and rendering are independent
- **Accessibility:** WAI-ARIA keyboard nav is separate from visual rendering

### Tradeoffs
- More code to maintain (two layers: logic + UI wrapper)
- Requires discipline to keep layers separated
- Developers must understand both headless API and rendering layer

### Evidence
- 148 unit tests for pure tree logic (100% pass rate)
- Benchmarks show <16ms frame time for 50K+ node trees

---

## ADR-004: State Management – Stores + Signals (Not Redux/Zustand)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** panelStore, workspaceStore, all components consuming state

### Problem
Needed centralized, persistent state management that plays well with SolidJS signals.

### Options Considered
1. **Context API** – Would work, but RenderProps/functional updates are verbose
2. **Redux** – Powerful, but over-engineered for this use case
3. **Zustand** – Lightweight, but doesn't integrate cleanly with Solid signals
4. **Signals + Stores** – SolidJS native pattern, minimal boilerplate

### Decision
**Use SolidJS signals + custom store factories (panelStore, workspaceStore).**

### Rationale
- **Minimal boilerplate:** Signals are reactive by default
- **Persistence:** Stores serialize to localStorage easily
- **Type safety:** Full TypeScript support with no middleware complexity
- **Developer experience:** Easy to understand and debug
- **Performance:** Fine-grained updates (no middleware overhead)

### Tradeoffs
- Stores are specific to SolidJS (not portable to other frameworks)
- Manual cleanup required to avoid memory leaks
- No time-travel debugging (Redux-style)

### Migration Path
If moving to plugins/extensions, stores become shared IPC contracts.

---

## ADR-005: Persistence Strategy – localStorage + JSON Files (Not Database-First)

**Status:** DECIDED (MVP1), Revisit for MVP4  
**Date:** 2025-Q4  
**Affected Components:** Persistence layer, workspace profile storage

### Problem
Needed to persist shell state, workspace profiles, and user preferences with reasonable query/update performance and integrity.

### Options Considered
1. **localStorage only** – Simple, but limited to 5–10MB; no complex queries
2. **SQLite** – Powerful, but adds Rust dependency; complex migrations
3. **IndexedDB** – Massive storage (50MB+), but browser-specific API
4. **JSON files** – Simple, portable, human-readable, but no indexing

### Decision for MVP1
**Use localStorage for session state, JSON files for workspace profiles.**

### Rationale (MVP1)
- **MVP1 simplicity:** localStorage handles entire shell state (~100KB typical)
- **No dependencies:** No SQLite or database runtime required
- **Portability:** JSON profiles are human-readable and version-controllable
- **Safety:** Easy to implement atomic write-to-backup pattern
- **Recovery:** Corrupted JSON is easy to detect and fallback

### Future Plan (MVP4+)
- Evaluate migrating to **SQLite** if:
  - Workspace state grows beyond 10MB
  - Query performance becomes bottleneck (large search history)
  - Need application-level transactions (cross-tab consistency)

### Tradeoffs
- 5–10MB localStorage limit (adequate for MVP1, revisit for MVP4)
- No complex queries (filtering, sorting at application layer)
- Manual integrity checks needed (checksums on JSON files)

### Evidence
- MVP1 typical state: ~80–150KB (well within limits)
- Restore time: <100ms on modern hardware

---

## ADR-006: Plugin Architecture – Manifest-Driven + Selective VSX

**Status:** DECIDED (Detailed for MVP3)  
**Date:** 2026-Q1  
**Affected Components:** Plugin loader, PluginHost API (planned)

### Problem
Needed extensibility model that supports VS Code-like plugins without building a full IDE.

### Options Considered
1. **No plugins (MVP1)** – Simplify scope, revisit later ✅ Chosen for MVP1
2. **Full VSX compatibility** – Support all VS Code extensions (massive scope)
3. **Curated allowlist** – Support subset of VSX extensions with manifest validation
4. **Custom plugin API** – New API (more control, less compatibility)

### Decision for MVP3
**Implement manifest-driven plugin system with selective VSX compatibility.**

### Rationale
- **Extensibility without scope creep:** Plugins can add views, commands, file decorators
- **Selective compatibility:** Support only plugins that declare needed capabilities
- **Manifest validation:** JSON schema prevents broken plugins from loading
- **Security:** Capability-based permissions (plugins declare what they need)
- **Gradual rollout:** Start with built-in plugins, then open to community

### Architecture (MVP3)
- `plugin.json` manifest declares capabilities (views, commands, file hooks)
- PluginHost API provides view registration, command bus, file system hooks
- Plugin loader validates manifest before activation
- Failed plugins don't crash shell (isolated execution)

### Future Plan (MVP4+)
- Open plugin marketplace if demand is high
- Consider Wasm-based plugins for stronger sandboxing

### Tradeoffs
- Won't support every VS Code extension (by design)
- Marketplace requires review/moderation overhead
- Plugin versions can conflict (need conflict resolution strategy)

---

## ADR-007: Git Integration Strategy – Built-In Plugin (Not Core Feature)

**Status:** DECIDED (MVP3)  
**Date:** 2026-Q1  
**Affected Components:** Git plugin (planned), PluginHost (MVP3)

### Problem
File manager users often need git status, branch info, and diff integration. How much git should be built-in vs extensible?

### Options Considered
1. **No git** – Users use external tools (too limiting for power users)
2. **Basic git in core** – Status badges, blame, log (tight coupling)
3. **Full git via plugin** – GitLens-like extensibility, composable
4. **Hybrid:** Minimal git in core, enhanced git via plugin

### Decision for MVP3
**Implement git as first-party plugin (not core), but baked into default install.**

### Rationale
- **Separation of concerns:** Git feature doesn't need shell changes
- **Reusability:** Git plugin logic can be extracted to npm package
- **Extensibility:** Other VCS plugins (Mercurial, etc.) can follow same pattern
- **User choice:** Users can disable git if not needed
- **Community:** Private company could build enhanced git plugin later

### Git Plugin Scope (MVP3)
- Repo detection and branch/status display
- File-level git status badges
- Per-file blame/history
- Diff provider integration
- Stage/unstage commands

### Future Plan (MVP4+)
- Merge conflict resolution UI
- Interactive rebase helper
- Stash manager

### Tradeoffs
- Requires plugin system to be mature (MVP3 dependency)
- Core team must maintain git plugin alongside ecosystem growth

---

## ADR-008: Process & Sidecar Strategy – Minimize Sidecars (MVP1)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** Tauri IPC layer, file system operations

### Problem
File operations need good performance. Should we use background Bun processes (sidecars) or keep all logic in Rust?

### Options Considered
1. **Rust-only:** Use Rust for all I/O and indexing (no Bun sidecar)
2. **Bun sidecar:** Spawn Bun worker for CPU-heavy tasks (search, index)
3. **Hybrid:** Rust for core FS ops, Bun for indexing/search

### Decision for MVP1
**Use Rust-only approach; defer Bun sidecars until profiling shows need.**

### Rationale
- **Simplicity:** No multi-process coordination in MVP1
- **Reliability:** One runtime (Tauri + Rust) is easier to debug
- **First, make it work:** Optimize after performance issues appear
- **Sidecar overhead:** Process spawning + IPC adds latency

### Plan for MVP4+
- If large-directory search is slow, implement ripgrep via Tauri command
- If workspace indexing needed, implement SQLite indexing in Rust
- Only spawn background Bun sidecar if Rust performance is insufficient

### Tradeoffs
- May need to rewrite search logic later (when moving to indexing)
- Rust async/await learning curve for team

### Evidence
- MVP1 uses `invoke()` for all FS operations; no sidecar overhead
- File trees with 10K+ nodes load in <200ms from Rust

---

## ADR-009: Package Manager Selection – Bun (Not npm/pnpm)

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** Build system, dependency management, dev workflow

### Problem
Team needed fast, reliable package manager for frontend dependencies.

### Options Considered
1. **npm** – Default, largest ecosystem, but slower lock file handling
2. **pnpm** – Fast, strict dependency tree, growing adoption
3. **Bun** – Very fast, integrated test runner, single tool
4. **Yarn** – Mature, good caching, but slower than Bun

### Decision
**Use Bun as primary package manager and build tool.**

### Rationale
- **Speed:** Dependency install is 2–3x faster than npm
- **Integrated tools:** Bun includes test runner, bundler integration
- **Simplicity:** One tool replaces npm + some dev dependencies
- **Tauri integration:** Configured in tauri.conf.json with `beforeDevCommand: "bun run dev"`

### Tradeoffs
- Bun is still relatively young (not all edge cases covered)
- macOS/Linux only at time of decision (Windows support added later)
- Team needs to learn Bun-specific patterns

### Fallback
If Bun proves unreliable, migrate to pnpm (lock file compatible).

---

## ADR-010: Keyboard Navigation – WAI-ARIA Tree Pattern Compliance

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q3  
**Affected Components:** @tycho/solid-tree, createTreeKeyboard addon

### Problem
File tree needs accessible keyboard navigation. Should we use industry-standard patterns or custom keys?

### Options Considered
1. **Custom keys** – Match other file managers (Total Commander, Directory Opus)
2. **WAI-ARIA standard** – Follow W3C accessibility guidelines
3. **Hybrid:** WAI-ARIA core + custom extensions for power users

### Decision
**Implement WAI-ARIA 1.2 tree pattern as default, extend with power-user keys (see settings).**

### Rationale
- **Accessibility:** Works for screen reader users and keyboard-only users
- **Standards:** Following WAI-ARIA means predictable behavior
- **Compliance:** WCAG 2.1 AA achievable (good for enterprise/gov customers)
- **Extensibility:** Users can remap keys to custom bindings

### WAI-ARIA Tree Keys (MVP1)
- **Arrow Up/Down:** Navigate within visible nodes
- **Arrow Left:** Collapse node or go to parent
- **Arrow Right:** Expand node
- **Home/End:** Jump to first/last visible node
- **Enter:** Activate (open file/folder)
- **Space:** Toggle selection
- **Delete:** Delete selected
- **F2:** Rename selected
- **Type to search:** Type-ahead filter by node name
- **Shift+Click:** Range selection
- **Ctrl/Cmd+Click:** Multi-select toggle

### Power-User Extensions (MVP4+)
- **Ctrl+H:** Toggle hidden files
- **Ctrl+Shift+D:** Duplicate file
- **Ctrl+M:** Move file
- Custom hotkey bindings via settings

### Tradeoffs
- Some power-user keys may not match competitor products
- Users familiar with Total Commander must learn new keys
- Extensible settings add complexity (migration path for power keys)

### Evidence
- 100% of WAI-ARIA tree tests pass
- Screen reader tested with NVDA/JAWS

---

## ADR-011: Testing Strategy – Unit + Component + Integration

**Status:** DECIDED (MVP1)  
**Date:** 2025-Q4  
**Affected Components:** All modules, CI/CD pipeline

### Problem
How much testing is needed for a file manager with cross-platform concerns?

### Decision
**Implement three-tier testing strategy: unit, component, integration.**

### Tier 1: Unit Tests (Essential)
- Pure functions: tree flattening, path normalization, icon resolution
- Store state machines: panelStore actions, workspaceStore lifecycle
- **Coverage target:** >80% for all business logic

### Tier 2: Component Tests (High Value)
- Interactions: FileTree keyboard nav, panel resizing, tab switching
- State flow: Component receives store updates and renders correctly
- Edge cases: Empty directories, permission errors, disconnection

### Tier 3: Integration Tests (Sampled)
- IPC flow: Frontend command → Rust handler → response
- Persistence: Save state → close app → reopen → verify restored
- Multi-step workflows: Open → modify → save → reload → verify

### Test Tools
- **Unit/Component:** Vitest + solid-testing-library
- **Integration:** Playwright + local test app
- **CI:** GitLab CI/CD pipeline running all tests on every commit

### Coverage Targets (MVP1+)
- Core library (@tycho/solid-tree): 100%
- State stores: >90%
- Components: >70%
- End-to-end: 20+ critical paths

### Tradeoffs
- Test maintenance burden grows with codebase
- E2E tests are slow (reserve for critical paths)
- Mocking Rust IPC requires careful test setup

---

## ADR-012: Extension API Strategy – Monaco VS Code API (Not Custom PluginHost)

**Status:** DECIDED (MVP3)  
**Date:** 2026-Q1  
**Affected Components:** Plugin system, extension loading, vscode.* API surface

### Problem
For the plugin/extension system in MVP3, we need to decide how VS Code–compatible extensions will interact with Tycho. Two main paths exist:

1. Build a **custom PluginHost** interface (Tycho-specific API)
2. Implement the **real VS Code Extension API** (`vscode.*`) using a compatibility library

### Options Considered
1. **Custom PluginHost** – Design a Tycho-specific API; extensions learn a new surface; maximum control
2. **`@codingame/monaco-vscode-api`** – Provide the real `vscode.*` API surface; existing VS Code extensions work without modification
3. **Theia platform** – Full IDE framework that includes VS Code Extension API compatibility (Stack 3 from original evaluation)
4. **No extension system** – Ship only built-in features; revisit later

### Decision
**Use `@codingame/monaco-vscode-api` as the VS Code Extension API compatibility layer.**

### Rationale
- **Real API surface:** Extensions use `vscode.commands`, `vscode.window`, `vscode.workspace.fs`, `vscode.scm`, etc. — exactly what VS Code extension authors know
- **Not a platform:** Unlike Theia (Stack 3), this is a single npm library that fits inside the existing Tauri + Solid + Rust architecture
- **Extension reuse:** Extensions written for VS Code (Git Lens, Todo Tree, Diff tools, etc.) can run in Tycho without modification (within supported API surface)
- **Standard manifests:** Extensions use standard `package.json` format — no custom schema to maintain
- **Ecosystem:** The existing VS Code extension ecosystem (100K+ published) becomes available immediately
- **Lower long-term maintenance:** No custom PluginHost API to design, version, and document separately

### Architecture Integration
`@codingame/monaco-vscode-api` is initialized once at app boot in the SolidJS layer. It:
- Resolves the `vscode` module import for all extensions
- Provides real `vscode.ExtensionContext`, `vscode.Uri`, `vscode.EventEmitter`, etc.
- Bridges `vscode.workspace.fs` to custom `FileSystemProvider` implementations (which call Tauri IPC)
- Wires `vscode.commands` into Tycho's command palette UI
- Maps `vscode.window.registerTreeDataProvider` into Tycho's panel system

### Supported API Surface (MVP3)
| Namespace | Support Level |
|-----------|---------------|
| `vscode.commands` | Full |
| `vscode.window` (tree, webview, status bar, notifications) | Full |
| `vscode.workspace.fs` (file operations) | Full (bridged via Tauri IPC) |
| `vscode.scm` (source control model) | Full |
| `vscode.extensions` | Full |
| `vscode.env` | Full |
| `vscode.workspace` (config, folders, watchers) | Partial |
| `vscode.languages` (diagnostics, codelens) | Partial (Monaco) |
| `vscode.debug` | Not supported (MVP3) |
| `vscode.tests` | Not supported (MVP3) |

### Tradeoffs
- Extensions using unsupported APIs will fail at runtime (not compile time); requires compatibility testing
- `@codingame/monaco-vscode-api` is a third-party library (not Microsoft-maintained); must track version updates
- Tauri webview may have minor behavioral differences from browser-based VS Code Web; need integration testing
- FileSystemProvider IPC bridge adds ~1–5ms per call; batch/cache needed for performance

### Relationship to ADR-006
ADR-006 decided on a manifest-driven plugin system with "selective VSX compatibility." ADR-012 refines *how* that compatibility is achieved: not by mimicking the VS Code API ourselves, but by running the real API via `@codingame/monaco-vscode-api`. The curated allowlist approach from ADR-006 still applies — not all VS Code extensions are vetted, but those that are will work correctly.

### Future Reconsideration
If `@codingame/monaco-vscode-api` significantly lags the VS Code API version, or if Tauri webview limitations block key APIs, reconsider partial Theia adoption for extension hosting only (keeping Tycho's Solid UI shell).

---

## ADR-013: Theming & Preference Extensibility Commitments (Token-Based Styling + Capability-Driven Rendering)

**Status:** DECIDED (MVP1)
**Date:** 2026-07-10
**Affected Components:** All UI components, `workspaceStore`/`WorkspaceProfile`, future Settings UI (MVP3), future Workspace Mode Presets (MVP4)

### Problem
During UX rendering exploration (see `docs/renderings/06-Dense-Power-User-v2/` and `docs/renderings/README.md`), the user raised a forward-looking concern: personal design taste (e.g., preferring a dense UI) may not suit all users, and preferences may change over time. Tycho needs to guarantee that a future settings/preferences framework can:
- Enable/disable individual GUI features and panels
- Change the style, size, and spacing of components (e.g., row density: Compact/Comfortable/Spacious)
- Support full user-defined/custom themes (not just a fixed dark/light toggle)
- Offer complexity presets (e.g., a simpler view for users who find a dense UI overwhelming)

This is largely already anticipated in existing docs (`WorkspaceProfile.theme`/`settings` fields in `ARCHITECTURE.md`, MVP3 Settings UI, MVP4 Workspace Mode Presets), but nothing enforced *how* components must be built during MVP1 to make that future work land without a rewrite.

### Options Considered
1. **Retrofit later** — build MVP1 UI with hardcoded Tailwind classes/pixel values now, refactor to tokens/flags when MVP3/MVP4 settings work begins.
2. **Commit now** — require token-based styling and capability-driven rendering as a baseline convention starting with MVP1 UI implementation, even though the full Settings UI/theming engine ships later.

### Decision
**Commit now (Option 2).** Two concrete conventions apply to all new UI work starting with the MVP1 Stage 1 shell/GUI redesign:

1. **Token-based styling, not hardcoded values.** Visual values that a future theme or density setting must be able to change (colors, row height, spacing, font size, radii) must be expressed as CSS custom properties (a Tailwind theme layer bound to `:root`-level variables), not literal hex/px values inlined in components or Tailwind arbitrary values. A future theme/density change becomes swapping variable values, not editing every component.
2. **Capability-driven rendering, not fixed JSX trees.** Panels, toolbar controls, and optional UI surfaces must check a settings/feature-flag signal to decide whether they render, rather than being unconditionally present. This is what allows a future "Simple" mode (per MVP4 Workspace Mode Presets) to hide density controls, side-panel tabs, etc., without duplicating components per mode.

### Rationale
- Avoids a costly MVP3/MVP4 refactor of every UI component once the real Settings UI and theming engine are built.
- Matches already-planned architecture: `WorkspaceProfile.theme`/`settings` (ARCHITECTURE.md), MVP3 Settings UI (theme/appearance settings, per-plugin JSON-schema settings), MVP4 Workspace Mode Presets (Simple/Intermediate/Advanced/Complex, adjustable toolbar density).
- Low cost now: defining CSS variables and flag-gated conditionals is not meaningfully slower than hardcoding, if done from the start of implementation.

### Tradeoffs
- Slightly more upfront ceremony per component (define/consume tokens and flags instead of literals) during MVP1 UI implementation.
- Token/flag naming conventions need to be settled early (see follow-up work) to avoid inconsistent ad-hoc schemes across components.

### Follow-Up Work (tracked, not yet scheduled)
- Define the initial token set (colors, spacing/density scale, typography) once a rendering direction is selected from `docs/renderings/`.
- Define a minimal settings/feature-flag schema shape (even a placeholder `Record<string, boolean>` in `WorkspaceProfile.settings`) so components have something concrete to read during MVP1, ahead of the full MVP3 Settings UI.

---

## Decision Reconsideration Process

1. **Trigger:** New information suggests prior decision is suboptimal
2. **Reassess:** Gather data (performance metrics, community feedback, new tech)
3. **Document:** Create new ADR with status "RECONSIDERING"
4. **Decide:** Recommend continuation, modification, or reversal
5. **Communicate:** Update affected teams and update documentation

### Current Candidates for Reconsideration
- **ADR-005 (Persistence):** If workspace state exceeds 5MB → consider SQLite
- **ADR-008 (Sidecars):** If search is slow → implement ripgrep + Bun sidecar
- **ADR-009 (Bun):** If stability issues arise → fallback to pnpm
- **ADR-012 (Monaco VS Code API):** If `@codingame/monaco-vscode-api` version falls too far behind VS Code → evaluate partial Theia hosting
- **ADR-013 (Theming/Preference Extensibility):** Revisit token/flag naming conventions once the MVP3 Settings UI design starts, to make sure the placeholder schema matches the real implementation

---

**Last Updated:** April 13, 2026  
**Maintained By:** Richard (Tycho core team)  
**Review Cycle:** Quarterly + on-demand for new architectures
