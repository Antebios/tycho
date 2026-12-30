# MVP3: Lua-First Plugin Platform & Selective VSX Integration

**Status:** Foundation in progress. [Toolbar phases 0-3 and 5](../PLANS/CUSTOM-APPLICATION-TOOLBAR.md)
are complete. Phase 4 acceptance and the separate macOS release gate remain open.
**Entry Criteria:** MVP1 and MVP2 complete ✅
**Selected Direction:** ADR-026; implementation began September 10, 2026

## Goals

1. Make Lua 5.4 Tycho's first-class native customization and plugin language.
2. Keep every privileged filesystem, process, workspace, and UI operation behind
  versioned Rust-owned capabilities.
3. Normalize commands and UI contributions so personal Lua scripts, packaged
  Lua plugins, app-owned features, and curated compatible VSIX extensions can
  share the same broker.
4. Retain Open VSX for declarative themes and add executable web extensions only
  through a tested compatibility adapter with an explicit support matrix.
5. Keep plugin failure and untrusted code outside the Tauri application process.

## Architecture: Shared Capability Kernel With Two Adapters

### Core Approach

Rust owns a versioned capability kernel and normalized command/contribution
broker. Lua is the primary Tycho-native API. Personal `init.lua` configuration
and packaged Lua plugins use the same API and differ only in packaging, trust,
and granted capabilities.

Shareable Lua runs in the separate `tycho-lua-host` process. The host has no
ambient filesystem, process, environment, network, native-module, or Tauri IPC
access. It requests typed operations from Rust; Rust validates both the grant
and current invocation context before acting. There is no shell-string API.

The declarative application toolbar now has its independent Phase 3 executable
boundary. Rust validates local profile/item approval and canonical context paths,
expands typed templates, selects an explicit current-platform executable, and
launches it directly with contained cancellation, timeout, bounded output, and
typed outcomes. Toolbar approvals do not grant plugin process access.
Personal Lua and explicitly opted-in local packages can request
`tycho.process.run` only under separate Rust-validated local approval.

`@codingame/monaco-vscode-api` remains a possible frontend adapter for curated
VS Code web extensions. It is not the authority for native capabilities and
does not imply that arbitrary Open VSX packages run unmodified.

### Integration Layer

```
Rust capability kernel + contribution broker
  ├─ app-owned commands and providers
  ├─ versioned JSON-lines protocol → tycho-lua-host → Lua scripts/plugins
  └─ curated compatibility bridge → supported VS Code web extensions
                                      (future, compatibility-tested)
                 ↓ normalized descriptors and opaque invocation identities
SolidJS command palette / toolbar / menus / views
```

### Candidate VS Code Compatibility Surface

The following namespaces are candidates for a curated compatibility matrix.
Support is not committed until each namespace is bridged through Tycho's
capability kernel and validated in the packaged Tauri application:

| Namespace | Capability | Notes |
|-----------|-----------|-------|
| `vscode.commands` | Register/execute commands, command palette | Full support |
| `vscode.window` | TreeDataProvider, WebviewPanel, status bar items | Full support |
| `vscode.workspace.fs` | File read/write/stat/watch (via FileSystemProvider) | Full support |
| `vscode.workspace` | `onDidChangeTextDocument`, config, folders | Partial support |
| `vscode.languages` | Language features, diagnostics codelens | Partial (Monaco) |
| `vscode.scm` | Source control (stage/unstage, diffs) | Full support |
| `vscode.extensions` | List compatible installed extensions | Candidate |
| `vscode.env` | App identity, language, gated clipboard | Candidate |

Unsupported: debugger APIs, test explorer protocol, some language server protocol internals.

### Extension Manifest (Standard VS Code package.json)

The VSIX compatibility lane reads standard VS Code manifests, then accepts only
declared contribution points and runtime features in Tycho's support matrix.

```json
{
  "name": "my-extension",
  "version": "1.0.0",
  "publisher": "tycho",
  "displayName": "My Extension",
  "description": "Does something cool",
  "engines": { "vscode": "^1.85.0" },

  "contributes": {
    "commands": [
      { "command": "myExt.doSomething", "title": "Do Something" }
    ],
    "views": {
      "explorer": [
        { "id": "myExt.sidebar", "name": "My View" }
      ]
    },
    "menus": {
      "explorer/context": [
        { "command": "myExt.doSomething", "when": "explorerResourceIsFile" }
      ]
    },
    "configuration": {
      "type": "object",
      "properties": {
        "myExt.maxResults": { "type": "number", "default": 100 }
      }
    }
  },

  "activationEvents": ["onStartupFinished"],
  "main": "./dist/extension.js"
}
```

### FileSystem Provider Bridge

The `vscode.workspace.fs` API is bridged to Tauri IPC, so extensions making file calls go through Rust:

```typescript
// In the Tycho shell (setup code, not in extensions):
import { initialize } from "@codingame/monaco-vscode-api";

await initialize({
  workspaceProvider: {
    async trusted() { return true; },
    workspace: { folderUri: vscode.Uri.file("/current/directory") },
  },
  fileSystemProvider: {
    // Bridge vscode.workspace.fs calls → Tauri IPC invoke()
    stat: (uri) => invoke("fs_stat", { path: uri.fsPath }),
    readDirectory: (uri) => invoke("fs_list_directory", { path: uri.fsPath }),
    readFile: (uri) => invoke("fs_read_file", { path: uri.fsPath }),
    writeFile: (uri, content) => invoke("fs_write_file", { path: uri.fsPath, content }),
    delete: (uri, options) => invoke("fs_delete", { path: uri.fsPath, ...options }),
    createDirectory: (uri) => invoke("fs_mkdir", { path: uri.fsPath }),
    onDidChangeFile: (() => { /* chokidar events forwarded here */ })()
  }
});
```

## Built-In Plugins (MVP3 Scope)

### 1. Git Lens Plugin
**Purpose:** Repository detection, status display, blame, history

**Capabilities:**
- Display current branch and upstream status
- Show file-level git icons (modified, staged, untracked, deleted)
- Git blame on hover (per-line last committer/date)
- Git log viewer (commits, branches, tags)
- Stage/unstage files via context menu
- Diff viewer integration

**Deliverables:**
- Git status badges on tree/list nodes
- Git sidebar view (branches, tags, history)
- Blame tooltip on file hover
- Integration with diff provider (see below)

### 2. Search Plugin
**Purpose:** Fast content search with regex and filters

**Capabilities:**
- Regex content search across directory
- File-type filters (.ts, .js, .md, etc.)
- Size/date filters
- Search results in sidebar view
- Results are clickable (navigate + highlight)
- Saved search queries

**Deliverables:**
- Search sidebar view
- ripgrep backend integration
- Search results formatter
- Saved searches list

### 3. Diff Provider Plugin
**Purpose:** Visual file comparison

**Capabilities:**
- Side-by-side diff view
- Inline diff with color highlighting
- Line-by-line change indicators
- Merge conflict high-lighting
- Integration with git plugin (show git diffs)

**Deliverables:**
- Diff viewer panel component
- Markdown and text diff rendering
- Image diff placeholder (shows both images)
- Beyond Compare/external diff tool support

### 4. Formatter Plugin
**Purpose:** Code formatting via Prettier, Black, etc.

**Capabilities:**
- Format file on save (configurable)
- Format selection (keyboard shortcut)
- Support multiple formatters (per file type)
- Error reporting (formatter failed)

**Deliverables:**
- Format command registration
- Prettier + Black templates
- Error UI (status bar notification)
- Settings panel for per-formatter config

### 5. Preview Provider Plugin
**Purpose:** Generalize MVP2's hardcoded preview pane (image/text/markdown
only — see `docs/MVP2/README.md` §15) into a plugin-registrable interface,
mirroring Total Commander's Lister plugins and Directory Opus's viewer
plugins.

**Capabilities:**
- A `PreviewProvider` registration API: plugins declare which
  extensions/MIME types they handle and supply a render function.
- Built-in providers migrate from MVP2's hardcoded set to this interface
  without behavior changes (image/text/markdown parity is a regression
  requirement, not a new feature).
- New provider types become addable without core changes: PDF rendering,
  code-diff-aware preview (integrates with the Diff Provider plugin
  above), and other custom viewers.
- Falls back gracefully to "no preview" when no registered provider
  claims a file type — same behavior as MVP2.

**Deliverables:**
- `PreviewProvider` interface + registration API in the PluginHost
- Migrated built-in image/text/markdown providers (parity with MVP2)
- At least one new provider type shipped as proof of the interface
  (e.g. PDF)

### 6. Archive Browser Plugin
**Purpose:** Browse into common archive formats as if they were real
folders — a feature Directory Opus, Total Commander, and Files all treat
as core, but which this project scopes as a plugin to keep MVP2 lean.

**Capabilities:**
- Treat `.zip`, `.7z`, and `.tar`(.gz) files as virtual directories in the
  file tree/list: expand, navigate into, list contents, and preview
  entries (via the Preview Provider plugin above) without extracting to
  disk first.
- Extract (single entry or whole archive) and add-to-archive commands,
  reusing the existing file-operation UX patterns from MVP2 (progress,
  toasts, activity history).
- Read-only browsing is the primary goal; in-place archive editing
  (add/remove entries without full extraction) is a stretch goal, not a
  hard requirement.

**Deliverables:**
- Virtual file-system provider for archive contents, feeding the existing
  tree/list rendering
- Extract / add-to-archive commands wired into the menu bar, command
  palette, and context menu (all sourced from MVP2's shared command
  registry)
- At minimum `.zip` support; `.7z`/`.tar(.gz)` as stretch within the
  milestone

## Settings & Configuration UI

Create a Settings panel that shows:
- Plugin list (enable/disable toggles)
- Per-plugin settings (JSON schema form generation)
- Keyboard shortcuts (customizable bindings)
- Theme selection
- General app settings

**Settings Store:**
```typescript
interface PluginSettings {
  [pluginId: string]: {
    enabled: boolean;
    config: Record<string, any>;
  };
}
```

Persists to `localStorage["tycho:plugin-settings"]` and workspace profiles.

## Plugin Loading & Lifecycle

### Lua Lifecycle

- A Rust-owned lazy supervisor starts and negotiates with `tycho-lua-host`,
  applies bounded response/shutdown deadlines, reaps failures, and restarts a
  terminated helper with a fresh session on the next operation.
- Personal scripts and packaged plugins receive versioned API objects containing
  only granted capabilities.
- Contributions are metadata; Lua never mutates SolidJS UI or invokes Tauri
  directly.
- Dynamic `visible(context)` and `enabled(context)` predicates must be pure,
  synchronous, snapshot-bound, resource-limited, and cached.
- Disable, reload, failure, and shutdown revoke contributions and pending opaque
  invocation identities before disposing the plugin session.

### Compatible VSIX Lifecycle

The activation model below applies only to curated web extensions that pass the
future compatibility and security gates. Node extensions, native modules,
arbitrary webviews, and unsupported APIs are rejected.

### Activation Events
Extensions use standard VS Code `activationEvents` in their `package.json`:
- `onStartupFinished` – Load after shell is ready
- `onView:viewId` – Load when a view becomes visible
- `onCommand:commandId` – Load when a command is first invoked
- `workspaceContains:**/.git` – Load when workspace has a git repo
- `onLanguage:typescript` – Load for specific language files

### Extension Lifecycle (Standard VS Code Pattern)
```typescript
import * as vscode from "vscode";  // Resolved by @codingame/monaco-vscode-api

export function activate(context: vscode.ExtensionContext) {
  // Extension is being activated
  
  // Register a command (appears in command palette automatically)
  context.subscriptions.push(
    vscode.commands.registerCommand("myExt.doSomething", async (uri: vscode.Uri) => {
      const stat = await vscode.workspace.fs.stat(uri);
      vscode.window.showInformationMessage(`File size: ${stat.size} bytes`);
    })
  );

  // Register a tree view
  const treeProvider = new MyTreeDataProvider();
  context.subscriptions.push(
    vscode.window.registerTreeDataProvider("myExt.sidebar", treeProvider)
  );

  // Watch for file changes
  const watcher = vscode.workspace.createFileSystemWatcher("**/*.ts");
  context.subscriptions.push(
    watcher.onDidChange((uri) => treeProvider.refresh(uri))
  );
  context.subscriptions.push(watcher);

  // All subscriptions auto-cleaned when extension is deactivated
}

export function deactivate() {
  // Optional cleanup; subscriptions from context are disposed automatically
}
```

`context.subscriptions` remains the disposal pattern inside the compatibility
adapter. Tycho's broker additionally owns contribution revocation and native
capability enforcement.

### Deactivation
Same triggers as VS Code:
- Extension disabled in settings
- All `context.subscriptions` disposed automatically
- App shutdown
- Error recovery (failed extension disabled, others continue)

## Acceptance Criteria

### Validated Foundation

- ✅ Vendored Lua 5.4 builds in the cross-platform `tycho-lua-host` binary.
- ✅ The bounded JSON-lines protocol negotiates a version and session identity.
- ✅ Safe scalar evaluation works while dangerous globals and code loaders are absent.
- ✅ Script/request size, memory, and instruction limits reject hostile inputs.
- ✅ Malformed and oversized requests do not desynchronize the protocol.
- ✅ Lua failures return stable sanitized errors and do not terminate the host.
- ✅ A lazy Rust supervisor provides bounded lifecycle, restart, and shutdown containment.
- ✅ Versioned contract types define validated identities, explicit grants, and generation-owned contributions.
- ✅ Personal `init.lua` command loading is explicitly enabled and local-only;
  its validated registrations are brokered, invoked through opaque callback IDs,
  and revoked on disable or empty reload.
- ✅ Settings provides a bounded local `init.lua` editor with staged writes,
  retained drafts, path-free context insertion, and explicit Save versus Reload
  semantics; editing does not grant capabilities or implicitly load code.
- ✅ Toolbar customization provides a focused editor for one visible top-level
  button at a time. It shares the full action-target controls and executable
  approval flow with Main Toolbar Settings. Managed callback bodies appear only
  for their deterministic personal command, live in separate local action
  files, and are composed by Rust without exposing filesystem access to Lua or
  adding scripts to profile exports.
- ✅ Personal Lua exposes versioned `tycho.commands.register` plus constrained
  `tycho.toolbar.register`; toolbar metadata references an owned command and
  cannot modify profile-owned toolbar layout.
- ✅ Toolbar schema version 1 and its typed template grammar validate recursive items, bounded menus, scalar fallbacks, escaping, and list-argument cardinality without execution.
- ✅ The frontend migrates legacy flat toolbar settings into schema version 1, persists the recursive tree per profile, and provides immutable editing, validation, synthetic preview, duplicate, import/export, and reset workflows.
- ✅ Toolbar icon choices include app-owned product icons and lazy-loaded full
  catalogs compatible with the active product theme; portable raw references
  degrade to the generic fallback when unavailable.
- ✅ The toolbar renders recursive app-owned menus, separators, nested submenus, and measured overflow with central command routing, command predicates, keyboard traversal, disabled reasons, and focus return.
- ✅ ADR-027 selects one migrated toolbar plus Rust-owned structured execution and local, non-exportable executable trust.
- ✅ A standalone test-only process probe preserves argument/cwd boundaries and proves bounded direct-child cancellation without a shell.

### Capability and release gates

- ✅ Versioned capability grants are enforced at the implemented privileged Rust
  boundary. `ProcessRun` requires local exact-set approval, validates correlated
  requests, and uses direct argv execution with minimal environment, bounded
  output/time/call count, process-tree containment, and cancellation.
- ✅ Context-aware predicates and toolbar contribution discovery are implemented
  without giving Lua ownership of profile layout. Predicate results are cached
  fail-closed against a path-free snapshot; broader automatic placement remains
  profile-owned and deferred.
- ✅ Personal `init.lua` and packaged plugins share command, toolbar, and
  approved `ProcessRun` behavior with sanitized lifecycle failures.
- ☐ Compatible VSIX support has a documented, packaged-app-tested matrix.
- ☐ Finish Windows toolbar Phase 4 checks and track the independent
  [macOS release gate](../ROADMAP.md#blocking-macos-release-acceptance-adr-027-september-28-2026).
- ✅ Lua plugin loading is lazy; helper work runs outside the Tauri process and
  blocking native waits are offloaded from IPC dispatch.

## Testing Strategy

### Unit Tests
- Lua protocol, sandbox, limits, capability grants, and contribution normalization
- Manifest/schema validation for packaged Lua and compatible VSIX extensions
- Broker registration, revocation, and lifecycle behavior

### Integration Tests
- Start helper → negotiate → evaluate safe Lua → clean shutdown: ✅
- Dangerous globals, infinite loops, and memory exhaustion are contained: ✅
- Personal `init.lua` → register command → invoke through broker: ✅
- Packaged plugin → register command/contribution → invoke through broker: ✅
- Approved Lua command → correlated process request → bounded result/cancel: ✅
- Terminate helper → revoke contributions → bounded fresh-session restart: ✅

### Manual Tests
- Enable/disable/reload personal and packaged Lua plugins
- Register context-aware toolbar items and nested dropdowns
- Grant/deny filesystem and structured-process capabilities
- Install and run one explicitly supported Open VSX web extension

## Known Risks & Mitigations

### Risk: Monaco VS Code API Surface Coverage
**Issue:** Not every `vscode.*` API is implemented; extensions using unsupported APIs will fail at runtime  
**Mitigation:** Curate packages, reject unsupported extension kinds, publish a tested support matrix, and route native operations through the Rust capability kernel

### Risk: Tauri Webview vs Browser Engine Differences
**Issue:** `@codingame/monaco-vscode-api` is tested in browsers; Tauri's embedded webview (WebKit/Chromium) may behave differently  
**Mitigation:** Run integration tests inside Tauri dev mode from day one; don't assume browser parity

### Risk: FileSystemProvider Bridge Performance
**Issue:** Each `vscode.workspace.fs` call crossing the IPC boundary adds ~1–5ms  
**Mitigation:** Batch and cache directory listings; implement async streaming for large reads

### Risk: Extension Version Incompatibility
**Issue:** An extension built for VS Code 1.95+ may use APIs not yet in `@codingame/monaco-vscode-api`  
**Mitigation:** Pin supported VS Code version in documentation; test extension compatibility matrix

### Risk: Extension Market Scalability
**Issue:** Vetting all user-submitted extensions is expensive  
**Mitigation:** Curated allowlist only in MVP3; no open marketplace yet

## Deferral (Post-MVP3)

- Open extension marketplace (publish/discover)
- Remote extension loading from VS Code Marketplace (legal/compatibility considerations)
- Private/paid extensions
- Wasm-based extension sandboxing
- Debugger API surface (`vscode.debug.*`)
- Test Explorer protocol (`vscode.tests.*`)
- Language server protocol internals beyond Monaco's built-in support

---

**MVP3 establishes the governed extension platform. Later milestones may expose
additional capabilities, but do not delegate core product ownership or security
boundaries to plugins.**

**Next:** [MVP4 – Advanced Workflows](../MVP4/README.md)
