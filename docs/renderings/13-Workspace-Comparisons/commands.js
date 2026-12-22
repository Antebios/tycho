function split(mode) {
  s.split = mode;
  s.compare = null;
  if (mode === "Single") s.focus = 0;
  s.next = "list" + s.focus;
}
function focusOther() {
  if (s.split !== "Single") {
    s.focus = 1 - s.focus;
    s.next = "list" + s.focus;
  }
}
function chooseTab(i, k) {
  s.panes[i].index = k;
  s.focus = i;
  s.compare = null;
  s.editPath = false;
  s.next = "list" + i;
}
function closeTab(i, k, moving = false) {
  const p = s.panes[i],
    t = p.tabs.splice(k, 1)[0];
  if (!moving) {
    p.closed.unshift(t);
    p.closed.length = Math.min(p.closed.length, 10);
    if (s.link?.tab === t.id) s.link = null;
  }
  if (!p.tabs.length) p.tabs.push(newTab(""));
  chooseTab(i, Math.max(0, Math.min(p.index - (k < p.index ? 1 : 0), p.tabs.length - 1)));
  return t;
}
function moveTab(i, k, j, n) {
  if (i === j && k === n) return;
  const tab = closeTab(i, k, true);
  if (i !== j && !view.split) split("Vertical");
  s.panes[j].tabs.splice(n, 0, tab);
  chooseTab(j, n);
}
function openGroup(name, i = s.focus, replace = false) {
  if (i && !view.split) split("Vertical");
  const pane = s.panes[i];
  if (replace) {
    pane.closed = [...pane.tabs, ...pane.closed].slice(0, 10);
    if (pane.tabs.some((t) => t.id === s.link?.tab)) s.link = null;
    pane.tabs = [];
  }
  pane.tabs.push(...cfg.groupsList[name].map(newTab));
  chooseTab(i, pane.tabs.length - cfg.groupsList[name].length);
}
function groupDialog(cmd) {
  if (cmd === "Open Saved Tab Group") {
    const d = dialog(
      cmd,
      () =>
        select("Group", Object.keys(cfg.groupsList), d.name, (v) => (d.name = v)) +
        pick(d, "target", "Target pane", "Primary|Secondary") +
        pick(d, "mode", "Open mode", "Add to existing tabs|Replace existing tabs"),
    );
    d.target = s.focus ? "Secondary" : "Primary";
    d.mode = "Add to existing tabs";
    d.name = Object.keys(cfg.groupsList)[0];
    d.ok = "Open";
    d.submit = () => {
      if (!d.name) return "No saved groups.";
      openGroup(d.name, Number(d.target === "Secondary"), d.mode === "Replace existing tabs");
    };
  } else
    promptName(cmd, "", (name) => {
      if (Object.hasOwn(cfg.groupsList, name)) return "Group already exists.";
      const p = s.panes[s.focus];
      cfg.groupsList[name] = p.tabs.map((t) => t.path);
      if (cmd.endsWith("Close")) {
        if (p.tabs.some((t) => t.id === s.link?.tab)) s.link = null;
        p.closed = [...p.tabs, ...p.closed].slice(0, 10);
        p.tabs = [newTab("")];
        p.index = 0;
        s.compare = null;
      }
    });
}
function dockMenu(k) {
  const i = cfg.docks[k],
    list = cfg.order["Activity Bar"];
  popup([
    ...[0, 1, 2].map((j) => [
      "Move to " + ["Primary", "Secondary", "Bottom"][j],
      () => moveDock(k, j),
      j === i,
    ]),
    ...[-1, 1].map((dir) => [
      dir === 1 ? "Move down" : "Move up",
      () => {
        const group = list.filter((n) => cfg.docks[n] === i),
          next = group[group.indexOf(k) + dir];
        if (next) {
          const a = list.indexOf(k),
            b = list.indexOf(next);
          [list[a], list[b]] = [list[b], list[a]];
        }
      },
    ]),
    ...active("Activity Bar").filter((n) => cfg.docks[n] === i),
    ["Activity Bar settings", () => settings("Activity Bar")],
  ]);
}
function assignHotlist(path) {
  const d = dialog(
    "Assign Keyboard Shortcut",
    () => `<p>${esc(showPath(path))}</p>${field(d, "letter", "Ctrl+Alt + letter or number")}`,
  );
  d.letter = "";
  d.ok = "Assign";
  d.submit = () => {
    const key = d.letter.toUpperCase();
    if (!/^[A-Z0-9]$/.test(key) || key === "B") return "Use a single letter or digit. B is reserved.";
    if (Object.hasOwn(cfg.hotlist, key) && cfg.hotlist[key] !== path) return "Shortcut already assigned.";
    cfg.hotlist[key] = path;
  };
}
function moveDock(k, j) {
  if (s.docks[cfg.docks[k]] === k) s.docks[cfg.docks[k]] = null;
  cfg.docks[k] = j;
  toggleDock(k, true);
}
function toggleDock(k, force = false) {
  const i = cfg.docks[k];
  s.showShelf = false;
  if (!force && s.docks[i] === k && (fly === i || (view.sizes[i] && !(workbench() && i === 1)))) {
    if (fly === i) fly = null;
    else s.docks[i] = null;
    return;
  }
  s.docks[i] = k;
  s.last[i] = k;
  if (k === "Terminal") {
    if (!s.terms.length) newTerminal();
    s.next = "terminal";
  }
  if (k === "Search") s.next = "searchBox";
  if (k === "Activity History") s.unread = 0;
  if (!measure().sizes[i] || (workbench() && i === 1)) fly = i;
}
function editPath() {
  s.editPath = true;
  s.pathDraft = showPath(current().path);
  s.next = "pathInput";
}
function folderMenu(path) {
  const folders = s.files.filter((f) => f.dir === path && f.folder);
  if (!folders.length) return notice("No subfolders");
  popup(folders.map((f) => [f.name, () => navigate(full(f))]));
}
function completePath(text) {
  const path = parsePath(text),
    next = s.files.find((f) => f.folder && full(f).toLowerCase().startsWith(path.toLowerCase()));
  if (!next) {
    notice("No matching directory");
    return text;
  }
  return showPath(full(next)) + (windows() ? "\\" : "/");
}
function sortBy(name) {
  const t = current();
  t.desc = t.sort === name ? !t.desc : false;
  t.sort = name;
}
function presentation() {
  const t = current();
  const d = dialog(
    "Presentation options",
    () => `<div class="row wrap">${["List", "Tree", "Icon", "Grid", "Thumbnail"].map((mode) => btn(mode, () => (t.mode = mode), t.mode === mode ? "chosen" : "", icon(mode) + mode)).join("")}</div>
    ${select("Sort by", columnNames, t.sort, (v) => (t.sort = v))}${check("Descending", t.desc, (v) => (t.desc = v))}
    ${pick(t, "org", "Organize", "Sections|Folders first|Files first|Mixed")}${check("Show hidden items", t.hidden, (v) => (t.hidden = v))}
    ${field(t, "filter", "Filter file list (regex)")}${proposed() ? check("Use manual widths and scroll", t.manual, (v) => (t.manual = v)) : ""}
    ${command("File List Columns")}${command("File Lister settings")}
    <div class="row wrap">${["Back", "Forward", "Refresh"]
      .map((c) =>
        btn(c, () => {
          closeDialog();
          run(c);
        }),
      )
      .join("")}</div>`,
  );
  d.ok = "Done";
  d.submit = () => {};
}
function palette(prefix) {
  function results() {
    const q = d.q.trim(),
      cmd = q.startsWith(">"),
      special = q.startsWith("@"),
      part = q.replace(/^[>@]\s*/, "");
    const targets = [];
    const add = (name, label, fn, off = false) => targets.push({ name, label, fn, off });
    if (cmd) {
      for (const k of commands()) add(k, keyFor(k), () => run(k), disabled(k));
    } else {
      if (!special) {
        s.panes
          .slice(0, view.split ? 2 : 1)
          .forEach((p, i) =>
            p.tabs.forEach((t, index) =>
              add(leaf(t.path), `Open · ${i + 1} / ${showPath(t.path)}`, (e) =>
                e.altKey || e.ctrlKey ? go(t.path, e) : chooseTab(i, index),
              ),
            ),
          );
        for (const path of s.files.filter((f) => f.folder).map(full))
          add(leaf(path), showPath(path), (e) => go(path, e));
      }
      if (!special || cfg.favorites)
        for (const path of cfg.favoritesList)
          add(leaf(path), "Favorite · " + showPath(path), (e) => go(path, e));
      if (!special || cfg.libraries)
        for (const name of Object.keys(cfg.libs)) add(name, "Library", (e) => go("@" + name, e));
      if (!special || cfg.groups)
        for (const name of Object.keys(cfg.groupsList)) add(name, "Tab group", () => openGroup(name));
    }
    return targets.filter(
      (r) =>
        matches(r.name + " " + r.label, part) ||
        [...part.toLowerCase()].reduce(
          (k, c) => (k < 0 ? -1 : r.name.toLowerCase().indexOf(c, k) + 1 || -1),
          0,
        ) >= 0,
    );
  }
  function go(path, e) {
    if (e.altKey && !view.split) split("Vertical");
    if (e.ctrlKey || e.metaKey) openTab(path);
    else navigate(path, e.altKey ? 1 - s.focus : s.focus);
  }
  const d = dialog(
    "Go to Anything",
    () => `${input(
      "Search locations, > commands, @ favorites",
      d.q,
      (v) => {
        d.q = v;
        d.index = 0;
      },
      "quick",
    )}
    <small>Enter open · Ctrl+Enter new tab · Alt+Enter other pane</small>
    ${
      results()
        .map((r, i) =>
          btn(
            r.name,
            (e) => d.choose(i, e),
            "result " + (i === d.index ? "chosen" : ""),
            `<span class="grow cut">${esc(r.name)}</span><small class="cut">${esc(r.label)}</small>`,
            r.off,
          ),
        )
        .join("") || "<p>No matches</p>"
    }`,
    "palette",
  );
  d.q = prefix;
  d.index = 0;
  d.step = (n) => (d.index = Math.max(0, Math.min(results().length - 1, d.index + n)));
  d.choose = (i, e) => {
    const result = results()[i];
    if (result && !result.off) {
      closeDialog();
      result.fn(e);
    }
  };
}
function themes(cmd) {
  const [id, , list] = categories.Appearance.find(([, label]) => label === cmd);
  const old = cfg[id],
    values = list.split("|");
  const d = dialog(cmd, () =>
    values
      .map((v) =>
        btn(
          v,
          () => {
            applySetting(id, v);
            d.cancel = null;
            closeDialog();
          },
          cfg[id] === v ? "chosen" : "",
        ),
      )
      .join(""),
  );
  d.step = (n) => applySetting(id, values[(values.indexOf(cfg[id]) + n + values.length) % values.length]);
  d.cancel = () => applySetting(id, old);
  d.submit = () => {
    d.cancel = null;
  };
}
function disabled(name) {
  if (!name || name === "Synchronize") return true;
  if (["Copy →", "Copy ←", "Move →", "Move ←"].includes(name))
    return !view.split || !selected(name.endsWith("←") ? 1 : 0).length;
  if (
    [
      "Compare Files",
      "Compare Folders",
      "Mirror Folder",
      "Swap Panes",
      "Select Same Names",
      "Focus Other Pane",
      "Focus secondary",
    ].includes(name) &&
    !view.split
  )
    return true;
  if (name === "Compare Files") return [0, 1].some((i) => selected(i).length !== 1 || selected(i)[0].folder);
  if (
    [
      "Open",
      "Open With",
      "Rename",
      "Edit file",
      "Copy",
      "Cut",
      "Delete",
      "Delete Permanently",
      "Copy To",
      "Move To",
      "Duplicate",
      "Add to Library",
      "Review selection",
      "Copy as Name",
      "Copy Relative Path",
      "Select Same Extension",
    ].includes(name)
  )
    return !selected().length;
  if (["New Folder", "New File"].includes(name))
    return current().path.startsWith("@") || current().path === "/Private";
  if (name.startsWith("Extract")) return !selected()[0] || ext(selected()[0]) !== "ZIP";
  return (
    {
      "Exit comparison": !s.compare,
      "Remove from Library": !current().path.startsWith("@"),
      Back: !current().pos,
      Forward: current().pos === current().history.length - 1,
      Up: !current().path,
      Undo: !s.undo.length,
      Redo: !s.redo.length,
      Paste: !s.clip.length,
      "Reopen Closed Tab": !s.panes[s.focus].closed.length,
      "Restore selection": !current().previous,
    }[name] || false
  );
}
function simulateJob(name) {
  if (s.busy) return notice("Finish the current simulated operation first.");
  s.busy = setTimeout(() => {
    s.busy = null;
    activity(name + (s.limit === "Timeout" ? " · timed out" : " · simulated completion"));
    render();
  }, 1800);
  notice("Simulating " + name + " · cancel in status bar");
}
function cancelBusy() {
  clearTimeout(s.busy);
  s.busy = null;
  activity("Canceled");
}
function run(cmd) {
  if (!cmd || !available(cmd) || disabled(cmd)) return notice("Not available for this selection.");
  const t = current(),
    p = s.panes[s.focus],
    sel = selected(),
    ids = listing().map((f) => f.id);
  if (Object.hasOwn(menus, cmd)) return popup(menus[cmd].split("|"));
  if (orderLists["Activity Bar"].includes(cmd)) return toggleDock(cmd);
  if (Object.hasOwn(categories, cmd)) return settings(cmd);
  if (["Single", "Vertical", "Horizontal"].includes(cmd)) return split(cmd);
  if (["List", "Tree", "Grid", "Thumbnail", "Icon"].includes(cmd)) {
    t.mode = cmd;
    return;
  }
  if (cmd.startsWith("Sort by ")) return sortBy(cmd.slice(8));
  if (cmd.includes(": ")) {
    const [key, value] = cmd.split(": "),
      row = categories["File Lister"].find(([, label]) => label === key);
    if (row) return applySetting(row[0], value);
  }
  if (/[←→]/.test(cmd)) {
    s.focus = cmd.endsWith("←") ? 1 : 0;
    return transfer(selected(), current(1 - s.focus).path, cmd.startsWith("Move"));
  }
  switch (cmd) {
    case "Library panel":
      cfg.libraryPanel = !cfg.libraryPanel;
      review.design = cfg.libraryPanel ? 2 : 1;
      s.showShelf = false;
      fly = null;
      return;
    case "New File":
    case "New Folder":
    case "Rename":
      return createOrRename(cmd);
    case "Delete":
    case "Delete Permanently":
      return deleteItems(cmd !== "Delete");
    case "Open":
      return openFile(file(t.cursor) || sel[0]);
    case "Open With":
      return openWith();
    case "Edit file":
      return activity("Simulated editor · " + sel[0].name);
    case "Open in VS Code":
      return approve("code", windows() ? "C:\\Tools\\Code.exe" : "/usr/bin/code", () =>
        simulateJob("VS Code"),
      );
    case "Refresh":
      s.compare = null;
      s.limit = "";
      return notice("Refreshed");
    case "Undo":
    case "Redo":
      return undo(cmd === "Redo");
    case "Copy":
    case "Cut":
      s.clip = [...t.sel];
      s.cut = cmd === "Cut";
      return notice(cmd + " · " + s.clip.length + " items in simulation");
    case "Paste":
      return transfer(lookup(s.clip), t.path, s.cut);
    case "Copy To":
    case "Move To":
      return transferForm(sel, cmd === "Move To");
    case "Duplicate":
      return transfer(sel, t.path, false, "Keep Both");
    case "Copy Path":
    case "Copy Relative Path":
    case "Copy as Name":
      s.copied =
        sel.map((f) => (cmd === "Copy Path" ? showPath(full(f)) : f.name)).join("\n") || showPath(t.path);
      return notice("Simulated clipboard · " + s.copied);
    case "Extract here":
      return extractTo(t.path);
    case "Extract to folder":
      return systemPicker("Folder", extractTo);
    case "Extract to new folder": {
      const name = unique(sel[0].name.replace(/\.zip$/i, ""), t.path);
      s.files.push({ id: uid(), folder: true, dir: t.path, name, k: null, day: 21 });
      return extractTo(t.path + "/" + name);
    }
    case "Go to Anything":
    case "Command Palette":
      return palette(cmd === "Command Palette" ? ">" : "");
    case "Go to Path":
      return editPath();
    case "Back":
    case "Forward":
      t.pos += cmd === "Back" ? -1 : 1;
      return navigate(t.history[t.pos], s.focus, false);
    case "Home":
      return navigate("");
    case "Up":
      return navigate(parent(t.path));
    case "Show Subfolders":
      return folderMenu(t.path);
    case "Recent":
    case "Favorites":
      return popup(
        (cmd === "Recent" ? cfg.recent : cfg.favoritesList).map((path) => [
          showPath(path),
          () => navigate(path),
        ]),
      );
    case "Add to Favorites": {
      const path = sel[0]?.folder ? full(sel[0]) : t.path;
      if (!cfg.favoritesList.includes(path)) cfg.favoritesList.push(path);
      return notice("Favorite · " + leaf(path));
    }
    case "Libraries":
      return popup(Object.keys(cfg.libs).map((n) => [n, () => navigate("@" + n)]));
    case "New Library":
      return nameLibrary("");
    case "Rename library":
      return nameLibrary(cfg.lib);
    case "Remove library":
      return confirmAction("Remove library", cfg.lib + " · Files stay in place.", () => {
        delete cfg.libs[cfg.lib];
        cfg.lib = Object.keys(cfg.libs)[0] || "Reference";
        cfg.libs[cfg.lib] ??= [];
        s.libSel = [];
      });
    case "Add to Library":
      return chooseLibrary([...t.sel]);
    case "Collect results":
      return chooseLibrary([...s.results]);
    case "Remove from Library":
      return removeRefs(t.sel, t.path.slice(1));
    case "Select All":
      t.sel = ids;
      break;
    case "Clear Selection":
      t.sel = [];
      break;
    case "Invert Selection":
      t.sel = ids.filter((id) => !t.sel.includes(id));
      break;
    case "Select Same Extension":
      t.sel = ids.filter((id) => ext(file(id)) === ext(sel[0]));
      break;
    case "Select by Pattern": {
      const d = dialog(
        cmd,
        () =>
          field(d, "pattern", "Patterns · separate with ;") +
          check("Add to the current selection", d.add, (v) => (d.add = v)),
      );
      d.pattern = "*.jpg";
      d.ok = "Select";
      d.submit = () => {
        const patterns = d.pattern.split(";").map(
          (part) =>
            new RegExp(
              "^" +
                part
                  .trim()
                  .replace(/[.+^${}()|[\]\\]/g, "\\$&")
                  .replaceAll("*", ".*")
                  .replaceAll("?", ".") +
                "$",
              "i",
            ),
        );
        const matches = ids.filter((id) => patterns.some((re) => re.test(file(id).name)));
        if (!matches.length) return "No matches.";
        t.sel = [...new Set([...(d.add ? t.sel : []), ...matches])];
      };
      break;
    }
    case "Mark and Move Down":
    case "Toggle Cursor Item":
      if (ids.length) {
        t.cursor ??= ids[0];
        toggle(t.sel, t.cursor);
        if (cmd.startsWith("Mark")) t.cursor = ids[ids.indexOf(t.cursor) + 1] || t.cursor;
        s.reveal = true;
      }
      break;
    case "Restore selection":
      return restoreSelection();
    case "Review selection":
      return peek();
    case "New Tab":
      return openTab(t.path);
    case "Close Tab":
      return closeTab(s.focus, p.index);
    case "Reopen Closed Tab":
      p.tabs.push(p.closed.shift());
      return chooseTab(s.focus, p.tabs.length - 1);
    case "Next Tab":
    case "Previous Tab":
      return chooseTab(s.focus, (p.index + p.tabs.length + (cmd === "Next Tab" ? 1 : -1)) % p.tabs.length);
    case "Move tab to other pane":
      return moveTab(s.focus, p.index, 1 - s.focus, s.panes[1 - s.focus].tabs.length);
    case "Save Tab Group":
    case "Save Tab Group and Close":
    case "Open Saved Tab Group":
      return groupDialog(cmd);
    case "Toggle Primary":
    case "Toggle Secondary":
    case "Toggle Panel": {
      const i = ["Toggle Primary", "Toggle Secondary", "Toggle Panel"].indexOf(cmd);
      return toggleDock(s.docks[i] || s.last[i]);
    }
    case "Terminal Here":
    case "New Terminal":
      newTerminal();
      return toggleDock("Terminal", true);
    case "Toggle Terminal":
      return toggleDock("Terminal");
    case "Link terminal":
      return linkTerminal();
    case "Toggle Main Toolbar":
      cfg.main = !cfg.main;
      break;
    case "Toggle Split":
      return split(view.split ? "Single" : "Vertical");
    case "Focus Other Pane":
      return focusOther();
    case "Focus primary":
    case "Focus secondary":
      s.focus = cmd === "Focus primary" ? 0 : 1;
      s.next = "list" + s.focus;
      break;
    case "Swap Panes":
      s.panes.reverse();
      s.focus = 1 - s.focus;
      break;
    case "Mirror Folder":
      navigate(t.path, 1 - s.focus);
      focusOther();
      break;
    case "Compare Folders":
      return compareSummary();
    case "Compare Files": {
      const a = selected(0)[0],
        b = selected(1)[0];
      return notice(a.k === b.k && a.art === b.art ? "Identical content" : "File contents differ");
    }
    case "Exit comparison":
      s.compare = null;
      break;
    case "Select Same Names":
      for (const i of [0, 1])
        current(i).sel = entries(current(i))
          .filter((f) => !diff(f, i).endsWith("only"))
          .map((f) => f.id);
      break;
    case "Toggle Hidden Items":
      t.hidden = !t.hidden;
      break;
    case "Calculate Folder Sizes":
      s.calculated.push(
        ...entries(t)
          .filter((f) => f.folder)
          .map((f) => f.id),
      );
      break;
    case "Toggle Sort Direction":
      t.desc = !t.desc;
      break;
    case "Presentation options":
      return presentation();
    case "Layout":
      return dialog(
        "Layout",
        () =>
          `<div class="row">${["Single", "Vertical", "Horizontal"].map((cmd) => command(cmd)).join("")}</div>` +
          categories["File Lister"]
            .filter(([id]) => ["layout", "visibility", "organization", "density"].includes(id))
            .map(setting)
            .join("") +
          command("Toggle Main Toolbar"),
      );
    case "File Lister settings":
      return settings("File Lister");
    case "Settings":
      return settings();
    case "Keyboard Shortcuts":
      return shortcuts();
    case "Color theme":
    case "File icon theme":
    case "Product icon theme":
      return themes(cmd);
    case "Next theme":
      return applySetting("theme", review.light ? "Dense Power User" : "Tycho Light");
    case "Refresh theme":
      return notice("Theme refreshed");
    case "Manage Profiles":
      return profiles();
    case "New Profile":
    case "New Empty Profile":
      return createProfile(cmd === "New Empty Profile");
    case "User Manual":
      return help();
    case "System actions":
      return systemActions();
    case "About":
      return dialog(
        "About",
        () =>
          `<h2>◆ Tycho</h2><p>Series 13 · ${review.platform} simulation</p><p>Independent design replica · reference 206dcfdeaf5c</p>`,
      );
    case "Maximize":
      review.width = review.width === widths[0] ? widths[2] : widths[0];
      break;
    case "Quit":
    case "Minimize":
    case "Close window":
      return dialog("Window simulation", () => btn("Restore workspace", closeDialog, "primary"));
    default:
      notice("Unavailable command: " + cmd);
  }
}
function systemActions() {
  if (s.limit === "Shell unavailable") {
    notice("Provider unavailable · Tycho menu");
    return run("Context");
  }
  const f = selected()[0];
  const d = dialog(
    windows() ? "Windows Shell" : mac() ? "Services" : "Desktop actions",
    () =>
      ["Open", "Open With", "Copy", "Cut", "Rename", "Delete"]
        .map((k) =>
          btn(
            k,
            () => {
              closeDialog();
              run(k);
            },
            "result",
            esc(k),
            disabled(k),
          ),
        )
        .join("") +
      btn(
        mac() ? "Get Info" : "Properties",
        () =>
          dialog(
            "Properties",
            () =>
              f
                ? `<h3>${esc(f.name)}</h3><p>${esc(showPath(full(f)))}</p>${columnNames
                    .slice(1)
                    .map((k) => `<p>${k} · ${metadata(f, k)}</p>`)
                    .join("")}`
                : "No file selected",
            "system " + osKey(),
          ),
        "result",
      ),
    "system " + osKey() + " summary",
  );
  d.system = true;
}
