from common import *
import json, struct, subprocess
PROBE = "/tmp/tycho-linux-regression/probe bin/toolbar-process-probe"
CAP = FIX + "/cap dir ü"
OUT = "/tmp/tycho-linux-regression/capture.bin"
READY = "/tmp/tycho-linux-regression/descendant.pid"
ARGS = ["", "two words", 'quote " inside', "trailing\\", "ünï 日本 ✓"]
def btn(i, label, args, wd="${activePath}"):
    return {"kind": "button", "id": i, "label": label, "icon": "terminal", "enabled": True,
            "action": {"kind": "executable", "executables": {"linux": PROBE}, "arguments": args, "workingDirectory": wd}}
ITEMS = [btn("lr.capture", "LR Capture", ["capture-file", OUT] + ARGS + ["${selectedPaths}"]),
         btn("lr.exit", "LR Exit", ["exit", "7"]),
         btn("lr.wait", "LR Wait", ["wait"]),
         btn("lr.output", "LR Output", ["output", str(2 * 1024 * 1024), str(2 * 1024 * 1024)]),
         btn("lr.desc", "LR Descendant", ["descendant", READY])]
def decode(path):
    b = open(path, "rb").read(); i = 0
    def val():
        nonlocal i; n = struct.unpack_from("<Q", b, i)[0]; i += 8; v = b[i:i+n].decode("utf-8"); i += n; return v
    cwd = val(); n = struct.unpack_from("<Q", b, i)[0]; i += 8
    return cwd, [val() for _ in range(n)]
def toasts(): return js(d, "return [...document.querySelectorAll('.toast')].map(t=>t.textContent)")
def run(item, wait_for, t=40):
    js(d, "document.querySelectorAll('.toast button[aria-label^=Dismiss], .toast .toast-close').forEach(b=>b.click())"); time.sleep(0.4)
    click(d, css(d, f'.main-toolbar [data-toolbar-item-id="{item}"]')[0])
    try: return wait(d, lambda: next((x for x in toasts() if wait_for(x)), None), t)
    except Exception: return None
def safe(name, fn):
    try: fn()
    except Exception as ex:
        check(name + " (exception)", False, type(ex).__name__ + ": " + str(ex).split("\n")[0][:160]); shot(d, "t08-fail-" + name[:20]); keys(d, Keys.ESCAPE)

d = session()
try:
    wait(d, lambda: rows(d), 20); time.sleep(1)
    js(d, """const items=arguments[0];const k='tycho:settings';const s=JSON.parse(localStorage.getItem(k)??'{}');
      const cfg=s.mainToolbarConfig??{schemaVersion:1,enabled:true,displayMode:'icon',items:[]};cfg.items=[...items,...(cfg.items||[]).filter(i=>!String(i.id).startsWith('lr.'))];s.mainToolbarConfig=cfg;
      localStorage.setItem(k,JSON.stringify(s));const pk='tycho:workspace-profiles';const ps=JSON.parse(localStorage.getItem(pk)??'{"profiles":{}}');
      for(const p of Object.values(ps.profiles??{})) p.settingsSnapshot={...(p.settingsSnapshot||{}),mainToolbarConfig:cfg};localStorage.setItem(pk,JSON.stringify(ps));""", ITEMS)
    d.refresh(); wait(d, lambda: rows(d), 20); time.sleep(1)
    ids = js(d, "return [...document.querySelectorAll('.main-toolbar [data-toolbar-item-id]')].map(e=>e.dataset.toolbarItemId)")
    check("toolbar: seeded executable items render", all(i["id"] in ids for i in ITEMS), str(ids))
    if os.path.exists(OUT): os.remove(OUT)
    click(d, css(d, '.main-toolbar [data-toolbar-item-id="lr.capture"]')[0]); time.sleep(1.5)
    check("toolbar: unapproved executable does not run and asks for approval", not os.path.exists(OUT) and any("Approve this executable" in x for x in toasts()), str(toasts()))
    # Approve the capture item via the Settings UI, the rest through the same Rust command the UI calls.
    ui_ok = False
    try:
        if os.environ.get("NO_UI") == "1": raise RuntimeError("UI approval skipped (NO_UI=1)")
        click(d, button(d, "Manage")); click(d, wait(d, lambda: by_role_name(d, "menuitem", "Settings"), 5))
        dlg = wait(d, lambda: (css(d, ".settings-dialog") or [None])[0], 5)
        click(d, next(b for b in dlg.find_elements(By.CSS_SELECTOR, ".settings-dialog-categories button") if text(d, b).strip() == "Toolbars")); time.sleep(0.6)
        it = js(d, "return [...document.querySelectorAll('.settings-dialog *')].find(e=>e.children.length===0&&e.textContent.trim()==='LR Capture'&&e.getClientRects().length)")
        click(d, it); time.sleep(0.6)
        for label in ("Review", "Approve"):
            ap = wait(d, lambda: button(d, label), 5)
            js(d, "arguments[0].click()", ap)
        time.sleep(1.2)
        import glob
        files = glob.glob(os.environ["TYCHO_PROFILE"] + "/**/*approv*", recursive=True)
        ui_ok = any('"lr.capture"' in open(f).read() for f in files); shot(d, "t08-approve-ui")
        click(d, button(d, "Close settings")); time.sleep(0.5)
    except Exception as ex:
        print("UI approval path failed:", str(ex)[:120]); keys(d, Keys.ESCAPE)
    if os.environ.get("NO_UI") != "1": check("toolbar: Settings UI Review then Approve succeeds", ui_ok)
    print("CONFIG ARGS", js(d, "return JSON.stringify(JSON.parse(localStorage.getItem('tycho:settings')).mainToolbarConfig.items.find(i=>i.id==='lr.capture').action.arguments)"))
    for i in ITEMS[(1 if ui_ok else 0):]:
        r = d.execute_async_script("const cb=arguments[2];window.__TAURI_INTERNALS__.invoke('approve_toolbar_executable',{request:{profileName:'Default',itemId:arguments[0],executablePath:arguments[1]}}).then(()=>cb('ok')).catch(e=>cb(String(e)))", i["id"], PROBE)
        assert r == "ok", r
    time.sleep(0.5)
    def capture():
        goto(d, CAP); click(d, row(d, "one file.txt")); chord(d, [Keys.SHIFT], Keys.ARROW_DOWN)
        if os.path.exists(OUT): os.remove(OUT)
        msg = run("lr.capture", lambda x: "Executable action" in x)
        check("toolbar: capture completes", msg and os.path.exists(OUT), str(msg))
        cwd, argv = decode(OUT)
        check("toolbar: canonical cwd = active folder", cwd == CAP, cwd)
        check("toolbar: empty/spaced/quoted/backslash/Unicode args preserved exactly", argv[0:5] == ARGS, json.dumps(argv[0:5], ensure_ascii=False))
        check("toolbar: selected paths expand to two separate canonical arguments", argv[5:] == [CAP + "/one file.txt", CAP + "/zwei ü.txt"], json.dumps(argv[5:], ensure_ascii=False))
    safe("capture", capture)
    def exitcode():
        msg = run("lr.exit", lambda x: "Executable action" in x)
        check("toolbar: non-zero exit reported as error", msg and "error" in msg.lower(), str(msg))
    safe("exit", exitcode)
    def output():
        t0 = time.time(); msg = run("lr.output", lambda x: "Executable action" in x)
        check("toolbar: oversized discarded output completes responsively", msg is not None and time.time() - t0 < 10, f"{msg} in {time.time()-t0:.1f}s")
    safe("output", output)
    def cancel_desc():
        if os.path.exists(READY): os.remove(READY)
        click(d, css(d, '.main-toolbar [data-toolbar-item-id="lr.desc"]')[0])
        wait(d, lambda: os.path.exists(READY) and open(READY).read().strip(), 10)
        child = int(open(READY).read().strip())
        check("toolbar: descendant started", os.path.exists(f"/proc/{child}"), str(child))
        wait(d, lambda: js(d, "return [...document.querySelectorAll('.toast button')].some(b=>b.textContent.trim()==='Cancel')"), 5)
        js(d, "[...document.querySelectorAll('.toast button')].find(b=>b.textContent.trim()==='Cancel').click()")
        msg = wait(d, lambda: next((x for x in toasts() if "cancel" in x.lower() and "Running" not in x), None), 10)
        time.sleep(1)
        alive = os.path.exists(f"/proc/{child}") and "Z" not in open(f"/proc/{child}/stat").read().split()[2]
        check("toolbar: cancellation reported", "cancel" in msg.lower(), msg)
        check("toolbar: cancellation kills process-group descendant", not alive, f"descendant {child} alive={alive}")
    safe("cancel", cancel_desc)
    def timeout():
        t0 = time.time(); msg = run("lr.wait", lambda x: "Executable action" in x, 45)
        check("toolbar: 30 s timeout reported", msg and ("time" in msg.lower()), f"{msg} after {time.time()-t0:.1f}s")
        leftover = subprocess.run(["pgrep", "-f", "toolbar-process-probe wait"], capture_output=True, text=True).stdout.strip()
        check("toolbar: timed-out process reaped", leftover == "", leftover)
    safe("timeout", timeout)
    shot(d, "t08-end")
finally:
    d.quit()
raise SystemExit(report("t08-toolbar-release"))
