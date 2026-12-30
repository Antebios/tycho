from common import *
def tabs(p="primary"): return [text(d, t).replace("×", "").strip() for t in css(d, f'[data-pane="{p}"] .file-list-tab')]
def tab_menu(p, item):
    click(d, button(d, f"{p.capitalize()} tab actions"))
    click(d, wait(d, lambda: by_role_name(d, "menuitem", item), 5, item)); time.sleep(0.5)
def fill(label, value):
    el = wait(d, lambda: js(d, "return [...document.querySelectorAll('input,select')].find(e=>e.getAttribute('aria-label')===arguments[0]||(e.labels&&[...e.labels].some(l=>l.textContent.trim().startsWith(arguments[0]))))", label), 5, label)
    if el.tag_name == "select":
        js(d, "arguments[0].value=arguments[1];arguments[0].dispatchEvent(new Event('change',{bubbles:true}))", el, value)
    else:
        el.send_keys(Keys.CONTROL, "a"); el.send_keys(value)
def press(name):
    b = wait(d, lambda: button(d, name), 5, name); click(d, b); time.sleep(0.6)
def safe(name, fn):
    try: fn()
    except Exception as ex:
        check(name + " (exception)", False, type(ex).__name__ + ": " + str(ex).split("\n")[0][:160]); shot(d, "t05-fail-" + name[:20]); keys(d, Keys.ESCAPE)

d = session()
try:
    wait(d, lambda: rows(d), 20); time.sleep(1)
    def save_open():
        goto(d, FIX + "/work/project")
        click(d, button(d, "New primary tab")); time.sleep(0.5); goto(d, FIX + "/work/other")
        menu(d, "View", "File View", "Thumbnail View")
        check("groups: two tabs with distinct paths", tabs()[-2:] == ["project", "other"], str(tabs()))
        tab_menu("primary", "Save Tab Group"); dialog_named(d, "Save Tab Group")
        fill("Group name", "Research"); press("Save group")
        tab_menu("primary", "Open Saved Tab Group"); dialog_named(d, "Open Saved Tab Group")
        fill("Target pane", "secondary"); press("Open group")
        check("groups: open in Secondary while unsplit creates a split", bool(css(d, '[data-pane="secondary"]')) and tabs("secondary") == ["project", "other"], str(tabs("secondary")))
        click(d, css(d, '[data-pane="secondary"] .file-list-tab')[1]); time.sleep(0.8)
        shot(d, "t05-secondary-restored")
        vm = js(d, "return [...document.querySelectorAll('[data-pane=secondary] button')].map(b=>b.textContent.trim()).find(t=>/^(List|Details|Thumbnail|Icon|Grid|Tree)/.test(t))")
        check("groups: restored tab keeps presentation (Thumbnail view mode)", vm and vm.startswith("Thumbnail"), str(vm))
        n = len(tabs())
        for _ in range(2):
            tab_menu("primary", "Open Saved Tab Group"); dialog_named(d, "Open Saved Tab Group")
            fill("Target pane", "primary"); fill("Open mode", "add")
            press("Open group")
        check("groups: Add twice appends independent copies", len(tabs()) == n + 4, f"{n} -> {tabs()}")
        before = tabs()
        tab_menu("primary", "Open Saved Tab Group"); dialog_named(d, "Open Saved Tab Group")
        fill("Target pane", "primary")
        fill("Open mode", "replace")
        press("Open group")
        check("groups: Replace swaps the pane's tabs for the group", tabs() == ["project", "other"], str(tabs()))
        click(d, rows(d)[0]) if rows(d) else None
        chord(d, [Keys.CONTROL, Keys.SHIFT], "t"); time.sleep(0.6)
        check("groups: Ctrl+Shift+T reopens displaced tabs newest-first", len(tabs()) == 3 and tabs()[-1] == before[-1], f"{tabs()} (last displaced {before[-1]})")
    safe("save/open", save_open)
    def settings():
        tab_menu("primary", "Manage Tab Groups")
        dlg = wait(d, lambda: (css(d, ".settings-dialog") or [None])[0], 5)
        check("groups: Settings → Tab Groups lists the group with both tabs", "Research (2)" in text(d, dlg))
        cb = js(d, "return [...document.querySelectorAll('.settings-dialog input[type=checkbox]')].find(c=>(c.getAttribute('aria-label')||c.closest('label')?.textContent||'').includes('Show Tab actions button'))")
        js(d, "arguments[0].click()", cb); time.sleep(0.3)
        press("Close settings")
        check("groups: hiding the Tab actions button hides both ellipses", not button(d, "Primary tab actions") and not button(d, "Secondary tab actions"))
    safe("settings", settings)
finally:
    d.quit()
# Restart the real app against the same profile.
RESULTS_BEFORE = list(RESULTS)
d = session()
def restart():
    tab_count = len(tabs())
    chord(d, [Keys.CONTROL, Keys.SHIFT], "t"); time.sleep(0.6)
    check("restart: recently closed history is not persisted", len(tabs()) == tab_count, f"{tab_count} -> {len(tabs())}")
    check("restart: Tab actions button stays hidden", not button(d, "Primary tab actions"))
    opts_ = js(d, "return null")
    chord(d, [Keys.CONTROL, Keys.SHIFT], "p")
    inp = wait(d, lambda: (css(d, ".command-palette .command-palette-input") or [None])[0], 5)
    print("PREFILL", repr(inp.get_attribute("value")))
    inp.send_keys(Keys.CONTROL, "a"); inp.send_keys(">open saved tab group"); time.sleep(0.8)
    print("OPTIONS", [text(d, o)[:60] for o in css(d, '.command-palette [role="option"]')][:6])
    click(d, css(d, '.command-palette [role="option"]')[0]); time.sleep(0.6)
    dialog_named(d, "Open Saved Tab Group")
    opts = js(d, "return [...document.querySelectorAll('select')].flatMap(s=>[...s.options].map(o=>o.textContent))")
    check("restart: saved group persists", any("Research" in o for o in opts), str(opts))
    keys(d, Keys.ESCAPE)
    shot(d, "t05-after-restart")
try:
    wait(d, lambda: current(d), 20); time.sleep(1.5)
    safe("restart", restart)
finally:
    d.quit()
raise SystemExit(report("t05-tab-groups"))
