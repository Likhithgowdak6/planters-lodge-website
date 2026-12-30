// Turns the chosen Drive originals into web sizes. Run: node scripts/photos.mjs
import sharp from 'sharp';
import { readdir, mkdir, writeFile, access } from 'node:fs/promises';
const SRC = '_source/photos', OUT = 'public/photos', W = [640, 1100, 1800, 2800];
await mkdir(OUT, { recursive: true });
const files = (await readdir(SRC)).filter((f) => f.endsWith('.jpg'));
const man = {};
const one = async (f) => {
  const n = f.slice(0, -4).toLowerCase();
  const { width, height } = await sharp(`${SRC}/${f}`).metadata();
  const c = (await sharp(`${SRC}/${f}`).resize(1, 1).raw().toBuffer()).subarray(0, 3);
  man[n] = { w: width, h: height, bg: '#' + Buffer.from(c).toString('hex') };
  const widths = height > width ? W.slice(0, 3) : W;
  for (const w of widths) {
    const o = `${OUT}/${n}-${w}.webp`;
    if (await access(o).then(() => 1, () => 0)) continue;
    // The drone photos are all leaves: they stay sharp at a lower setting and load much faster.
    const air = /^img_40/.test(n) && w >= 1800;
    await sharp(`${SRC}/${f}`).resize(w).webp({ quality: (w > 2000 ? 74 : 79) - (air ? 16 : 0), effort: air ? 6 : 4 }).toFile(o);
  }
};
const q = [...files];
await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await one(q.shift()); }));
await writeFile('src/data/photos.json', JSON.stringify(Object.fromEntries(Object.entries(man).sort()), null, 1));
console.log(Object.keys(man).length, 'photos');
