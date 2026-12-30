/**
 * The page's side of the 3D crops: decides when to start, turns scroll and touch into a pose,
 * and shows the pictures the worker sends back. No three.js here, so it is small.
 *
 * Starting up is only done while the visitor is still: after the page has loaded, once nothing
 * has moved for a moment. Until then, and whenever anything goes wrong, the still picture stays.
 */
import type { Answer, Ask, Kind } from './worker';

const STILL_FOR = 700; // ms without scroll or pointer movement
const PATIENCE = 25; // seconds of quiet time before giving up
const FADE = 340; // ms, a little longer than the fade in Crop3D.astro

interface View {
  id: number; box: HTMLElement; canvas: HTMLCanvasElement; w: number; h: number;
  goal: number; value: number; turnGoal: number; turn: number;
  ready: boolean; live: boolean; seen: boolean; dirty: boolean; busy: boolean; from: number;
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const small = () => matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const idle = (f: () => void) => { if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 1500 }); else setTimeout(f, 60); };

/** Starts every box. Returns the function that puts them all back to their stills and frees everything. */
export function start(boxes: HTMLElement[]) {
  const off = new AbortController();
  const on = { passive: true, signal: off.signal } as const;
  let worker: Worker | undefined, quiet = false, moved = performance.now(), timer = 0, patience = 0, raf = 0, last = 0;

  const views = boxes.map((box, id): View => ({
    id, box, canvas: box.querySelector('canvas')!, w: 0, h: 0, goal: 0, value: 0, turnGoal: 0, turn: 0,
    ready: false, live: false, seen: false, dirty: true, busy: false, from: 0,
  }));
  const ask = (a: Ask) => worker?.postMessage(a);

  function stop() {
    if (off.signal.aborted) return;
    off.abort(); clearTimeout(timer); clearInterval(patience); cancelAnimationFrame(raf);
    seen.disconnect(); sizes.disconnect(); worker?.terminate(); worker = undefined;
    for (const { box, canvas } of views) {
      delete box.dataset.live; delete box.dataset.held;
      box.removeAttribute('tabindex'); box.removeAttribute('aria-keyshortcuts');
      canvas.width = canvas.height = 1;
    }
  }

  /* ---- quiet moments ---- */
  function settle() {
    const wait = STILL_FOR - (performance.now() - moved);
    if (wait > 0) { timer = window.setTimeout(settle, wait); return; }
    timer = 0;
    idle(() => {
      if (off.signal.aborted || timer) return; // moved again meanwhile
      quiet = true;
      if (worker) ask({ type: 'quiet', on: true }); else begin();
      for (const v of views) if (v.ready && !v.live) draw(v);
    });
  }
  function stir() {
    moved = performance.now();
    if (views.every((v) => v.live)) return;
    if (quiet) { quiet = false; ask({ type: 'quiet', on: false }); }
    if (!timer) timer = window.setTimeout(settle, STILL_FOR);
  }
  for (const n of ['scroll', 'wheel', 'touchstart', 'touchmove', 'pointermove', 'pointerdown', 'keydown']) addEventListener(n, stir, on);

  function begin() {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onerror = stop;
    worker.onmessage = ({ data: a }: MessageEvent<Answer>) => {
      if (a.type === 'fail') { stop(); return; }
      const v = views[a.id];
      if (a.type === 'ready') { v.ready = true; if (quiet) draw(v); } else show(v, a.bitmap);
    };
    const detail = small() ? 0.66 : 1;
    // Nearest first.
    const far = (v: View) => Math.abs(v.box.getBoundingClientRect().top);
    for (const v of [...views].sort((a, b) => far(a) - far(b))) ask({ type: 'open', id: v.id, kind: v.box.dataset.crop3d as Kind, detail, w: Math.max(1, v.w), h: Math.max(1, v.h) });
    let waited = 0;
    patience = window.setInterval(() => {
      if (views.every((v) => v.ready)) clearInterval(patience);
      else if (quiet && ++waited >= PATIENCE) { if (views.some((v) => v.ready)) clearInterval(patience); else stop(); }
    }, 1000);
  }

  /* ---- pose and pictures ---- */
  /** 0 as the box comes up from the bottom of the screen, 1 when it is a little above the middle. */
  function measure(v: View) {
    const r = v.box.getBoundingClientRect(), H = innerHeight;
    const middle = r.top + r.height / 2 + scrollY, end = Math.max(1, document.documentElement.scrollHeight - H);
    const from = clamp(middle - 0.88 * H, 0, end), to = Math.max(from + 1, clamp(middle - 0.36 * H, 0, end));
    v.goal = clamp((scrollY - from) / (to - from));
  }
  function draw(v: View) {
    if (v.busy || v.w < 2 || v.h < 2) return; // hidden boxes have no size
    // On screen, the first picture has the still's own pose, so the change cannot be seen; it moves on afterwards.
    if (!v.live) v.value = v.seen ? 0 : v.goal;
    v.busy = true; v.dirty = false;
    ask({ type: 'draw', id: v.id, w: v.w, h: v.h, p: v.value, turn: v.turn });
  }
  function show(v: View, bitmap: ImageBitmap) {
    v.busy = false;
    if (!v.live && !quiet) { bitmap.close(); return; } // tried again at the next quiet moment
    if (v.canvas.width !== bitmap.width || v.canvas.height !== bitmap.height) { v.canvas.width = bitmap.width; v.canvas.height = bitmap.height; }
    v.canvas.getContext('bitmaprenderer')!.transferFromImageBitmap(bitmap);
    if (!v.live) {
      v.live = true; v.from = performance.now() + FADE;
      v.box.dataset.live = ''; v.box.tabIndex = 0; v.box.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight');
      controls(v);
      setTimeout(wake, FADE);
    }
    if (v.dirty) wake();
  }
  function tick(now: number) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let more = false;
    for (const v of views) {
      if (!v.live || !v.seen || now < v.from) continue;
      const dp = v.goal - v.value, dr = v.turnGoal - v.turn;
      if (Math.abs(dp) > 0.0006) { v.value += dp * (1 - Math.exp(-dt * 5)); v.dirty = more = true; } else if (dp) { v.value = v.goal; v.dirty = true; }
      if (Math.abs(dr) > 0.0008) { v.turn += dr * (1 - Math.exp(-dt * 7)); v.dirty = more = true; } else if (dr) { v.turn = v.turnGoal; v.dirty = true; }
      if (v.dirty) draw(v);
    }
    if (more) wake();
  }
  function wake() { if (!raf && !off.signal.aborted) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  const seen = new IntersectionObserver((list) => {
    for (const e of list) {
      const v = views.find((q) => q.box === e.target)!;
      v.seen = e.isIntersecting; measure(v);
      if (v.seen) v.dirty = true; else if (v.live) v.value = v.goal;
    }
    wake();
  });
  const sizes = new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio || 1, small() ? 1.5 : 2);
    for (const v of views) {
      const w = Math.round(v.box.clientWidth * dpr), h = Math.round(v.box.clientHeight * dpr);
      if (w !== v.w || h !== v.h) { v.w = w; v.h = h; v.dirty = true; if (v.ready && !v.live && quiet) draw(v); }
      measure(v);
    }
    wake();
  });
  for (const v of views) { seen.observe(v.box); sizes.observe(v.box); }
  const follow = () => { let any = false; for (const v of views) if (v.seen) { measure(v); any = true; } if (any) wake(); };
  addEventListener('scroll', follow, on);
  addEventListener('resize', follow, on);

  function controls(v: View) {
    const { box } = v;
    let id = -1, x0 = 0;
    box.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || id !== -1) return;
      id = e.pointerId; x0 = e.clientX; box.setPointerCapture(id); box.dataset.held = '';
    }, on);
    box.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      v.turnGoal = 0.75 * Math.tanh((2 * (e.clientX - x0)) / box.clientWidth); wake();
    }, on);
    const drop = (e: PointerEvent) => { if (e.pointerId === id) { id = -1; v.turnGoal = 0; delete box.dataset.held; wake(); } };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) box.addEventListener(n, drop, on);
    box.addEventListener('keydown', (e) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      v.turnGoal = clamp(v.turnGoal + (e.key === 'ArrowRight' ? 0.22 : -0.22), -0.66, 0.66); wake();
    }, { signal: off.signal });
    const release = () => { v.turnGoal = 0; wake(); };
    box.addEventListener('keyup', release, on);
    box.addEventListener('blur', release, on);
  }

  timer = window.setTimeout(settle, STILL_FOR);
  return stop;
}
