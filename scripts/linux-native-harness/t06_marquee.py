from common import *
M = FIX + "/many"
def cell(name, cls=".file-list-cell-type", p="primary"):
    r = row(d, name, p); return r.find_element(By.CSS_SELECTOR, cls)
def mid(el, dx=4):
    b = rect(d, el); return b[0] + dx, b[1] + b[3] / 2
def marquee(a, b, mods=(), p="primary", check_visible=None):
    x0, y0 = mid(cell(a, p=p)); x1, y1 = mid(cell(b, p=p), 20)
    ptr_down(d, x0, y0, mods); ptr_move(d, x1, y1, 6, x0, y0)
    vis = bool(css(d, ".file-list-selection-marquee")); ghost = bool(css(d, ".file-drag-ghost"))
    ptr_up(d, mods); return vis, ghost
def base(p): return [s.rsplit("/", 1)[-1] for s in selected_paths(d, p)]
def safe(name, fn):
    try: fn()
    except Exception as ex:
        check(name + " (exception)", False, type(ex).__name__ + ": " + str(ex).split("\n")[0][:160]); shot(d, "t06-fail-" + name.replace(" ", "_")[:30])
        try: ptr_up(d)
        except Exception: pass
        keys(d, Keys.ESCAPE)

d = session()
try:
    wait(d, lambda: rows(d), 20); time.sleep(1)
    goto(d, M)
    def basic():
        vis, ghost = marquee("file-002.log", "file-005.log")
        check("marquee: drag from Type cell draws marquee, no file drag", vis and not ghost, f"vis={vis} ghost={ghost}")
        check("marquee: selects rows 002–005", base("primary") == [f"file-00{i}.log" for i in range(2, 6)], str(base("primary")))
        m = cell("file-008.log", ".file-list-cell-modified") if row(d, "file-008.log").find_elements(By.CSS_SELECTOR, ".file-list-cell-modified") else cell("file-008.log")
        x0, y0 = mid(m); x1, y1 = mid(cell("file-010.log"), 20)
        ptr_down(d, x0, y0); ptr_move(d, x1, y1, 6, x0, y0); ptr_up(d)
        check("marquee: drag from Modified cell selects multiple", len(base("primary")) == 3, str(base("primary")))
        check("marquee: no text selection left behind", js(d, "return getSelection().toString()") == "")
    safe("basic", basic)
    def modifiers():
        marquee("file-002.log", "file-003.log")
        marquee("file-006.log", "file-007.log", mods=(Keys.SHIFT,))
        check("marquee: Shift-marquee adds", base("primary") == ["file-002.log", "file-003.log", "file-006.log", "file-007.log"], str(base("primary")))
        marquee("file-003.log", "file-006.log", mods=(Keys.CONTROL,))
        check("marquee: Ctrl-marquee toggles", base("primary") == ["file-002.log", "file-004.log", "file-005.log", "file-007.log"], str(base("primary")))
    safe("modifiers", modifiers)
    def autoscroll():
        sc = scroller(d)
        js(d, "arguments[0].scrollTop=0", sc)
        body = rect(d, sc)
        x0, y0 = mid(cell("file-002.log"))
        ptr_down(d, x0, y0); ptr_move(d, x0 + 30, body[1] + body[3] - 4, 8, x0, y0)
        samples = []
        for _ in range(12):
            ptr_move(d, x0 + 30 + (_ % 2), body[1] + body[3] - 4); time.sleep(0.12)
            samples.append(js(d, "return arguments[0].scrollTop", sc))
        ptr_up(d)
        n = len(base("primary"))
        check("marquee: bottom-edge auto-scroll scrolls and keeps selecting", samples[-1] > samples[0] + 50 and n > 20, f"scrollTop {samples[0]}→{samples[-1]}, selected={n}")
        mono = all(b >= a for a, b in zip(samples, samples[1:]))
        check("marquee: auto-scroll is monotonic (no jumps back)", mono, str(samples))
    safe("autoscroll", autoscroll)
    def name_drag():
        js(d, "arguments[0].scrollTop=0", scroller(d))
        n = cell("file-001.log", ".file-list-name"); x0, y0 = mid(n)
        ptr_down(d, x0, y0); ptr_move(d, x0 + 40, y0 + 60, 6, x0, y0)
        ghost = css(d, ".file-drag-ghost"); vis = bool(css(d, ".file-list-selection-marquee"))
        g = text(d, ghost[0]) if ghost else ""
        keys(d, Keys.ESCAPE); ptr_up(d)
        check("marquee: dragging from a name starts a file drag", "file-001.log" in g and not vis, f"ghost={g!r} marquee={vis}")
    safe("name drag", name_drag)
    def drop_other_pane():
        goto(d, FIX + "/work/project")
        click(d, button(d, "Split vertically")); time.sleep(1); goto(d, FIX + "/work/other", "secondary")
        src = cell("c.txt", ".file-list-name"); x0, y0 = mid(src)
        tgt = pane_box(d, "secondary"); tx, ty = tgt[0] + tgt[2] / 2, tgt[1] + tgt[3] * 0.7
        ptr_down(d, x0, y0); ptr_move(d, tx, ty, 12, x0, y0); time.sleep(0.3); ptr_up(d); time.sleep(1.5)
        moved = os.path.exists(FIX + "/work/other/c.txt") and not os.path.exists(FIX + "/work/project/c.txt")
        check("marquee: name drag into other pane moves the file", moved)
        src = cell("d.txt", ".file-list-name"); x0, y0 = mid(src)
        ptr_down(d, x0, y0, mods=(Keys.CONTROL,)); ptr_move(d, tx, ty, 12, x0, y0); time.sleep(0.3); ptr_up(d, mods=(Keys.CONTROL,)); time.sleep(1.5)
        copied = os.path.exists(FIX + "/work/other/d.txt") and os.path.exists(FIX + "/work/project/d.txt")
        check("marquee: Ctrl-drag copies into other pane", copied)
        vis, ghost = marquee("a.txt", "d.txt", p="primary") if row(d, "d.txt") else (False, False)
        check("marquee: works in primary while split", vis and not ghost)
        goto(d, M, "secondary")
        vis, ghost = marquee("file-002.log", "file-004.log", p="secondary")
        check("marquee: works in secondary pane", vis and len(base("secondary")) == 3, str(base("secondary")))
        click(d, button(d, "Single pane")); time.sleep(0.5)
    safe("drop", drop_other_pane)
    def views():
        goto(d, M)
        for view in ("Icon View", "Grid View"):
            try: menu(d, "View", "File View", view)
            except Exception as ex:
                check(f"marquee: switch to {view}", False, str(ex)[:100]); continue
            time.sleep(0.8); shot(d, "t06-" + view.split()[0].lower())
            items = css(d, '[data-pane="primary"] [data-file-entry]')
            first = rect(d, items[0])
            # gap: just right of the first tile, inside container
            gx, gy = first[0] + first[2] + 3, first[1] + 3
            ptr_down(d, gx, gy); ptr_move(d, first[0] + first[2] * 2.5, first[1] + first[3] * 1.5, 6, gx, gy)
            vis = bool(css(d, ".file-list-selection-marquee")); ghost = bool(css(d, ".file-drag-ghost")); ptr_up(d)
            check(f"marquee: {view} gap starts marquee, not a drag", vis and not ghost and len(selected_paths(d)) >= 1, f"vis={vis} ghost={ghost} sel={len(selected_paths(d))}")
            x0, y0 = first[0] + first[2] / 2, first[1] + first[3] / 2
            ptr_down(d, x0, y0); ptr_move(d, x0 + 60, y0 + 80, 6, x0, y0)
            ghost = bool(css(d, ".file-drag-ghost")); vis = bool(css(d, ".file-list-selection-marquee")); keys(d, Keys.ESCAPE); ptr_up(d)
            check(f"marquee: {view} tile drag starts a file drag", ghost and not vis, f"ghost={ghost} vis={vis}")
        menu(d, "View", "File View", "Tree View"); time.sleep(0.8)
        goto(d, FIX + "/work")
        tw = css(d, '[data-pane="primary"] .content-tree-row [class*=twist], [data-pane="primary"] .content-tree-row [class*=chevron], [data-pane="primary"] .content-tree-row [aria-label^="Expand"]')
        before = len(css(d, '[data-pane="primary"] .content-tree-row'))
        if tw:
            click(d, tw[0], at=mid(tw[0], rect(d, tw[0])[2] / 2)); time.sleep(0.8)
        after = len(css(d, '[data-pane="primary"] .content-tree-row'))
        check("marquee: Tree twisty expands without starting a gesture", tw and after > before and not css(d, ".file-drag-ghost, .file-list-selection-marquee"), f"twisties={len(tw)} rows {before}->{after}")
        shot(d, "t06-tree")
        menu(d, "View", "File View", "Details View") if by_role_name(d, "menuitem", "Details View") else None
    safe("views", views)
    def whole_row():
        js(d, """const k='tycho:settings';const s={...JSON.parse(localStorage.getItem(k)??'{}'),fileDragFromWholeRow:true};localStorage.setItem(k,JSON.stringify(s));
        const pk='tycho:workspace-profiles';const ps=JSON.parse(localStorage.getItem(pk)??'{"profiles":{}}');for(const p of Object.values(ps.profiles??{}))p.settingsSnapshot=s;localStorage.setItem(pk,JSON.stringify(ps));""")
        d.refresh(); wait(d, lambda: rows(d), 20); time.sleep(1)
        goto(d, M)
        for v in ("Details View", "List View"):
            if by_role_name(d, "menuitem", v): pass
        x0, y0 = mid(cell("file-003.log"))
        ptr_down(d, x0, y0); ptr_move(d, x0 + 40, y0 + 80, 6, x0, y0)
        g = css(d, ".file-drag-ghost"); vis = bool(css(d, ".file-list-selection-marquee")); gt = text(d, g[0]) if g else ""
        keys(d, Keys.ESCAPE); ptr_up(d)
        check("marquee: whole-row setting makes any cell start a file drag", "file-003.log" in gt and not vis, f"ghost={gt!r}")
    safe("whole row", whole_row)
finally:
    d.quit()
raise SystemExit(report("t06-marquee"))
