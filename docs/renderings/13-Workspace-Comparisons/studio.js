let actions = [],
  anchor;
const register = (fn) => actions.push(fn) - 1;
const change = (fn) => `data-change="${register(fn)}"`;
const btn = (title, fn, cls = "", html = esc(title), off = false, pressed) =>
  `<button type="button" class="${cls}" aria-label="${esc(title)}" title="${esc(title)}" data-do="${register(fn)}" ${off ? "disabled" : ""} ${pressed === undefined ? "" : `aria-pressed="${pressed}"`}>${html}</button>`;
const check = (label, value, fn, off = false) =>
  `<label class="check row"><input type="checkbox" ${value ? "checked" : ""} ${off ? "disabled" : ""} ${change(fn)}>${esc(label)}</label>`;
function select(label, values, value, fn, plain = false) {
  const html = `<select aria-label="${esc(label)}" ${change(fn)}>${values
    .map((v) => {
      const [id, title] = Array.isArray(v) ? v : [v, v];
      return `<option value="${esc(id)}" ${String(id) === String(value) ? "selected" : ""}>${esc(title)}</option>`;
    })
    .join("")}</select>`;
  return plain ? html : `<label>${esc(label)}${html}</label>`;
}
function input(label, value, fn, id, type = "text") {
  return `<input id="${esc(id)}" aria-label="${esc(label)}" placeholder="${esc(label)}" type="${type}" autocomplete="off" spellcheck="false" value="${esc(value)}" data-live="${register(fn)}">`;
}
function field(obj, key, label, type = "text") {
  return `<label>${esc(label)}${type === "area" ? `<textarea aria-label="${esc(label)}" id="${key}" data-live="${register((v) => (obj[key] = v))}">${esc(obj[key])}</textarea>` : input(label, obj[key], (v) => (obj[key] = v), key, type)}</label>`;
}
const pick = (obj, key, label, list) => select(label, list.split("|"), obj[key], (v) => (obj[key] = v));
function insert(obj, key, value) {
  const el = document.getElementById(key),
    start = el.selectionStart,
    end = el.selectionEnd;
  obj[key] = el.value.slice(0, start) + value + el.value.slice(end);
  s.next = key;
  s.caret = start + value.length;
}
function dialog(title, body, cls = "") {
  const d = { title, body, cls, id: uid(), opener: anchor?.label, first: true };
  if (cls.includes("resizable")) d.geometry = s[title + "Geometry"];
  stack.push(d);
  menu = null;
  return d;
}
function closeDialog() {
  const d = stack.pop();
  if (!d) return;
  if (d.cls.includes("resizable")) s[d.title + "Geometry"] = d.geometry;
  d.cancel?.();
  s.returnTo = d.opener;
  if (!stack.length && !d.opener) s.next = "list" + s.focus;
}
function submit() {
  const d = topDialog();
  if (!d?.submit || d.block) return;
  const error = d.submit();
  if (error === false) return;
  if (typeof error === "string") d.error = error;
  else if (topDialog() === d) {
    d.cancel = null;
    closeDialog();
  }
}
function promptName(title, value, fn) {
  const d = dialog(title, () => field(d, "name", "Name"));
  d.name = value;
  d.ok = "Save";
  d.submit = () => (validName(d.name) ? fn(d.name.trim()) : "Enter a valid name.");
}
function confirmAction(title, message, fn) {
  const d = dialog(title, () => `<p>${esc(message)}</p>`);
  d.ok = title;
  d.danger = true;
  d.submit = () => {
    fn();
  };
}
function modal(d) {
  const content = d.body();
  return `<div class="veil ${d.cls.includes("summary") ? "transient" : ""}" ${d === topDialog() ? "" : "inert"}>
    <section class="modal column ${d.cls}" role="dialog" aria-label="${esc(d.title)}" aria-modal="true" style="${d.geometry || ""}">
      <div class="row caption" data-caption><strong class="grow cut">${esc(d.title)}</strong>
      ${d.system ? "<small>Simulation</small>" : d.title === "User Manual" ? "" : ib("Contextual Help", "Help", () => help(d.category || d.title))}
      ${d.cls.includes("resizable") ? ib("Reset size and position", "Refresh", () => (d.geometry = "")) : ""}${ib("Close", "close", closeDialog)}</div>
      <div class="modalBody scroller" data-scroll="dialog${d.id}">${content}${d.error ? `<p class="error" role="alert">${esc(d.error)}</p>` : ""}</div>
      ${d.ok ? `<div class="actions">${btn("Cancel", closeDialog)}${btn(d.ok, submit, d.danger ? "danger" : "primary", esc(d.ok), !!d.block)}</div>` : ""}
    </section></div>`;
}
function popup(items) {
  menu = { items, anchor: anchor || { x: 50, y: 60 }, first: true };
}
function menuHTML() {
  return `<div class="popup scroller" role="menu">${menu.items
    .map((item) => {
      if (item === "-") return "<hr>";
      const [name, fn, off] = Array.isArray(item) ? item : [item, () => run(item), disabled(item)];
      if (!available(name)) return "";
      const key = keyFor(name);
      return btn(
        name,
        fn,
        "",
        `<span class="grow">${esc(name)}</span>${name === "Library panel" && workbench() ? "✓" : key ? `<kbd>${esc(key)}</kbd>` : Object.hasOwn(menus, name) ? icon("next", 12) : ""}`,
        off,
      );
    })
    .join("")}</div>`;
}
function systemPicker(kind, done, os = osKey()) {
  const choices = {
    Profile: ["Studio.tycho-profile.json", "Default.tycho-profile.json"],
    "Save profile": ["Workspace.tycho-profile.json"],
    Theme: ["Aurora.json", "Paper.json"],
    VSIX: ["Coastal icons.vsix", "Nord theme.vsix"],
    Lua: ["sample-plugin", "color-tools"],
    Executable:
      os === "Windows"
        ? ["C:\\Tools\\Code.exe", "C:\\Tools\\Compare.exe"]
        : os === "macOS"
          ? ["/Applications/Studio.app"]
          : ["/usr/bin/code", "/usr/bin/meld"],
    Folder: [delivery, edits, "/Downloads", "/Empty"],
    Logs: ["warnings.log"],
    Color: ["#69afff", "#4bd8bd", "#f3b45b", "#e883a4"],
  }[kind];
  const root =
    os === "Windows"
      ? "This PC"
      : os === "macOS"
        ? "Macintosh HD"
        : review.platform === "Omarchy"
          ? "~/"
          : "Home";
  const d = dialog(
    kind === "Save profile" ? "Save As" : "Choose " + kind,
    () => `<div class="systemPath row">${os === "macOS" ? '<span class="lights">● ● ●</span>' : icon("folder")} ${esc(root)} ${icon("next")} ${esc(d.place)} ${icon("next")} ${kind}</div>
    <div class="row chooser"><nav>${["Home", "Desktop", "Documents", "Downloads"]
      .map((p) =>
        btn(
          p,
          () => {
            d.place = p;
            d.value = p === "Home" ? choices[0] : "";
          },
          d.place === p ? "chosen" : "",
          icon(p === "Home" ? "Home" : "folder") + p,
        ),
      )
      .join("")}</nav>
    <div class="grow">${d.place === "Home" ? choices.map((v) => btn(v, () => (d.value = v), d.value === v ? "chosen" : "", kind === "Color" ? `<i style="background:${v};width:22px;height:17px"></i>${v}` : icon(["Folder", "Lua"].includes(kind) ? "folder" : "file") + esc(kind === "Folder" ? showPath(v) : v))).join("") : "<p>No matching fixtures here. Choose Home.</p>"}</div></div>
    ${kind === "Save profile" ? field(d, "value", "File name") : `<p>${esc(d.value)}</p>`}`,
    `system ${os} ${review.platform === "Omarchy" ? "tiled" : ""}`,
  );
  Object.assign(d, {
    system: true,
    place: "Home",
    value: choices[0],
    ok: kind === "Save profile" ? "Save" : "Choose",
  });
  d.submit = () => {
    if (!d.value) return "Choose an item.";
    closeDialog();
    done(d.value);
    return false;
  };
}
function manual(state) {
  return `${input("Search manual", state.helpQuery || "", (v) => (state.helpQuery = v), "manualSearch")}
    ${routes
      .filter((row) => matches(row.join(" "), state.helpQuery))
      .map(
        ([, title, actions, expected]) =>
          `<details ${state.helpQuery ? "open" : ""}><summary>${esc(title)}</summary><p>${esc(actions)}. ${esc(expected)}.</p></details>`,
      )
      .join("")}
    <p>Simulation only · no external applications or files.</p>`;
}
function help(topic = "") {
  const d = dialog(
    "User Manual",
    () => `<h3>${esc(topic || "Tycho · workspace reference")}</h3>${manual(d)}`,
    "wide",
  );
}
function coverage() {
  const d = dialog(
    "Review index",
    () => {
      const rows = [
        ...routes,
        ...Object.keys(categories).map((c) => [
          "SettingsDialog",
          "Settings → " + c,
          fieldList(c).join(" · "),
          "Change in active profile",
        ]),
        ...Object.entries(categories).flatMap(([c, controls]) =>
          controls.map(([id, label, type]) => [
            "SettingsDialog / " + id,
            "Settings → " + c,
            label +
              " · " +
              (typeof type === "string" ? type.replace(/^@/, "").replaceAll("|", " / ") : "Default: " + type),
            "Change in active profile; reset or replay to recover",
          ]),
        ),
        ...Object.entries(menus).map(([key, names]) => [
          "Menu",
          key,
          names.replaceAll("|", " · "),
          "Invoke or dismiss",
        ]),
        ...Object.values(experiments).map((k) => ["Experiment", "A / B", k, "Switch in Study controls"]),
      ];
      return `${input("Filter surfaces and settings", d.q, (v) => (d.q = v), "indexSearch")}<p>${rows.length} index entries · ${Object.keys(categories).length} Settings categories · ${commands().length} command entries</p>
      ${rows
        .map(([source, path, fields, effect], i) =>
          !matches([source, path, fields, effect].join(" "), d.q)
            ? ""
            : `<article><small>${String(i + 1).padStart(2, "0")} / ${esc(source)}</small><h3>${esc(path)}</h3><p>${esc(fields)}</p><b>${esc(effect)}</b>
      ${
        path.startsWith("Settings →")
          ? btn(
              "Inspect " + path,
              () => {
                settings(path.slice(11));
                if (source.includes(" / ")) s.highlight = fields.split(" · ")[0];
              },
              "chip",
              "Open category",
            )
          : ""
      }</article>`,
        )
        .join("")}`;
    },
    "wide",
  );
  d.q = "";
}
function reviewBar() {
  if (review.clean) return "";
  return `<b class="series">13 <span>/</span> TYCHO</b><div class="row choices">${designs
    .map((name, i) =>
      btn(
        name,
        () => {
          if (i === 0 && stack.some((d) => d.experimental)) {
            s.suspended = stack;
            stack = [];
          } else if (i !== 0 && review.design === 0 && s.suspended && !stack.length) {
            stack = s.suspended;
            s.suspended = null;
          }
          review.design = i;
          if (proposed()) cfg.libraryPanel = i === 2;
          s.showShelf = false;
          fly = null;
        },
        review.design === i ? "picked" : "",
      ),
    )
    .join("")}</div>
    ${select(
      "Scenario",
      scenarios,
      review.scenario,
      (v) => {
        review.scenario = v;
        start();
      },
      true,
    )}
    ${select(
      "Platform",
      platforms,
      review.platform,
      (v) => {
        review.platform = v;
        if (cfg.source === "Omarchy" && v !== "Omarchy") applySetting("source", "Tycho");
      },
      true,
    )}
    ${select("Viewport", widths, review.width, (v) => (review.width = v), true)}
    ${btn(
      "Light / dark",
      () => {
        review.light = !review.light;
        cfg.theme = review.light ? "Tycho Light" : "Dense Power User";
      },
      "",
      review.light ? "☾ Dark" : "☼ Light",
    )}
    <div class="grow"></div>${btn("Study controls", study)}${btn("Reset scenario", start, "", icon("Refresh", 14) + " Reset")}${btn("Hide review bar · F10", () => (review.clean = true), "", icon("Up", 15))}`;
}
function study() {
  const d = dialog(
    "Study controls",
    () => `<p>Current is an independent replica. A and B share the switches below. Reset replays the same fixture. F10 hides or restores the review bar.</p>
    ${Object.entries(experiments)
      .map(([key, label]) =>
        check(label, review.flags[key], (v) => {
          review.flags[key] = v;
          if (!v && key === "link") s.link = null;
        }),
      )
      .join("")}
    <h4>Send a reserved shortcut</h4>${select(
      "Shortcut",
      Object.entries(keys()).map(([key, cmd]) => [key, key + " · " + cmd]),
      d.key,
      (v) => (d.key = v),
    )}
    ${btn(
      "Send key",
      () => {
        closeDialog();
        run(keys()[d.key]);
      },
      "primary",
    )}${btn("Review index", coverage, "chip")}
    <p>Offline simulation · fictional files, OS dialogs and approvals. Reload resets all edits.</p>`,
  );
  d.key = "Ctrl+P";
}
function start() {
  clearTimeout(s?.busy);
  $("#notice").textContent = "";
  reset();
  view = measure();
  switch (review.scenario) {
    case "Inspector gutter":
      cfg.layout = "Inspector";
      cfg.visibility = "Minimal";
      cfg.accent = review.light ? "#965500" : "#ffae19";
      break;
    case "Gather files":
      s.docks[0] = "Search";
      s.query = "Field notes";
      search();
      break;
    case "Name conflicts":
      transfer(selected(), delivery);
      break;
    case "Preview selection":
      if (enabled("peek")) peek();
      else s.docks[1] = "Preview";
      break;
    case "Compare folders":
      compareSummary();
      break;
    case "Toolbar studio":
      settings(mainBar);
      topDialog().item = cfg.bars[mainBar][3];
      topDialog().draft = clone(topDialog().item);
      break;
    case "Linked terminal":
      s.docks[2] = "Terminal";
      newTerminal();
      if (enabled("link")) linkTerminal();
      break;
    case "Find a setting":
      settings("File Lister");
      break;
    case "Keyboard shortcuts":
      shortcuts();
      break;
    case "All panels":
      s.docks = ["Explorer", "Preview", "Terminal"];
      newTerminal();
      break;
    case "First launch":
      split("Single");
      current().sel = [];
      break;
    case "Empty folder":
      navigate("/Empty");
      break;
    case "Access denied":
      navigate("/Private");
      break;
    case "Large folder":
      navigate("/Large set");
      break;
    case "Startup": {
      const d = dialog("Tycho", () => "<h2>◆ Tycho</h2><p>Loading workspace…</p>");
      d.ok = "Open workspace";
      d.submit = () => {};
      break;
    }
    case "Timeout":
    case "Blocked operation":
    case "Shell unavailable":
    case "Loading":
      s.limit = review.scenario;
      notice(s.limit + " · Refresh to clear");
      break;
  }
}
function render() {
  const activeEl = document.activeElement,
    id = s.next || activeEl?.id,
    selection = s.caret ?? activeEl?.selectionStart;
  const previous = activeEl?.getAttribute("aria-label"),
    scroll = new Map($$("[data-scroll]").map((el) => [el.dataset.scroll, [el.scrollLeft, el.scrollTop]]));
  actions = [];
  $("#review").innerHTML = reviewBar();
  $("#review").hidden = review.clean;
  const app = $("#app"),
    body = workspace();
  const scale = Math.min(1, innerWidth / view.w, (innerHeight - $("#review").offsetHeight) / view.h);
  app.className = `column ${["baseline", "folders", "collection"][review.design]} ${review.light ? "light" : ""} ${commanderMode() ? "commander" : ""} ${cfg.files === "Monochrome" ? "monoIcons" : ""} ${cfg.layout === "Section Focus" ? "sectionFocus" : ""}`;
  app.style.cssText = `width:${view.w}px;height:${view.h}px;transform:scale(${scale});--row:${[22, 28, 34][["Compact", "Comfortable", "Spacious"].indexOf(cfg.density)]}px;--r:${{ Square: 0, Subtle: 4, Rounded: 9 }[cfg.radius]}px`;
  app.classList.toggle("narrow", view.w < 800);
  app.classList.toggle("noFeedback", !cfg.feedback);
  app.classList.toggle("altIcons", !["Material", "Monochrome"].includes(cfg.files));
  if (cfg.theme === "Matte Black" && !review.light) app.style.setProperty("--base", "#060708");
  if (cfg.accent !== "Theme accent") app.style.setProperty("--accent", cfg.accent);
  if (cfg.source === "Omarchy" || cfg.theme.endsWith(".json") || cfg.extensions.includes(cfg.theme))
    app.style.setProperty("--accent", review.light ? "#6c39ae" : "#caa4ff");
  if (cfg.font !== "System default") app.style.fontFamily = cfg.font;
  app.style.setProperty("--mono", cfg.mono);
  app.innerHTML = `<div class="grow column surface" ${stack.length ? "inert" : ""}>${body}</div>${stack.map(modal).join("")}${menu ? menuHTML() : ""}`;
  const terminal = $(".terminal");
  if (terminal) terminal.style.fontFamily = cfg.shellFace;
  const d = topDialog(),
    scope = $(".veil:not([inert]) .modal") || app;
  const labelTarget = (label) => {
    if (!label) return null;
    const buttons = [...scope.querySelectorAll("button")].filter((b) => b.ariaLabel === label);
    return buttons.find((b) => b.closest(".pane.focused")) || buttons[0];
  };
  let target = document.getElementById(id) || labelTarget(previous);
  if (s.returnTo) target = labelTarget(s.returnTo);
  if (!target || target.closest("[inert]") || target === app || target === $("#review")) target = null;
  if (d?.first) {
    target =
      (d.focus && document.getElementById(d.focus)) ||
      scope.querySelector("input,textarea,select,.modalBody button,.actions button") ||
      scope.querySelector("button");
    d.first = false;
  }
  if (menu) {
    const box = $(".popup"),
      bounds = app.getBoundingClientRect();
    box.style.left =
      Math.max(2, Math.min(view.w - box.offsetWidth - 3, (menu.anchor.x - bounds.left) / scale)) + "px";
    box.style.top =
      Math.max(2, Math.min(view.h - box.offsetHeight - 3, (menu.anchor.y - bounds.top) / scale)) + "px";
    target = box.querySelector("button:enabled");
  }
  for (const el of $$("[data-scroll]"))
    if (scroll.has(el.dataset.scroll)) el.scrollTo(...scroll.get(el.dataset.scroll));
  if (!target && !d && !menu) target = $("#list" + s.focus);
  if (target) {
    target.focus({ preventScroll: true });
    if (
      target.id === id &&
      typeof selection === "number" &&
      ["text", "search", "textarea"].includes(target.type)
    )
      target.setSelectionRange(selection, selection);
  }
  if (s.reveal && !d) {
    $(`#list${s.focus} .cursor`)?.scrollIntoView({ block: "nearest" });
    if (cfg.scroll) $(".treeitem.selected")?.scrollIntoView({ block: "nearest" });
    s.reveal = false;
  }
  if (s.highlight) {
    const hit = $$(".settingsBody label,.settingsBody h4,.settingsBody button:not(.jump button)").find((el) =>
      matches(el.textContent, s.highlight),
    );
    hit?.scrollIntoView({ block: "center" });
    hit?.classList.add("flash");
    s.highlight = null;
  }
  s.next = s.caret = s.returnTo = null;
}
