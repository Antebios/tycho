/**
 * Generates pruned Iconify collections for the built-in icon themes.
 *
 * The installed `@iconify-json/*` packages are large (vscode-icons alone is
 * 3.6 MB / 1567 icons). Shipping them whole would put megabytes of unused SVG
 * into the bundle, so this script emits a subset containing exactly the icons
 * the theme manifests reference — nothing more.
 *
 * The manifests are the source of truth: every `iconify://prefix:name` URI in
 * `src/mainview/iconThemes/` becomes one icon in the corresponding subset. A
 * reference to an icon the upstream collection does not have is a hard error,
 * because the alternative is a theme that silently renders holes.
 *
 * Run with `bun run icons:generate`. Output is committed so a normal build and
 * a fresh `bun install` need no extra step.
 */

import { getIcons } from "@iconify/utils";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const THEME_DIR = "src/mainview/iconThemes";
const OUT_DIR = join(THEME_DIR, "generated");

/** Matches the `iconify://prefix:name` URIs understood by iconAssetResolver. */
const ICONIFY_URI = /iconify:\/\/([a-z0-9][a-z0-9-]*):([a-z0-9][a-z0-9-]*)/g;

/**
 * Full (uncurated) icon sets for the toolbar icon picker's "Show all icons"
 * option, keyed by the upstream `@iconify-json/*` package name. Restricted to
 * the fonts a built-in *product* icon theme actually uses, and — for
 * `fluent-color`, which ships one drawing per pixel size — to the `-20`
 * variant already used throughout `fluentColor.ts`, so the picker offers one
 * icon per concept instead of six duplicate sizes.
 */
const FULL_ICON_SETS = {
  codicon: { filter: null },
  "fluent-color": { filter: (name) => name.endsWith("-20") },
};

function collectReferences() {
  const byPrefix = new Map();
  for (const entry of readdirSync(THEME_DIR, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".ts")) continue;
    const source = readFileSync(join(THEME_DIR, entry.name), "utf8");
    for (const [, prefix, name] of source.matchAll(ICONIFY_URI)) {
      if (!byPrefix.has(prefix)) byPrefix.set(prefix, new Set());
      byPrefix.get(prefix).add(name);
    }
  }
  return byPrefix;
}

function loadCollection(prefix) {
  const base = `node_modules/@iconify-json/${prefix}`;
  const icons = JSON.parse(readFileSync(join(base, "icons.json"), "utf8"));
  const info = JSON.parse(readFileSync(join(base, "info.json"), "utf8"));
  return { icons, info };
}

function main() {
  const references = collectReferences();
  if (references.size === 0) {
    console.error("No iconify:// references found under", THEME_DIR);
    process.exit(1);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const failures = [];
  const summary = [];

  for (const [prefix, names] of [...references].sort()) {
    const { icons, info } = loadCollection(prefix);
    const wanted = [...names].sort();

    // getIcons returns null when *any* name is unresolvable, so ask per-icon to
    // report every missing name at once rather than failing on the first.
    const missing = wanted.filter((name) => getIcons(icons, [name]) === null);
    if (missing.length > 0) {
      failures.push(`${prefix}: ${missing.join(", ")}`);
      continue;
    }

    const subset = getIcons(icons, wanted);
    // Keep provenance in the artefact itself; the licence surface reads it and
    // a reviewer looking at generated JSON can see where it came from.
    subset.info = {
      name: info.name,
      author: info.author,
      license: info.license,
      palette: info.palette === true,
    };

    const target = join(OUT_DIR, `${prefix}.json`);
    writeFileSync(target, `${JSON.stringify(subset)}\n`, "utf8");

    const kb = Math.round(Buffer.byteLength(JSON.stringify(subset)) / 1024);
    summary.push(
      `  ${prefix.padEnd(20)} ${String(wanted.length).padStart(4)} icons  ${String(kb).padStart(4)} KB  (of ${Object.keys(icons.icons).length})`,
    );
  }

  if (failures.length > 0) {
    console.error("Icons referenced by a theme but absent upstream:");
    for (const line of failures) console.error("  " + line);
    process.exit(1);
  }

  console.log("Generated icon subsets:");
  for (const line of summary) console.log(line);

  console.log("Generated full icon sets:");
  for (const [prefix, { filter }] of Object.entries(FULL_ICON_SETS)) {
    const { icons, info } = loadCollection(prefix);
    const names = Object.keys(icons.icons).filter((name) => !filter || filter(name));
    const subset = getIcons(icons, names);
    subset.info = {
      name: info.name,
      author: info.author,
      license: info.license,
      palette: info.palette === true,
    };

    const target = join(OUT_DIR, `${prefix}-full.json`);
    writeFileSync(target, `${JSON.stringify(subset)}\n`, "utf8");

    const kb = Math.round(Buffer.byteLength(JSON.stringify(subset)) / 1024);
    console.log(
      `  ${prefix.padEnd(20)} ${String(names.length).padStart(4)} icons  ${String(kb).padStart(4)} KB`,
    );
  }
}

main();
