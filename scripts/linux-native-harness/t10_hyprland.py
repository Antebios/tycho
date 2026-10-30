"""Hyprland-native checks on a silent special workspace: splash event order and window geometry.

Launches copies of the release binary named tycho-lr-float / tycho-lr-tile so the temporary
window rules match only these test windows. Rules are dropped with `hyprctl reload config-only`.
"""
import json, os, shutil, signal, socket, subprocess, threading, time
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
APP = os.environ.get("TYCHO_APP", os.path.join(REPO, "src-tauri", "target", "release", "tycho-tauri"))
PROFILE = "/tmp/tycho-linux-regression/hypr-profile"
BIN = "/tmp/tycho-linux-regression/hyprbin"
WS = os.environ.get("TYCHO_WS", "special:tycholr")
EVID = os.environ.get("TYCHO_EVIDENCE", "/tmp/tycho-linux-regression/evidence")
os.makedirs(EVID, exist_ok=True)
RESULTS = []
def check(name, cond, detail=""):
    RESULTS.append((name, bool(cond), detail)); print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)
def hc(*a): return subprocess.run(["hyprctl", *a], capture_output=True, text=True).stdout
def clients(): return json.loads(hc("clients", "-j"))
def find(addr): return next((c for c in clients() if c["address"] == addr), None)
def monitor():
    m = json.loads(hc("monitors", "-j"))[0]; sc = m["scale"]
    w, h = round(m["width"] / sc), round(m["height"] / sc); r = m["reserved"]
    return (w, h), (w - r[0] - r[2], h - r[1] - r[3]), r
def window(c, dispatcher, args=""):
    hc("eval", f"hl.dispatch(hl.dsp.window.{dispatcher}({{ {args} window = 'address:{c['address']}' }}))")
def kill_tests():
    for pid in subprocess.run(["pgrep", "-f", f"{BIN}/tycho-lr-"], capture_output=True, text=True).stdout.split():
        try: os.kill(int(pid), signal.SIGTERM)
        except ProcessLookupError: pass
events, stop = [], threading.Event()
def listen():
    p = f"{os.environ['XDG_RUNTIME_DIR']}/hypr/{os.environ['HYPRLAND_INSTANCE_SIGNATURE']}/.socket2.sock"
    s = socket.socket(socket.AF_UNIX); s.connect(p); s.settimeout(0.5); buf = b""
    while not stop.is_set():
        try: buf += s.recv(65536)
        except socket.timeout: continue
        *lines, buf = buf.split(b"\n")
        now = time.time()
        events.extend((now, l.decode(errors="replace")) for l in lines)
def launch(kind="float", env_extra=""):
    env = f"XDG_CONFIG_HOME={PROFILE}/config XDG_DATA_HOME={PROFILE}/data XDG_CACHE_HOME={PROFILE}/cache {env_extra}"
    before = {c["address"] for c in clients()}
    hc("eval", f'hl.exec_cmd("env {env} {BIN}/tycho-lr-{kind}")')
    t0, main = time.time(), None
    while time.time() - t0 < 20 and not main:
        main = next((c for c in clients() if c["address"] not in before and c["class"] == f"tycho-lr-{kind}" and c["size"][0] > 600), None)
        time.sleep(0.2)
    time.sleep(1.5)
    return main and find(main["address"])
def close(c):
    window(c, "close")
    t0 = time.time()
    while time.time() - t0 < 10 and find(c["address"]): time.sleep(0.2)
    time.sleep(1.0); kill_tests()

os.makedirs(BIN, exist_ok=True)
for name in ("tycho-lr-float", "tycho-lr-tile"): shutil.copy(APP, f"{BIN}/{name}")
shutil.rmtree(PROFILE, ignore_errors=True)
hc("eval", f'hl.window_rule({{ match = {{ class = "^(tycho-lr-float)$" }}, workspace = "{WS} silent", float = true }})')
hc("eval", f'hl.window_rule({{ match = {{ class = "^(tycho-lr-tile)$" }}, workspace = "{WS} silent" }})')
threading.Thread(target=listen, daemon=True).start(); time.sleep(0.5)
active_ws_before = json.loads(hc("activeworkspace", "-j"))["name"]
try:
    n0 = len(events)
    main = launch()
    tev = [(t, e) for t, e in events[n0:] if e.startswith(("openwindow>>", "closewindow>>", "activewindow>>"))]
    ev = [e for _, e in tev]
    open(f"{EVID}/t10-splash-events.txt", "w").write("\n".join(f"{t:.3f} {e}" for t, e in tev))
    opens = [e for e in ev if e.startswith("openwindow>>") and "tycho-lr-float" in e]
    main_addr = main["address"].replace("0x", "") if main else "?"
    splash_addr = next((e.split(">>")[1].split(",")[0] for e in opens if main_addr not in e), None)
    i_main = next((i for i, e in enumerate(ev) if e.startswith("openwindow>>") and main_addr in e), None)
    i_splash_open = next((i for i, e in enumerate(ev) if e.startswith("openwindow>>") and splash_addr and splash_addr in e), None)
    closes = [i for i, e in enumerate(ev) if e.startswith("closewindow>>") and splash_addr and splash_addr in e]
    check("splash: splash window opens before the main window", splash_addr and i_splash_open is not None and i_main is not None and i_splash_open < i_main, " | ".join(opens))
    gap = (tev[i_main][0] - tev[closes[0]][0]) if (closes and i_main is not None) else None
    check("splash: splash closes exactly once", len(closes) == 1, f"closes={closes}")
    check("splash: main window maps without a visible gap (≤150 ms after the splash closes, or before)", gap is not None and gap <= 0.15, f"main@{i_main} close@{closes} gap={gap if gap is None else round(gap*1000)} ms")
    focus = next((e for e in ev[i_main:] if e.startswith("activewindow>>")), None) if i_main is not None else None
    print("activewindow after main map:", focus)
    mon, wa, reserved = monitor()
    if main:
        w, h = main["size"]
        check("geometry: first run ≈80% of the monitor (Wayland exposes no work area)", abs(w - 0.8 * mon[0]) <= 0.03 * mon[0] and abs(h - 0.8 * mon[1]) <= 0.03 * mon[1], f"{w}x{h}; monitor {mon[0]}x{mon[1]}, work area {wa[0]}x{wa[1]}")
        cx, cy = main["at"][0] + w / 2, main["at"][1] + h / 2
        check("geometry: first run centered", abs(cx - mon[0] / 2) <= 30 and abs(cy - (reserved[1] + wa[1] / 2)) <= 40, f"at {main['at']} → center ({cx:.0f},{cy:.0f})")
        check("geometry: floating on the test workspace", main["floating"] and main["workspace"]["name"] == WS)
        time.sleep(2); window(main, "resize", "x = 400, y = 300, relative = false,"); time.sleep(3)
        sz = find(main["address"])["size"]
        check("geometry: cannot resize below ~720x480", sz[0] >= 715 and sz[1] >= 475, str(sz))
        window(main, "resize", "x = 1000, y = 650, relative = false,"); time.sleep(0.4)
        window(main, "move", "x = 120, y = 140, relative = false,"); time.sleep(1.0)
        moved = find(main["address"]); close(moved)
        main2 = launch()
        ok = main2 and abs(main2["size"][0] - moved["size"][0]) <= 4 and abs(main2["size"][1] - moved["size"][1]) <= 4 and abs(main2["at"][0] - moved["at"][0]) <= 6 and abs(main2["at"][1] - moved["at"][1]) <= 6
        check("geometry: floating size and position restored after reopen", ok, f"saved {moved['size']}@{moved['at']} → {main2 and main2['size']}@{main2 and main2['at']}")
        if main2: close(main2)
    main3 = launch("tile")
    alive = main3 is not None and bool(subprocess.run(["pgrep", "-f", f"{BIN}/tycho-lr-tile"], capture_output=True, text=True).stdout.strip())
    check("geometry: tiled window launches and stays alive (geometry ignored)", alive and not main3["floating"], main3 and f"floating={main3['floating']} size={main3['size']}")
    if main3: close(main3)
    main4 = launch()
    check("geometry: floating relaunch after a tiled session restores the floating size", main4 and main4["floating"] and abs(main4["size"][0] - 1000) <= 4, main4 and str(main4["size"]))
    if main4: close(main4)
finally:
    stop.set(); kill_tests()
    hc("reload", "config-only"); time.sleep(1)
    check("desktop: user's active workspace unchanged", json.loads(hc("activeworkspace", "-j"))["name"] == active_ws_before)
    check("desktop: no test windows left", not any(c["class"].startswith("tycho-lr-") for c in clients()))
    json.dump([{"check": n, "pass": p, "detail": d} for n, p, d in RESULTS], open(f"{EVID}/t10-hyprland.json", "w"), indent=1)
    print(f"== t10-hyprland: {sum(p for _, p, _ in RESULTS)}/{len(RESULTS)} pass")
