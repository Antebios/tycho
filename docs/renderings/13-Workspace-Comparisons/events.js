function rememberAnchor(el) {
  const box = el.getBoundingClientRect();
  anchor = { x: box.left, y: box.bottom + 2, label: el.ariaLabel };
}
function paneIndex(el) {
  const pane = el.closest("[data-pane]");
  return pane ? +pane.dataset.pane : s.focus;
}
let lastClick = {},
  hoverPane;
document.addEventListener("auxclick", (e) => {
  if (e.button !== 1) return;
  const f = file(+e.target.closest("[data-entry]")?.dataset.entry);
  if (f?.folder) {
    e.preventDefault();
    openTab(full(f), paneIndex(e.target));
    render();
  }
});
document.addEventListener("click", (e) => {
  const el = e.target,
    button = el.closest("button"),
    row = el.closest("[data-entry]");
  if (s.ignoreClick) {
    s.ignoreClick = false;
    return;
  }
  if (menu && !el.closest(".popup")) {
    menu = null;
    return render();
  }
  if (fly !== null && !el.closest(".overlay,.rail,.veil,.popup,#review,.strip")) {
    fly = null;
    return render();
  }
  if (el.classList.contains("transient")) {
    closeDialog();
    return render();
  }
  if (el.closest("[data-pane]")) s.focus = paneIndex(el);
  if (button && !button.disabled) {
    rememberAnchor(button);
    menu = null;
    actions[button.dataset.do](e);
    render();
  } else if (row) {
    const id = +row.dataset.entry,
      t = current(),
      f = file(id);
    if (lastClick.id === id && performance.now() - lastClick.at < 380 && !e.shiftKey && !e.ctrlKey) {
      if (f.folder && t.mode === "Tree") toggle(t.expanded, id);
      else openFile(f);
      lastClick = {};
    } else {
      if (f.folder && (e.ctrlKey || e.metaKey)) openTab(full(f));
      else mark(s.focus, id, e);
      lastClick = { id, at: performance.now() };
    }
    s.next = "list" + s.focus;
    render();
  } else if (el.closest(".listing")) {
    current().sel = [];
    s.next = "list" + s.focus;
    render();
  }
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.change !== undefined) {
    actions[el.dataset.change](el.type === "checkbox" ? el.checked : el.value);
    render();
  }
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.live !== undefined) {
    actions[el.dataset.live](el.value);
    render();
  }
});
document.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  const el = e.target;
  anchor = { x: e.clientX, y: e.clientY };
  menu = null;
  const loc = el.closest("[data-location]")?.dataset.location,
    entry = el.closest("[data-entry]"),
    module = el.closest("[data-module]"),
    tab = el.closest("[data-tab]");
  if (el.matches("input,textarea")) {
    const text = el.value.slice(el.selectionStart, el.selectionEnd),
      a = el.selectionStart,
      b = el.selectionEnd,
      fn = actions[el.dataset.live],
      value = el.value;
    popup([
      ["Copy", () => (s.copied = text || value)],
      [
        "Cut",
        () => {
          s.copied = text;
          fn(value.slice(0, a) + value.slice(b));
        },
        !fn,
      ],
      ["Paste", () => fn(value.slice(0, a) + s.copied + value.slice(b)), !fn],
    ]);
  } else if (module) dockMenu(module.dataset.module);
  else if (tab) {
    const [i, k] = tab.dataset.tab.split(":").map(Number);
    chooseTab(i, k);
    run("Tab actions");
  } else if (el.closest("[data-bar]")) {
    const bar = el.closest("[data-bar]").dataset.bar,
      key = el.closest("[data-tool]")?.dataset.tool;
    if (s.custom && bar === mainBar && key !== undefined && cfg.bars[bar][key].kind === "button")
      buttonDialog(cfg.bars[bar][key]);
    else toolsMenu(bar, cfg.bars[bar]);
  } else if (loc !== undefined) {
    if (loc.startsWith("@")) {
      cfg.lib = loc.slice(1);
      libraryMenu();
    } else
      popup([
        ["Open in New Tab", () => openTab(loc)],
        [
          cfg.favoritesList.includes(loc) ? "Remove from Favorites" : "Add to Favorites",
          () => toggle(cfg.favoritesList, loc),
        ],
        ["Add to Library", () => chooseLibrary([at(loc)?.id]), !loc],
        ["Assign Keyboard Shortcut", () => assignHotlist(loc)],
        [
          "Clear Keyboard Shortcut",
          () => {
            for (const k in cfg.hotlist) if (cfg.hotlist[k] === loc) delete cfg.hotlist[k];
          },
          !Object.values(cfg.hotlist).includes(loc),
        ],
      ]);
  } else if (el.closest(".tabs")) {
    s.focus = paneIndex(el);
    run("Tab actions");
  } else if (el.closest(".path"))
    popup([
      "Go to Path",
      [
        "Copy Path",
        () => {
          s.copied = showPath(current(paneIndex(el)).path);
          notice(s.copied);
        },
      ],
    ]);
  else if (el.closest(".listing")) {
    s.focus = paneIndex(el);
    if (entry && !current().sel.includes(+entry.dataset.entry)) mark(s.focus, +entry.dataset.entry);
    const providers = active("Context Menu").filter((name) => cfg.providers[name] !== "Hidden");
    if (windows() && cfg.context === "Native" && providers.includes("Windows Shell")) systemActions();
    else {
      const items = menus.Context.split("|").filter(
        (k) => k !== "System actions" || (windows() && providers.includes("Windows Shell")),
      );
      const provider = (name, group, entries) => {
        if (!providers.includes(name)) return;
        const inline =
          cfg.providers[name] === "Inline" || (cfg.providers[name] !== "Submenu" && cfg.context === "Hybrid");
        const count = inline ? cfg.promoted : 0;
        items.unshift(...entries.slice(0, count));
        if (count < entries.length) items.push([group, () => popup(entries)]);
      };
      if (linux()) {
        provider("KDE services", "KDE Services", [["Compress…", () => simulateJob("Simulated compression")]]);
        provider("GNOME services", "GIO applications", [
          ["Choose application…", openWith, !selected().length],
        ]);
      }
      if (windows()) provider("Windows Shell", "Shell actions", [["Properties…", systemActions]]);
      if (mac()) provider("macOS services", "Services", [["Get Info…", systemActions]]);
      if (cfg.access.some(providerActive))
        provider(
          "Plugin providers",
          "Plugins",
          cfg.access.filter(providerActive).map((n) => [n, () => simulateJob(n)]),
        );
      popup(items);
    }
  }
  render();
});
function chord(e) {
  const key =
    e.code === "NumpadAdd" || e.code === "NumpadMultiply"
      ? e.code
      : e.key === " "
        ? "Space"
        : e.key.length === 1
          ? e.key.toUpperCase()
          : e.key.replace("Arrow", "");
  return [e.ctrlKey || e.metaKey ? "Ctrl" : "", e.altKey ? "Alt" : "", e.shiftKey ? "Shift" : "", key]
    .filter(Boolean)
    .join("+");
}
let buffer = "",
  typed = 0;
document.addEventListener("keydown", (e) => {
  const el = e.target,
    k = e.key,
    c = chord(e),
    d = topDialog(),
    typing = el.matches("input,textarea,select");
  if (e.isComposing || e.getModifierState("AltGraph")) return;
  if (k === "F10") {
    e.preventDefault();
    review.clean = !review.clean;
    return render();
  }
  if (menu) {
    if (["ArrowDown", "ArrowUp", "Home", "End", "Escape", "Tab"].includes(k)) {
      e.preventDefault();
      if (k === "Escape") {
        menu = null;
        return render();
      }
      const buttons = $$(".popup button:enabled"),
        n = buttons.length;
      buttons[
        k === "Home" ? 0 : k === "End" ? n - 1 : (buttons.indexOf(el) + (k === "ArrowUp" ? -1 : 1) + n) % n
      ]?.focus();
    }
    return;
  }
  if (d) {
    if (k === "Escape") {
      e.preventDefault();
      closeDialog();
      return render();
    }
    if (d.title === "Record shortcut" && !["Shift", "Alt", "Meta", "Control", "Enter"].includes(k)) {
      e.preventDefault();
      d.chord = c;
      d.allow = false;
      return render();
    }
    if (k === "Tab") {
      if (el.id === "destination" || (el.id === "quick" && /^(~|\/|[A-Z]:)/.test(d.q))) {
        e.preventDefault();
        if (el.id === "quick") d.q = completePath(d.q);
        else d.destination = completePath(d.destination);
        return render();
      }
      const controls = $$(".veil:not([inert]) :is(input,button,textarea,select):enabled");
      if (el === (e.shiftKey ? controls[0] : controls.at(-1))) {
        e.preventDefault();
        (e.shiftKey ? controls.at(-1) : controls[0])?.focus();
      }
      return;
    }
    if (d.step && k.startsWith("Arrow")) {
      e.preventDefault();
      d.step(["ArrowUp", "ArrowLeft"].includes(k) ? -1 : 1);
      render();
      $(".palette .chosen")?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (el.id === "settingSearch" && ["ArrowUp", "ArrowDown"].includes(k)) {
      e.preventDefault();
      d.hit = Math.max(
        0,
        Math.min($$(".settings nav button:not(.result)").length - 1, d.hit + (k === "ArrowDown" ? 1 : -1)),
      );
      return render();
    }
    if (k === "Enter" && !el.matches("button,textarea,select")) {
      e.preventDefault();
      if (d.choose) d.choose(d.index, e);
      else submit();
      render();
    }
    return;
  }
  if (k === "Escape" && fly !== null) {
    e.preventDefault();
    fly = null;
    s.next = "list" + s.focus;
    return render();
  }
  if (el.id === "pathInput" && ["Enter", "Tab", "Escape"].includes(k)) {
    e.preventDefault();
    if (k === "Tab") s.pathDraft = completePath(s.pathDraft);
    else if (k === "Enter") navigate(parsePath(s.pathDraft));
    else {
      s.editPath = false;
      s.next = "list" + s.focus;
    }
    return render();
  }
  if (el.id === "terminal" && k === "Enter") {
    e.preventDefault();
    terminalEnter();
    return render();
  }
  if (el.id === "searchBox" && k === "Enter") {
    e.preventDefault();
    search();
    return render();
  }
  if (el.id?.startsWith("filter") && k === "Escape") {
    s.filterOpen = null;
    current().filter = "";
    s.next = "list" + s.focus;
    return render();
  }
  if (typing && !["Ctrl+P", "Ctrl+Shift+P", "Ctrl+J", "Ctrl+`"].includes(c)) return;
  if (e.ctrlKey && e.altKey && Object.hasOwn(cfg.hotlist, k.toUpperCase())) {
    e.preventDefault();
    openTab(cfg.hotlist[k.toUpperCase()]);
    return render();
  }
  if (el.matches("button") && ["Enter", " ", "Tab"].includes(k)) return;
  if (k === "Shift" && commanderMode() && !shift) {
    shift = true;
    return render();
  }
  if (
    el.closest(".divider") &&
    ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"].includes(k)
  ) {
    e.preventDefault();
    const group = $$(".divider button:enabled");
    group[
      k === "Home"
        ? 0
        : k === "End"
          ? group.length - 1
          : (group.indexOf(el) + (k === "ArrowUp" || k === "ArrowLeft" ? -1 : 1) + group.length) %
            group.length
    ]?.focus();
    return;
  }
  if (el.closest(".pane")) s.focus = paneIndex(el);
  if (
    k.length === 1 &&
    !e.metaKey &&
    !e.altKey &&
    !e.ctrlKey &&
    hoverPane !== undefined &&
    k !== " " &&
    view.split
  )
    s.focus = hoverPane;
  if (e.ctrlKey || e.metaKey || k === "Escape" || k.startsWith("Arrow")) buffer = "";
  const t = current(),
    ids = listing().map((f) => f.id);
  if (keys()[c]) {
    e.preventDefault();
    const cmd = keys()[c];
    if (
      commanderMode() &&
      t.cursor &&
      !t.sel.length &&
      ["Open", "Copy To", "Move To", "Rename", "Delete", "Open With", "Edit file"].includes(cmd)
    )
      t.sel = [t.cursor];
    run(cmd);
    return render();
  }
  if (/^Alt\+[1-9]$/.test(c)) {
    e.preventDefault();
    if (s.panes[s.focus].tabs[+k - 1]) chooseTab(s.focus, +k - 1);
    return render();
  }
  if (!ids.length) return;
  if (["ArrowDown", "ArrowUp", "Home", "End", "PageUp", "PageDown"].includes(k)) {
    e.preventDefault();
    const index = ids.indexOf(t.cursor),
      page = Math.max(1, Math.floor($("#list" + s.focus).clientHeight / 24) - 2);
    const next = {
      Home: 0,
      End: ids.length - 1,
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      PageDown: index + page,
      PageUp: index - page,
    }[k];
    const id = ids[Math.max(0, Math.min(ids.length - 1, next))];
    if (!e.shiftKey && (commanderMode() || e.ctrlKey)) t.cursor = id;
    else mark(s.focus, id, e);
  } else if (t.mode === "Tree" && file(t.cursor)?.folder && ["ArrowLeft", "ArrowRight"].includes(k)) {
    if ((k === "ArrowRight") !== t.expanded.includes(t.cursor)) toggle(t.expanded, t.cursor);
  } else if (k.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
    buffer = (performance.now() - typed > 900 ? "" : buffer) + k.toLowerCase();
    typed = performance.now();
    const found = ids.find((id) => file(id).name.toLowerCase().startsWith(buffer));
    if (!found) return;
    mark(s.focus, found);
  } else return;
  s.reveal = true;
  s.next = "list" + s.focus;
  render();
});
document.addEventListener("keyup", (e) => {
  if (shift && e.key === "Shift") {
    shift = false;
    render();
  }
});
function hint(el) {
  const control = el.closest(".inspector button");
  for (const tip of $$(".inspectorTip")) {
    tip.hidden = !control || !tip.parentElement.contains(control);
    if (!tip.hidden) {
      const rail = control.closest(".inspector");
      tip.textContent = control.ariaLabel;
      tip.style.top = `${control.offsetTop - rail.scrollTop}px`;
    }
  }
  const source = el.closest("[data-from]")?.dataset.from;
  if (!proposed()) return;
  const text = $("#hint");
  if (text) text.textContent = source ? el.closest("[data-from]").querySelector("button").title : "";
  $$(".pane").forEach((p, i) => {
    p.classList.toggle("origin", !!source && i === +source);
    p.classList.toggle("target", !!source && i !== +source);
  });
}
document.addEventListener("mouseover", (e) => {
  hint(e.target);
  hoverPane = e.target.closest("[data-pane]") ? paneIndex(e.target) : undefined;
  const row = e.target.closest("[data-entry]");
  if (row && cfg.sizes === "When selected or hovered") {
    const f = file(+row.dataset.entry);
    if (f.folder && !s.calculated.includes(f.id)) {
      s.calculated.push(f.id);
      const cell = row.querySelector(".Size");
      if (cell) cell.textContent = metadata(f, "Size");
    }
  }
});
document.addEventListener("focusin", (e) => {
  hint(e.target);
  if (e.target.closest(".listing")) s.focus = paneIndex(e.target);
});
document.addEventListener("dragstart", (e) => {
  const el = e.target,
    entry = el.closest("[data-entry]");
  if (entry && !current(paneIndex(el)).sel.includes(+entry.dataset.entry))
    mark(paneIndex(el), +entry.dataset.entry);
  drag = entry ? { ids: [...current(paneIndex(el)).sel] } : { ...el.dataset };
  e.dataTransfer.setData("text/plain", "Tycho fixture");
});
document.addEventListener("dragover", (e) => {
  if (drag) e.preventDefault();
});
document.addEventListener("dragend", () => (drag = null));
document.addEventListener("drop", (e) => {
  e.preventDefault();
  if (!drag) return;
  const el = e.target,
    tab = el.closest("[data-tab]"),
    i = paneIndex(el);
  if (drag.module) {
    const dock = el.closest("[data-dock]");
    if (dock) moveDock(drag.module, +dock.dataset.dock);
  } else if (drag.tab && el.closest("[data-pane]")) {
    const [a, k] = drag.tab.split(":").map(Number);
    moveTab(a, k, i, tab ? +tab.dataset.tab.split(":")[1] : s.panes[i].tabs.length);
  } else if (drag.ids) {
    const f = file(+el.closest("[data-entry]")?.dataset.entry);
    if (el.closest(".shelf")) gather(cfg.lib, drag.ids);
    else if (el.closest("[data-pane]"))
      transfer(lookup(drag.ids), f?.folder ? full(f) : current(i).path, e.shiftKey);
  } else if (drag.order && el.closest("[data-order]")) {
    const list = cfg.order[topDialog().category];
    reorder(list, +drag.order, +el.closest("[data-order]").dataset.order - drag.order);
  }
  drag = null;
  render();
});
document.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  const el = e.target,
    resize = !el.closest("button") && el.closest("[data-resize]")?.dataset.resize,
    col = el.dataset.column,
    modal = el.closest(".modal"),
    list = el.closest(".listing");
  const marquee = list && !el.closest("button,.head,.filename") && (!cfg.drag || !el.closest(".entry"));
  const caption = el.closest("[data-caption]") && !el.closest("button");
  if (!resize && !col && !marquee && !caption) {
    if (modal?.classList.contains("resizable")) {
      const d = topDialog();
      document.addEventListener(
        "pointerup",
        () => {
          if (modal.isConnected) d.geometry = modal.style.cssText;
        },
        { once: true },
      );
    }
    return;
  }
  // A redraw replaces the divider under the pointer with a draggable file row.
  e.preventDefault();
  if (resize || col || caption) $("#app").setPointerCapture(e.pointerId);
  const i = paneIndex(el),
    pos = modal?.getBoundingClientRect(),
    scale = $("#app").getBoundingClientRect().width / view.w;
  const start = resize === "split" ? s.ratio : s.sizes[+resize];
  let moved = false;
  const box = document.createElement("div");
  box.className = "marquee";
  function move(ev) {
    const dx = (ev.clientX - e.clientX) / scale,
      dy = (ev.clientY - e.clientY) / scale;
    if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    moved = true;
    if (resize === "split")
      s.ratio = Math.min(
        0.8,
        Math.max(0.2, start + (view.vertical ? dx / view.space : dy / Math.max(1, $(".panes").clientHeight))),
      );
    else if (resize) s.sizes[+resize] = Math.max(180, Math.min(600, start + [dx, -dx, -dy][+resize]));
    else if (col) {
      current(i).widths[col] = Math.max(76, +el.dataset.size + dx);
      current(i).manual = true;
    } else if (caption) {
      const bounds = $("#app").getBoundingClientRect();
      topDialog().geometry = `width:${modal.offsetWidth}px;height:${modal.offsetHeight}px;position:absolute;left:${Math.max(0, Math.min(view.w - modal.offsetWidth, (pos.x - bounds.x) / scale + dx))}px;top:${Math.max(0, Math.min(view.h - modal.offsetHeight, (pos.y - bounds.y) / scale + dy))}px`;
      modal.style.cssText = topDialog().geometry;
      return;
    } else {
      s.focus = i;
      document.body.append(box);
      box.style.cssText = `left:${Math.min(e.clientX, ev.clientX)}px;top:${Math.min(e.clientY, ev.clientY)}px;width:${Math.abs(dx) * scale}px;height:${Math.abs(dy) * scale}px`;
      const r = box.getBoundingClientRect();
      current().sel = [...list.querySelectorAll(".entry")]
        .filter((node) => {
          const a = node.getBoundingClientRect();
          return a.right > r.left && a.left < r.right && a.top < r.bottom && a.bottom > r.top;
        })
        .map((node) => +node.dataset.entry);
      return;
    }
    render();
  }
  document.addEventListener("pointermove", move);
  function finish() {
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", finish);
    document.removeEventListener("pointercancel", finish);
    box.remove();
    if (moved) {
      s.ignoreClick = true;
      setTimeout(() => (s.ignoreClick = false), 50);
      render();
    }
  }
  document.addEventListener("pointerup", finish);
  document.addEventListener("pointercancel", finish);
});
window.addEventListener("resize", render);
start();
render();
