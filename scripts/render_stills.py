"""Renders the still pictures of the 3D crops from the live code. Needs the dev server and a real GPU.

  python scripts/render_stills.py                          writes public/stills/*.webp
  python scripts/render_stills.py --look pod 0,0.5,1       contact sheet in shots/ on white, mist and canopy
  python scripts/render_stills.py --scan                   looks for bad numbers in the shapes, desktop and phone
  Options: --turn 0.4  --size 700  --detail 0.66 (phones)  --base http://localhost:4321

The page for trying both crops on white, mist and canopy grounds is kept in _source/lab3d.astro.
To use it, copy it to src/pages/lab3d.astro, open /lab3d on the dev server, and delete the copy afterwards.
"""
import argparse, base64, io, pathlib
from urllib.parse import urlsplit
from PIL import Image
from playwright.sync_api import sync_playwright

a = argparse.ArgumentParser()
a.add_argument('--look', nargs=2); a.add_argument('--turn', type=float, default=0); a.add_argument('--size', type=int, default=700)
a.add_argument('--detail', type=float, default=1); a.add_argument('--scan', action='store_true'); a.add_argument('--base', default='http://localhost:4321')
o = a.parse_args()
base_path = urlsplit(o.base).path.rstrip('/')
LOAD = '''async ([k, s, p, t, d, base]) => {
  const [a, m] = await Promise.all([import(`${base}/src/three/stage.ts`), import(`${base}/src/three/${k}.ts`)]);
  const make = k === 'pod' ? m.buildPod : m.buildCherry; '''
root = pathlib.Path(__file__).parent.parent

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    g = b.new_page()
    g.on('console', lambda m: print('CONSOLE', m.text) if m.type in ('error', 'warning') else None)
    g.on('pageerror', lambda e: print('PAGEERROR', e))
    g.goto(o.base.rstrip('/') + '/404', wait_until='load')

    def shot(kind, size, at, turn=0.0):
        r = g.evaluate(LOAD + "return a.still(make, s, p, t, true, d) }", [kind, size, at, turn, o.detail, base_path])
        print(kind, at, int(r['triangles']), 'triangles')
        return Image.open(io.BytesIO(base64.b64decode(r['url'].split(',')[1]))).convert('RGBA')

    if o.scan:
        for kind in ('pod', 'cherry'):
            for d in (1, 0.66, 0.5):
                print(kind, d, g.evaluate(LOAD + 'return a.scan(make, d) }', [kind, 0, 0, 0, d, base_path]))
    elif o.look:
        kind, steps = o.look[0], [float(x) for x in o.look[1].split(',')]
        sheet = Image.new('RGB', (o.size * len(steps), o.size))
        for i, s in enumerate(steps):
            im = shot(kind, o.size, s, o.turn)
            bg = Image.new('RGBA', im.size, ('#fcfdfb', '#e7ece7', '#10281d')[i % 3])
            sheet.paste(Image.alpha_composite(bg, im).convert('RGB'), (i * o.size, 0))
        f = root / 'shots' / f'look-{kind}.png'; f.parent.mkdir(exist_ok=True); sheet.save(f); print(f)
    else:
        for name, kind, at in (('pod', 'pod', 0), ('pod-open', 'pod', 1), ('cherry', 'cherry', 0), ('cherry-open', 'cherry', 1)):
            im = shot(kind, 1800, at).resize((900, 900), Image.LANCZOS)
            f = root / 'public' / 'stills' / f'{name}.webp'; im.save(f, quality=84, alpha_quality=90, method=6)
            print(f, f.stat().st_size // 1024, 'KB')
    b.close()
