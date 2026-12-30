import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import tailwindcss from "@tailwindcss/vite";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const host = process.env.TAURI_DEV_HOST;

const manifest = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const local = process.env.TYCHO_COMPARECRAFT_UI;
if (local && process.env.CI) throw new Error("CI must use the pinned CompareCraft UI.");
const viewer = resolve(local || "node_modules/@comparecraft/embedded");
const pkg = JSON.parse(readFileSync(resolve(viewer, "package.json"), "utf8"));
// Upstream stamps the release version at pack time, not in the source checkout.
const matchesVersion = pkg.version === manifest.comparecraft.version ||
  (local && execFileSync("git", ["rev-parse", "HEAD"], { cwd: viewer, encoding: "utf8" }).trim() === manifest.comparecraft.revision);
if (pkg.name !== "@comparecraft/embedded" || !matchesVersion || pkg.tychoContract !== 1 ||
    (!local && pkg.comparecraftRevision !== manifest.comparecraft.revision)) {
  throw new Error("Incompatible CompareCraft UI. Run bun install --frozen-lockfile and bun run comparecraft:check.");
}
const entries = ["index.html", "compare.html"];

function resolveCommit(): string {
  const environmentCommit =
    process.env.GitVersion_ShortSha ?? process.env.CI_COMMIT_SHORT_SHA;
  if (environmentCommit) return environmentCommit;

  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], {
      encoding: "utf8",
    }).trim();
  } catch {
    return "Unavailable";
  }
}

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => ({
  plugins: [tailwindcss(), solid()],
  // These are raw sandbox assets, not browser modules for Vite to prebundle.
  optimizeDeps: { entries, exclude: ["@comparecraft/desktop"] },
  resolve: {
    alias: {
      "@comparecraft/embedded": resolve(viewer, "index.js"),
      "@comparecraft/desktop": resolve(viewer, "dist"),
    },
    dedupe: ["solid-js"],
  },

  define: {
    __TYCHO_BUILD_INFO__: JSON.stringify({
      version: process.env.GitVersion_SemVer ?? manifest.version,
      comparecraft: `${pkg.version} · ${local ? "local UI" : manifest.comparecraft.revision.slice(0, 12)}`,
      commit: resolveCommit(),
      builtAt: new Date().toISOString(),
      target: `${process.env.TAURI_ENV_PLATFORM ?? process.platform}-${process.env.TAURI_ENV_ARCH ?? process.arch}`,
      profile: mode,
    }),
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    // Tauri APIs remain lazy in web-mode components. Their internal webview
    // module imports the same entries eagerly, so Rollup cannot split them.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      input: entries,
      onwarn(warning, warn) {
        if (
          warning.message.includes("is dynamically imported by") &&
          warning.message.includes("@tauri-apps/api/")
        ) {
          return;
        }
        warn(warning);
      },
    },
  },
}));
