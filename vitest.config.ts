import { defineConfig } from "vitest/config";

// Node 25+ enables Web Storage by default. Without `--localstorage-file` its
// global `localStorage` is undefined and shadows happy-dom's, so storage-backed
// code silently no-ops in tests. Older Node versions reject the flag.
const workerExecArgv = process.allowedNodeEnvironmentFlags.has("--webstorage")
  ? ["--no-webstorage"]
  : [];

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "happy-dom",
    globals: true,
    execArgv: workerExecArgv,
    // Resolve the store's own Solid import with the same reactive build as the controller.
    server: { deps: { inline: ["solid-js"] } },
  },
  resolve: {
    // Use the browser/reactive build of solid-js so createStore works correctly.
    conditions: ["browser", "development", "module", "import"],
  },
});
