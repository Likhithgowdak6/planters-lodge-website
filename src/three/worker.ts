/** The 3D crops' own thread. It builds and draws; live.ts on the page asks for pictures and shows them. */
import { buildCherry } from './cherry';
import { buildPod } from './pod';
import { breathe, type Crop, holdWhile, Studio } from './stage';

export type Kind = 'pod' | 'cherry';
export type Ask =
  | { type: 'quiet'; on: boolean } // false while the visitor scrolls: finish the step in hand, start no other
  | { type: 'open'; id: number; kind: Kind; detail: number; w: number; h: number }
  | { type: 'draw'; id: number; w: number; h: number; p: number; turn: number };
export type Answer =
  | { type: 'ready'; id: number }
  | { type: 'frame'; id: number; bitmap: ImageBitmap }
  | { type: 'fail' };

const say = (a: Answer, move: Transferable[] = []) => postMessage(a, { transfer: move });
const crops = new Map<number, Crop>();
let studio: Studio | undefined;
let quiet = true, release = () => {}, waiting: Promise<void> | undefined;

holdWhile(() => (quiet ? undefined : (waiting ??= new Promise((r) => { release = r; }))));

function setQuiet(on: boolean) {
  quiet = on;
  if (on) { release(); waiting = undefined; }
}

async function open(a: Extract<Ask, { type: 'open' }>) {
  await breathe();
  if (!studio) {
    const canvas = new OffscreenCanvas(a.w, a.h);
    canvas.addEventListener('webglcontextlost', () => say({ type: 'fail' }));
    const s = new Studio(canvas);
    await breathe();
    await s.warm();
    studio = s;
  }
  await breathe();
  const crop = await (a.kind === 'pod' ? buildPod : buildCherry)(a.detail);
  await breathe();
  await studio.load(crop);
  studio.draw(crop, a.w, a.h, 0, 0); // the first drawing sends the shapes across; nobody sees it
  crops.set(a.id, crop);
  say({ type: 'ready', id: a.id });
}

let queue = Promise.resolve();
addEventListener('message', ({ data: a }: MessageEvent<Ask>) => {
  if (a.type === 'quiet') setQuiet(a.on);
  else if (a.type === 'open') queue = queue.then(() => open(a)).catch(() => say({ type: 'fail' }));
  else {
    const crop = crops.get(a.id);
    if (!crop || !studio) return;
    const bitmap = (studio.draw(crop, a.w, a.h, a.p, a.turn) as unknown as OffscreenCanvas).transferToImageBitmap();
    say({ type: 'frame', id: a.id, bitmap }, [bitmap]);
  }
});
