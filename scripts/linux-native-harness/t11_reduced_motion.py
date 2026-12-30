from common import *
RM = os.environ.get("REDUCED") == "1"
d = session()
try:
    wait(d, lambda: rows(d), 20); time.sleep(1)
    reduce = js(d, "return matchMedia('(prefers-reduced-motion: reduce)').matches")
    check(f"reduced motion: WebKitGTK prefers-reduced-motion = {RM} with gtk-enable-animations={'0' if RM else 'default'}", reduce == RM, str(reduce))
    js(d, "location.href = location.origin + '/splashscreen.html'"); time.sleep(1.5)
    info = js(d, """const els=[...document.querySelectorAll('*')];
      const anim=els.filter(e=>getComputedStyle(e).animationName!=='none');
      const bar=document.querySelector('.progress-indicator');
      return {running: document.getAnimations().length, animated: anim.map(e=>e.className), indicator: bar && {cls: bar.className, w: bar.getBoundingClientRect().width, vis: getComputedStyle(bar).visibility, op: getComputedStyle(bar).opacity}}""")
    shot(d, "t11-splash-" + ("reduced" if RM else "normal"))
    if RM:
        check("reduced motion: splash runs no animation", info["running"] == 0, str(info))
        check("reduced motion: splash keeps a visible loading indicator", info["indicator"] and info["indicator"]["w"] > 0 and info["indicator"]["vis"] == "visible" and float(info["indicator"]["op"]) > 0, str(info["indicator"]))
    else:
        check("normal motion: splash animates", info["running"] > 0, str(info))
finally:
    d.quit()
raise SystemExit(report("t11-reduced-motion" + ("-on" if RM else "-off")))
