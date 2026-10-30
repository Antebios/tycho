from common import *
d = session()
try:
    wait(d, lambda: rows(d), 20, "rows")
    time.sleep(3)
    toasts = [t.text for t in css(d, "[role=status], [role=alert], .toast") if t.text.strip()]
    check("fresh profile: no 'no longer available' toast", not any("no longer available" in t for t in toasts), str(toasts))
    vp = js(d, "return [innerWidth, innerHeight]")
    check("fresh window ~80% of 2560x1600 work area", 1900 <= vp[0] <= 2150 and 1150 <= vp[1] <= 1350, str(vp))
    tree = css(d, ".file-tree-view, [aria-label='Explorer'], .explorer-tree")
    check("Explorer side bar visible on the left", any(t.is_displayed() for t in tree), f"{len(tree)} candidates")
    status = (css(d, ".status-bar") or [None])[0]
    check("no Git status segment", status is not None and "git" not in status.text.lower(), status.text if status else "no status bar")
    landmarks = js(d, "return [...document.querySelectorAll('[aria-label]')].filter(e=>e.offsetParent).map(e=>e.getAttribute('aria-label')).slice(0,80)")
    print("labels:", landmarks)
    check("no Git activity icon", not any(l and l.lower().startswith("git") for l in landmarks))
    check("no terminal xterm instantiated before first show", len(css(d, ".xterm")) == 0)
    shot(d, "t01-first-run")
    goto(d, FIX + "/work/project")
    check("Ctrl+L navigation to fixture", names(d)[:1] == ["src"] and "a.txt" in names(d), str(names(d)))
    goto(d, "/")
    time.sleep(2)
    toasts = [t.text for t in css(d, "[role=status], [role=alert], .toast") if t.text.strip()]
    check("navigating to / stays at / (toast fix)", current(d) == "root" and not any("no longer available" in t for t in toasts), f"current={current(d)!r} toasts={toasts}")
finally:
    d.quit()
raise SystemExit(report("t01-first-run"))
