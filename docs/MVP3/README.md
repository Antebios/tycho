# MVP3: Plugin Platform & Monaco VS Code API Integration

**Status:** 📋 PLANNED  
**Estimated Timeline:** 8 weeks (Q2 2026)  
**Entry Criteria:** MVP1 complete ✅; MVP2 (Base File Manager Hardening) complete — not yet met

## Goals

1. **Enable extensibility** using the real VS Code Extension API (`vscode.*`) surface
2. **Run actual VSX extensions** without building a full IDE, via `@codingame/monaco-vscode-api`
3. **Deliver built-in plugins** for common workflows written as standard VS Code extensions
4. **Maintain backward compatibility** with MVP1 shell

## Architecture: Monaco VS Code API + Standard Extension Manifests

### Core Approach

Instead of building a custom `PluginHost` interface, Tycho adopts **`@codingame/monaco-vscode-api`** — a library that implements the full `vscode.*` Extension API on top of Monaco Editor in a browser/Tauri context. This means:

- Extensions export standard `activate(context: vscode.ExtensionContext)` functions
- Extensions call real `vscode.*` APIs (`commands.registerCommand`, `window.registerTreeDataProvider`, `workspace.fs`, etc.)
- Extensions use standard VS Code `package.json` manifests (not a custom schema)
- Extensions written for VS Code can run inside Tycho without modification (within the supported API surface)

This is **not** adopting Theia (Stack 3). It is a targeted library dependency that fits inside the existing Tauri + Solid + Rust architecture as a frontend npm package.

```
bun add @codingame/monaco-vscode-api
```

### Integration Layer

```
Tauri Shell (Rust)
  ↓  native IPC
SolidJS Shell
  ↓  initializes
@codingame/monaco-vscode-api           ← provides vscode.* API surface
  ↓  extension host resolves
Extension (activate/deactivate)         ← standard VS Code extension code
  ↓  registers
vscode.commands / vscode.window / vscode.workspace.fs / etc.
  ↓  bridged to
Tauri IPC commands (for FS and OS operations)
```

### What vscode.* APIs Are Available

The `@codingame/monaco-vscode-api` library implements a large subset of the VS Code API. Key namespaces relevant to a file manager:

| Namespace | Capability | Notes |
|-----------|-----------|-------|
| `vscode.commands` | Register/execute commands, command palette | Full support |
| `vscode.window` | TreeDataProvider, WebviewPanel, status bar items | Full support |
| `vscode.workspace.fs` | File read/write/stat/watch (via FileSystemProvider) | Full support |
| `vscode.workspace` | `onDidChangeTextDocument`, config, folders | Partial support |
| `vscode.languages` | Language features, diagnostics codelens | Partial (Monaco) |
| `vscode.scm` | Source control (stage/unstage, diffs) | Full support |
| `vscode.extensions` | List installed extensions | Full support |
| `vscode.env` | App name, language, clipboard | Full support |

Unsupported: debugger APIs, test explorer protocol, some language server protocol internals.

### Extension Manifest (Standard VS Code package.json)

Extensions use the standard VS Code `package.json` — no custom schema.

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

`context.subscriptions` is the standard VS Code disposal pattern — all registered commands, watchers, and views are automatically cleaned up when the extension deactivates. This is the real `vscode.ExtensionContext`, not a custom Tycho wrapper.

### Deactivation
Same triggers as VS Code:
- Extension disabled in settings
- All `context.subscriptions` disposed automatically
- App shutdown
- Error recovery (failed extension disabled, others continue)

## Acceptance Criteria

- ✅ `@codingame/monaco-vscode-api` initializes correctly in Tauri webview
- ✅ `vscode.*` API is available to extensions (commands, window, workspace.fs, scm)
- ✅ FileSystemProvider bridge correctly routes `vscode.workspace.fs` calls to Tauri IPC
- ✅ Standard VS Code `package.json` manifests are loaded and validated
- ✅ 4+ built-in extensions functional (using standard `activate()` pattern)
- ✅ Extension errors don't crash shell (isolated activation)
- ✅ Extension loading doesn't block startup (lazy activation events)
- ✅ File system watching works for extensions (chokidar events bridged)
- ✅ Commands from extensions appear in command palette automatically

## Testing Strategy

### Unit Tests
- Manifest schema validation: 20+ tests
- PluginHost API: 30+ tests
- Plugin lifecycle (activate/deactivate): 20+ tests

### Integration Tests
- Load plugin → register view → view appears: ✅
- File watcher → plugin receives events: ✅
- Command execution → plugin handler fires: ✅
- Plugin error → shell continues: ✅

### Manual Tests
- Enable/disable git plugin → sidebar updates: ✅
- Search plugin finds files: ✅
- Diff plugin opens side-by-side view: ✅
- Formatter plugin works (Prettier + Black): ✅

## Known Risks & Mitigations

### Risk: Monaco VS Code API Surface Coverage
**Issue:** Not every `vscode.*` API is implemented; extensions using unsupported APIs will fail at runtime  
**Mitigation:** Document supported API surface; test built-in extensions against it; log missing APIs with clear errors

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

**MVP3 is the foundation for extensibility. MVP4 and MVP5 defer to plugin authors for advanced features (terminal, remote FS, etc.).**

**Next:** [MVP4 – Advanced Workflows](../MVP4/README.md)
