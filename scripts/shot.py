"""Screenshots of the running site, saved in shots/.

  python scripts/shot.py /stay                      one long picture at 1440 and 390 wide
  python scripts/shot.py / --w 390 --y 0,844,1688   screens at given scroll positions
  python scripts/shot.py / --sel ".pod" --w 1440    one element
  Options: --tag name  --reduced  --base http://127.0.0.1:4321  --gpu (needed for WebGL)
Prints console errors, failed requests and sideways overflow.
"""
import argparse, pathlib, re
from playwright.sync_api import sync_playwright

a = argparse.ArgumentParser()
a.add_argument('path'); a.add_argument('--w', default='1440,390'); a.add_argument('--y')
a.add_argument('--sel'); a.add_argument('--tag', default=''); a.add_argument('--reduced', action='store_true')
a.add_argument('--base', default='http://127.0.0.1:4321'); a.add_argument('--gpu', action='store_true')
o = a.parse_args()
o.path = '/' + re.sub(r'^[A-Z]:.*?/Git/?', '', o.path).lstrip('/')  # Git Bash rewrites a leading slash
out = pathlib.Path(__file__).parent.parent / 'shots'; out.mkdir(exist_ok=True)
slug = (re.sub(r'\W+', '-', o.path).strip('-') or 'home') + (f'-{o.tag}' if o.tag else '')
H = {1440: 900, 390: 844, 320: 640, 768: 1024}

with sync_playwright() as p:
    args = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if o.gpu else []
    b = p.chromium.launch(channel='chrome' if o.gpu else None, args=args)
    for w in map(int, o.w.split(',')):
        c = b.new_context(viewport={'width': w, 'height': H.get(w, 900)}, has_touch=w < 800, is_mobile=w < 800,
                          reduced_motion='reduce' if o.reduced else 'no-preference')
        g = c.new_page()
        g.on('console', lambda m: print('CONSOLE', m.text) if m.type == 'error' else None)
        g.on('pageerror', lambda e: print('PAGEERROR', e))
        g.on('requestfailed', lambda r: print('FAILED', r.url))
        g.goto(o.base.rstrip('/') + o.path, wait_until='load'); g.wait_for_timeout(700)
        total = g.evaluate('document.documentElement.scrollHeight')
        over = g.evaluate('document.documentElement.scrollWidth - innerWidth')
        print(f'{w}px: {total}px tall = {total / H.get(w, 900):.1f} screens; sideways overflow {over}px')
        # walk down once so lazy photos load and entrances run
        for y in range(0, total, H.get(w, 900) // 2):
            g.evaluate('y => new Promise(r => { scrollTo(0, y); requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))) })', y)
        g.evaluate("Promise.race([Promise.all([...document.querySelectorAll('main img')].filter(i => i.getBoundingClientRect().width).map(i => i.decode().catch(() => 0))), new Promise(r => setTimeout(r, 5000))])"); g.wait_for_timeout(900)
        if o.sel:
            e = g.locator(o.sel).first; e.scroll_into_view_if_needed(); g.wait_for_timeout(1500 if o.gpu else 500)
            f = out / f'{slug}-{w}-el.png'; e.screenshot(path=f); print(f)
        elif o.y:
            for y in o.y.split(','):
                g.evaluate(f'scrollTo(0,{y})'); g.wait_for_timeout(1500 if o.gpu else 600)
                f = out / f'{slug}-{w}-y{y}.png'; g.screenshot(path=f); print(f)
        else:
            g.evaluate('scrollTo(0,0)'); g.wait_for_timeout(400)
            f = out / f'{slug}-{w}.jpg'; g.screenshot(path=f, full_page=True, type='jpeg', quality=80); print(f)
        c.close()
    b.close()
