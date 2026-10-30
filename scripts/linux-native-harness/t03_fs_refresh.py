from common import *
import shutil, pathlib
W = FIX + "/watch"
def appear(name, p="primary", t=6): 
    try: wait(d, lambda: row(d, name, p) is not None, t); return True
    except Exception: return False
def vanish(name, p="primary", t=6):
    try: wait(d, lambda: row(d, name, p) is None, t); return True
    except Exception: return False
def watch_loading(p="primary", secs=3.0):
    """Samples the blocking Loading state and row count while a background refresh completes."""
    seen_loading, min_rows, end = False, 10**6, time.time() + secs
    while time.time() < end:
        st = js(d, f"const p=document.querySelector('[data-pane=\"{p}\"]');return [!!p.querySelector('.file-list-loading'), p.querySelectorAll('tbody [data-file-entry]').length]")
        seen_loading |= st[0]; min_rows = min(min_rows, st[1]); time.sleep(0.05)
    return seen_loading, min_rows

d = session()
try:
    wait(d, lambda: rows(d), 20); time.sleep(1)
    goto(d, W)
    os.mkdir(W + "/newdir"); pathlib.Path(W + "/new.txt").write_text("x")
    check("fs: external create file+folder appears without Refresh", appear("new.txt") and appear("newdir"))
    os.rename(W + "/new.txt", W + "/renamed.txt")
    check("fs: external rename followed", appear("renamed.txt") and vanish("new.txt"))
    os.remove(W + "/renamed.txt"); os.rmdir(W + "/newdir")
    check("fs: external delete followed", vanish("renamed.txt") and vanish("newdir"))
    before = js(d, "return arguments[0].textContent", row(d, "seed.txt"))
    time.sleep(61); pathlib.Path(W + "/seed.txt").write_text("modified")
    try: wait(d, lambda: js(d, "return arguments[0].textContent", row(d, "seed.txt")) != before, 8); changed = True
    except Exception: changed = False
    check("fs: modified time refreshes", changed)
    loops = []
    for _ in range(8):
        loops.append(bool(css(d, '[data-pane="primary"] .file-list-loading'))); time.sleep(0.5)
    check("fs: no repeating refresh/loading loop after modify", not any(loops), str(loops))
    for n in ("k1.txt", "k2.txt", "k3.txt"): pathlib.Path(W + "/" + n).write_text(n)
    appear("k3.txt")
    click(d, row(d, "k1.txt")); chord(d, [Keys.CONTROL], Keys.SPACE) if False else None
    click(d, row(d, "k3.txt"), mods=(Keys.CONTROL,))
    sel_before = [r.get_attribute("data-file-path") for r in css(d, '[data-pane="primary"] tbody [data-file-entry].selected')]
    pathlib.Path(W + "/a-first.txt").write_text("x")
    loading, min_rows = watch_loading()
    sel_after = [r.get_attribute("data-file-path") for r in css(d, '[data-pane="primary"] tbody [data-file-entry].selected')]
    check("fs: background refresh never blanks or shows blocking Loading", not loading and min_rows > 0 and row(d, "a-first.txt") is not None, f"loading={loading} min_rows={min_rows}")
    check("fs: surviving selection preserved by path", sel_before and sel_before == sel_after, f"{sel_before} -> {sel_after}")
    os.mkdir(W + "/child/grand"); time.sleep(2)
    check("fs: nested grandchild change leaves parent listing intact", row(d, "child") is not None)
    click(d, row(d, "child")); keys(d, Keys.ENTER)
    t0 = time.time(); saw = False
    while time.time() - t0 < 2:
        if css(d, '[data-pane="primary"] .file-list-loading') or current(d) == "child": saw = True; break
        time.sleep(0.02)
    check("fs: genuine navigation still navigates", wait(d, lambda: current(d) == "child", 5))
    goto(d, W)
    click(d, button(d, "Split vertically")); time.sleep(1); goto(d, FIX + "/work/other", "secondary")
    pathlib.Path(W + "/pane-only.txt").write_text("x")
    check("fs: two panes, change appears only in affected pane", appear("pane-only.txt") and row(d, "pane-only.txt", "secondary") is None)
    goto(d, W, "secondary")
    pathlib.Path(W + "/both.txt").write_text("x")
    check("fs: same dir in both panes, both update from one change", appear("both.txt") and appear("both.txt", "secondary"))
    goto(d, FIX + "/work/other", "secondary")
    click(d, button(d, "Single pane")); time.sleep(1)
    names_before = names(d)
    pathlib.Path(FIX + "/work/other/after-close.txt").write_text("x"); time.sleep(2.5)
    check("fs: closing split; mutating its former dir leaves remaining pane unchanged", names(d) == names_before)
    goto(d, FIX + "/work/other")
    check("fs: former secondary dir still lists the new file on navigation", row(d, "after-close.txt") is not None)
    shot(d, "t03-fs-refresh")
finally:
    d.quit()
raise SystemExit(report("t03-fs-refresh"))
