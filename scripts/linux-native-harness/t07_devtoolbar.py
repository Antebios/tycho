from common import *
import subprocess
LOG = "/tmp/tycho-linux-regression/fake-code.log"
FAKE = os.environ.get("FAKE_CODE") == "1"
d = session()
try:
    wait(d, lambda: rows(d), 20); time.sleep(1)
    detected = d.execute_async_script("const cb=arguments[0];window.__TAURI_INTERNALS__.invoke('detect_vscode').then(cb).catch(e=>cb('ERR '+e))")
    if not FAKE:
        check("devtoolbar: real `code` on PATH detected (canonical)", bool(detected) and detected.endswith("code"), str(detected))
        check("devtoolbar: Open in VS Code button visible", bool(css(d, '.main-toolbar-btn[aria-label="Open in VS Code"]')))
        ids = js(d, "return [...document.querySelectorAll('.main-toolbar [data-toolbar-item-id]')].map(e=>e.dataset.toolbarItemId)")
        check("devtoolbar: fresh-profile toolbar items", "command.terminal.openHere" in ids and "command.developer.openInVSCode" in ids, str(ids))
        goto(d, FIX + "/work/project")
        click(d, css(d, '.main-toolbar-btn[aria-label="Terminal Here"]')[0]); time.sleep(2)
        check("devtoolbar: Terminal Here spawns the built-in terminal", bool(css(d, ".xterm")))
        shot(d, "t07-terminal-here")
    else:
        check("devtoolbar: fake `code` detected first on PATH", detected == "/tmp/tycho-linux-regression/fakebin/code", str(detected))
        goto(d, FIX + "/work/project")
        if os.path.exists(LOG): os.remove(LOG)
        click(d, css(d, '.main-toolbar-btn[aria-label="Open in VS Code"]')[0])
        dlg = dialog_named(d, "Allow Open in VS Code")
        check("devtoolbar: approval dialog names the canonical executable", "/tmp/tycho-linux-regression/fakebin/code" in text(d, dlg))
        click(d, button(d, "Cancel")); time.sleep(0.5)
        check("devtoolbar: Cancel does not launch", not os.path.exists(LOG))
        click(d, css(d, '.main-toolbar-btn[aria-label="Open in VS Code"]')[0]); dialog_named(d, "Allow Open in VS Code")
        click(d, button(d, "Allow and Open"))
        try: wait(d, lambda: os.path.exists(LOG) and "SLEEP" in open(LOG).read(), 5); ok = True
        except Exception: ok = False
        rec = dict(l.split(":", 1) for l in open(LOG).read().split("\n") if ":" in l) if ok else {}
        check("devtoolbar: launches in the focused folder", rec.get("ARGS") == FIX + "/work/project", str(rec))
        app_pgid = subprocess.run(["bash", "-c", "ps -o pgid= -C tycho-tauri | head -1"], capture_output=True, text=True).stdout.strip()
        check("devtoolbar: launched in its own process group (detached)", rec.get("PGID") == rec.get("PID") and rec.get("PGID") != app_pgid, f"child pgid={rec.get('PGID')} app pgid={app_pgid}")
        os.remove(LOG)
        click(d, css(d, '.main-toolbar-btn[aria-label="Open in VS Code"]')[0]); time.sleep(1.5)
        check("devtoolbar: approval is remembered (no second prompt)", os.path.exists(LOG) and not js(d, "return [...document.querySelectorAll('[role=dialog]')].some(e=>e.textContent.includes('Allow Open in VS Code'))"))
        globals()["SLEEP"] = dict(l.split(":", 1) for l in open(LOG).read().split("\n") if ":" in l).get("SLEEP") if os.path.exists(LOG) else None
finally:
    d.quit()
if FAKE:
    time.sleep(2)
    s = globals().get("SLEEP")
    alive = bool(s) and os.path.exists(f"/proc/{s}")
    check("devtoolbar: launched editor process survives Tycho exit", alive, f"sleep pid {s}")
    if alive: os.kill(int(s), 15)
raise SystemExit(report("t07-devtoolbar" + ("-fake" if FAKE else "")))
