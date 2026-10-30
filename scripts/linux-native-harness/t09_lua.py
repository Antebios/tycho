from common import *
import struct, shutil, json
CFG = os.environ["XDG_CONFIG_HOME"] + "/com.macross.tycho"
os.makedirs(CFG + "/lua", exist_ok=True); shutil.copy("init.lua", CFG + "/lua/init.lua")
CAP = FIX + "/cap dir ü"
from selenium.common.exceptions import StaleElementReferenceException
def retry(fn, n=4):
    for i in range(n):
        try: return fn()
        except StaleElementReferenceException:
            if i == n - 1: raise
            time.sleep(0.4)
def jclick(get): return retry(lambda: js(d, "arguments[0].click()", get()))
def toasts(): return js(d, "return [...document.querySelectorAll('.toast')].map(t=>t.textContent)")
def dismiss():
    pass
def open_ext():
    retry(lambda: click(d, button(d, "Manage"))); retry(lambda: click(d, wait(d, lambda: by_role_name(d, "menuitem", "Settings"), 5)))
    dlg = wait(d, lambda: (css(d, ".settings-dialog") or [None])[0], 5)
    b = js(d, "return [...document.querySelectorAll('.settings-dialog-categories button')].find(b=>b.textContent.trim()==='Extensions')")
    jclick(lambda: b); time.sleep(0.6)
def hint(): return js(d, "return [...document.querySelectorAll('.settings-dialog-hint')].map(h=>h.textContent).join(' | ')")
def ext_button(label): return js(d, "return [...document.querySelectorAll('.settings-dialog button')].find(b=>b.textContent.trim()===arguments[0])||null", label)
def enable_box(): return js(d, "return [...document.querySelectorAll('.settings-dialog label')].find(l=>l.textContent.includes('Enable local'))?.querySelector('input')")
def close_settings(): jclick(lambda: button(d, "Close settings")); time.sleep(0.4)
def palette_options(q):
    chord(d, [Keys.CONTROL, Keys.SHIFT], "p")
    inp = wait(d, lambda: (css(d, ".command-palette .command-palette-input") or [None])[0], 5)
    inp.send_keys(Keys.CONTROL, "a"); inp.send_keys(">" + q); time.sleep(0.6)
    return js(d, "return [...document.querySelectorAll('.command-palette [role=option]')].map(o=>o.textContent)")
def click_option(label):
    for _ in range(3):
        palette_options(label); time.sleep(0.3)
        if js(d, "const o=[...document.querySelectorAll('.command-palette [role=option]')].find(o=>o.textContent.includes(arguments[0]));if(o){o.click();return true}return false", label): return True
        keys(d, Keys.ESCAPE); time.sleep(0.3)
    return False
def run_cmd(label, expect, t=15):
    before = len([x for x in toasts() if x.startswith(expect)])
    if not click_option(label): return None
    try:
        wait(d, lambda: len([x for x in toasts() if x.startswith(expect)]) > before, t)
        return [x for x in toasts() if x.startswith(expect)][-1]
    except Exception: return None
def safe(name, fn):
    try: fn()
    except Exception as ex:
        check(name + " (exception)", False, type(ex).__name__ + ": " + str(ex).split("\n")[0][:160]); shot(d, "t09-fail-" + name[:20]); keys(d, Keys.ESCAPE)

d = session()
try:
    wait(d, lambda: rows(d), 20); time.sleep(1)
    def lifecycle():
        check("lua: personal command unavailable at start", not any("LR Lua" in o for o in palette_options("LR Lua"))); keys(d, Keys.ESCAPE)
        open_ext()
        check("lua: process access requested and shown", ext_button("Allow process access") is not None, hint())
        jclick(lambda: enable_box()); time.sleep(1.5)
        h = hint(); print("HINT after enable w/o approval:", h)
        check("lua: enabling without approval does not load", "inactive" in h.lower() or "0 command" in h, h)
        jclick(lambda: ext_button("Allow process access")); time.sleep(1.0)
        if not retry(lambda: js(d, "return arguments[0].checked", enable_box())): jclick(lambda: enable_box())
        try: wait(d, lambda: "command(s) loaded" in hint(), 10)
        except Exception: pass
        h = hint(); check("lua: approved + enabled loads commands", "13 command(s) loaded" in h, h)
        shot(d, "t09-extensions"); close_settings()
        check("lua: commands appear only after load", any("LR Lua Capture" in o for o in palette_options("LR Lua"))); keys(d, Keys.ESCAPE)
    safe("lifecycle", lifecycle)
    def process():
        goto(d, CAP)
        out = "/tmp/tycho-linux-regression/lua-capture.bin"
        if os.path.exists(out): os.remove(out)
        msg = run_cmd("LR Lua Capture", "capture")
        b = open(out, "rb").read() if os.path.exists(out) else b""
        i = 0; vals = []
        while i < len(b):
            n = struct.unpack_from("<Q", b, i)[0]; i += 8
            if len(vals) == 1: vals.append(n); continue
            vals.append(b[i:i+n].decode()); i += n
        check("lua: capture completes", msg and "outcome=completed" in msg, str(msg))
        check("lua: direct argv incl. empty/space/quote/backslash/Unicode, absolute cwd", vals[:1] == [CAP] and vals[2:] == ["", "two words", 'quote " inside', "trailing\\", "ünï 日本 ✓"], json.dumps(vals, ensure_ascii=False))
        msg = run_cmd("LR Lua Env", "env")
        names = set((msg or "")[4:].split(","))
        check("lua: minimal environment (no HOME/USER/PATH/DISPLAY/XDG*)", msg and not (names & {"HOME", "USER", "PATH", "DISPLAY", "WAYLAND_DISPLAY", "XDG_CONFIG_HOME"}), str(msg))
        msg = run_cmd("LR Lua Exit", "exit"); check("lua: non-zero exit typed", msg and "exit=7" in msg and "outcome=exited" in msg or (msg and "exit=7" in msg), str(msg))
        msg = run_cmd("LR Lua Big", "big"); check("lua: capture bounded with truncation flags (64 KiB)", msg and "out=65536" in msg and "trunc=true/true" in msg, str(msg))
        msg = run_cmd("LR Lua Discard", "discard"); check("lua: discard policy returns no output", msg and "out=0" in msg or (msg and "out=nil" in msg), str(msg))
        msg = run_cmd("LR Lua Timeout", "timeout"); check("lua: timeout typed", msg and "timed" in msg.lower(), str(msg))
        for label, tag, want in (("Missing", "missing", "missing outcome=failed exit=nil"), ("Badcwd", "badcwd", "badcwd outcome=failed exit=nil"), ("Relative", "relative", "relative error")):
            msg = run_cmd("LR Lua " + label, tag)
            still = any("LR Lua Exit" in o for o in palette_options("LR Lua Exit")); keys(d, Keys.ESCAPE)
            check(f"lua: {tag} → typed generic result, provider stays loaded", msg and msg.startswith(want) and still, f"{msg} loaded={still}")
        msg = run_cmd("LR Lua Budget", "budget"); check("lua: per-invocation call budget stops after eight", msg == "budget completed=8", str(msg))
        msg = run_cmd("LR Lua Context", "context")
        check("lua: callback context is path-free", msg and not any(k in msg for k in ("path", "Path", "name")) and "selectionCount" in msg, str(msg))
        pid = "/tmp/tycho-linux-regression/lua-desc.pid"
        if os.path.exists(pid): os.remove(pid)
        dismiss(); click_option("LR Lua Cancel")
        wait(d, lambda: os.path.exists(pid) and open(pid).read().strip(), 10); child = int(open(pid).read())
        wait(d, lambda: js(d, "return [...document.querySelectorAll('.toast button')].some(b=>b.textContent.trim()==='Cancel')"), 5)
        js(d, "[...document.querySelectorAll('.toast button')].find(b=>b.textContent.trim()==='Cancel').click()")
        msg = None
        try: msg = wait(d, lambda: next((x for x in toasts() if x.startswith("cancel outcome")), None), 10)
        except Exception: pass
        time.sleep(1)
        alive = os.path.exists(f"/proc/{child}") and "Z" not in open(f"/proc/{child}/stat").read().split()[2]
        check("lua: Cancel from running toast → cancelled, descendant stopped", msg and "cancel" in msg and not alive, f"{msg} alive={alive}")
        goto(d, CAP)
        sel0 = any("LR Lua Needs Selection" in o for o in palette_options("LR Lua Needs")); keys(d, Keys.ESCAPE)
        retry(lambda: click(d, row(d, "one file.txt"))); time.sleep(0.5)
        sel1 = any("LR Lua Needs Selection" in o for o in palette_options("LR Lua Needs")); keys(d, Keys.ESCAPE)
        check("lua: visible(context) follows selection", not sel0 and sel1, f"{sel0}->{sel1}")
    safe("process", process)
    def revoke():
        open_ext(); jclick(lambda: ext_button("Revoke process access")); time.sleep(1.2); close_settings()
        check("lua: revoke removes live commands immediately", not any("LR Lua" in o for o in palette_options("LR Lua"))); keys(d, Keys.ESCAPE)
        open_ext(); h = hint(); close_settings()
        check("lua: enabled preference alone does not reload after revoke", "inactive" in h.lower() or "0 command" in h, h)
    safe("revoke", revoke)
finally:
    d.quit()
raise SystemExit(report("t09-lua"))
