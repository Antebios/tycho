from common import *
import shutil, json
ST = os.environ["XDG_STATE_HOME"] + "/omarchy/current"
def palette():
    return js(d, "const r=document.documentElement;return {src:r.dataset.themeSource, bg:getComputedStyle(document.body).backgroundColor, scheme:getComputedStyle(r).colorScheme, appearance:r.dataset.appearance||r.dataset.theme||r.className}")
def switch(theme):
    nxt = ST + "/next-theme"; shutil.copytree(f"/usr/share/omarchy/themes/{theme}", nxt)
    shutil.rmtree(ST + "/theme"); os.rename(nxt, ST + "/theme")
    open(ST + "/theme.name", "w").write(theme + "\n")
d = session()
try:
    wait(d, lambda: rows(d), 20); time.sleep(1)
    js(d, """const k='tycho:settings';const s=JSON.parse(localStorage.getItem(k)??'{}');s.appearance={...(s.appearance||{}),source:'omarchy'};localStorage.setItem(k,JSON.stringify(s));
      const pk='tycho:workspace-profiles';const ps=JSON.parse(localStorage.getItem(pk)??'{"profiles":{}}');for(const p of Object.values(ps.profiles??{}))p.settingsSnapshot={...(p.settingsSnapshot||{}),appearance:s.appearance};localStorage.setItem(pk,JSON.stringify(ps));""")
    d.refresh(); wait(d, lambda: rows(d), 20); time.sleep(2)
    p0 = palette(); shot(d, "t12-omarchy-dark")
    check("omarchy: source detected and applied (matte-black)", p0["src"] == "omarchy" and p0["bg"] == "rgb(18, 18, 18)", str(p0))
    t0 = time.time(); switch("catppuccin-latte")
    try: wait(d, lambda: palette()["bg"] != p0["bg"], 5); ok = True
    except Exception: ok = False
    p1 = palette(); shot(d, "t12-omarchy-light")
    check("omarchy: live switch to a light theme applies without restart", ok and p1["bg"] != p0["bg"], f"{p1} in {time.time()-t0:.2f}s")
    lum = [int(x) for x in p1["bg"][4:-1].split(",")[:3]]
    check("omarchy: light theme renders a light background", sum(lum) / 3 > 180, str(lum))
    switch("matte-black")
    try: wait(d, lambda: palette()["bg"] == p0["bg"], 5); back = True
    except Exception: back = False
    check("omarchy: switching back to dark applies live", back, str(palette()))
finally:
    d.quit()
raise SystemExit(report("t12-omarchy-live"))
