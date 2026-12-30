const paths = {
  Explorer: "M6 5V2h9l4 4v11h-3M15 2v5h4M2 8h9l4 4v10H2zM11 8v5h4",
  Search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l7 7",
  Details: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.5",
  Preview: "M1 12Q12-4 23 12 12 28 1 12M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  Help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9c0-5 8-4 6 0-1 2-3 1-3 5m0 3v.2",
  Terminal: "M2 4h20v16H2zM6 9l3 3-3 3m6 0h5",
  "Activity History": "M3 11a9 9 0 1 1 1 6M3 5v6h6m3-5v6l4 2",
  Git: "M6 3v16M6 14q12 0 12-9M8 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M8 20a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  Manage:
    "M9 3l1-2h4l1 3 3 1 3-1 2 4-3 2v4l3 2-2 4-4-1-2 1-1 3h-4l-1-3-3-1-3 1-2-4 3-2v-4L1 8l2-4 4 1zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  Profile: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 19q7-10 14 0",
  folder: "M2 5h8l2 3h10v12H2zM2 10h20",
  file: "M5 2h9l5 5v15H5zM14 2v6h5",
  picture: "M2 4h20v16H2zM2 18l6-7 5 5 4-4 5 6M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
  text: "M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h5",
  "New Folder": "M11 20H2V5h8l2 3h9v4M2 10h18m-3 4v8m-4-4h8",
  "New File": "M11 22H4V2h9l5 5v5M13 2v6h5m-1 6v8m-4-4h8",
  "Copy To": "M8 8h12v14H8zM5 17H3V2h12v3",
  "Move To": "M3 4h10v4M3 4v16h10v-4M8 12h14m-5-5 5 5-5 5",
  "Open in VS Code": "M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18",
  Rename: "M3 17 17 3l4 4L7 21H3zM14 6l4 4M12 21h10",
  Delete: "M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7",
  "Swap Panes": "M3 7h17l-5-5M21 17H4l5 5",
  "Mirror Folder": "M3 5h18v14H3zM12 5v14M6 9h3v6H6zM15 9h3v6h-3z",
  "Compare Folders": "M2 5h8v14H2zM14 5h8v14h-8zM5 9h2m10 6h2",
  "Select Same Names": "M2 6l2 2 4-5M2 13l2 2 4-5M2 20l2 2 4-5M11 6h10m-10 7h10m-10 7h10",
  Refresh: "M4 11A8 8 0 1 1 5 17M4 4v7h7",
  libraries: "M3 4v16M8 4v16m5-16v16m3-15 5 14",
  star: "M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z",
  Home: "M2 11l10-9 10 9M5 10v11h5v-7h4v7h5V10",
  Back: "M21 12H3l7-7M3 12l7 7",
  Forward: "M3 12h18l-7-7m7 7-7 7",
  Up: "M12 21V3l-7 7m7-7 7 7",
  Single: "M2 4h20v16H2z",
  Vertical: "M2 4h20v16H2zM12 4v16",
  Horizontal: "M2 4h20v16H2zM2 12h20",
  left: "M2 4h20v16H2zM8 4v16M5 6v12",
  right: "M2 4h20v16H2zM16 4v16m3-14v12",
  bottom: "M2 4h20v16H2zM2 14h20M5 17h14",
  Layout: "M2 3h8v18H2zM14 3h8v7h-8zM14 14h8v7h-8z",
  List: "M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12",
  flat: "M3 4h15M3 9h12M3 14h17M3 19h14",
  branches: "M3 4h18M7 4v15h14M7 9h12M7 14h14",
  cards: "M2 3h20v18H2zM5 6h14v4H5zM5 14h5m-5 3h5m4-4h5v5h-5z",
  sections: "M3 5h18M6 12h12M9 19h6",
  concealed: "M3 3l18 18M3 13q3-7 9-7 6 0 10 7m-15 1 2 3m4-1 1 3m4-5 2 2",
  bell: "M4 18h16l-2-4V9a6 6 0 0 0-12 0v5zM10 21h4",
  filter: "M2 5h20l-8 9v6l-4 2v-8z",
  close: "M5 5l14 14M19 5 5 19",
  plus: "M4 12h16M12 4v16",
  down: "M5 9l7 7 7-7",
  next: "M9 5l7 7-7 7",
  more: "M4 12h.5M12 12h.5M20 12h.5",
  play: "M7 4l12 8-12 8z",
  link: "M10 7l3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3m1 9 0 0M8 16l8-8",
};
Object.assign(paths, {
  "Terminal Here": paths.Terminal,
  "Compare Files": paths["Copy To"],
  Synchronize: paths.Refresh,
  "Review selection": paths.Preview,
  Grid: paths.Layout,
  Icon: paths.Layout,
  Thumbnail: paths.picture,
  Tree: paths.Git,
});
function icon(key, n = 16) {
  return `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key === "more" ? 3 : cfg.icons === "Minimal" ? 1.2 : 1.65}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key] || paths.file}"/></svg>`;
}
function glyph(f) {
  const type = f.folder
    ? "folder"
    : /JPG|PNG|SVG/.test(ext(f))
      ? "picture"
      : ext(f) === "MP4"
        ? "play"
        : ext(f) === "ZIP"
          ? "libraries"
          : "text";
  return `<i class="glyph ${type}">${icon(type, 15)}</i>`;
}
// Procedural landscape prints: the same fictional file always has the same preview.
function art(f) {
  if (!f) return "";
  if (!/JPG|PNG|SVG|MP4/.test(ext(f)))
    return `<div class="paper">${glyph(f)}<strong>${esc(f.name)}</strong><small>${f.folder ? "Folder" : ext(f) + " document"}</small></div>`;
  const a = f.art,
    [sky, haze, sea, ink] = [
      ["#446489", "#f6ac80", "#637d93", "#182d40"],
      ["#79a6a0", "#ffe4ad", "#518789", "#12383a"],
      ["#244675", "#c3d9ed", "#447ca2", "#0d2545"],
      ["#704f77", "#ffbe8e", "#8c809b", "#2a263e"],
      ["#4b797e", "#e0eeeb", "#599cac", "#102e39"],
      ["#b16044", "#ffdb95", "#ab7158", "#412c35"],
    ][a % 6];
  const id = "sky" + uid(),
    x = 65 + ((a * 51) % 275);
  const ridge = (j) =>
    Array.from({ length: 46 }, (_, i) => {
      const y =
        124 +
        j * 15 +
        Math.sin(i * 0.23 + a + j) * 24 +
        Math.cos(i * 0.43 + a * 2) * 12 +
        Math.sin(i * 51 + j) * 5;
      return `${i * 9},${y.toFixed(1)}`;
    }).join(" ");
  return `<svg class="art" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-label="${esc(f.name)}"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".62" stop-color="${haze}"/><stop offset=".63" stop-color="${sea}"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs>
    <path fill="url(#${id})" d="M0 0H400V250H0z"/><circle cx="${x}" cy="98" r="21" fill="#fff8dc"/>
    ${[0, 1, 2].map((j) => `<polygon points="0,159 ${ridge(j)} 400,159" fill="${ink}" opacity="${0.3 + j * 0.24}"/>`).join("")}
    <path stroke="${haze}" opacity=".48" d="${Array.from({ length: 45 }, (_, i) => `M${(i * 77 + a) % 400} ${161 + i * 2}h${10 + (i % 7) * 4}`).join("")}"/>
    <path fill="${ink}" d="M0 250V${a % 2 ? 125 : 187}l49 18 35 8 72 34 40 5 53 21H400V${a % 2 ? 187 : 122}l-45 20-28 26-60 16-32 24z"/>
    <g transform="translate(${a % 2 ? 40 : 342},154)"><path fill="#fcf3da" d="M-7 15l3-48h8l4 48zM-5-39H5v7H-5z"/><path fill="${ink}" d="M-8-40l8-6 8 6zM-7-33H7v3H-7zM-2 15V6h4v9z"/><path fill="#cf6546" d="M-5-19H5v9H-5z"/></g></svg>`;
}
const ib = (title, ico, fn = () => run(title), cls = "", disabled = false) =>
  btn(title, fn, cls + " square", icon(ico), disabled);
const arrow = (label) => icon(label === "Back" ? "Back" : label === "Forward" ? "Forward" : "Up");
const more = (label, fn) => ib(label, "more", fn);
const command = (label, cls = "") => btn(label, () => run(label), cls, esc(label), disabled(label));
function measure() {
  const [w, h] =
    review.width === widths[0]
      ? [innerWidth, innerHeight - $("#review").offsetHeight]
      : review.width.split(" × ").map(Number);
  const vertical = s.split === "Vertical",
    split = s.split !== "Single",
    rail = 48;
  const inset = proposed() ? 0 : 20,
    divider = cfg.bar ? 34 : 5;
  const minimum = proposed() && vertical ? 640 + divider : 420;
  const limit = Math.max(0, w - rail - minimum);
  const sizes = s.sizes.map((n, i) => (s.docks[i] ? n : 0));
  let strip = 0;
  if (workbench()) {
    sizes[1] = Math.max(270, s.sizes[1]);
    if (limit < sizes[1]) {
      sizes[1] = 0;
      strip = 38;
    }
  }
  if (proposed()) {
    for (const i of workbench() ? [0, 1] : [1, 0]) if (sizes[0] + sizes[1] + strip > limit) sizes[i] = 0;
  } else if (w <= 900) {
    sizes[0] = sizes[1] = 0;
  } else {
    const left = sizes[0];
    for (const i of [1, 0]) if (sizes[i]) sizes[i] = Math.max(180, Math.min(sizes[i], limit - sizes[1 - i]));
    if (sizes[0] + sizes[1] > limit) {
      sizes[1] = 0;
      sizes[0] = Math.min(left, limit);
    }
  }
  sizes[2] = Math.min(sizes[2], Math.max(0, h - (s.split === "Horizontal" ? 385 : 270)));
  const space = w - rail - sizes[0] - sizes[1] - strip - inset - (vertical ? divider : 0);
  if (fly !== null && sizes[fly] && !(workbench() && fly === 1)) fly = null;
  return {
    w,
    h,
    sizes,
    strip,
    divider,
    vertical,
    split,
    space,
    inspector: cfg.layout === "Inspector" ? 34 : 0,
    width(i) {
      return (vertical ? Math.floor(space * (i ? 1 - s.ratio : s.ratio)) : space) - this.inspector;
    },
  };
}
function tabs(i) {
  const pane = s.panes[i];
  return `<div class="tabs row" data-tabs="${i}"><div class="row scrollx grow" data-scroll="tabs${i}">${pane.tabs
    .map(
      (
        t,
        k,
      ) => `<span draggable="true" data-tab="${i}:${k}" class="row tab ${k === pane.index ? "chosen" : ""}">
    ${btn(showPath(t.path), () => chooseTab(i, k), "grow", esc(leaf(t.path)))}${ib("Close tab " + leaf(t.path), "close", () => closeTab(i, k))}</span>`,
    )
    .join(
      "",
    )}</div>${ib("New Tab", "plus", () => openTab(current(i).path, i))}${cfg.tabActions ? more("Tab actions", () => run("Tab actions")) : ""}${cfg.closeSplit && view.split ? ib("Close split", "close", () => split("Single")) : ""}</div>`;
}
function crumbs(i) {
  const t = current(i),
    w = view.width(i),
    parts = t.path.split("/"),
    n = Math.max(1, Math.floor((w - (w > 560 ? 330 : w < 480 ? 110 : 225)) / 94));
  const compact = w < 480;
  const content = parts.map((part, k) => {
    const here = parts.slice(0, k + 1).join("/");
    return (
      btn(
        showPath(here),
        () => (k === parts.length - 1 ? editPath() : navigate(here, i)),
        "crumb",
        esc(part ? leaf(part) : "~"),
      ) + ib("Folders in " + leaf(here), "next", () => folderMenu(here))
    );
  });
  return `<div class="path row">${(!compact ? ["Back", "Forward", "Up", "Refresh"] : ["Up"]).map((k) => ib(k, k, () => run(k), "", disabled(k))).join("")}
    ${
      s.editPath && s.focus === i
        ? input("Edit path", s.pathDraft, (v) => (s.pathDraft = v), "pathInput")
        : `<div class="row crumbs grow">${
            n < parts.length
              ? more("Parent folders", () =>
                  popup(
                    parts.slice(0, -1).map((_, k) => {
                      const path = parts.slice(0, k + 1).join("/");
                      return [showPath(path), () => navigate(path, i)];
                    }),
                  ),
                )
              : ""
          }${content.slice(-n).join("")}</div>`
    }
    ${!view.inspector && !compact && cfg.visibility !== "Minimal" ? btn("Change view", () => run("File Lister"), "chip", icon(t.mode) + esc(t.mode) + icon("down", 11)) : ""}
    ${!view.inspector && w > 560 && cfg.visibility !== "Minimal" ? btn("Sort and organize", () => run("Presentation options"), "chip", esc(t.sort + " · " + t.org) + icon("down", 11)) : ""}
    ${proposed() && w >= 300 ? ib("Filter", "filter", () => (s.filterOpen = s.filterOpen === i ? null : i), t.filter ? "on" : "") : ""}
    ${!view.inspector && t.hidden ? ib("Toggle Hidden Items", "Preview", () => run("Toggle Hidden Items"), "on") : ""}
    ${view.inspector ? "" : more("Presentation options", () => run("Presentation options"))}</div>`;
}
function inspectorRail(i) {
  const tab = current(i);
  const modes = { List: "flat", Tree: "branches", Icon: "cards", Grid: "Layout", Thumbnail: "picture" };
  const organizations = {
    Sections: "sections",
    "Folders first": "folder",
    Mixed: "List",
    "Files first": "Copy To",
  };
  const group = (label, buttons) => `<div role="group" aria-label="${label}">${buttons}</div>`;
  const choices = (items, key) =>
    Object.entries(items)
      .map(([value, glyph]) =>
        btn(
          key === "mode" ? value + " view" : value,
          () => {
            tab[key] = value;
            if (key === "org") tab.collapsed = [];
          },
          "square",
          icon(glyph),
          false,
          tab[key] === value,
        ),
      )
      .join("");
  const hidden = btn(
    tab.hidden ? "Hide hidden items" : "Show hidden items",
    () => {
      run("Toggle Hidden Items");
      s.returnTo = tab.hidden ? "Hide hidden items" : "Show hidden items";
    },
    "square",
    icon(tab.hidden ? "Preview" : "concealed"),
    false,
    tab.hidden,
  );
  return `<div class="inspector column" data-scroll="inspector${i}" style="width:${view.inspector}px">
    ${group("View", choices(modes, "mode"))}
    ${group("Organize", choices(organizations, "org"))}
    ${group("Utility", hidden + more("More presentation options", presentation))}
  </div><div class="inspectorTip" role="tooltip" hidden></div>`;
}
function metadata(f, key) {
  if (key === "Name") return f.name;
  if (key === "Type") return ext(f);
  if (key === "Attributes") return f.folder ? "D" : "A";
  if (key === "Size") {
    if (f.folder && (s.calculated.includes(f.id) || (cfg.sizes !== "On request" && selected().includes(f))))
      return total(s.files.filter((c) => c.dir.startsWith(full(f))));
    return size(f.k);
  }
  const day = f.day - (key === "Created" ? 2 : 0);
  return cfg.dates === "Relative"
    ? `${21 - day} days ago`
    : cfg.dates === "ISO"
      ? `2026-12-${day} 14:36`
      : `Dec ${day}, 2026  2:36 PM`;
}
function columns(i, w) {
  const t = current(i),
    names = active("File List Columns");
  const defaults = [i ? 240 : 420, 170, i ? 170 : 220, 110, 200, 200, 110];
  if (!proposed() || t.manual)
    return names.map((name) => [name, t.widths[name] || defaults[columnNames.indexOf(name)]]);
  const priority = ["Name", "Size", "Modified", "Type", "Created", "Accessed", "Attributes"].filter((n) =>
    names.includes(n),
  );
  const visible = priority.slice(0, Math.max(w >= 232 ? 2 : 1, 1 + Math.floor((w - 122) / 148)));
  const widths = visible.slice(1).map((n) => [n, n === "Size" ? 80 : n === "Type" ? 76 : 148]);
  return [["Name", Math.max(140, w - widths.reduce((n, c) => n + c[1], 0) - 12)], ...widths];
}
function paneContent(i) {
  const t = current(i),
    sel = selected(i),
    w = view.width(i),
    list = listing(i),
    table = ["List", "Tree"].includes(t.mode);
  const expanded = cfg.visibility === "Expanded" || cfg.layout === "Balanced";
  const cols = columns(i, w),
    grid = cols.map((c) => c[1] + "px").join(" ");
  const tucked = active("File List Columns").length - cols.length;
  const info = (f) => columnNames.map((k) => metadata(f, k)).join(" · ");
  const renderFile = (f) => {
    const mark = s.compare ? diff(f, i) : "",
      inSet = workbench() && library().includes(f.id);
    const indent =
      t.mode === "Tree" ? Math.max(0, f.dir.split("/").length - t.path.split("/").length) * 16 : 0;
    const suffix = proposed() && !f.folder && f.name.length > 22 ? f.name.slice(-9) : "";
    const title = `<span class="filename row" style="padding-left:${indent}px">${t.mode === "Tree" && f.folder ? ib("Expand " + f.name, t.expanded.includes(f.id) ? "down" : "next", () => toggle(t.expanded, f.id)) : ""}
      ${glyph(f)}<span class="cut">${esc(f.name.slice(0, f.name.length - suffix.length))}</span>${suffix ? `<span class="suffix">${esc(suffix)}</span>` : ""}${inSet ? `<b class="teal" title="In active Library">◆</b>` : ""}</span>`;
    return `<div role="option" aria-selected="${t.sel.includes(f.id)}" draggable="true" data-entry="${f.id}" title="${esc(info(f))}" class="entry ${t.sel.includes(f.id) ? "selected" : ""} ${t.cursor === f.id ? "cursor" : ""} ${mark.split(" ")[0]}">
      ${mark && mark !== "Identical" ? `<b class="diff" title="${mark}">${mark === "Different" ? "≠" : i ? "R" : "L"}</b>` : ""}
      ${
        table
          ? cols
              .map(([name]) =>
                name === "Name" ? title : `<span class="cell ${name}">${metadata(f, name)}</span>`,
              )
              .join("")
          : `${t.mode === "Thumbnail" ? art(f) : glyph(f)}<span class="cut">${esc(f.name)}</span>${t.mode === "Grid" ? `<small>${size(f.k)} · ${metadata(f, "Modified")}</small>` : ""}`
      }</div>`;
  };
  const group = (title, items) => {
    const closed = t.collapsed.includes(title);
    return `${title ? btn(title, () => toggle(t.collapsed, title), "section", icon(closed ? "next" : "down", 12) + title + ` <small>${closed ? "" : items.length}</small>`) : ""}
      <div class="${table ? "lines" : "tiles " + t.mode}" style="--tile:${t.mode === "Thumbnail" ? s.thumb : 118}px">${items.map(renderFile).join("")}</div>`;
  };
  const body =
    t.org === "Sections" && t.mode !== "Tree"
      ? group(
          "Directories",
          list.filter((f) => f.folder),
        ) +
        group(
          "Files",
          list.filter((f) => !f.folder),
        )
      : group("", list);
  const error =
    t.path === "/Private"
      ? "Access denied"
      : s.limit === "Loading"
        ? "Reading folder…"
        : !list.length && !t.collapsed.length
          ? t.filter
            ? "No matching files"
            : "Empty folder"
          : "";
  return `<section class="pane ${s.focus === i ? "focused" : ""}" data-pane="${i}" aria-label="${i ? "Secondary" : "Primary"} pane" style="padding-inline-start:${view.inspector}px">
    ${view.inspector ? inspectorRail(i) : ""}
    ${tabs(i)}${crumbs(i)}
    ${
      expanded || s.filterOpen === i || t.filter
        ? `<div class="row controls">${input(
            "Filter file list",
            t.filter,
            (v) => {
              t.filter = v;
              s.filterOpen = i;
            },
            "filter" + i,
          )}${ib("Clear filter", "close", () => {
            t.filter = "";
            s.filterOpen = null;
          })}${expanded && !view.inspector ? ib("File Lister", "List") : ""}</div>`
        : ""
    }
    <div class="grow row body">
    <div class="listing grow" role="listbox" aria-multiselectable="true" aria-label="${esc(showPath(t.path))}" id="list${i}" tabindex="0" data-scroll="list${t.id}" style="--cols:${grid}">
    ${table ? `<div class="head">${cols.map(([name, width]) => `<div class="row ${name}">${btn("Sort by " + name, () => sortBy(name), "grow", name + (t.sort === name ? ` <em>${t.desc ? "↓" : "↑"}</em>` : ""))}<i data-column="${name}" data-size="${width}"></i></div>`).join("")}</div>` : ""}
    ${error ? `<div class="empty">${error}${error === "Access denied" ? command("Up") : error === "Reading folder…" ? command("Refresh") : ""}</div>` : body}</div></div>
    <div class="row foot"><span class="cut">${sel.length ? `${sel.length} ${commanderMode() ? "marked" : "selected"} · ${total(sel)}` : `${list.length} items`}</span>
    ${t.mode === "Thumbnail" ? `<input type="range" aria-label="Thumbnail size" min="64" max="256" value="${s.thumb}" ${change((v) => (s.thumb = +v))}>` : ""}
    <span class="grow"></span>    ${tucked ? btn("Temporarily hidden columns", () => run("Presentation options"), "subtle", "+" + tucked + (tucked === 1 ? " col" : " cols")) : ""}
    ${w > 350 ? "218 GB free" : ""}</div></section>`;
}
function tools(bar, compact = false) {
  const main = bar === "Main Toolbar",
    horizontal = main || !view.vertical;
  const labels = main ? cfg.labels === "Icons and labels" : horizontal && cfg.barLabels;
  const items = cfg.bars[bar],
    limit = main
      ? view.w - (compact ? 475 : proposed() ? 430 : 150)
      : horizontal
        ? view.space - 48
        : view.h - 210 - view.sizes[2];
  let used = 0;
  const buttons = items
    .map((item, k) => {
      const label = item.label,
        cmd = item.cmd;
      used += item.kind === "separator" ? 12 : labels ? 35 + label.length * 7 : 30;
      if (used > limit) return "";
      if (item.kind === "separator") return '<i class="sep"></i>';
      const directional = /[←→]/.test(cmd),
        from = cmd.endsWith("←") ? 1 : 0;
      const hint = directional
        ? `${cmd.split(" ")[0]} ${selected(from).length} from ${leaf(current(from).path)} to ${leaf(current(1 - from).path)}`
        : label;
      const glyph = directional
        ? `<span class="direction">${icon(cmd.startsWith("Copy") ? "Copy To" : "Move To", 14)}${icon(horizontal ? "Up" : from ? "Back" : "Forward", 13)}</span>`
        : icon(item.icon || cmd);
      return `<span data-tool="${k}" ${directional ? `data-from="${from}"` : ""}>${btn(hint, () => activateTool(bar, item), cmd === "Open in VS Code" && !cfg.approved.includes("code") ? "dot" : "", glyph + (labels ? esc(label) : "") + (item.kind === "menu" ? icon("down", 10) : ""), !s.custom && (!item.enabled || disabled(cmd)))}</span>`;
    })
    .join("");
  return `<div role="toolbar" aria-label="${bar}" data-bar="${bar}" class="tools ${horizontal ? "row" : "column"} ${main ? "mainTools" : "divider"}">${buttons}
    ${!main || used > limit ? more("More " + bar, () => toolsMenu(bar, items)) : ""}${main && s.custom ? btn("Done", () => (s.custom = false), "primary") : ""}</div>`;
}
function header() {
  const compact = cfg.placement === "Compact" && cfg.main,
    platform = review.platform;
  const controls =
    mac() || windows() || cfg.controls === "Show" || (cfg.controls === "Auto" && platform !== "Omarchy");
  const buttons = controls
    ? `<div class="window row ${mac() ? "mac" : ""}">${["Minimize", "Maximize", "Close window"].map((label, i) => btn(label, () => run(label), "", ["−", "□", "×"][i])).join("")}</div>`
    : "";
  const splitUI = ["Single", "Vertical", "Horizontal"]
    .map((mode) => ib(mode, mode, () => split(mode), s.split === mode ? "on" : ""))
    .join("");
  return `<header class="row">${mac() ? buttons : ""}<strong class="brand"><em>◆</em> Tycho</strong>
    ${
      view.w < 960 || compact
        ? btn("Menu", () => popup(Object.keys(menus).slice(0, 6)), "", icon("List"))
        : Object.keys(menus)
            .slice(0, 6)
            .map((k) => command(k))
            .join("")
    }
    ${compact ? tools("Main Toolbar", true) : ""}
    <div class="grow center">${btn("Go to Anything", () => run("Go to Anything"), "command", icon("Search", 14) + (compact ? "" : `<span class="cut">${esc(leaf(current().path))} <small>— ${esc(parent(current().path) || "~")}</small></span><kbd>${mac() ? "⌘" : "Ctrl+"}P</kbd>`))}</div>
    ${["Primary", "Panel", "Secondary"].map((name, k) => ib("Toggle " + name, ["left", "bottom", "right"][k], () => run("Toggle " + name), view.sizes[[0, 2, 1][k]] ? "on" : "")).join("")}
    ${ib("Layout", "Layout")}${!mac() ? buttons : ""}</header>
    ${
      !compact && cfg.main
        ? `<div class="row actionbar">${tools("Main Toolbar")}${
            proposed()
              ? `<div class="row grow contextual">${view.w >= 1100 && view.split ? `<div class="row route grow"><strong class="cut">${esc(leaf(current().path))}</strong><small>${selected().length} ${commanderMode() ? "marked" : "selected"}</small>${icon(view.vertical ? (s.focus ? "Back" : "Forward") : "bottom", 14)}<span class="cut">${esc(leaf(current(1 - s.focus).path))}</span></div>` : '<span class="grow"></span>'}
    ${enabled("peek") ? btn("Review selection", () => run("Review selection"), "chip", icon("Preview") + (view.w >= 1000 ? " Review" : ""), !selected().length) : ""}
    ${workbench() && view.strip ? btn("Add to active Library", () => gather(cfg.lib), "chip", icon("plus", 14) + " Collect", !selected().length) : ""}
    ${s.compare ? btn("Exit comparison", () => run("Exit comparison"), "accent") : view.w >= 900 ? btn("Compare Folders", () => run("Compare Folders"), "chip", icon("Compare Folders") + " Compare", !view.split) : ""}</div>`
              : ""
          }
    <div class="row segment">${splitUI}</div></div>`
        : ""
    }
    ${
      cfg.workspace
        ? `<div class="row controls scrollx">${active("File Lister")
            .map((name) => btn(name, () => run("Layout")))
            .join("")}</div>`
        : ""
    }`;
}
function rail() {
  return `<nav class="rail column" aria-label="Activity">${[0, 1, 2]
    .map(
      (i) =>
        `<div>${active("Activity Bar")
          .filter((k) => cfg.docks[k] === i)
          .map(
            (k) =>
              `<span data-module="${k}" draggable="true">${ib(k, cfg.moduleIcons[k] || k, () => toggleDock(k), s.docks[i] === k && (view.sizes[i] || fly === i) ? "active" : "")}</span>`,
          )
          .join(
            "",
          )}${i === 1 && proposed() ? btn("Library panel", () => run("Library panel"), "square" + (workbench() ? " active" : ""), icon("libraries"), false, workbench()) : ""}</div>`,
    )
    .join("")}
    <span class="grow"></span>${ib("Profile", "Profile", () => profileMenu())}${ib("Manage", "Manage", () => run("Manage"), cfg.personal && !cfg.access.includes("Personal Lua") ? "dot" : "")}</nav>`;
}
function tree() {
  const entry = (path, depth = 0) => {
    const child = s.files.filter((f) => f.dir === path && f.folder);
    const expanded = s.expanded.includes(path);
    return (
      `<div data-location="${esc(path)}" class="treeitem row ${current().path === path ? "selected" : ""}" style="padding-left:${depth * 13 + 4}px">
      ${child.length ? ib("Expand " + leaf(path), expanded ? "down" : "next", () => toggle(s.expanded, path)) : '<i style="width:19px"></i>'}
      ${btn(showPath(path), () => navigate(path), "grow", icon(path.startsWith("@") ? "libraries" : path ? "folder" : "Home", 15) + `<span class="cut">${esc(leaf(path))}</span>`)}</div>` +
      (expanded ? child.map((f) => entry(full(f), depth + 1)).join("") : "")
    );
  };
  const sections = {
    Places: ["", "/Pictures", "/Studio", "/Documents", "/Downloads"],
    Favorites: cfg.favoritesList,
    Recent: cfg.recent,
    Trash: ["/Trash"],
    Libraries: Object.keys(cfg.libs).map((n) => "@" + n),
  };
  return active("Explorer")
    .map(
      (
        title,
      ) => `<div class="row section">${btn(title, () => toggle(s.folded, title), "grow", icon(s.folded.includes(title) ? "next" : "down", 12) + (title === "Places" && windows() ? "This PC" : title))}
    ${title === "Libraries" ? ib("New Library", "plus") : title === "Favorites" ? ib("Add to Favorites", "plus") : ""}</div>
    ${s.folded.includes(title) ? "" : sections[title].map((path) => entry(path)).join("")}`,
    )
    .join("");
}
function shelf(strip = false) {
  const ids = library(),
    activeFiles = lookup(s.libSel);
  if (strip)
    return `<div class="strip">${btn(
      "Open Library " + cfg.lib,
      () => {
        s.showShelf = true;
        fly = 1;
      },
      "",
      icon("libraries") + esc(cfg.lib) + " · " + ids.length,
    )}</div>`;
  return `<div class="shelf column"><div class="row label">Library <span class="grow"></span>${ib("New Library", "plus")}${more("Library actions", libraryMenu)}${fly === 1 ? ib("Close Library", "close", () => (fly = null)) : ""}</div>
    ${btn("Switch Library", libraryMenu, "libraryTitle", icon("libraries", 19) + `<strong class="cut">${esc(cfg.lib)}</strong> <small>${ids.length}</small>` + icon("down", 13))}
    <div class="row shelfTools">${btn("Add selection", () => gather(cfg.lib), "primary grow", icon("plus", 14) + " Add selection", !selected().length)}${ib("Open Library in pane", "folder", () => navigate("@" + cfg.lib))}</div>
    <div class="grow scroller" data-scroll="shelf" data-library="true">${
      ids
        .map((id) => {
          const f = file(id);
          return `<div class="row member ${s.libSel.includes(id) ? "selected" : ""}">
      ${btn(
        f ? showPath(full(f)) : "Missing reference",
        (e) => {
          if (e.ctrlKey || e.metaKey) toggle(s.libSel, id);
          else s.libSel = [id];
        },
        "grow",
        `${art(f)}<span class="cut">${esc(f?.name || "Missing reference")}<small class="cut">${esc(f?.dir || "Not found")}</small></span>`,
      )}
      ${ib("Remove reference " + id, "close", () => removeRefs([id]))}</div>`;
        })
        .join("") || "<p>Add files here without moving the originals.</p>"
    }</div>
    ${activeFiles.length ? `<div class="row wrap scope"><b>${activeFiles.length} in Library</b>${btn("Locate", () => locate(activeFiles[0]))}${btn("Copy to…", () => transferForm(activeFiles, false))}${enabled("peek") ? ib("Review members", "Preview", () => peek(activeFiles)) : ""}</div>` : ""}
    <div class="foot row">${total(members())} · References only</div></div>`;
}
function searchPanel() {
  const o = s.searchOptions,
    t = current();
  t.filterOptions ??= {};
  const flags = (opt, filter = false) =>
    `<div class="row">${[["regex", "Use regex", ".*"], ["sensitive", "Match case", "Aa"], ["word", "Whole word", "ab"], ...(filter ? [["invert", "Invert match", "≠"]] : [])].map(([key, label, short]) => btn(label, () => (opt[key] = !opt[key]), opt[key] ? "on" : "chip", short)).join("")}</div>`;
  const found = lookup(s.results);
  if (o.tree) found.sort((a, b) => a.dir.localeCompare(b.dir));
  return `<div class="pad"><h4>Quick Filter</h4><div class="row">${input("Quick filter", t.filter, (v) => (t.filter = v), "quickFilter")}${ib("Clear filter", "close", () => (t.filter = ""))}</div>${flags(t.filterOptions, true)}
    <h4>Advanced search</h4>${input("Filenames to include", s.query, (v) => (s.query = v), "searchBox")}${field(o, "contents", "Search file contents")}${flags(o)}
    ${select(
      "Within",
      [
        ["", "Home"],
        [t.path, leaf(t.path)],
        [project, "North Coast"],
      ],
      s.searchDir,
      (v) => (s.searchDir = v),
    )}
    ${check("Include subdirectories", o.deep, (v) => (o.deep = v))}${check("View results as tree", o.tree, (v) => (o.tree = v))}
    ${btn("Advanced search options", () => (o.open = !o.open), "chip", icon(o.open ? "down" : "next") + " Type, size and dates")}
    ${
      o.open
        ? select(
            "Entry type",
            ["All", "Images", "Documents", "Files", "Folders"],
            s.searchType,
            (v) => (s.searchType = v),
          ) +
          `<div class="row">${field(o, "min", "Min", "number")}${field(o, "max", "Max", "number")}${pick(o, "unit", "Unit", "KB|MB|GB")}</div>` +
          ["Modified", "Created"]
            .map(
              (k) =>
                field(o, k + "After", k + " after", "date") + field(o, k + "Before", k + " before", "date"),
            )
            .join("") +
          btn("Clear filters", () => {
            s.searchOptions = { open: true, deep: true, unit: "KB" };
            s.searchType = "All";
          })
        : ""
    }
    <div class="row wrap">${btn("Search files", search, "primary", "Search")}${enabled("gather") ? command("Collect results") : ""}</div></div>
    ${found
      .map(
        (
          f,
          i,
        ) => `${o.tree && found[i - 1]?.dir !== f.dir ? `<div class="label">${esc(leaf(f.dir))}</div>` : ""}<div class="row">
      ${btn(showPath(full(f)), () => locate(f), "grow", glyph(f) + `<span class="cut">${esc(f.name)}<small class="cut">${esc(f.dir || "Home")}</small></span>`)}
      ${enabled("gather") ? ib("Add result", "plus", () => chooseLibrary([f.id])) : ""}</div>`,
      )
      .join("")}${s.searched && !found.length ? "<p>No matches</p>" : ""}`;
}
function panel(name) {
  const f = selected().at(-1) || file(current().cursor);
  if (name === "Explorer") return tree();
  if (name === "Search") return searchPanel();
  if (name === "Terminal") return terminalPanel();
  if (name === "Activity History")
    return (
      `<div class="row wrap">${command("Undo")}${command("Redo")}${btn("Clear history", () => {
        s.activity = [];
        s.unread = 0;
      })}</div>${input("Filter activity history", s.activityFilter, (v) => (s.activityFilter = v), "activityFilter")}` +
      (s.activity
        .filter((a) => matches(a, s.activityFilter))
        .map((a) => `<p>✓ ${esc(a)}</p>`)
        .join("") || "<p>No operations yet.</p>")
    );
  if (name === "Help") return manual(s);
  if (name === "Git") return "<p>Git provider unavailable.</p>";
  if (!f) return "<p>Select an item to inspect it.</p>";
  return `<div class="inspect">${name === "Preview" ? previewFile(f) : glyph(f)}<h3>${esc(f.name)}</h3><p>${esc(showPath(f.dir))}</p>
    ${columnNames
      .slice(1)
      .map((key) => `<div class="row"><small class="grow">${key}</small>${metadata(f, key)}</div>`)
      .join("")}
    ${f.folder ? command("Calculate Folder Sizes") : ""}${enabled("peek") ? command("Review selection") : ""}</div>`;
}
function dock(i, overlay = false) {
  const name = s.docks[i],
    bottom = i === 2,
    width = overlay ? Math.min(360, view.w - 80) : view.sizes[i];
  if (!overlay && !width) return "";
  const displayShelf = workbench() && i === 1 && (!overlay || s.showShelf || !name);
  const tabs = active("Activity Bar").filter((k) => cfg.docks[k] === i);
  const icons =
    cfg.dockLabels === "Icons" || (cfg.dockLabels === "Automatic" && width < tabs.length * 82 && !bottom);
  return `<aside data-dock="${i}" class="dock column dock${i} ${overlay ? "overlay" : ""}" style="${bottom ? "height" : "width"}:${width}px">
    ${
      displayShelf
        ? shelf()
        : name
          ? `<div class="dockhead row"><div class="row grow scrollx">${(i ? tabs : [name])
              .map((k) =>
                btn(
                  k,
                  () => {
                    s.docks[i] = k;
                    if (k === "Activity History") s.unread = 0;
                  },
                  k === name ? "chosen" : "",
                  i && icons ? icon(k) : `${cfg.dockLabels === "Icons and text" ? icon(k) : ""}${k}`,
                ),
              )
              .join("")}</div>
    ${more("Panel actions", () => dockMenu(name))}${ib("Hide " + name, "close", () => {
      if (overlay) fly = null;
      else s.docks[i] = null;
    })}</div>
    <div class="grow scroller" data-scroll="panel${i}">${panel(name)}</div>`
          : ""
    }
    ${!overlay ? `<i class="resize" data-resize="${i}"></i>` : ""}</aside>`;
}
function status() {
  const items = active("Status Bar"),
    sel = selected();
  const parts = {
    Profile: btn("Switch profile", profileMenu, "", icon("Profile", 14) + esc(s.profile)),
    Operations: s.busy
      ? btn("Cancel operation", () => cancelBusy(), "", "Working… ×")
      : "✓  No file operations",
    Keymap: commanderMode() ? "Commander" : "",
    "Go to": btn(
      "Go to Anything",
      () => run("Go to Anything"),
      "",
      icon("Search", 13) + (mac() ? "⌘P" : "Ctrl+P") + "  Go to…",
    ),
    Notifications: btn(
      "Activity History",
      () => toggleDock("Activity History"),
      "",
      icon("bell", 15) + (s.unread || ""),
    ),
    Selection: `${sel.length} · ${total(sel)}`,
    Sort: `${current().sort} / ${current().mode}`,
    "Git branch": "Git unavailable",
  };
  const fkeys = cfg.fkeys === "Always" || (cfg.fkeys === "With Commander" && commanderMode());
  return `${
    fkeys
      ? `<div class="row fkeys scrollx">${Array.from({ length: commanderMode() ? 8 : 10 }, (_, i) => {
          const key = (shift ? "Shift+" : "") + "F" + (i + (commanderMode() ? 2 : 1)),
            cmd = keys()[key];
          return btn(key, () => run(cmd), "grow", `<kbd>${key}</kbd>${esc(cmd || "")}`, !cmd);
        }).join("")}</div>`
      : ""
  }
    <footer class="row">${items
      .slice(0, 3)
      .map((k) => parts[k])
      .join(
        "",
      )}${s.compare ? btn("Reopen comparison", compareSummary, "", `${differenceFiles().length} differ`) : ""}${proposed() && s.compare ? command("Exit comparison") : ""}
    <span class="grow cut" id="hint"></span>${items
      .slice(3)
      .map((k) => parts[k])
      .join("")}</footer>`;
}
function workspace() {
  view = measure();
  return (
    header() +
    `<div class="row grow work">${rail()}${dock(0)}<div class="column grow">
    <div class="grow panes ${view.vertical ? "row" : "column"}" style="--ratio:${s.ratio};--divider:${view.divider}px">${paneContent(0)}
    ${view.split ? `<div class="bridge" data-resize="split">${cfg.bar ? tools("Pane Action Bar") : ""}</div>${paneContent(1)}` : ""}</div>${dock(2)}</div>
    ${view.strip ? shelf(true) : dock(1)}${fly !== null ? dock(fly, true) : ""}</div>` +
    status()
  );
}
