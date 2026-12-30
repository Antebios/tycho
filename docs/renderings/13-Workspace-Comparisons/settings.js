const mainBar = "Main Toolbar",
  paneBar = "Pane Action Bar";
const fieldList = (name) => [
  ...categories[name].map((row) => row[1]),
  ...(extraFields[name] || "").split("|"),
  ...(orderLists[name] || []),
];
const matches = (value, q = "") =>
  q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((word) => value.toLowerCase().includes(word));
const headings = ["Workspace", "Interface", "Advanced"];
function applySetting(id, value) {
  cfg[id] = value;
  if (id === "theme") review.light = value === "Tycho Light";
  if (id === "source") {
    if (value === "System") review.light = matchMedia("(prefers-color-scheme: light)").matches;
    if (value === "Omarchy") review.light = false;
    if (value === "Tycho") review.light = cfg.theme === "Tycho Light";
  }
}
function setting(row) {
  const [id, label, type, min, max] = row;
  if (id === "controls" && !linux()) return "";
  const set = (v) => applySetting(id, v);
  if (id === "accent")
    return `<div class="row wrap">${btn("Feedback color", () => systemPicker("Color", (v) => set(v)), "chip", "Feedback color · " + esc(cfg.accent))}${btn("Use theme accent", () => set("Theme accent"))}</div>`;
  if (typeof type === "boolean") return check(label, cfg[id], set);
  if (typeof type === "number")
    return `<label>${label}<input aria-label="${label}" type="number" value="${cfg[id]}" min="${min}" max="${max}" step="${id === "lineHeight" ? 0.1 : 1}" ${change(
      (v) => {
        if (+v < min || +v > max || !v) return notice(`Use a value from ${min} to ${max}.`);
        set(+v);
      },
    )}></label>`;
  if (type.startsWith("@")) return field(cfg, id, label);
  const values = type.split("|").filter((v) => v !== "Omarchy" || review.platform === "Omarchy");
  if (id === "theme") values.push(...cfg.themes, ...cfg.extensions.filter((n) => /theme/i.test(n)));
  if (id === "files") values.push(...cfg.extensions.filter((n) => /icons/i.test(n)));
  if (id === "icons") values.push(...cfg.extensions.filter((n) => /product/i.test(n)));
  return select(label, values, cfg[id], set);
}
function reorder(list, index, move) {
  const target = index + move;
  if (target >= 0 && target < list.length) list.splice(target, 0, ...list.splice(index, 1));
}
function orderEditor(name) {
  const items = cfg.order[name];
  if (!items) return "";
  return `<h4>${name === "File Lister" ? "Workspace toolbar groups" : name === "Context Menu" ? "Providers" : name === "File List Columns" ? "Column order" : name}</h4>${items
    .map(
      (key, i) => `<div class="row settingRow" draggable="true" data-order="${i}">
    ${check(key, !cfg.hidden[name].includes(key), () => toggle(cfg.hidden[name], key), key === "Name" || key === "Tycho actions")}
    ${name === "Activity Bar" ? ib("Icon for " + key, cfg.moduleIcons[key] || key, () => iconPicker((v) => (cfg.moduleIcons[key] = v))) : ""}
    ${name === "Context Menu" ? select(key + " presentation", ["Inherit", "Inline", "Submenu", "Hidden"], cfg.providers[key] || "Inherit", (v) => (cfg.providers[key] = v)) : ""}
    ${["Status Bar", "File Lister", "Context Menu"].includes(name) ? "" : btn("Move " + key + " up", () => reorder(items, i, -1), "", "↑", i === 0) + btn("Move " + key + " down", () => reorder(items, i, 1), "", "↓", i === items.length - 1)}</div>`,
    )
    .join("")}`;
}
function settings(name = "General") {
  const d = dialog(
    "Settings",
    () => {
      const cats = Object.keys(categories),
        hits = cats.filter((c) => matches(c + " " + fieldList(c).join(" "), d.q));
      const cat = d.category;
      return `<div class="settings row"><nav class="scroller" data-scroll="settingsNav">${input(
        "Search settings",
        d.q,
        (v) => {
          d.q = v;
          d.hit = 0;
        },
        "settingSearch",
      )}
      ${
        hits
          .map(
            (
              c,
              i,
            ) => `${[0, 5, 14].includes(cats.indexOf(c)) && !d.q ? `<div class="label">${headings[[0, 5, 14].indexOf(cats.indexOf(c))]}</div>` : ""}
      ${btn(c, () => category(c), c === cat || (d.q && i === d.hit) ? "chosen" : "", icon({ General: "Manage", Appearance: "Preview", Explorer: "folder", Terminal: "Terminal", "Tab Groups": "Explorer", "Activity Bar": "left", Keyboard: "List", "Status Bar": "bottom", "File Lister": "List", "Main Toolbar": "Layout", "Pane Action Bar": "Vertical" }[c] || "Details", 14) + esc(c))}
      ${
        d.q
          ? fieldList(c)
              .filter((l) => l && matches(l, d.q))
              .map((l) => btn(l, () => category(c, l), "result"))
              .join("")
          : ""
      }`,
          )
          .join("") || "<p>No settings found</p>"
      }</nav>
      <div class="scroller grow settingsBody" data-scroll="settings${cat}"><div class="row"><h3 class="grow">${cat}</h3>${proposed() ? `<small>Profile · ${esc(s.profile)}</small>` : ""}</div>
      ${
        proposed() && categories[cat].length > 4
          ? `<div class="row wrap jump">${categories[cat]
              .filter((_, i) => i % 3 === 0)
              .map(([, l]) => btn(l, () => (s.highlight = l), "chip"))
              .join("")}</div>`
          : ""
      }
      <div class="${[mainBar, paneBar].includes(cat) ? "toolbarFields" : ""}">${categories[cat].map(setting).join("")}</div>${orderEditor(cat)}${categoryDetails(d, cat)}
      ${
        ["Diagnostics", "Extensions", "Tab Groups", mainBar, paneBar].includes(cat)
          ? ""
          : btn(
              "Reset to Defaults",
              () => {
                const base = defaults();
                for (const [key] of categories[cat]) applySetting(key, base[key]);
                if (orderLists[cat]) {
                  cfg.order[cat] = base.order[cat];
                  cfg.hidden[cat] = base.hidden[cat];
                }
                if (cat === "Activity Bar") cfg.moduleIcons = {};
                if (cat === "Context Menu") cfg.providers = {};
              },
              "chip",
            )
      }</div></div>`;
    },
    "settingsModal resizable",
  );
  function category(name, label) {
    d.category = name;
    d.q = "";
    d.item = null;
    d.json = "";
    s.highlight = label;
  }
  d.submit = () => {
    const hits = Object.keys(categories).filter((c) => matches(c + " " + fieldList(c).join(" "), d.q));
    if (hits[d.hit]) category(hits[d.hit], d.q);
    return false;
  };
  d.hit = 0;
  category(name);
  d.focus = "settingSearch";
}
function categoryDetails(d, category) {
  switch (category) {
    case "Keyboard":
      return btn("Edit Keyboard Shortcuts", shortcuts, "primary");
    case "Appearance":
      return `<div class="row wrap">${btn("Reset icon theme", () => {
        cfg.files = "Monochrome";
        cfg.icons = "Codicons";
      })}
      ${btn("Refresh theme", () => notice("Simulated theme refreshed"))}${btn("Import theme", () =>
        systemPicker("Theme", (v) => {
          if (!cfg.themes.includes(v)) cfg.themes.push(v);
          applySetting("theme", v);
        }),
      )}</div>
      ${cfg.themes
        .map((n) =>
          btn("Remove " + n, () => {
            toggle(cfg.themes, n);
            applySetting("theme", "Dense Power User");
          }),
        )
        .join("")}`;
    case "Tab Groups":
      return `<h4>Saved groups</h4>${Object.keys(cfg.groupsList)
        .map(
          (n) => `<div class="row">
      ${btn(n, () => openGroup(n), "grow")}${btn("Rename", () =>
        promptName("Rename group", n, (v) => {
          if (Object.hasOwn(cfg.groupsList, v)) return "Name taken";
          cfg.groupsList[v] = cfg.groupsList[n];
          delete cfg.groupsList[n];
        }),
      )}
      ${btn("Delete", () => delete cfg.groupsList[n])}</div>
      <div class="row">${s.panes
        .slice(0, view.split ? 2 : 1)
        .map((p, i) =>
          btn(
            "Refresh from " + (i ? "Secondary" : "Primary"),
            () => (cfg.groupsList[n] = p.tabs.map((t) => t.path)),
          ),
        )
        .join("")}</div>
      ${cfg.groupsList[n].map((path, i) => `<div class="row"><small class="grow">${esc(showPath(path))}</small>${btn("Remove from group", () => cfg.groupsList[n].splice(i, 1), "", "Remove", cfg.groupsList[n].length === 1)}</div>`).join("")}`,
        )
        .join("")}<h4>Recently closed</h4>
      ${s.panes.map((p, i) => p.closed.map((t) => btn("Remove " + leaf(t.path), () => toggle(p.closed, t))).join("") + btn("Clear " + (i ? "Secondary" : "Primary"), () => (p.closed = []))).join("")}
      ${btn("Clear All", () => s.panes.forEach((p) => (p.closed = [])))}`;
    case "Terminal": {
      const sh = cfg.shells[cfg.shell];
      return (
        select(
          "Active terminal profile",
          cfg.shells.map((p, k) => [k, p.name]),
          cfg.shell,
          (v) => (cfg.shell = +v),
        ) +
        btn(
          "New Profile",
          () => (cfg.shell = cfg.shells.push({ name: "Custom shell", path: "", args: "" }) - 1),
        ) +
        btn(
          "Delete Profile",
          () => {
            cfg.shells.splice(cfg.shell, 1);
            cfg.shell = 0;
          },
          "",
          "Delete Profile",
          cfg.shell < 3,
        ) +
        field(sh, "name", "Profile name") +
        field(sh, "path", "Shell executable") +
        field(sh, "args", "Shell arguments", "area")
      );
    }
    case "File Operations":
      return (
        "<h4>Remembered Open With</h4>" +
        (Object.entries(cfg.aliases)
          .map(([k, v]) => btn(`Clear ${k} · ${v}`, () => delete cfg.aliases[k]))
          .join("") || "No remembered choices.")
      );
    case mainBar:
    case paneBar:
      return toolbarEditor(d, category);
    case "Extensions":
      return extensionEditor(d);
    case "Diagnostics":
      return (
        "<h4>Local diagnostics</h4><p>Warning and error codes only · 5 × 1 MiB. No log files are created by this study.</p>" +
        btn("Open logs folder", () => systemPicker("Logs", () => notice("Simulated logs folder")))
      );
    default:
      return "";
  }
}
function extensionEditor(d) {
  const packages = ["Personal Lua", ...cfg.plugins];
  return `<h4>Personal Lua &amp; packages</h4><small>All code, access requests and registry responses are fictional.</small>
    ${packages
      .map(
        (
          name,
          i,
        ) => `<div class="row wrap settingRow"><strong>${esc(name)}</strong>${i ? check("Enable", !cfg.disabledPlugins.includes(name), () => toggle(cfg.disabledPlugins, name)) : ""}
      ${btn(cfg.access.includes(name) ? "Revoke process access" : "Allow process access", () => toggle(cfg.access, name))}
      ${btn("Reload", () => notice(!providerActive(name) ? "Provider disabled" : cfg.access.includes(name) ? "Simulated reload" : "Approval required · processRun"))}
      ${
        i
          ? btn("Remove", () => {
              toggle(cfg.plugins, name);
              cfg.access = cfg.access.filter((n) => n !== name);
            })
          : ""
      }</div>`,
      )
      .join("")}
    ${btn("Install Lua plugin folder", () =>
      systemPicker("Lua", (n) => {
        if (!cfg.plugins.includes(n)) cfg.plugins.push(n);
      }),
    )}
    <h4>Installed extensions</h4>${cfg.extensions
      .map((n) =>
        btn("Uninstall " + n, () => {
          toggle(cfg.extensions, n);
          for (const key of ["files", "icons", "theme"])
            if (cfg[key] === n) applySetting(key, defaults()[key]);
        }),
      )
      .join("")}
    ${btn("Install from VSIX", () =>
      systemPicker("VSIX", (n) => {
        if (!cfg.extensions.includes(n)) cfg.extensions.push(n);
      }),
    )}
    <h4>Open VSX · offline catalogue</h4>${
      cfg.browse
        ? field(d, "extensionQuery", "Search extensions") +
          btn("Search", () => {
            if (!cfg.origin.startsWith("https://")) return notice("HTTPS origin required.");
            d.extensions = ["Aurora · Color themes", "Paper · File icons", "Slate · Product icons"].filter(
              (n) =>
                matches(n, d.extensionQuery) &&
                (cfg.extensionType === "All" || n.includes(cfg.extensionType)),
            );
          }) +
          (d.extensions
            ?.map((n) =>
              btn("Install " + n, () => {
                if (!cfg.extensions.includes(n)) cfg.extensions.push(n);
              }),
            )
            .join("") ?? "") +
          (d.extensions?.length === 0 ? "<p>No matching fixture themes</p>" : "")
        : "Browsing disabled"
    }`;
}
function providerActive(name) {
  return name === "Personal Lua"
    ? cfg.personal
    : cfg.plugins.includes(name) && !cfg.disabledPlugins.includes(name);
}
function iconPicker(choose) {
  const d = dialog(
    "Product icon",
    () =>
      input("Search icons", d.q, (v) => (d.q = v), "iconsSearch") +
      `<div class="row wrap">${Object.keys(paths)
        .filter((k) => matches(k, d.q))
        .map((k) =>
          ib(k, k, () => {
            choose(k);
            closeDialog();
          }),
        )
        .join("")}</div>` +
      field(d, "raw", "Raw icon name"),
  );
  d.q = "";
  d.ok = "Use icon";
  d.submit = () => {
    if (!d.raw) return "Pick an icon or enter a name.";
    choose(d.raw);
  };
}
function walk(items) {
  return items.flatMap((item) => [item, ...walk(item.children)]);
}
function ownerList(list, item) {
  return list.includes(item) ? list : walk(list).find((k) => k.children.includes(item))?.children;
}
function toolsMenu(bar, items) {
  popup([
    ...items.map((t) =>
      t.kind === "separator" ? "-" : [t.label, () => activateTool(bar, t), !t.enabled || disabled(t.cmd)],
    ),
    "-",
    ["Customize…", () => settings(bar)],
    ...(bar === mainBar
      ? [
          [s.custom ? "Done" : "Customize Toolbar", () => (s.custom = !s.custom)],
          ["New Lua Button…", () => buttonDialog(null, true)],
          ["Hide Main Toolbar", () => (cfg.main = false)],
        ]
      : []),
  ]);
}
function activateTool(bar, t) {
  if (s.custom && bar === mainBar) return buttonDialog(t);
  if (t.kind === "menu") return toolsMenu(bar, t.children);
  if (t.target === "Tycho command") return run(t.cmd);
  if (t.target === "Plugin command") {
    const provider = t.plugin.startsWith("personal.toolbar.") ? "Personal Lua" : t.plugin.split(".")[0];
    if (!cfg.access.includes(provider) || !providerActive(provider))
      return notice("Plugin unavailable · enable and allow the provider");
    return simulateJob(t.label);
  }
  if (!t[osKey()]) return notice("No executable for this platform");
  if (!view.split && /\$\{(left|right|other)/.test(t.args + t.cwd))
    return notice("This button needs two panes.");
  approve(`${bar}:${t.id}:${t.launch}:${t[osKey()]}`, t[osKey()], () => simulateJob(t.label), bar);
}
function approve(key, name, done, bar = mainBar) {
  if (cfg.approved.includes(key)) return done();
  const d = dialog(
    "Approve executable",
    () =>
      `<p>${esc(s.profile)} · ${bar}</p><pre>${esc(name)}</pre><p>This is a simulation. Permission lasts only in this fictional workspace.</p>`,
  );
  d.ok = "Approve";
  d.submit = () => {
    cfg.approved.push(key);
    done();
  };
}
const templateVars = [
  "activePath",
  "sourcePath",
  "targetPath",
  "selectedPath",
  "selectedPaths",
  "selectedName",
  "selectedNames",
  "selectionCount",
  "workspaceName",
  "modifierKeys",
  "leftPath",
  "rightPath",
  "otherSelectedPath",
  "otherSelectedPaths",
  "leftSelectedPaths",
  "rightSelectedPaths",
];
function templatePreview(text) {
  const files = selected(),
    other = selected(1 - s.focus),
    path = (i) => showPath(current(i).path);
  const values = [
    path(s.focus),
    path(s.focus),
    path(1 - s.focus),
    files[0] && showPath(full(files[0])),
    files.map((f) => showPath(full(f))),
    files[0]?.name,
    files.map((f) => f.name),
    files.length,
    s.profile,
    "",
    path(0),
    path(1),
    other[0] && showPath(full(other[0])),
    other.map((f) => showPath(full(f))),
    ...[0, 1].map((i) => selected(i).map((f) => showPath(full(f)))),
  ];
  return text.replace(/\$\{(\w+)\}/g, (_, key) => values[templateVars.indexOf(key)] ?? "Unavailable");
}
function actionEditor(t) {
  const vars = (key) =>
    `<div class="row wrap">${templateVars
      .filter((v) => key === "args" || !v.endsWith("s"))
      .map((v) => btn(v, () => insert(t, key, "${" + v + "}"), "chip"))
      .join("")}</div>`;
  return `${check("Enabled", t.enabled, (v) => (t.enabled = v))}${field(t, "label", "Label")}
    ${btn("Product icon", () => iconPicker((v) => (t.icon = v)), "chip", icon(t.icon || t.cmd) + " Product icon")}
    ${
      t.kind === "menu"
        ? ""
        : pick(t, "target", "Action target", "Tycho command|Executable|Plugin command") +
          (t.target === "Tycho command"
            ? select("Command", commands(), t.cmd, (v) => (t.cmd = v))
            : t.target === "Executable"
              ? ["Windows", "Linux", "macOS"]
                  .map(
                    (os) =>
                      `<div class="row">${field(t, os, os + " executable")}${ib("Choose " + os + " executable", "folder", () => systemPicker("Executable", (v) => (t[os] = v), os))}</div>`,
                  )
                  .join("") +
                pick(t, "launch", "Launch", "Wait for exit|Open and keep running") +
                field(t, "args", "Arguments", "area") +
                vars("args") +
                field(t, "cwd", "Working directory") +
                vars("cwd") +
                `<small>Template preview</small><pre>${esc(templatePreview(t.args + "\n" + t.cwd))}</pre>`
              : field(t, "plugin", "Plugin command ID") +
                select(
                  "Loaded plugin command",
                  ["Choose…", ...cfg.access.filter(providerActive).map((n) => n + ".sample")],
                  "Choose…",
                  (v) => (t.plugin = v),
                ) +
                (t.plugin?.startsWith("personal.toolbar.")
                  ? field(t, "script", "Button Lua script", "area") +
                    [
                      "selectionCount",
                      "hasSelection",
                      "focusedPane",
                      "splitVisible",
                      "hasTargetPane",
                      "workspaceName",
                      "modifierKeys",
                      "revision",
                    ]
                      .map((k) => btn(k, () => insert(t, "script", "context." + k), "chip"))
                      .join("")
                  : ""))
    }`;
}
function saveTool(bar, item, draft) {
  if (draft.kind !== "separator" && !draft.label.trim()) return "Enter a label.";
  if (draft.target === "Executable") {
    if (!draft[osKey()]) return "Choose an executable for this platform.";
    if (
      [...((draft.args || "") + (draft.cwd || "")).matchAll(/\$\{([^}]+)\}/g)].some(
        (m) => !templateVars.includes(m[1]),
      )
    )
      return "Unknown template variable.";
    cfg.approved.push(`${bar}:${draft.id}:${draft.launch}:${draft[osKey()]}`);
  }
  if (draft.target === "Plugin command" && !draft.plugin) return "Enter a plugin command ID.";
  Object.assign(item, clone(draft));
  notice("Saved · " + item.label);
}
function buttonDialog(item, lua = false) {
  const t = clone(item || toolbarItem("New Lua Button"));
  if (lua) {
    t.target = "Plugin command";
    t.plugin = "personal.toolbar." + t.id;
  }
  const d = dialog(
    "Edit Button",
    () =>
      actionEditor(t) +
      select("Save options", ["Save", "Save and Close"], cfg.saveMode, (v) => {
        cfg.saveMode = v;
        d.ok = v;
      }),
  );
  d.ok = cfg.saveMode;
  d.submit = () => {
    const error = saveTool(mainBar, item || t, t);
    if (error) return error;
    if (!item) {
      item = clone(t);
      cfg.bars[mainBar].push(item);
    }
    if (cfg.saveMode === "Save") return false;
  };
}
function toolbarEditor(d, bar) {
  const items = cfg.bars[bar],
    t = d.draft,
    item = d.item,
    limit = bar === mainBar ? 256 : 64;
  function edit(node) {
    d.item = node;
    d.draft = clone(node);
  }
  function add(kind) {
    if (walk(items).length >= limit) return notice("Toolbar is full.");
    const node = toolbarItem(kind === "separator" ? "-" : kind === "menu" ? "Tools" : "Refresh");
    node.kind = kind;
    const depth = (list) =>
      list.includes(item)
        ? 0
        : 1 + Math.min(...list.filter((n) => n.kind === "menu").map((n) => depth(n.children)));
    if (item?.kind === "menu" && kind === "menu" && depth(items) >= 2) return notice("Maximum menu depth: 3");
    (item?.kind === "menu" ? item.children : items).push(node);
    edit(node);
  }
  function tree(items) {
    return items
      .map(
        (
          n,
          i,
        ) => `<div class="row toolitem ${n === item ? "chosen" : ""}">${btn("Edit " + n.label, () => edit(n), "grow", icon(n.icon || n.cmd, 14) + `<span class="cut">${esc(n.kind === "separator" ? "Separator" : n.label)}</span>`)}
    ${btn("Move up", () => reorder(items, i, -1), "", "↑", !i)}${btn("Move down", () => reorder(items, i, 1), "", "↓", i === items.length - 1)}</div>${n.children.length ? `<div class="indent">${tree(n.children)}</div>` : ""}`,
      )
      .join("");
  }
  const selectedList = item && ownerList(items, item);
  function importJSON() {
    let data;
    try {
      data = JSON.parse(d.json);
    } catch (e) {
      if (e instanceof SyntaxError) return notice("Invalid toolbar JSON");
      throw e;
    }
    const valid = (list, level) =>
      Array.isArray(list) &&
      list.every(
        (n) =>
          n &&
          typeof n.label === "string" &&
          typeof n.cmd === "string" &&
          ["button", "menu", "separator"].includes(n.kind) &&
          typeof n.enabled === "boolean" &&
          (n.kind === "menu"
            ? level < 3 && valid(n.children, level + 1)
            : Array.isArray(n.children) && !n.children.length),
      );
    if (data?.schemaVersion !== 1 || !valid(data.items, 0) || walk(data.items).length > limit)
      return notice("Invalid toolbar schema or limits.");
    for (const n of walk(data.items)) n.id = uid();
    cfg.bars[bar] = data.items;
    d.item = null;
    notice("Imported simulated toolbar");
  }
  return `${
    proposed()
      ? `<div class="label">Draft preview · ${bar}</div><div class="row wrap previewbar">${items
          .map((n) => {
            const b = n === item ? t : n;
            return b.kind === "separator"
              ? "│"
              : `<span title="${esc(b.label)}">${icon(b.icon || b.cmd)} ${item === n ? esc(b.label) : ""}</span>`;
          })
          .join("")}</div>`
      : ""
  }
    <div class="two editor"><div><div class="row wrap">${["Button", "Menu", "Separator"].map((k) => btn("+ " + k, () => add(k.toLowerCase()), "chip")).join("")}${btn("Root", () => (d.item = null))}</div>
    ${tree(items)}</div><div>${
      item
        ? `<div class="row wrap">${btn("Duplicate", () => {
            const copy = clone(item);
            if (walk(items).length + walk([copy]).length > limit) return notice("Toolbar is full.");
            walk([copy]).forEach((n) => (n.id = uid()));
            selectedList.push(copy);
            edit(copy);
          })}${btn(
            "Remove",
            () => {
              toggle(selectedList, item);
              d.item = null;
            },
            "danger",
          )}</div>${item.kind !== "separator" ? actionEditor(t) : ""}
    ${btn(
      t.target === "Executable" ? "Apply and Approve Executable" : "Apply Item Changes",
      () => {
        const error = saveTool(bar, item, t);
        if (error) notice(error);
      },
      "primary",
    )}`
        : "Select an item. Select a menu to add children."
    }</div></div>
    ${field(d, "json", "Toolbar configuration JSON", "area")}${btn("Export", () => (d.json = JSON.stringify({ schemaVersion: 1, items }, null, 2)), "chip")}${btn("Import", importJSON, "chip")}
    ${btn("Reset to Defaults", () => {
      cfg.bars[bar] = defaults().bars[bar];
      d.item = null;
    })}`;
}
function shortcuts() {
  const d = dialog(
    "Keyboard Shortcuts",
    () =>
      input("Search shortcuts", d.q, (v) => (d.q = v), "shortcutSearch") +
      btn("Reset all", () => (cfg.overrides = {})) +
      commands()
        .filter((cmd) => matches(cmd + " " + keyFor(cmd), d.q))
        .map(
          (
            cmd,
          ) => `<div class="row settingRow"><span class="grow">${esc(cmd)}</span><kbd>${esc(keyFor(cmd) || "—")}</kbd>
      ${btn("Record " + cmd, () => recordKey(cmd), "chip", "Record")}${btn("Remove " + cmd, () => unbind(cmd), "", "Remove")}
      ${btn(
        "Reset " + cmd,
        () => {
          for (const [key, value] of Object.entries(cfg.overrides))
            if (value === cmd || (commanderMode() ? commander[key] : null) === cmd || bindings[key] === cmd)
              delete cfg.overrides[key];
        },
        "",
        "Reset",
      )}</div>`,
        )
        .join(""),
    "wide",
  );
  d.q = "";
}
function keyFor(cmd) {
  return Object.keys(keys()).find((k) => keys()[k] === cmd) || "";
}
function unbind(cmd) {
  for (const [key, v] of Object.entries(keys())) if (v === cmd) cfg.overrides[key] = null;
}
function recordKey(cmd) {
  const d = dialog("Record shortcut", () => {
    const conflict = keys()[d.chord];
    d.block = !d.chord || (conflict && conflict !== cmd && !d.allow);
    return `<p>${esc(cmd)} · press a shortcut</p><kbd>${esc(d.chord || "Waiting…")}</kbd>
      ${conflict && conflict !== cmd ? check("Replace binding for " + conflict, d.allow, (v) => (d.allow = v)) : ""}<p>Some shortcuts are reserved by your OS, compositor or browser.</p>`;
  });
  d.ok = "Bind";
  d.submit = () => {
    unbind(cmd);
    cfg.overrides[d.chord] = cmd;
  };
}
function profileMenu() {
  popup([...Object.keys(s.profiles).map((n) => [n, () => switchProfile(n)]), "-", "Manage Profiles"]);
}
function switchProfile(name) {
  cfg.savedLayout = clone({
    split: s.split,
    panes: s.panes,
    docks: s.docks,
    sizes: s.sizes,
    focus: s.focus,
    ratio: s.ratio,
  });
  s.profile = name;
  cfg = s.profiles[name];
  if (proposed()) review.design = cfg.libraryPanel ? 2 : 1;
  s.showShelf = false;
  s.link = null;
  s.compare = null;
  s.libSel = [];
  s.custom = false;
  if (cfg.savedLayout && cfg.restore) Object.assign(s, clone(cfg.savedLayout));
  else if (!cfg.restore) split("Single");
  applySetting("theme", cfg.theme);
  fly = null;
  notice("Profile · " + name);
}
function createProfile(empty = false, source = cfg, rename = "") {
  promptName(rename ? "Rename profile" : empty ? "New Empty Profile" : "New Profile", "", (name) => {
    if (Object.hasOwn(s.profiles, name)) return "Profile already exists.";
    const copy = empty ? defaults() : clone(source);
    copy.approved = [];
    copy.access = [];
    s.profiles[name] = copy;
    if (rename) {
      delete s.profiles[rename];
      if (rename === s.profile) {
        s.profile = name;
        cfg = copy;
      }
    } else switchProfile(name);
  });
}
function profiles() {
  dialog(
    "Manage Profiles",
    () =>
      `<div class="row wrap">${command("New Profile")}${command("New Empty Profile")}${btn("Import", () => systemPicker("Profile", () => createProfile(false, s.exported || defaults())))}</div>` +
      Object.keys(s.profiles)
        .map(
          (
            n,
          ) => `<div class="row wrap settingRow">${btn(n, () => switchProfile(n), "grow", esc(n) + (s.profile === n ? " ✓" : ""))}
      ${btn("Rename", () => createProfile(false, s.profiles[n], n))}${btn("Duplicate", () => createProfile(false, s.profiles[n]))}
      ${btn("Export", () =>
        systemPicker("Save profile", () => {
          s.exported = clone(s.profiles[n]);
          s.exported.approved = [];
          s.exported.access = [];
          notice("Profile saved in memory");
        }),
      )}
      ${btn("Delete", () => confirmAction("Delete profile", n, () => delete s.profiles[n]), "danger", "Delete", s.profile === n)}</div>`,
        )
        .join(""),
    "wide",
  );
}
