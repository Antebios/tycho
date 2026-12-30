from common import *
def thumbs_mode():
    menu(d, "View", "File View", "Thumbnail View"); time.sleep(0.8)
def loaded(p="primary"):
    return js(d, f"return [...document.querySelectorAll('[data-pane=\"{p}\"] img.thumbnail-preview-image')].filter(i=>i.complete&&i.naturalWidth>0).length")
def total(p="primary"):
    return len(css(d, f'[data-pane="{p}"] [data-file-entry]'))
def safe(name, fn):
    try: fn()
    except Exception as ex:
        check(name + " (exception)", False, type(ex).__name__ + ": " + str(ex).split("\n")[0][:160]); shot(d, "t04-fail-" + name[:20])
d = session()
try:
    wait(d, lambda: rows(d), 20); time.sleep(1)
    def basic():
        goto(d, FIX + "/images"); click(d, rows(d)[0]); thumbs_mode()
        check("thumbs: Thumbnail View canvas shown", bool(css(d, '[data-pane="primary"] .thumbnail-canvas-wrap')) and not css(d, '[data-pane="primary"] .file-list-table'))
        try: wait(d, lambda: loaded() >= 7, 10); ok = True
        except Exception: ok = False
        check("thumbs: real PNG/JPG previews decode natively", ok, f"loaded={loaded()}")
        check("thumbs: non-image shows icon, no preview", not css(d, f'[data-file-path="{FIX}/images/notes.txt"] img.thumbnail-preview-image'))
        shot(d, "t04-thumbs")
        sl = (css(d, '[data-pane="primary"] input[aria-label="Thumbnail size"]') or [None])[0]
        check("thumbs: footer size slider present", sl is not None)
        js(d, "const s=arguments[0];const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(s,'200');s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))", sl)
        time.sleep(0.5)
        style = css(d, '[data-pane="primary"] .thumbnail-canvas-wrap')[0].get_attribute("style") or ""
        w = js(d, f"return Math.round(document.querySelector('[data-file-path=\"{FIX}/images/scene.jpg\"] .thumbnail-preview').getBoundingClientRect().width)")
        check("thumbs: slider resizes tiles to 200px", "200px" in style and w == 200, f"style={style} w={w}")
        shot(d, "t04-thumbs-200")
    safe("basic", basic)
    def lazy():
        goto(d, FIX + "/images-many"); time.sleep(2)
        n0, t = loaded(), total()
        check("thumbs: lazy loading — only visible tiles load first", 0 < n0 < t, f"loaded {n0}/{t}")
        sc = scroller(d); js(d, "arguments[0].scrollTop=arguments[0].scrollHeight", sc); time.sleep(3)
        n1 = loaded()
        last = js(d, f"const i=document.querySelector('[data-file-path=\"{FIX}/images-many/img-200.png\"] img.thumbnail-preview-image');return !!(i&&i.complete&&i.naturalWidth)")
        check("thumbs: scrolling loads further tiles", n1 > n0 and last, f"loaded {n0}→{n1}, last={last}")
    safe("lazy", lazy)
    def split():
        click(d, button(d, "Split vertically")); time.sleep(1)
        goto(d, FIX + "/images", "secondary")
        check("thumbs: secondary starts in its own view (primary unaffected)", bool(css(d, '[data-pane="secondary"] .file-list-table')) and bool(css(d, '[data-pane="primary"] .thumbnail-canvas-wrap')))
        click(d, rows(d, "secondary")[0]); thumbs_mode()
        try: wait(d, lambda: loaded("secondary") >= 7, 10); ok = True
        except Exception: ok = False
        check("thumbs: secondary Thumbs mode loads previews", ok, f"loaded={loaded('secondary')}")
        check("thumbs: secondary footer slider present", bool(css(d, '[data-pane="secondary"] [role="slider"][aria-label="Thumbnail size"], [data-pane="secondary"] input[aria-label="Thumbnail size"]')))
        shot(d, "t04-thumbs-split")
    safe("split", split)
finally:
    d.quit()
raise SystemExit(report("t04-thumbnails"))
