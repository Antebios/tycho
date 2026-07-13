import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "happy-dom",
    globals: true,
  },
  resolve: {
    // Use the browser/reactive build of solid-js so createStore works correctly.
    conditions: ["browser", "development", "module", "import"],
  },
});
