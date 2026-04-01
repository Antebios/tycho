import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // happy-dom provides a browser-like global (window, document) so SolidJS
    // reactive primitives work correctly in tests.
    environment: "happy-dom",
    globals: true,
  },
  resolve: {
    // Force the browser / reactive build of solid-js.
    // Without "browser", Vite resolves solid-js to its SSR bundle where
    // createMemo/createSignal are non-reactive stubs — mutations don't
    // propagate and signal-based tests would all fail.
    conditions: ["browser", "development", "module", "import"],
  },
});
