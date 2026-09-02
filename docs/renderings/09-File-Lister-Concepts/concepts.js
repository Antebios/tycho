const directories = [
  ["src", "Folder", "Jul 29, 11:28 PM", "—"],
  ["src-tauri", "Folder", "Jul 29, 11:19 PM", "—"],
  ["packages", "Folder", "Jul 28, 6:04 PM", "—"],
  ["tests", "Folder", "Jul 29, 10:51 PM", "—"],
  ["docs", "Folder", "Jul 29, 9:46 PM", "—"],
  ["public", "Folder", "Jul 27, 4:20 PM", "—"],
  [".github", "Hidden folder", "Jul 29, 8:12 PM", "—", true],
  [".vscode", "Hidden folder", "Jul 26, 2:33 PM", "—", true],
];
const files = [
  ["AGENTS.md", "Markdown", "Jul 29, 9:52 PM", "5.8 KB"],
  ["README.md", "Markdown", "Jul 29, 8:31 PM", "9.2 KB"],
  ["package.json", "JSON", "Jul 29, 7:44 PM", "2.6 KB"],
  ["bun.lock", "Lock file", "Jul 29, 7:44 PM", "96.4 KB"],
  ["vite.config.ts", "TypeScript", "Jul 28, 3:11 PM", "1.1 KB"],
  ["playwright.config.ts", "TypeScript", "Jul 27, 7:25 PM", "1.8 KB"],
  ["tsconfig.json", "JSON", "Jul 24, 1:08 PM", "774 B"],
  [
    "A deliberately long project handoff filename for truncation testing.md",
    "Markdown",
    "Jul 22, 9:04 AM",
    "28.1 KB",
  ],
  [".gitignore", "Hidden file", "Jul 19, 12:40 PM", "412 B", true],
  [".env.example", "Hidden file", "Jul 18, 5:16 PM", "238 B", true],
];
function entryRow(entry, isDir, index) {
  const [name, type, modified, size, hidden] = entry;
  const selected = !isDir && index === 1 ? " selected" : "";
  return `<div class="entry-row ${isDir ? "dir" : "file"}${selected}${hidden ? " hidden hidden-only" : ""}">
    <div class="name"><span class="entry-icon">${isDir ? "▰" : "◆"}</span><span class="filename">${name}</span></div>
    <div class="meta">${type}</div><div class="meta mono">${modified}</div><div class="meta mono">${size}</div>
  </div>`;
}
function sectionMarkup(label, entries, isDir) {
  const visible = entries.filter((item) => !item[4]).length;
  return `<section class="section ${isDir ? "directories" : "files"}">
    <div class="section-heading"><span>⌄</span><span>${label}</span><span class="count">${visible}<span class="hidden-inline"> / ${entries.length}</span></span><span class="section-sort">Name ↑</span></div>
    ${entries.map((entry, index) => entryRow(entry, isDir, index)).join("")}
  </section>`;
}
function listMarkup() {
  return `<div class="column-head"><div>Name ↑</div><div>Type</div><div>Modified</div><div>Size</div></div>${sectionMarkup("Directories", directories, true)}${sectionMarkup("Files", files, false)}`;
}
function treeMarkup() {
  return `<div class="tree-group depth-0">⌄ Directories <span class="count">6</span></div>
    <div class="tree-node"><div class="tree-line depth-1"><span class="entry-icon" style="color:var(--folder)">▾</span><span>src</span></div>
      <div class="tree-group depth-2">⌄ Directories <span class="count">3</span></div>
      <div class="tree-line depth-3"><span class="entry-icon" style="color:var(--folder)">▸</span><span>assets</span></div>
      <div class="tree-line depth-3"><span class="entry-icon" style="color:var(--folder)">▸</span><span>mainview</span></div>
      <div class="tree-line depth-3"><span class="entry-icon" style="color:var(--folder)">▸</span><span>types</span></div>
      <div class="tree-group depth-2">⌄ Files <span class="count">3</span></div>
      <div class="tree-line depth-3 selected"><span class="entry-icon">◆</span><span>App.tsx</span></div>
      <div class="tree-line depth-3"><span class="entry-icon">◆</span><span>App.css</span></div>
      <div class="tree-line depth-3"><span class="entry-icon">◆</span><span>index.tsx</span></div>
    </div>
    <div class="tree-line depth-1"><span class="entry-icon" style="color:var(--folder)">▸</span><span>src-tauri</span></div>
    <div class="tree-line depth-1"><span class="entry-icon" style="color:var(--folder)">▸</span><span>packages</span></div>
    <div class="tree-line depth-1"><span class="entry-icon" style="color:var(--folder)">▸</span><span>tests</span></div>
    <div class="tree-group depth-0">⌄ Files <span class="count">8</span></div>
    <div class="tree-line depth-1"><span class="entry-icon">◆</span><span>AGENTS.md</span></div>
    <div class="tree-line depth-1"><span class="entry-icon">◆</span><span>package.json</span></div>`;
}
function fillFixtures() {
  document
    .querySelectorAll("[data-list-fixture]")
    .forEach((node) => (node.innerHTML = listMarkup()));
  document
    .querySelectorAll("[data-tree-fixture]")
    .forEach((node) => (node.innerHTML = treeMarkup()));
}
function setState(state) {
  const shell = document.querySelector(".app-shell");
  shell.classList.remove(
    "show-hidden",
    "state-split",
    "state-tree",
    "state-narrow",
  );
  if (state === "hidden") shell.classList.add("show-hidden");
  if (state === "split") shell.classList.add("state-split");
  if (state === "tree") shell.classList.add("state-tree");
  if (state === "narrow") shell.classList.add("state-narrow");
  document
    .querySelectorAll(".state-btn")
    .forEach((button) =>
      button.classList.toggle("active", button.dataset.state === state),
    );
  document
    .querySelectorAll(".state-label")
    .forEach(
      (label) =>
        (label.textContent =
          state === "default"
            ? "Compact · Minimal controls"
            : state[0].toUpperCase() + state.slice(1)),
    );
}
document.addEventListener("DOMContentLoaded", () => {
  fillFixtures();
  document
    .querySelectorAll(".state-btn")
    .forEach((button) =>
      button.addEventListener("click", () => setState(button.dataset.state)),
    );
  setState("default");
});
