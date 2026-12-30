# Script commands

From the repository root, use `bun run <script>`. [package.json](../package.json)
defines the commands; [quick start](QUICK-START.md) lists prerequisites.
`bun install --frozen-lockfile` runs `postinstall` to build the local tree
package and validate the pinned comparison engine.

## Development and packaging

| Script | Use |
| --- | --- |
| `dev:tauri`, `dev:tauri:checked` | Desktop hot reload, optionally after typechecking |
| `start`, `dev`, `dev:hot`, `dev:web` | Web-only Vite development, no native services |
| `dev:web:host`, `dev:web:strict`, `dev:tauri:host` | Explicit host binding; strict web mode requires port 1420. Use on trusted networks only. |
| `build`, `build:web`, `serve`, `serve:host` | Production frontend build or local/network preview of an existing build |
| `tauri`, `build:tauri` | Tauri CLI or full desktop packaging; `bun run tauri build --no-bundle` skips installers |
| `dev:tauri:arch`, `tauri:arch` | Arch development or AppImage build with `NO_STRIP=true` |
| `install:linux`, `uninstall:linux` | Install the local release and launcher or remove them; `bun run install:linux --no-build` reuses a build |
| `icons:generate` | Regenerate the app's icon subsets |
| `comparecraft:check`, `comparecraft:build` | Verify pins or also typecheck and build a locked native executable |
| `comparecraft:update [X.Y.Z]` | Update the [embedded dependency](DEVELOPMENT-TOOLS.md#comparecraft-engine) and locks; review before committing |

## Testing

| Script | Use |
| --- | --- |
| `typecheck` | TypeScript without emitting files |
| `test:ts` | Vitest; append file paths, e.g. `bun run test:ts tests/unit/helpContent.test.ts` |
| `test:solid-tree` | Tree workspace tests |
| `test:rust` | Cargo tests for the Tauri manifest |
| `test:e2e` | Playwright `edge` project; append a spec path or `--grep` selector |
| `test:e2e:headed` | Visible Playwright browser |
| `test` | Rust, tree, Vitest and Playwright in sequence; not a substitute for typecheck |

Playwright uses Microsoft Edge by default. To use bundled Chromium on Linux:

```sh
bun run test:e2e:install
export PLAYWRIGHT_EXECUTABLE_PATH="$(node -p 'require("@playwright/test").chromium.executablePath()')"
bun run test:e2e --project=edge --workers=4
```

`test:e2e:install` installs Chromium, not Edge. Do not update Windows visual
baselines with Chromium captures. See [native checks](MANUAL-TESTING.md)
and the separate [MkDocs commands](MANUAL-PUBLISHING.md).
