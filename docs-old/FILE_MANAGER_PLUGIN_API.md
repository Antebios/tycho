# File Manager Plugin API (VSX-friendly)

## Purpose

Enable extension authors and AI assistants to build plugins that integrate UI, commands, and FS operations without modifying core code.

## Plugin Manifest (`plugin.json`)

```json
{
  "id": "publisher.plugin-name",
  "name": "GitLens Bridge",
  "version": "0.1.0",
  "description": "Adds Git-enhanced sidebar & file decorations",
  "main": "dist/index.js",
  "capability": {
    "uiViews": ["sidebar", "tabContext", "toolbar"],
    "fileOps": ["open", "diff", "stage"],
    "intents": ["git", "search", "formatter"]
  }
}
```

## Core API surface (TypeScript)

### PluginHost

- `registerView(view: ViewDescriptor): ViewHandle`
- `registerCommand(command: CommandDefinition): CommandHandle`
- `on(event: string, handler: (payload) => void): Disposable`
- `getActiveWorkspace(): WorkspaceState`
- `getCurrentPanel(): PanelState`
- `executeCommand(id: string, args?: any[]): Promise<any>`

### ViewDescriptor

- `id: string`
- `location: "sidebar" | "panel" | "toolbar" | "statusbar"`
- `icon?: string`
- `title: string`
- `render: (container: HTMLElement, context: ViewContext) => void`
- `dispose()`: optional cleanup

### CommandDefinition

- `id: string`
- `title: string`
- `category?: string`
- `icon?: string`
- `shortcut?: string`
- `handler: (args?: any) => any`

### File System Hooks

- `files.onDidChange((change) => void)`
- `files.watch(path: string, options?): Disposable`
- `fileSystem.readFile(path: string)`
- `fileSystem.writeFile(path: string, data)`
- `fileSystem.exists(path: string)`

### GitLens Example

```ts
export function activate(host: PluginHost) {
  host.registerView({
    id: "gitlens-sidebar",
    location: "sidebar",
    icon: "git-pull-request",
    title: "GitLens",
    render(container, ctx) {
      const root = document.createElement("div");
      root.textContent = "Git status and branch info";
      container.appendChild(root);
      // update on path changes
      host.on("workspace.onDidChangeFolder", (folder) => {
        // fetch git status for folder
      });
    },
  });

  host.registerCommand({
    id: "gitlens.refresh",
    title: "Refresh GitLens",
    handler: () => {
      /* .. */
    },
  });
}
```

## Extension categories

- `tree-enhancer` (custom tree layouts)
- `file-viewer` (hex, markdown, binary preview)
- `diff-tool` (folder diff, file diff)
- `search-tool` (ripgrep quick-search)
- `formatters` (prettier, linters)
- `git` (repo status, blame, commit graph)

## Recommendations for AI agent actions

1. Analyze `/stitch/**/code.html` patterns and generate matching Solid components.
2. Auto-generate `plugin.json` + source stub for each recommended plugin.
3. Suggest keyboard shortcut mappings by mode.
4. Validate that each plugin uses `host.getActiveWorkspace()` to support save/restore.

## Development workflow for Copilot

- Start from `src/mainview/App.tsx` and `src/bun/index.ts` as root.
- Implement `PluginManager` first as dependency injection container.
- Build `SideBar` with dynamic registrations from plugins.
- Expose `PluginAPI` in global `window.api` for script-based plugin loading during dev.
- Add `Settings -> Extensions` page for enabling/disabling plugins.

---

## Workspace Persistence API (same doc)

### WorkspaceState schema

- `id`, `name`, `createdAt`, `updatedAt`
- `mode` (simple/intermediate/advanced/complex)
- `panels`: [ { panelId, type, directory, split, visible, activeTab } ]
- `tabs`: [ { tabId, type, path, pin, groupId } ]
- `plugins`: [ { id, enabled } ]

### APIs in shell

- `workspace.save(name)`
- `workspace.load(name)`
- `workspace.delete(name)`
- `workspace.list()`

---

## Location to read as AI context

- `FILE_MANAGER_PLUGIN_API.md`
