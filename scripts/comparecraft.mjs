import { $ } from "bun";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const repo = "Antebios/comparecraft";
const github = `https://github.com/${repo}`;
const packageName = "@comparecraft/embedded";
const manifest = "src-tauri/Cargo.toml";
const read = file => readFileSync(file, "utf8");
const json = file => JSON.parse(read(file));
const filename = version => `comparecraft-embedded-${version}.tgz`;
const releaseUrl = version => `${github}/releases/download/v${version}/${filename(version)}`;
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const revisionPattern = /^[a-f0-9]{40}$/;

export function checkPackage(dir, pin) {
  const pkg = json(join(dir, "package.json"));
  assert.equal(pkg.name, packageName, "Wrong CompareCraft package");
  assert.equal(pkg.version, pin.version, "Embedded UI version mismatch");
  assert.equal(pkg.comparecraftRevision, pin.revision, "Embedded UI and Rust must use the same commit");
  assert.equal(pkg.tychoContract, 1, "This CompareCraft host contract needs a Tycho adapter update");
  assert.equal(pkg.peerDependencies?.["solid-js"], "^1.9.0", "The viewer must share Tycho's Solid runtime");
  assert.ok(!pkg.dependencies?.["solid-js"], "Do not install a second Solid runtime for the viewer");
  for (const file of ["index.js", "dist/index.js", "dist/index.d.ts", "dist/viewer.css", "dist/desktop.js", "dist/desktop.css"]) {
    assert.ok(readFileSync(join(dir, file)).length, `Empty CompareCraft entry: ${file}`);
  }
  assert.match(read(join(dir, "dist/index.js")), /from\s*["']solid-js\/web["']/, "The viewer must not bundle its own Solid runtime");
  assert.equal(read(join(dir, "dist/LICENSE")).replaceAll("\r\n", "\n"), read("src/assets/comparecraft-LICENSE.txt").replaceAll("\r\n", "\n"),
    "Review and update the CompareCraft MIT notice");
}

export function checkPins() {
  const pkg = json("package.json");
  const { version, revision } = pkg.comparecraft;
  assert.match(version, stable);
  assert.match(revision, revisionPattern);
  const url = releaseUrl(version);
  const lock = Bun.JSONC.parse(read("bun.lock"));
  assert.equal(pkg.devDependencies[packageName], url, "CompareCraft dependency does not match the pin");
  assert.equal(lock.workspaces[""].devDependencies[packageName], url, "Stale Bun lockfile");
  const entry = lock.packages[packageName];
  assert.ok(entry[0].endsWith(`@${url}`), "Unexpected CompareCraft lock URL");
  assert.match(entry.at(-1), /^sha512-[A-Za-z0-9+/]{86}==$/, "Missing package integrity");
  const dependency = Bun.TOML.parse(read(manifest)).dependencies.comparecraft;
  assert.deepEqual(dependency, { git: `${github}.git`, rev: revision, "default-features": false, features: ["reports"] },
    "Check the CompareCraft revision and allowed engine features");
  const engine = Bun.TOML.parse(read("src-tauri/Cargo.lock")).package.filter(p => p.name === "comparecraft");
  assert.deepEqual(engine.map(p => p.source), [`git+${github}.git?rev=${revision}#${revision}`], "Stale Cargo lockfile");
  return { pin: pkg.comparecraft, integrity: entry.at(-1) };
}

function check() {
  const { pin } = checkPins();
  checkPackage(`node_modules/${packageName}`, pin);
  console.log(`CompareCraft ${pin.version} (${pin.revision}) · release package`);
}

export function selectVersion(releases, current) {
  return releases.filter(r => !r.draft && !r.prerelease && r.tag_name.startsWith("v"))
    .filter(r => r.assets.some(asset => asset.name === filename(r.tag_name.slice(1))))
    .map(r => r.tag_name.slice(1))
    .filter(v => stable.test(v) && Bun.semver.order(v, current) > 0)
    .sort(Bun.semver.order).at(-1);
}

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Cannot fetch ${url}: HTTP ${response.status}`);
  return response;
}

async function newestVersion(api, pin) {
  let latest;
  for (let page = 1; ; page++) {
    const releases = await (await download(`${api}?per_page=100&page=${page}`)).json();
    const candidate = selectVersion(releases, pin.version);
    if (candidate && (!latest || Bun.semver.order(candidate, latest) > 0)) latest = candidate;
    if (releases.length < 100) return latest;
  }
}

async function update(requested) {
  const { pin } = checkPins();
  const api = `https://api.github.com/repos/${repo}/releases`;
  if (requested) assert.match(requested, stable, "Use a stable X.Y.Z version, not a branch or URL");
  const version = requested || await newestVersion(api, pin);
  if (!version || version === pin.version) {
    console.log(`No newer embedded release. Keeping ${pin.version} at ${pin.revision}.`);
    return;
  }
  const tag = `v${version}`;
  const release = await (await download(`${api}/tags/${tag}`)).json();
  assert.ok(release.tag_name === tag && !release.draft && !release.prerelease, `Expected stable release ${tag}`);
  const asset = release.assets.find(item => item.name === filename(version));
  assert.equal(asset?.browser_download_url, releaseUrl(version), `Missing ${filename(version)}`);
  const bytes = new Uint8Array(await (await download(releaseUrl(version))).arrayBuffer());
  assert.equal(`sha256:${createHash("sha256").update(bytes).digest("hex")}`, asset.digest, "GitHub asset digest mismatch");
  const integrity = `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
  const ref = `refs/tags/${tag}`;
  const refs = (await $`git ls-remote --tags ${github}.git ${ref} ${ref + "^{}"}`.text()).trim().split("\n");
  const revision = refs.at(-1).split("\t")[0];
  assert.match(revision, revisionPattern, `Cannot resolve tag ${tag}`);
  const files = ["package.json", "bun.lock", manifest, "src-tauri/Cargo.lock"];
  const originals = new Map(files.map(path => [path, read(path)]));
  try {
    const pkg = json("package.json");
    pkg.comparecraft = { version, revision };
    pkg.devDependencies[packageName] = releaseUrl(version);
    writeFileSync("package.json", `${JSON.stringify(pkg, null, 2)}\n`);
    writeFileSync(manifest, read(manifest).replace(`rev = "${pin.revision}"`, `rev = "${revision}"`));
    await $`bun install --ignore-scripts`;
    if (revision !== pin.revision) await $`cargo update --manifest-path ${manifest} -p comparecraft --precise ${revision}`;
    assert.equal(checkPins().integrity, integrity, "Bun did not lock the verified release asset");
    check();
  } catch (error) {
    for (const [path, contents] of originals) writeFileSync(path, contents);
    console.error("Restored the manifests and lockfiles. Run bun install --frozen-lockfile to restore dependencies.");
    throw error;
  }
  console.log(`Updated to ${tag}. Review both lockfiles and run bun run comparecraft:build.`);
}

if (import.meta.main) {
  const [action, version] = Bun.argv.slice(2);
  if (action === "check") check();
  else if (action === "update") await update(version);
  else throw new Error("Expected prepare, check or update [version]");
}
