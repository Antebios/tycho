import os, time, json
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.options import ArgOptions
from selenium.webdriver.support.ui import WebDriverWait

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
APP = os.environ.get("TYCHO_APP", os.path.join(REPO, "src-tauri", "target", "release", "tycho-tauri"))
EVID = os.environ.get("TYCHO_EVIDENCE", "/tmp/tycho-linux-regression/evidence")
os.makedirs(EVID, exist_ok=True)

def session():
    o = ArgOptions()
    o.set_capability("browserName", "wry")
    o.set_capability("tauri:options", {"application": APP})
    d = webdriver.Remote("http://127.0.0.1:4444", options=o)
    d.implicitly_wait(0)
    return d

def wait(d, fn, t=10, msg=""):
    return WebDriverWait(d, t).until(lambda _: fn(), message=msg)

def css(d, sel): return d.find_elements(By.CSS_SELECTOR, sel)
def js(d, s, *a): return d.execute_script(s, *a)
def shot(d, name): d.save_screenshot(f"{EVID}/{name}.png")

RESULTS = []
def check(name, cond, detail=""):
    RESULTS.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

FIX = "/tmp/tycho-linux-regression/fixture"

def pane(d, p="primary"):
    return d.find_element(By.CSS_SELECTOR, f'[data-pane="{p}"]')

def rows(d, p="primary"):
    return d.find_elements(By.CSS_SELECTOR, f'[data-pane="{p}"] tbody [data-file-entry]')

def names(d, p="primary"):
    return [(r.get_attribute("data-file-path") or "").rstrip("/").split("/")[-1] for r in rows(d, p)]

def row(d, name, p="primary"):
    for r in rows(d, p):
        if (r.get_attribute("data-file-path") or "").rstrip("/").split("/")[-1] == name:
            return r
    return None

def text(d, el):
    return js(d, "return arguments[0].textContent", el) if el is not None else None

def current(d, p="primary"):
    return js(d, f"return document.querySelector('[data-pane=\"{p}\"] .file-list-breadcrumb-segment.is-current')?.textContent ?? null")

def keys(d, *k):
    ActionChains(d).send_keys(*k).perform()

def chord(d, mods, key):
    a = ActionChains(d)
    for m in mods: a.key_down(m)
    a.send_keys(key)
    for m in reversed(mods): a.key_up(m)
    a.perform()

def goto(d, path, p="primary"):
    tab = js(d, f"const t=[...document.querySelectorAll('[data-pane=\"{p}\"] .file-list-tab')];return t.find(e=>e.getAttribute('aria-selected')==='true'||/active/.test(e.className))||t[0]||null")
    if tab: click(d, tab)
    chord(d, [Keys.CONTROL], "l")
    inp = wait(d, lambda: (d.find_elements(By.CSS_SELECTOR, f'[data-pane="{p}"] input[aria-label="Edit current path"]') or [None])[0], 5, "path input")
    inp.send_keys(Keys.CONTROL, "a"); inp.send_keys(path, Keys.ENTER)
    base = path.rstrip("/").split("/")[-1] or "root"
    wait(d, lambda: current(d, p) and base.startswith(current(d, p).rstrip("…").rstrip(".").strip()), 10, f"navigate {path}")
    time.sleep(0.5)

def by_role_name(d, role, name, root=None):
    root = root or d
    for el in root.find_elements(By.CSS_SELECTOR, f'[role="{role}"]'):
        if (el.get_attribute("aria-label") or (el.get_attribute("textContent") or "").strip()).startswith(name) and el.is_displayed():
            return el
    return None

def button(d, name, exact=True, root=None):
    root = root or d
    for el in root.find_elements(By.CSS_SELECTOR, "button"):
        label = el.get_attribute("aria-label") or el.get_attribute("title") or (el.get_attribute("textContent") or "").strip()
        if (label == name if exact else name in (label or "")) and el.is_displayed():
            return el
    return None

def menu(d, top, *items):
    button(d, top).click()
    m = wait(d, lambda: (css(d, f'.dropdown-menu[aria-label="{top} menu"]') or [None])[0], 5, f"{top} menu")
    for it in items:
        el = wait(d, lambda: by_role_name(d, "menuitem", it, m), 5, f"menuitem {it}")
        el.click(); time.sleep(0.3)

def palette(d, query, option):
    chord(d, [Keys.CONTROL, Keys.SHIFT], "p")
    inp = wait(d, lambda: (css(d, ".command-palette .command-palette-input") or [None])[0], 5, "palette")
    inp.send_keys(Keys.CONTROL, "a"); inp.send_keys(">" + query if not query.startswith(">") else query)
    time.sleep(0.5)
    opt = wait(d, lambda: by_role_name(d, "option", option), 5, f"option {option}")
    opt.click(); time.sleep(0.5)

def report(name):
    import json
    with open(f"{EVID}/{name}.json", "w") as f:
        json.dump([{"check": n, "pass": p, "detail": de} for n, p, de in RESULTS], f, indent=1)
    failed = [n for n, p, _ in RESULTS if not p]
    print(f"== {name}: {len(RESULTS)-len(failed)}/{len(RESULTS)} pass", flush=True)
    return 1 if failed else 0

def center(d, el):
    r = js(d, "arguments[0].scrollIntoView({block:'nearest'});const b=arguments[0].getBoundingClientRect();return [b.left+Math.min(b.width/2,40), b.top+b.height/2]", el)
    return int(r[0]), int(r[1])

def pointer(d):
    from selenium.webdriver.common.actions.action_builder import ActionBuilder
    return ActionBuilder(d)

def click(d, el, mods=(), at=None):
    x, y = at or center(d, el)
    ab = pointer(d)
    for m in mods: ab.key_action.key_down(m)
    ab.pointer_action.move_to_location(x, y).click()
    for m in mods: ab.key_action.key_up(m)
    ab.perform(); time.sleep(0.25)

def drag(d, start, end, mods=(), steps=12, hold=0.0):
    ab = pointer(d)
    for m in mods: ab.key_action.key_down(m)
    pa = ab.pointer_action
    pa.move_to_location(*start).pointer_down()
    for i in range(1, steps + 1):
        pa.move_to_location(int(start[0] + (end[0]-start[0])*i/steps), int(start[1] + (end[1]-start[1])*i/steps))
    if hold: pa.pause(hold)
    pa.pointer_up()
    for m in mods: ab.key_action.key_up(m)
    ab.perform(); time.sleep(0.4)

def dialog_named(d, name, t=5):
    q = "return [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].find(e=>{const l=e.getAttribute('aria-label')||(e.getAttribute('aria-labelledby')||'').split(' ').map(i=>document.getElementById(i)?.textContent||'').join(' ').trim();return l.startsWith(arguments[0]) && e.getClientRects().length>0})||null"
    return wait(d, lambda: js(d, q, name), t, f"dialog {name}")

def panel_state(d):
    import json
    return json.loads(js(d, "return localStorage.getItem('tycho:panel-state')") or "{}")

def ptr_down(d, x, y, mods=()):
    ab = pointer(d)
    for m in mods: ab.key_action.key_down(m)
    ab.pointer_action.move_to_location(int(x), int(y)).pointer_down(); ab.perform()

def ptr_move(d, x, y, steps=1, fx=None, fy=None):
    ab = pointer(d)
    for i in range(1, steps + 1):
        if fx is None: ab.pointer_action.move_to_location(int(x), int(y))
        else: ab.pointer_action.move_to_location(int(fx + (x-fx)*i/steps), int(fy + (y-fy)*i/steps))
    ab.perform()

def ptr_up(d, mods=()):
    ab = pointer(d); ab.pointer_action.pointer_up()
    for m in mods: ab.key_action.key_up(m)
    ab.perform(); time.sleep(0.3)

def rect(d, el):
    return js(d, "arguments[0].scrollIntoView({block:'nearest'});const b=arguments[0].getBoundingClientRect();return [b.left,b.top,b.width,b.height]", el)

def selected_paths(d, p="primary"):
    return [r.get_attribute("data-file-path") for r in css(d, f'[data-pane="{p}"] [data-file-entry].selected')]

def scroller(d, p="primary"):
    return js(d, f"""let e=document.querySelector('[data-pane="{p}"] [data-file-entry]');
      while(e && !(e.scrollHeight>e.clientHeight+2 && getComputedStyle(e).overflowY.match(/auto|scroll/))) e=e.parentElement;
      return e || document.querySelector('[data-pane="{p}"]');""")

def pane_box(d, p="primary"):
    return js(d, f"const b=document.querySelector('[data-pane=\"{p}\"]').getBoundingClientRect();return [b.left,b.top,b.width,b.height]")
