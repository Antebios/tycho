const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const clone = structuredClone.bind(window);
const options = new URLSearchParams(location.hash.slice(1));
const designs = ["Current", "A · Folders first", "B · Selection workbench"];
const platforms = ["Omarchy", "Windows 11", "Linux", "macOS"];
const widths = ["Fit window", "1536 × 864", "960 × 864", "768 × 864", "720 × 480"];
const review = {
  design: Math.max(0, ["current", "a", "b"].indexOf(options.get("design") || "a")),
  platform: platforms.find((p) => p === options.get("os")) || platforms[0],
  scenario: scenarios.find((s) => s === options.get("scene")) || scenarios[0],
  width: widths[0],
  clean: options.has("capture"),
  light: options.has("light"),
  flags: Object.fromEntries(Object.keys(experiments).map((k) => [k, true])),
};
const proposed = () => review.design !== 0;
const workbench = () => proposed() && cfg.libraryPanel;
const enabled = (key) => proposed() && review.flags[key];
const windows = () => review.platform === "Windows 11";
const mac = () => review.platform === "macOS";
const linux = () => !windows() && !mac();
const osKey = () => (windows() ? "Windows" : mac() ? "macOS" : "Linux");
const home = () => (windows() ? "C:\\Users\\Alex" : mac() ? "/Users/alex" : "/home/alex");
const showPath = (path) =>
  path.startsWith("@")
    ? "Libraries / " + path.slice(1)
    : home() + path.replaceAll("/", windows() ? "\\" : "/");
const parsePath = (text) =>
  text.replaceAll("\\", "/").replace(home().replaceAll("\\", "/"), "").replace(/^~/, "").replace(/\/$/, "");
const leaf = (path) => path.split("/").pop()?.replace(/^@/, "") || "Home";
const parent = (path) => path.split("/").slice(0, -1).join("/");
const project = "/Pictures/North Coast",
  edits = project + "/Edits",
  delivery = "/Studio/Delivery";
let s,
  cfg,
  serial = 0,
  stack = [],
  menu = null,
  fly = null,
  drag = null,
  shift = false,
  view;
const uid = () => ++serial;
const current = (i = s.focus) => s.panes[i].tabs[s.panes[i].index];
const file = (id) => s.files.find((f) => f.id === id);
const full = (f) => f.dir + "/" + f.name;
const at = (path) => s.files.find((f) => full(f) === path);
const lookup = (ids) => ids.map(file).filter(Boolean);
const selected = (i = s.focus) => lookup(current(i).sel);
const library = () => cfg.libs[cfg.lib] || [];
const members = () => lookup(library());
const ext = (f) => (f.folder ? "Folder" : f.name.split(".").pop().toUpperCase());
const size = (k) => (k == null ? "—" : k >= 1024 ? (k / 1024).toFixed(1) + " MB" : Math.round(k) + " KB");
const total = (files) => size(files.reduce((sum, f) => sum + (f.k || 0), 0));
const commanderMode = () => cfg.keys === "Commander";
const columnNames = orderLists["File List Columns"];
const active = (category) => cfg.order[category].filter((key) => !cfg.hidden[category].includes(key));
const topDialog = () => stack.at(-1);
const initialValue = (value) => (typeof value === "string" ? value.replace(/^@/, "").split("|")[0] : value);
function toolbarItem(label) {
  return {
    id: uid(),
    label,
    kind: label === "-" ? "separator" : "button",
    enabled: true,
    icon: "",
    target: "Tycho command",
    cmd: label,
    children: [],
    launch: "Wait for exit",
    args: "",
    cwd: "",
    plugin: "",
    script: "",
  };
}
function defaults() {
  const settings = Object.fromEntries(
    Object.values(categories)
      .flat()
      .map(([id, , value]) => [id, initialValue(value)]),
  );
  return {
    ...settings,
    libraryPanel: false,
    theme: review.light ? "Tycho Light" : "Dense Power User",
    order: clone(orderLists),
    hidden: {
      "Activity Bar": ["Git"],
      Explorer: [],
      "Status Bar": ["Selection", "Sort", "Git branch"],
      "File List Columns": ["Created", "Accessed", "Attributes"],
      "File Lister": [],
      "Context Menu": [],
    },
    docks: {
      Explorer: 0,
      Search: 0,
      Details: 1,
      Preview: 1,
      Help: 1,
      Terminal: 2,
      "Activity History": 2,
      Git: 0,
    },
    moduleIcons: {},
    providers: {},
    overrides: {},
    aliases: {},
    hotlist: {},
    favoritesList: [edits, delivery, "/Studio/Brand", "/Downloads"],
    recent: [project, "/Documents", "/Studio/Brand"],
    libs: { "Coast selects": [], Reference: [] },
    lib: "Coast selects",
    groupsList: { Production: [edits, delivery, project] },
    shells: [
      { name: "System default", path: "", args: "" },
      { name: "PowerShell", path: "pwsh.exe", args: "" },
      { name: "Command Prompt", path: "cmd.exe", args: "" },
    ],
    shell: 0,
    bars: Object.fromEntries(
      Object.entries(initialBars).map(([bar, items]) => [bar, items.split("|").map(toolbarItem)]),
    ),
    extensions: [],
    themes: [],
    plugins: [],
    disabledPlugins: [],
    approved: [],
    access: [],
    saveMode: "Save",
  };
}
function newTab(path) {
  return {
    id: uid(),
    path,
    history: [path],
    pos: 0,
    sel: [],
    cursor: null,
    sort: "Name",
    desc: false,
    mode: "List",
    filter: "",
    hidden: false,
    org: cfg.organization,
    widths: {},
    expanded: [],
    collapsed: [],
  };
}
function fixture() {
  const files = [];
  const add = (dir, name, k, day = 18, art = 0, folder = false) =>
    files.push({ id: uid(), dir, name, k, day, art, folder });
  const folders = [
    "/Pictures",
    project,
    edits,
    "/Studio",
    delivery,
    "/Studio/Brand",
    "/Documents",
    "/Downloads",
    "/Music",
    "/Desktop",
    "/Trash",
    "/Empty",
    "/Private",
    "/Archive",
    "/Large set",
    project + "/RAW",
    project + "/Contact sheets",
    edits + "/Exports",
    edits + "/Panoramas",
    edits + "/Print proofs",
    delivery + "/Approved",
    delivery + "/Web",
    delivery + "/Print",
  ];
  for (const path of folders) add(parent(path), leaf(path), null, 14, 0, true);
  const names = [
    "01 • Headland.jpg",
    "02 • Blue hour.jpg",
    "03 • North light.jpg",
    "04 • Still water.jpg",
    "05 • Outpost.jpg",
    "06 • Low tide.jpg",
    "07 • Far shore.jpg",
    "08 • West ridge.jpg",
    "09 • The crossing.jpg",
    "10 • Sundown.jpg",
    "11 • Ice fields.jpg",
    "12 • First light.jpg",
    "13 • South pier.jpg",
    "14 • Inlet.jpg",
    "15 • Fjord.jpg",
    "16 • Dunes.jpg",
    "17 • Sea mist.jpg",
    "18 • Lookout.jpg",
    "19 • The bay.jpg",
    "20 • Winter sun.jpg",
  ];
  names.forEach((name, i) => {
    const k = 2200 + ((i * 3517 + 2047) % 8700);
    add(edits, name, k, 19 - (i % 5), i + 1);
    if (i % 5 !== 3)
      add(delivery, name, i % 3 ? k - 410 : k, i % 3 ? 13 : 19 - (i % 5), i % 3 ? i + 4 : i + 1);
    if (i < 5) add(project + "/RAW", name, 25932 + i * 76, 12, i + 2);
  });
  for (const [dir, items] of [
    [
      edits,
      [
        "Brief.md",
        "Coast selects.zip",
        "Contact sheet.pdf",
        "Credits.txt",
        "Field notes.md",
        "Manifest.json",
        "Map.svg",
        "Project.toml",
        "Release.csv",
        "Sequence.mp4",
        ".catalog",
      ],
    ],
    [
      delivery,
      [
        "Brief.md",
        "Checklist.md",
        "Coast selects.zip",
        "License.txt",
        "Manifest.json",
        "North coast.pdf",
        "README.md",
        "Shot list.csv",
        "Social clips.mp4",
        "Web package.zip",
      ],
    ],
    ["/Studio/Brand", ["Cover.png", "Logo.svg", "Guidelines.pdf", "Palette.json"]],
    ["/Downloads", ["Releases.zip", "Field notes.md", "Theme.vsix"]],
    ["/Documents", ["Itinerary.md", "Field notes.md", "Notes.txt"]],
    [edits + "/Exports", ["Headland.png", "Blue hour.png"]],
  ]) {
    items.forEach((name, i) => add(dir, name, 12 + i * 47, dir === delivery ? 11 : 17, i + 2));
  }
  for (let i = 0; i < 250; i++)
    add(
      "/Large set",
      `North-Coast_contact-sheet_production-version_${String(i).padStart(3, "0")}.jpg`,
      1320 + i,
      10 + (i % 8),
      i,
    );
  return files;
}
function reset() {
  serial = 0;
  stack = [];
  menu = fly = drag = null;
  const files = fixture();
  cfg = defaults();
  cfg.libraryPanel = review.design === 2;
  const pane = (a, b) => ({ tabs: [newTab(a), newTab(b)], index: 0, closed: [] });
  s = {
    files,
    focus: 0,
    panes: [pane(edits, project), pane(delivery, "/Studio/Brand")],
    split: "Vertical",
    ratio: 0.5,
    docks: ["Explorer", null, null],
    last: ["Explorer", "Preview", "Terminal"],
    sizes: [260, 320, 222],
    folded: ["Recent", "Trash"],
    expanded: ["/Pictures", project, "/Studio"],
    thumb: 116,
    profile: "Default",
    profiles: { Default: cfg, Minimal: defaults() },
    activity: [],
    unread: 0,
    undo: [],
    redo: [],
    clip: [],
    copied: "",
    compare: null,
    query: "",
    searchDir: "",
    searchType: "All",
    searchDate: "Any date",
    results: [],
    searchOptions: { deep: true, unit: "KB" },
    terms: [],
    term: 0,
    link: null,
    libSel: [],
    custom: false,
    editPath: false,
    calculated: [],
    busy: null,
    limit: "",
    notice: "",
    scene: review.scenario,
  };
  s.profiles.Minimal.main = false;
  const picks = files.filter((f) => f.dir === edits && f.name.endsWith(".jpg"));
  current().sel = [picks[1].id, picks[2].id, picks[4].id];
  current().cursor = picks[1].id;
  cfg.libs[cfg.lib] = [
    picks[0].id,
    picks[3].id,
    at("/Studio/Brand/Cover.png").id,
    at("/Documents/Field notes.md").id,
  ];
  cfg.libs.Reference = [picks[7].id];
  s.reveal = true;
}
function entries(tab) {
  if (tab.path.startsWith("@")) return lookup(cfg.libs[tab.path.slice(1)] || []);
  return s.files.filter((f) => f.dir === tab.path);
}
function diff(f, i) {
  const match = entries(current(1 - i)).find((other) => other.name === f.name);
  if (!match) return i ? "Right only" : "Left only";
  return f.k !== match.k ||
    f.folder !== match.folder ||
    (s.compare?.content ? f.art !== match.art : f.day !== match.day)
    ? "Different"
    : "Identical";
}
function listing(i = s.focus) {
  const t = current(i);
  let items = entries(t).filter(
    (f) => (t.hidden || !f.name.startsWith(".")) && (!s.compare?.hide || diff(f, i) !== "Identical"),
  );
  if (t.filter) {
    try {
      const re = expression(t.filter, t.filterOptions || { regex: true });
      items = items.filter((f) => re.test(f.name) !== !!t.filterOptions?.invert);
    } catch (error) {
      if (error instanceof SyntaxError) return [];
      throw error;
    }
  }
  const value = (f) =>
    ({
      Name: f.name,
      Type: ext(f),
      Modified: f.day,
      Created: f.day,
      Accessed: f.day,
      Size: f.k ?? 0,
      Attributes: f.folder ? "D" : "A",
    })[t.sort];
  items.sort((a, b) => {
    if (a.folder !== b.folder && t.org !== "Mixed")
      return (a.folder ? -1 : 1) * (t.org === "Files first" ? -1 : 1);
    return (
      (typeof value(a) === "number" ? value(a) - value(b) : value(a).localeCompare(value(b))) *
      (t.desc ? -1 : 1)
    );
  });
  if (t.org === "Sections")
    items = items.filter((f) => !t.collapsed.includes(f.folder ? "Directories" : "Files"));
  if (t.mode === "Tree") {
    const expand = (f) => [
      f,
      ...(t.expanded.includes(f.id) ? s.files.filter((child) => child.dir === full(f)).flatMap(expand) : []),
    ];
    items = items.flatMap(expand);
  }
  return items;
}
function keys() {
  const map = { ...bindings, ...(commanderMode() ? commander : {}), ...cfg.overrides };
  if (mac()) {
    delete map["Ctrl+H"];
    delete map["Ctrl+Y"];
    map["Ctrl+Shift+."] = "Toggle Hidden Items";
  }
  map[windows() ? "Alt+F4" : "Ctrl+Q"] = "Quit";
  return Object.fromEntries(Object.entries(map).filter(([, v]) => v));
}
function commands() {
  return [
    ...new Set([
      ...Object.values(menus).flatMap((m) => m.split("|")),
      ...Object.values(bindings),
      ...Object.values(commander),
      ...Object.values(initialBars).flatMap((m) => m.split("|")),
      ...orderLists["Activity Bar"],
      "Main Toolbar",
      "Pane Action Bar",
      "New Profile",
      "New Empty Profile",
      "New Library",
      "Appearance",
      "File Lister settings",
      "Save Tab Group",
      "Focus primary",
      "Focus secondary",
      "Single",
      "Vertical",
      "Horizontal",
      ...columnNames.map((c) => "Sort by " + c),
      "Toggle Sort Direction",
      ...["layout", "visibility", "density", "organization"].flatMap((k) => {
        const [, label, choices] = categories["File Lister"].find(([key]) => key === k);
        return choices.split("|").map((choice) => label + ": " + choice);
      }),
      "Link terminal",
      "Collect results",
    ]),
  ].filter((item) => item !== "-" && available(item));
}
function available(name) {
  if (name === "Library panel") return proposed();
  const key = {
    "Review selection": "peek",
    "Restore selection": "restore",
    "Link terminal": "link",
    "Collect results": "gather",
  }[name];
  return !key || enabled(key);
}
function notice(message) {
  const el = $("#notice");
  el.textContent = message;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => (el.textContent = ""), 3400);
}
function activity(message) {
  s.suspended = null;
  s.activity.unshift(message);
  s.activity = s.activity.slice(0, cfg.retention);
  s.unread++;
  notice(message);
}
function linkedTerm() {
  return enabled("link") && s.link && s.terms.find((term) => term.id === s.link.term);
}
function navigate(path, i = s.focus, history = true) {
  if (path !== "" && !at(path)?.folder && !(path.startsWith("@") && Object.hasOwn(cfg.libs, path.slice(1))))
    return notice("Folder not found • " + showPath(path));
  const t = current(i);
  if (history && path !== t.path) {
    t.history.splice(t.pos + 1, Infinity, path);
    t.pos++;
  }
  Object.assign(t, { path, sel: [], cursor: null, filter: "", collapsed: [] });
  s.compare = null;
  s.editPath = false;
  s.focus = i;
  s.reveal = true;
  cfg.recent = [path, ...cfg.recent.filter((p) => p !== path)].slice(0, 8);
  if (cfg.follow === "Keep following") {
    s.folded = s.folded.filter((name) => name !== (path.startsWith("@") ? "Libraries" : "Places"));
    for (let dir = parent(path); dir; dir = parent(dir)) if (!s.expanded.includes(dir)) s.expanded.push(dir);
  }
  const term = linkedTerm();
  if (term && s.link.tab === t.id) {
    if (path.startsWith("@") || path === "/Private")
      notice("Linked terminal stays in its last accessible physical folder.");
    else term.path = path;
  }
}
function openTab(path, i = s.focus) {
  const pane = s.panes[i];
  pane.index = pane.tabs.push(newTab(path)) - 1;
  s.focus = i;
  s.compare = null;
  s.reveal = true;
}
function toggle(list, value) {
  if (list.includes(value)) list.splice(list.indexOf(value), 1);
  else list.push(value);
}
function mark(i, id, event = {}) {
  const tab = current(i),
    ids = listing(i).map((f) => f.id);
  s.focus = i;
  if (event.shiftKey && ids.includes(tab.anchor)) {
    const ends = [ids.indexOf(tab.anchor), ids.indexOf(id)].sort((a, b) => a - b);
    tab.sel = ids.slice(ends[0], ends[1] + 1);
  } else {
    if (event.ctrlKey || event.metaKey) toggle(tab.sel, id);
    else tab.sel = [id];
    tab.anchor = id;
  }
  tab.cursor = id;
}
