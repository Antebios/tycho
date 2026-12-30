function expression(text, opt) {
  const pattern = opt.regex
    ? text
    : text
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replaceAll("*", ".*")
        .replaceAll("?", ".");
  return new RegExp(opt.word && text ? "\\b(?:" + pattern + ")\\b" : pattern, opt.sensitive ? "" : "i");
}
function search() {
  const o = s.searchOptions;
  let name, content;
  try {
    name = expression(s.query, o);
    content = expression(o.contents || "", o);
  } catch (error) {
    if (error instanceof SyntaxError) return notice(error.message);
    throw error;
  }
  const unit = { KB: 1, MB: 1024, GB: 1024 * 1024 }[o.unit];
  const dates = (f) =>
    ["Modified", "Created"].every((key) => {
      const date = "2026-12-" + (f.day - (key === "Created" ? 2 : 0));
      return (
        (!o[key + "After"] || date >= o[key + "After"]) && (!o[key + "Before"] || date <= o[key + "Before"])
      );
    });
  s.results = s.files
    .filter(
      (f) =>
        (f.dir === s.searchDir || (o.deep && f.dir.startsWith(s.searchDir + "/"))) &&
        !f.dir.startsWith("/Trash") &&
        name.test(f.name) &&
        content.test(description(f)) &&
        dates(f) &&
        (!o.min || f.k >= o.min * unit) &&
        (!o.max || f.k <= o.max * unit) &&
        (s.searchType === "All" ||
          (s.searchType === "Folders"
            ? f.folder
            : s.searchType === "Files"
              ? !f.folder
              : s.searchType === "Images"
                ? /JPG|PNG|SVG/.test(ext(f))
                : /TXT|MD|PDF/.test(ext(f)))),
    )
    .map((f) => f.id);
  s.searched = true;
}
function locate(f) {
  if (!f) return notice("This reference is missing.");
  navigate(f.dir);
  const t = current();
  t.hidden = f.name.startsWith(".");
  mark(s.focus, f.id);
  fly = null;
}
function libraryMenu() {
  popup([
    ...Object.keys(cfg.libs).map((n) => [
      `${n} · ${cfg.libs[n].length}`,
      () => {
        cfg.lib = n;
        s.libSel = [];
      },
    ]),
    "-",
    "New Library",
    "Rename library",
    "Remove library",
  ]);
}
function nameLibrary(old, ids = []) {
  promptName(old ? "Rename library" : "New Library", old || "", (name) => {
    if (Object.hasOwn(cfg.libs, name) && name !== old) return "Library already exists.";
    if (old && old !== name) {
      cfg.libs[name] = cfg.libs[old];
      delete cfg.libs[old];
      for (const p of s.panes) for (const t of p.tabs) if (t.path === "@" + old) t.path = "@" + name;
    } else if (!old) cfg.libs[name] = [];
    cfg.lib = name;
    s.libSel = [];
    if (ids.length) gather(name, ids);
  });
}
function gather(name, ids = current().sel) {
  const target = cfg.libs[name];
  if (!ids.length) return notice("Select files or run a search first.");
  const n = target.length;
  for (const id of ids) if (file(id) && !target.includes(id)) target.push(id);
  cfg.lib = name;
  s.libSel = [];
  s.showShelf = true;
  notice(`${target.length - n} added to ${name} · originals unchanged`);
}
function chooseLibrary(ids) {
  if (!ids.length) return notice("Nothing to collect.");
  popup([
    ...Object.keys(cfg.libs).map((name) => [name, () => gather(name, ids)]),
    ["New Library…", () => nameLibrary("", ids)],
  ]);
}
function removeRefs(ids, name = cfg.lib) {
  cfg.libs[name] = cfg.libs[name].filter((id) => !ids.includes(id));
  s.libSel = s.libSel.filter((id) => !ids.includes(id));
  notice("Reference removed · original unchanged");
}
function description(f) {
  return ext(f) === "MD"
    ? "North Coast — winter editorial\n\nDeliver the landscape sequence and contact sheets. Keep the lighthouse frames together."
    : "";
}
function previewFile(f) {
  if (!f) return "<p>Original unavailable</p>";
  if (/PNG|JPG|SVG|MP4/.test(ext(f)))
    return (
      art(f) +
      (ext(f) === "MP4"
        ? btn(
            s.play ? "Pause" : "Play",
            () => (s.play = !s.play),
            "chip",
            s.play ? "Pause sample" : "Play sample",
          )
        : "")
    );
  return description(f)
    ? `<pre>${description(f)}</pre>`
    : art(f) + "<p>Preview unavailable for this format.</p>";
}
function peek(files = selected()) {
  if (!files.length) return notice("Select at least one item.");
  const d = dialog(
    "Review selection",
    () => `<div class="preview">${previewFile(file(d.ids[d.index]))}</div>
    <div class="row">${ib("Previous", "Back", () => step(-1))}<b class="grow cut">${esc(file(d.ids[d.index])?.name || "Missing")}</b>${d.index + 1} / ${d.ids.length}${ib("Next", "Forward", () => step(1))}</div>`,
    "wide peek",
  );
  d.ids = files.map((f) => f.id);
  d.index = 0;
  function step(n) {
    d.index = (d.index + n + files.length) % files.length;
    s.play = false;
  }
  d.step = step;
}
function openFile(f) {
  if (!f) return notice("Select an item first.");
  if (f.folder) return navigate(full(f));
  activity(`Simulated open · ${f.name} via ${cfg.aliases[ext(f)] || "system default"}`);
}
function openWith() {
  const f = selected()[0];
  if (!linux()) return openFile(f);
  const d = dialog(
    "Open With",
    () =>
      `<p>${esc(f.name)}</p>${select("Application", ["Image Viewer", "Text Editor", "VLC", "Studio"], d.app, (v) => (d.app = v))}${check("Remember for " + ext(f), d.remember, (v) => (d.remember = v))}`,
  );
  d.app = "Image Viewer";
  d.ok = "Open";
  d.submit = () => {
    if (d.remember) cfg.aliases[ext(f)] = d.app;
    activity("Simulated open · " + d.app);
  };
}
function snapshot() {
  return clone(s.files);
}
function commit(title, before, source = selected(), reversible = true) {
  if (source.length) {
    for (const pane of s.panes) {
      const tab = pane.tabs[pane.index];
      const ids = source.filter((f) => tab.sel.includes(f.id)).map((f) => f.id);
      if (tab === current() && ids.length) tab.previous = { ids, path: tab.path };
    }
  }
  if (reversible) s.undo.push({ before, after: snapshot(), title });
  else s.undo = [];
  s.redo = [];
  refreshRefs();
  activity(title);
}
function refreshRefs() {
  for (const pane of s.panes)
    for (const t of pane.tabs) {
      const ids = entries(t).map((f) => f.id);
      t.sel = t.sel.filter((id) => ids.includes(id));
      if (!ids.includes(t.cursor)) t.cursor = null;
    }
}
function undo(redo) {
  const entry = (redo ? s.redo : s.undo).pop();
  if (!entry) return notice("Nothing to " + (redo ? "redo" : "undo"));
  s.files = clone(redo ? entry.after : entry.before);
  (redo ? s.undo : s.redo).push(entry);
  refreshRefs();
  activity((redo ? "Redid " : "Undid ") + entry.title);
}
function restoreSelection() {
  const t = current(),
    prev = t.previous;
  if (!prev || prev.path !== t.path) return notice("No previous operation in this tab and folder.");
  const visible = listing().map((f) => f.id);
  t.sel = prev.ids.filter((id) => visible.includes(id));
  t.cursor = t.sel[0] || null;
  notice(
    `${t.sel.length} ${commanderMode() ? "marked" : "selected"} · ${prev.ids.length - t.sel.length} missing or filtered`,
  );
}
function validName(name) {
  return (
    name.trim() &&
    ![".", "..", "__proto__", "prototype", "constructor"].includes(name) &&
    !/[\\/\0]/.test(name) &&
    !(windows() && /[<>:"|?*]/.test(name))
  );
}
function renameEntry(f, name, dir = f.dir) {
  const old = full(f);
  f.name = name;
  f.dir = dir;
  if (f.folder)
    for (const child of s.files)
      if (child.dir === old || child.dir.startsWith(old + "/"))
        child.dir = full(f) + child.dir.slice(old.length);
}
function createOrRename(action) {
  const f = action === "Rename" ? selected()[0] : null;
  if (f && selected().length > 1) return batchRename();
  promptName(action, f?.name || "", (name) => {
    const dir = f?.dir ?? current().path;
    if (at(dir + "/" + name) && at(dir + "/" + name) !== f) return "That name is already taken.";
    const before = snapshot();
    if (f) renameEntry(f, name);
    else
      s.files.push({
        id: uid(),
        dir,
        name,
        folder: action === "New Folder",
        day: 21,
        k: action === "New Folder" ? null : 0,
        art: 1,
      });
    commit(action + " · " + name, before, f ? [f] : []);
  });
}
function batchRename() {
  const files = selected();
  function names() {
    let re;
    if (d.regex && d.find) {
      try {
        re = new RegExp(d.find, "g");
      } catch (e) {
        if (e instanceof SyntaxError) return { error: e.message };
        throw e;
      }
    }
    const paths = new Set();
    const targets = files.map((f, i) => {
      let v = d.find ? (re ? f.name.replace(re, d.replace) : f.name.replaceAll(d.find, d.replace)) : f.name;
      const dot = v.lastIndexOf("."),
        suffix = !f.folder && dot > 0 && dot < v.length - 1 ? dot : v.length;
      const pos = d.position === "Beginning" ? 0 : d.position === "End" ? v.length : suffix;
      const number = String(+d.start + i).padStart(Math.min(10, +d.pad), "0");
      v = v.slice(0, pos) + d.insert + v.slice(pos);
      if (d.number) v = d.where === "Prefix" ? number + d.sep + v : v + d.sep + number;
      return d.casing === "Uppercase"
        ? v.toUpperCase()
        : d.casing === "Lowercase"
          ? v.toLowerCase()
          : d.casing === "Title case"
            ? v.replace(/\b\w/g, (c) => c.toUpperCase())
            : v;
    });
    for (const [i, target] of targets.entries()) {
      const path = files[i].dir + "/" + target;
      if (!validName(target) || paths.has(path) || (at(path) && at(path) !== files[i]))
        return { error: "Invalid or duplicate target: " + target };
      paths.add(path);
    }
    return { targets };
  }
  const d = dialog(
    "Batch Rename",
    () => {
      const result = names();
      d.block = !!result.error;
      return `<div class="two">${field(d, "insert", "Insert text")}${pick(d, "position", "Position", "Before extension|Beginning|End")}${field(d, "find", "Find")}${field(d, "replace", "Replace with")}${check("Use regular expression", d.regex, (v) => (d.regex = v))}${pick(d, "casing", "Case", "Preserve|Uppercase|Lowercase|Title case")}
      ${d.regex ? `<div>Capture groups ${["$1", "$2"].map((v) => btn(v, () => insert(d, "replace", v))).join("")}</div>` : ""}
      ${check("Add sequential number", d.number, (v) => (d.number = v))}${d.number ? field(d, "start", "Start", "number") + field(d, "pad", "Zero padding", "number") + field(d, "sep", "Separator") + pick(d, "where", "Number position", "Prefix|Suffix") : ""}</div>
      ${result.error ? `<p class="error">${esc(result.error)}</p>` : files.map((f, i) => `<p>${esc(f.name)} → <strong>${esc(result.targets[i])}</strong></p>`).join("")}`;
    },
    "wide resizable",
  );
  Object.assign(d, {
    insert: "",
    find: "",
    replace: "",
    position: "Before extension",
    casing: "Preserve",
    start: 1,
    pad: 2,
    where: "Prefix",
    sep: "-",
    ok: "Rename Items",
  });
  d.submit = () => {
    const result = names();
    if (result.error) return result.error;
    const before = snapshot();
    files.forEach((f, i) => renameEntry(f, result.targets[i]));
    commit("Batch rename", before, files);
  };
}
function deleteItems(permanent) {
  const files = selected();
  confirmAction(
    permanent ? "Delete Permanently" : "Move to Trash",
    files.map((f) => f.name).join(", ") + (permanent ? " · Cannot be undone." : ""),
    () => {
      const before = snapshot();
      for (const f of files) {
        if (permanent)
          s.files = s.files.filter(
            (c) => c !== f && !(f.folder && (c.dir === full(f) || c.dir.startsWith(full(f) + "/"))),
          );
        else renameEntry(f, unique(f.name, "/Trash"), "/Trash");
      }
      commit(`${permanent ? "Deleted" : "Trashed"} ${files.length} items`, before, files, !permanent);
    },
  );
}
function unique(name, dir) {
  const dot = name.lastIndexOf("."),
    suffix = dot > 0 ? name.slice(dot) : "",
    stem = name.slice(0, name.length - suffix.length).replace(/ \(\d+\)$/, "");
  let i = 1;
  while (at(dir + "/" + name)) name = `${stem} (${i++})${suffix}`;
  return name;
}
function transferForm(files, move) {
  const verb = move ? "Move" : "Copy";
  const d = dialog(
    verb + " To",
    () => `<small>${files.length} items · ${total(files)} · ${esc(showPath(files[0].dir))}</small>
    <div class="row wrap">${files.map((f) => `<span class="chip">${esc(f.name)}</span>`).join("")}</div>
    ${field(d, "destination", "Destination folder")}<small>Tab completes a folder name.</small>
    ${pick(d, "policy", "If a name already exists", "Ask each time|Skip|Keep Both|Overwrite")}
    ${btn("Queue (MVP4)", null, "", "Queue (MVP4)", true)}`,
  );
  d.destination = showPath(current(view.split ? 1 - s.focus : s.focus).path);
  d.policy = "Ask each time";
  d.ok = verb;
  d.submit = () => {
    const target = parsePath(d.destination);
    if (target && !at(target)?.folder) return "Choose an existing folder.";
    closeDialog();
    transfer(files, target, move, d.policy);
    return false;
  };
}
function transfer(files, dir, move = false, policy = "Ask each time", extract = false) {
  if (!files.length) return notice("Select a source first.");
  if ((dir && !at(dir)?.folder) || dir === "/Private" || s.limit === "Blocked operation")
    return notice("Destination unavailable · no changes made.");
  if (files.some((f) => f.folder && (dir === full(f) || dir.startsWith(full(f) + "/"))))
    return notice("Cannot transfer a folder inside itself.");
  const original = files;
  if (move) files = files.filter((f) => f.dir !== dir);
  if (!files.length) return notice("Already in this folder.");
  const before = snapshot(),
    decisions = [],
    staged = new Map();
  const pairMode = enabled("pairs");
  function next() {
    for (let i = decisions.length; i < files.length; i++) {
      const f = files[i],
        existing = staged.get(f.name) || at(dir + "/" + f.name);
      if (existing && policy === "Ask each time") {
        const collisions = files.filter((item) => at(dir + "/" + item.name) || staged.has(item.name));
        const d = dialog(
          pairMode ? "Compare versions" : "Resolve name conflicts",
          () => {
            const version = (title, item, path) =>
              `<div class="version"><div class="label">${title}</div>${previewFile(item)}<b>${esc(item.name)}</b><small>${esc(showPath(path))}</small><div>${size(item.k)} · ${metadata(item, "Modified")}</div></div>`;
            return `${
              pairMode
                ? `<small>Item ${i + 1} of ${files.length} · ${f.day === existing.day ? "Same date" : f.day > existing.day ? "Incoming is newer" : "Existing is newer"}</small>
            <div class="two versions">${version("Incoming", f, f.dir)}${version("Existing", existing, dir)}</div>
            ${check("Apply this choice to remaining conflicts", d.all, (v) => (d.all = v))}`
                : `<p>${esc(collisions.map((c) => c.name).join(", "))} already exist. Choose for all conflicts.</p>`
            }
            <div class="actions">${btn("Cancel", closeDialog)}${["Skip", "Keep Both", "Overwrite"]
              .map((choice) =>
                btn(
                  choice,
                  () => {
                    if (choice === "Overwrite" && existing.id === f.id)
                      return notice("Cannot overwrite an item with itself.");
                    closeDialog();
                    if (!pairMode || d.all) policy = choice;
                    decisions.push(choice);
                    if (choice === "Overwrite") staged.set(f.name, f);
                    next();
                  },
                  choice === "Overwrite" ? "danger" : "chip",
                  choice === "Overwrite" && extract ? "Replace" : choice,
                ),
              )
              .join("")}</div>`;
          },
          pairMode ? "wide" : "",
        );
        d.experimental = pairMode;
        return;
      }
      const choice = existing ? policy : "Copy";
      decisions.push(choice);
      if (choice !== "Skip") staged.set(f.name, f);
    }
    let count = 0;
    files.forEach((f, i) => {
      const existing = at(dir + "/" + f.name),
        choice = decisions[i];
      if (choice === "Skip" || (choice === "Overwrite" && existing === f)) return;
      if (choice === "Overwrite" && existing)
        s.files = s.files.filter(
          (child) =>
            child !== existing &&
            !(
              existing.folder &&
              (child.dir === full(existing) || child.dir.startsWith(full(existing) + "/"))
            ),
        );
      const name = unique(f.name, dir);
      if (move) renameEntry(f, name, dir);
      else {
        const children = f.folder
          ? s.files.filter((c) => c.dir === full(f) || c.dir.startsWith(full(f) + "/"))
          : [];
        s.files.push(
          { ...f, dir, name, id: uid() },
          ...children.map((c) => ({ ...c, id: uid(), dir: dir + "/" + name + c.dir.slice(full(f).length) })),
        );
      }
      count++;
    });
    if (count)
      commit(
        `${extract ? "Extracted" : move ? "Moved" : "Copied"} ${count} → ${leaf(dir)}`,
        before,
        original,
      );
    else notice("No items changed.");
  }
  next();
}
function extractTo(path) {
  transfer(
    [
      { name: "Brief.md", dir: "/Archive", day: 11, id: -1, k: 42, art: 1 },
      { name: "Credits.txt", dir: "/Archive", day: 15, id: -2, k: 27, art: 2 },
    ],
    path,
    false,
    "Ask each time",
    true,
  );
}
function differenceFiles() {
  return [0, 1].flatMap((i) =>
    entries(current(i)).filter((f) => diff(f, i) !== "Identical" && !(i && diff(f, i) === "Different")),
  );
}
function compareSummary() {
  s.compare ??= { hide: false, content: false };
  dialog(
    "Compare Folders",
    () => {
      const left = entries(current(0)),
        right = entries(current(1));
      const counts = ["Different", "Left only", "Right only", "Identical"]
        .map(
          (kind, k) =>
            `<div class="row stat"><span class="grow ${kind.split(" ")[0]}">${kind}</span><b>${(k === 2 ? right : left).filter((f) => diff(f, k === 2 ? 1 : 0) === kind).length}</b></div>`,
        )
        .join("");
      const newer = (i) =>
        entries(current(i)).filter(
          (f) =>
            !f.folder &&
            (diff(f, i).endsWith("only") ||
              (diff(f, i) === "Different" && f.day > at(current(1 - i).path + "/" + f.name)?.day)),
        );
      return `<small>One level · name, size and date</small>${counts}
      ${check("Also compare content", s.compare.content, (v) => (s.compare.content = v))}${check("Hide identical items", s.compare.hide, (v) => (s.compare.hide = v))}
      <div class="row wrap">${[0, 1]
        .map((i) =>
          btn("Copy newer " + (i ? "←" : "→"), () => {
            closeDialog();
            s.focus = i;
            transfer(newer(i), current(1 - i).path);
          }),
        )
        .join("")}
      ${btn("Select differences", () => {
        for (const i of [0, 1])
          current(i).sel = entries(current(i))
            .filter((f) => diff(f, i) !== "Identical")
            .map((f) => f.id);
        closeDialog();
      })}</div>
      <div class="actions">${btn("Exit comparison", () => {
        s.compare = null;
        closeDialog();
      })}${btn("Keep marks", closeDialog, "primary")}</div>`;
    },
    "summary",
  );
}
function newTerminal() {
  s.terms.push({
    id: uid(),
    path: current().path.startsWith("@") ? "" : current().path,
    log: [],
    name: cfg.shells[cfg.shell].name,
    text: "",
  });
  s.term = s.terms.length - 1;
}
function linkTerminal() {
  if (!s.terms.length) newTerminal();
  const d = dialog(
    "Link terminal",
    () => `${select(
      "Terminal",
      s.terms.map((t, i) => [t.id, `${i + 1} · ${t.name}`]),
      d.term,
      (v) => (d.term = +v),
    )}
    ${select(
      "Folder tab",
      s.panes
        .slice(0, view.split ? 2 : 1)
        .flatMap((p, i) => p.tabs.map((t) => [t.id, `${i + 1} / ${leaf(t.path)}`])),
      d.tab,
      (v) => (d.tab = +v),
    )}
    <p>Changes travel both ways between these tabs only. No shell runs.</p>`,
  );
  Object.assign(d, { term: s.terms[s.term].id, tab: current().id, ok: "Link", experimental: true });
  d.submit = () => {
    const path = s.panes.flatMap((p) => p.tabs).find((t) => t.id === d.tab).path;
    if (path.startsWith("@") || path === "/Private") return "Choose an accessible physical folder.";
    s.link = { tab: d.tab, term: d.term };
    linkedTerm().path = path;
  };
}
function terminalPanel() {
  const t = s.terms[s.term],
    paired = linkedTerm(),
    tab = paired && s.panes.flatMap((p) => p.tabs).find((x) => x.id === s.link.tab);
  return `<div class="row scrollx">${s.terms.map((term, i) => btn(`${i + 1} · ${term.name}`, () => (s.term = i), i === s.term ? "chosen" : "")).join("")}${ib("New Terminal", "plus")}
    ${
      t
        ? ib("Close terminal", "close", () => {
            if (s.link?.term === t.id) s.link = null;
            s.terms.splice(s.term, 1);
            s.term = 0;
            if (!s.terms.length && cfg.closeTerminal) s.docks[cfg.docks.Terminal] = null;
          })
        : ""
    }${enabled("link") ? (paired ? btn("Unlink", () => (s.link = null), "accent", icon("link") + ` ${esc(paired.name)} ↔ ${esc(leaf(tab?.path || ""))} · Unlink`) : command("Link terminal")) : ""}</div>
    ${
      t
        ? `<div class="terminal" style="font-size:${cfg.shellFont}px;line-height:${cfg.lineHeight}"><small>Fictional shell · try ls, pwd, cd .. or cd Exports</small><pre>${esc(t.log.join("\n"))}</pre>
      <div class="row"><b title="${esc(showPath(t.path))}">${esc(showPath(t.path))} ›</b>${input("Terminal input", t.text, (v) => (t.text = v), "terminal")}</div></div>`
        : ""
    }`;
}
function terminalEnter() {
  const term = s.terms[s.term],
    cmd = term.text.trim();
  term.log.push("› " + cmd);
  term.text = "";
  if (cmd === "pwd") term.log.push(showPath(term.path));
  else if (cmd === "ls")
    term.log.push(
      s.files
        .filter((f) => f.dir === term.path)
        .map((f) => f.name)
        .join("  "),
    );
  else if (cmd.startsWith("cd ")) {
    const arg = cmd.slice(3),
      path =
        arg === ".."
          ? parent(term.path)
          : /^(~|\/|[A-Z]:)/.test(arg)
            ? parsePath(arg)
            : term.path + "/" + arg;
    if ((path && !at(path)?.folder) || path === "/Private")
      return term.log.push("Not an accessible fixture directory.");
    term.path = path;
    if (term === linkedTerm())
      for (const [i, p] of s.panes.entries()) {
        const tab = p.tabs.find((t) => t.id === s.link.tab);
        if (!tab || tab.path === path) continue;
        if (tab === current(i)) {
          const focus = s.focus;
          navigate(path, i);
          s.focus = focus;
        } else {
          tab.history.splice(++tab.pos, Infinity, path);
          Object.assign(tab, { path, sel: [], cursor: null, filter: "" });
        }
      }
  } else term.log.push("Simulation only · ls, pwd, cd");
}
