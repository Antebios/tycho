import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import tailwindcss from "@tailwindcss/vite";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

// Pre-publication builds explicitly select a local, built CompareCraft package.
const viewer = process.env.TYCHO_COMPARECRAFT_UI;
const entries = viewer ? ["index.html", "compare.html"] : ["index.html"];
if (viewer) {
  const pkg = JSON.parse(readFileSync(resolve(viewer, "package.json"), "utf8"));
  if (pkg.name !== "@comparecraft/embedded" || pkg.version !== "0.11.0") {
    throw new Error("TYCHO_COMPARECRAFT_UI must point to @comparecraft/embedded 0.11.0.");
  }
}

const packageVersion = (
  JSON.parse(
    readFileSync(new URL("./package.json", import.meta.url), "utf8"),
  ) as { version: string }
).version;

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
  optimizeDeps: { entries, exclude: viewer ? [] : ["@comparecraft/embedded"] },
  resolve: viewer ? {
    alias: {
      "@comparecraft/embedded": resolve(viewer, "index.js"),
      "@comparecraft/desktop": resolve(viewer, "dist"),
    },
    dedupe: ["solid-js"],
  } : undefined,

  define: {
    "import.meta.env.TYCHO_COMPARECRAFT_ENABLED": JSON.stringify(Boolean(viewer)),
    __TYCHO_BUILD_INFO__: JSON.stringify({
      version: process.env.GitVersion_SemVer ?? packageVersion,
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
