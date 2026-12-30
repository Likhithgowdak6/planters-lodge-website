/** A sprig of coffee: woody twig, wavy glossy leaves, a tight cluster of cherries, one of which opens on its two beans. */
import { BackSide, BufferGeometry, Color, Group, Material, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Quaternion, Vector2, Vector3 } from 'three';
import { breathe, bump, cells, clamp, colourTexture, type Crop, grid, merge, mix, noise, normalTexture, random, smooth, toGeometry, tube } from './stage';

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);

/* Side veins: whole numbers of q are veins, half numbers the swollen leaf between them. */
const PAIRS = 9;
const vein = (s: number, w: number) => {
  const a = Math.abs(w);
  return (s - 0.1 * a - 0.07 * a * a) * PAIRS + (w > 0 ? 0.32 : 0);
};
const leafWidth = (s: number) => {
  const t = clamp((s - 0.055) / 0.945);
  const blade = 2.05 * t ** 0.82 * (1 - t) ** 0.98 * (1 - 0.38 * smooth(0.72, 0.95, t)); // draws out to a drip tip
  return 0.026 * (1 - s ** 10) + blade * 0.94;
};

interface LeafShape { length: number; width: number; droop: number; twist: number; fold: number; seed: number }

function leaf(shape: LeafShape, detail: number) {
  const { length: L, width: W, droop, twist, fold, seed } = shape;
  return grid(Math.round(92 * detail), Math.round(26 * detail), (s, v, p, c) => {
    const w = v * 2 - 1, a = Math.abs(w), q = vein(s, w), blade = smooth(0.05, 0.12, s);
    const half = leafWidth(s) * W * (1 + 0.016 * Math.sin(q * TAU + 1) * a);
    const pillow = (0.5 - 0.5 * Math.cos(q * TAU)) ** 0.7;
    // Flat leaf first: groove along the midrib, swelling between veins, rippled margin.
    const lift = half * a;
    let z = lift * fold - 0.018 * bump(w, 0.09) * blade + pillow * 0.022 * smooth(0.02, 0.35, a) * smooth(1, 0.6, a) * blade;
    z += a ** 2.6 * 0.045 * Math.sin(q * TAU * 0.5 + seed + noise(s * 4, w, seed) * 2) * blade * smooth(1, 0.85, s);
    let y = w * half;
    const roll = twist * s + 0.12 * noise(s * 2, seed, 1);
    const cy = Math.cos(roll), sy = Math.sin(roll);
    [y, z] = [y * cy - z * sy, y * sy + z * cy];
    // Then bend it along its length.
    const bend = droop * s * s;
    p.set(L * (s - 0.16 * droop * droop * s ** 3) + z * Math.sin(bend), y + 0.07 * (Math.sin(s * 2.6 + seed) - Math.sin(seed)), z * Math.cos(bend) - L * 0.42 * droop * s * s);
    const tone = 1 + 0.24 * noise(s * 3 + seed, w * 1.5, 2);
    c.setRGB(tone, tone * (1 + 0.04 * noise(s * 6, w * 3, seed)), tone);
  }, false);
}

/* Cherry: v runs from the stalk (y = -1) to the crown (y = +1). */
function skinPoint(u: number, v: number, seed: number, p: Vector3, out = 0) {
  const phi = v * Math.PI, d = Math.PI - phi, a = u * TAU;
  const teeth = 1 + 0.3 * noise(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7, 4);
  const crown = 0.05 * bump(d - 0.225, 0.052) * teeth - 0.045 * smooth(0.21, 0.12, d) + 0.028 * bump(d, 0.05);
  const dimple = -0.08 * bump(phi, 0.26);
  const n = noise(Math.cos(a) * Math.sin(phi) * 1.3 + seed, Math.cos(phi) * 1.3, Math.sin(a) * Math.sin(phi) * 1.3);
  const calm = smooth(0, 0.3, Math.abs(Math.sin(a)));
  const r = 1 + crown + dimple + 0.035 * n * calm - 0.022 * bump(Math.cos(a), 0.4) * Math.sin(phi) * calm + out;
  p.set(Math.cos(a) * Math.sin(phi) * r, -Math.cos(phi) * r * 1.13, Math.sin(a) * Math.sin(phi) * r * 0.97);
  return { d, phi, n };
}

const RED = new Color('#74070f'), DARK = new Color('#35030a'), BRIGHT = new Color('#a8200f');
const GREEN = new Color('#5d7518'), GOLD = new Color('#c08a1f'), BLUSH = new Color('#b0421a');
const CROWN = new Color('#3a2415'), SCAR = new Color('#8a6a45');

function skin(ripe: number, seed: number, nu: number, nv: number) {
  return grid(nu, nv, (u, v, p, c) => {
    const { d, phi, n } = skinPoint(u, v, seed, p);
    const m = noise(p.x * 1.9 + seed, p.y * 1.4, p.z * 1.9), f = noise(p.x * 9, p.y * 5 + seed, p.z * 9);
    if (ripe > 0.5) c.copy(RED).lerp(DARK, clamp(0.34 + 0.6 * n + 0.4 * m)).lerp(BRIGHT, clamp(0.34 * smooth(-0.1, 0.8, m - n) + 0.3 * smooth(1.1, 0.2, phi)));
    else c.copy(GREEN).lerp(GOLD, clamp(0.3 + 0.8 * n + 0.6 * m)).lerp(BLUSH, clamp(0.8 * smooth(-0.15, 0.9, m + p.x * 0.45 + ripe - 0.2)));
    c.multiplyScalar(1 - 0.1 * smooth(0, 0.5, f));
    c.lerp(CROWN, 0.85 * bump(d - 0.21, 0.07)).lerp(SCAR, 0.8 * smooth(0.17, 0.08, d));
    c.lerp(GREEN, 0.5 * bump(phi, 0.2));
  }, true, [2, 2]);
}

export async function buildCherry(detail: number): Promise<Crop> {
  const rnd = random(12);
  const root = new Group(), sprig = new Group();
  root.add(sprig);
  const add = (parent: Group, g: BufferGeometry, m: Material) => { const k = new Mesh(g, m); k.castShadow = k.receiveShadow = true; parent.add(k); return k; };

  /* ---- leaves ---- */
  const deepGreen = new Color('#0c2410'), midGreen = new Color('#193a18'), pale = new Color('#8fa65a');
  const lines = (u: number, v: number) => {
    const w = v * 2 - 1, a = Math.abs(w), q = vein(u, w), d = Math.abs(q - Math.round(q));
    const side = bump(d, 0.055 * (1.15 - 0.6 * a)) * smooth(1, 0.8, a);
    const mid = bump(w, 0.03 + 0.03 * (1 - u));
    const [x, y] = cells(u * 44, v * 18, 88);
    return { mid, side, net: bump(y - x, 0.1), body: 0.5 - 0.5 * Math.cos(q * TAU) };
  };
  const leafColour = await colourTexture(512, 256, (u, v, c) => {
    const { mid, side, net, body } = lines(u, v);
    c.copy(deepGreen).lerp(midGreen, 0.35 + 0.4 * body + 0.5 * noise(u * 9, v * 5, 3)).lerp(pale, clamp(0.5 * mid + 0.13 * side + 0.015 * net));
    c.convertLinearToSRGB();
  }, false);
  await breathe();
  const leafNormal = await normalTexture(512, 256, (u, v) => {
    const { mid, side, net } = lines(u, v);
    return 0.9 * mid - 0.75 * side - 0.12 * net + 0.12 * noise(u * 60, v * 30, 1);
  }, 1.5, false);
  await breathe();
  const leafTop = new MeshPhysicalMaterial({ map: leafColour, vertexColors: true, roughness: 0.36, normalMap: leafNormal, normalScale: new Vector2(0.6, 0.6), clearcoat: 0.75, clearcoatRoughness: 0.24, clearcoatNormalMap: leafNormal, clearcoatNormalScale: new Vector2(0.35, 0.35) });
  const leafUnder = new MeshStandardMaterial({ map: leafColour, color: new Color(3.1, 2.6, 2.4), vertexColors: true, roughness: 0.75, side: BackSide, normalMap: leafNormal, normalScale: new Vector2(0.5, 0.5) });
  const NODE = new Vector3(0.02, 0.42, 0);
  const place = async (shape: LeafShape, at: [number, number, number], turn: number, tip: number, spin: number) => {
    const g = new Group();
    const geo = toGeometry(await leaf(shape, detail));
    add(g, geo, leafTop); const under = add(g, geo, leafUnder); under.castShadow = false;
    g.position.set(...at);
    g.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), turn).multiply(new Quaternion().setFromAxisAngle(UP, tip)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), spin));
    sprig.add(g);
  };
  await place({ length: 1.56, width: 0.47, droop: 0.42, twist: -0.25, fold: 0.2, seed: 1 }, [0.03, 0.43, 0.02], 0.42, -0.3, -0.25);
  await place({ length: 1.65, width: 0.41, droop: 0.4, twist: 0.3, fold: 0.18, seed: 5 }, [-0.02, 0.38, -0.02], 3.72, -0.12, 0.3);
  await place({ length: 1.4, width: 0.4, droop: 0.45, twist: 0.2, fold: 0.2, seed: 9 }, [0.42, 0.24, -0.04], -0.82, 0.02, 0.2);
  await breathe();

  /* ---- twig ---- */
  const bark = new Color('#57462f'), light = new Color('#9a8763'), young = new Color('#6c7038');
  const barkNormal = await normalTexture(192, 192, (u, v) => 0.6 * noise(u * 26, v * 6, 2, 156) + 0.4 * noise(u * 11, v * 11, 5, 11), 1.8);
  const woody = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, normalMap: barkNormal, normalScale: new Vector2(0.9, 0.9) });
  const twigAt = (t: number, p: Vector3) => p.set(mix(-1.36, 0.62, t), 1.06 - 0.83 * t - 0.1 * Math.sin(t * Math.PI) + 0.03 * Math.sin(t * 9), 0.05 * Math.sin(t * 5));
  const nodes = [0.24, 0.7, 0.9];
  const twig = toGeometry(await tube(twigAt,
    (t, a) => {
      let r = mix(0.058, 0.036, t);
      for (const n of nodes) r += 0.026 * bump(t - n, 0.02) + 0.006 * bump(t - n - 0.03, 0.006);
      if (t < 0.004 || t > 0.996) r *= 0.05;
      return r * (1 + 0.14 * noise(Math.cos(a * TAU) * 2, Math.sin(a * TAU) * 2, t * 16));
    },
    (t, a, c) => c.copy(bark).lerp(light, clamp(0.35 + 0.7 * noise(a * 9, t * 26, 2))).lerp(young, 0.6 * smooth(0.55, 1, t)).lerp(light, t < 0.012 ? 0.8 : 0), 18, Math.round(120 * detail), [1, 8]));

  /* ---- cluster ---- */
  type Fruit = { c: Vector3; r: number; ripe: number; axis: Vector3 };
  const fruit: Fruit[] = ([
    [0.2, -0.37, 0.55, 0.36, 1], // this one opens
    [-0.44, -0.1, 0.24, 0.3, 1], [0.46, 0.14, 0.26, 0.285, 1], [-0.04, 0.17, 0.42, 0.275, 0.12],
    [-0.4, -0.62, 0.16, 0.295, 1], [0.64, -0.3, 0, 0.285, 1], [0.02, -0.94, 0.1, 0.28, 0.34],
  ] as const).map(([x, y, z, r, ripe]) => ({ c: new Vector3(x, y, z), r, ripe, axis: new Vector3() }));
  const gap = new Vector3();
  for (let k = 0; k < 60; k++) // nudge apart until they touch without sinking into each other
    for (let i = 0; i < fruit.length; i++)
      for (let j = i + 1; j < fruit.length; j++) {
        gap.subVectors(fruit[j].c, fruit[i].c);
        const over = (fruit[i].r + fruit[j].r) * 0.985 - gap.length();
        if (over <= 0) continue;
        gap.setLength(over / 2);
        if (i > 0) fruit[i].c.sub(gap);
        fruit[j].c.add(i > 0 ? gap : gap.multiplyScalar(2));
      }
  fruit.forEach((f, i) => {
    f.axis.subVectors(f.c, NODE).normalize();
    f.axis.add(new Vector3((rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.3, i === 0 ? 0 : 0.35 + rnd() * 0.5)).normalize();
    if (i === 0) f.axis.set(0.3, -1, 0).normalize();
  });
  const speck = await normalTexture(192, 192, (u, v) => { const [d] = cells(u * 13, v * 13, 13); return 0.09 * smooth(0.16, 0.05, d) + 0.25 * noise(u * 7, v * 7, 1, 7) + 0.03 * noise(u * 40, v * 40, 1, 40); }, 1.1);
  const cherryMat = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, normalMap: speck, normalScale: new Vector2(0.25, 0.25), clearcoat: 0.8, clearcoatRoughness: 0.13, clearcoatNormalMap: speck, clearcoatNormalScale: new Vector2(0.08, 0.08) });
  const m4 = new Matrix4(), quat = new Quaternion(), one = new Vector3();
  const closed: BufferGeometry[] = [];
  for (const [i, f] of fruit.slice(1).entries()) {
    const g = toGeometry(await skin(f.ripe, i * 7.3 + 2, Math.round(44 * detail), Math.round(36 * detail)));
    quat.setFromUnitVectors(UP, f.axis).multiply(new Quaternion().setFromAxisAngle(UP, i * 1.9));
    closed.push(g.applyMatrix4(m4.compose(f.c, quat, one.setScalar(f.r))));
  }
  add(sprig, merge(closed), cherryMat);
  await breathe();

  const stalkGreen = new Color('#5b6429');
  const stalks: BufferGeometry[] = [];
  for (const [i, f] of fruit.entries()) {
    const foot = f.c.clone().addScaledVector(f.axis, -f.r * 1.02), from = NODE.clone().add(new Vector3(0.05 * (i - 3) * 0.4, -0.01, 0.02));
    const elbow = from.clone().lerp(foot, 0.5).addScaledVector(f.axis, -0.05);
    stalks.push(toGeometry(await tube((t, p) => {
      const s = 1 - t;
      p.set(0, 0, 0).addScaledVector(from, s * s).addScaledVector(elbow, 2 * s * t).addScaledVector(foot, t * t);
    }, (t) => 0.027 + 0.016 * smooth(0.8, 1, t), (t, _a, c) => c.copy(stalkGreen).lerp(bark, 0.5 * (1 - t)), 10, 14)));
  }
  add(sprig, merge([twig, ...stalks]), woody);

  /* ---- the one that opens ---- */
  const nu = Math.round(20 * detail) * 4, nv = Math.round(58 * detail);
  const shell = await skin(1, 31, nu, nv);
  const rim = new Color('#8c1410'), pulp = new Color('#d9a05c'), wet = new Color('#ecd3a0');
  const inner = (v: number, side: number, z: number, out: Vector3) => { const h = v * Math.PI; return out.set(side * Math.sin(h) * 0.8, -Math.cos(h) * 0.9, z * Math.sin(h) * 0.74); };
  const steps = [0, 0.06, 0.16, 0.3, 0.5, 0.72, 0.9, 1];
  const o = new Vector3(), n2 = new Vector3();
  const cut = (right: boolean, front: 1 | -1) => grid(steps.length - 1, nv, (u, v, p, c) => {
    const w = steps[Math.round(u * (steps.length - 1))];
    o.fromArray(shell.pos, (Math.round(v * nv) * (nu + 1) + (right ? 0 : nu / 2)) * 3);
    inner(v, right ? 1 : -1, 0, n2);
    p.lerpVectors(o, n2, w);
    p.z = front * (0.022 * Math.sin(Math.PI * clamp(w * 1.1)) - 0.05 * smooth(0.88, 1, w));
    c.copy(rim).lerp(pulp, smooth(0.04, 0.3, w)).lerp(wet, smooth(0.25, 0.9, w + 0.12 * noise(p.x * 9, p.y * 9, 1)));
  });
  const hollow = await grid(nu / 2, Math.round(24 * detail), (u, v, p, c) => {
    const a = u * TAU; inner(v, Math.cos(a), Math.sin(a), p);
    c.copy(wet).lerp(pulp, clamp(0.35 + 0.5 * Math.abs(Math.sin(a)) + 0.5 * noise(p.x * 4, p.y * 9, p.z * 4)));
  }, true, [2, 2]);
  const fleshMat = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, normalMap: speck, normalScale: new Vector2(0.4, 0.4), clearcoat: 0.75, clearcoatRoughness: 0.2 });

  const beanGreen = new Color('#a9b384'), beanPale = new Color('#cfd0a4'), seam = new Color('#5f6238');
  const bean = async (sign: 1 | -1) => toGeometry(await grid(Math.round(42 * detail), Math.round(34 * detail), (u, v, p, c) => {
    // Flat face towards x = 0, rounded back towards sign * x.
    const h = v * Math.PI, a = u * TAU, x = Math.sin(h) * Math.cos(a), y = -Math.cos(h), z = Math.sin(h) * Math.sin(a);
    const flat = smooth(-0.02, -0.25, x);
    const line = z - 0.09 * Math.sin(y * 3.1) * sign; // the seam wanders in a lazy S
    const groove = flat * bump(line, 0.1) * smooth(1, 0.82, Math.abs(y));
    const n = noise(x * 2 + sign * 5, y * 2, z * 2);
    p.set((x > 0 ? x * 0.5 : x * 0.09) + 0.15 * groove + 0.015 * n + 0.02 * flat * z * z, y * 0.84 * (1 + 0.02 * n), z * 0.6 * (1 + 0.03 * n));
    c.copy(beanGreen).lerp(beanPale, clamp(0.45 + 0.9 * n + 0.35 * noise(x * 7, y * 5, z * 7))).lerp(seam, clamp(groove * 1.1));
    p.x *= sign;
  }, true, [2, 2]), 0, Math.round(42 * detail), sign < 0);
  const beanMat = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, normalMap: speck, normalScale: new Vector2(0.35, 0.35), clearcoat: 0.35, clearcoatRoughness: 0.3 });

  const opener = new Group(), hinge = new Group(), lid = new Group(), left = new Group(), right = new Group();
  const f0 = fruit[0], half = nu / 2, last = steps.length - 1;
  add(opener, toGeometry(shell, half, nu), cherryMat);
  add(opener, merge([toGeometry(hollow, hollow.nu / 2, hollow.nu, true), toGeometry(await cut(true, 1)), toGeometry(await cut(false, 1), 0, last, true)]), fleshMat);
  add(lid, toGeometry(shell, 0, half), cherryMat);
  add(lid, merge([toGeometry(hollow, 0, hollow.nu / 2, true), toGeometry(await cut(true, -1), 0, last, true), toGeometry(await cut(false, -1))]), fleshMat);
  add(left, await bean(-1), beanMat); add(right, await bean(1), beanMat);
  hinge.position.x = -1; lid.position.x = 1;
  hinge.add(lid); opener.add(hinge, left, right);
  opener.position.copy(f0.c); opener.scale.setScalar(f0.r);
  opener.quaternion.setFromUnitVectors(UP, f0.axis);
  sprig.add(opener);

  return {
    root, table: -0.75, half: 1.5,
    pose(p, turn) {
      const e = smooth(0.05, 0.95, p), open = smooth(0.2, 0.97, p), apart = smooth(0.45, 1, p);
      sprig.rotation.set(mix(0.1, 0.02, e), mix(-0.42, 0.12, e), mix(0.05, -0.02, e));
      root.rotation.y = turn;
      root.position.set(mix(0.03, -0.06, e), mix(0.05, 0.02, e), 0); root.scale.setScalar(0.97);
      hinge.rotation.y = -open * 2.0;
      left.rotation.y = -0.72 * apart; right.rotation.y = 0.72 * apart;
      left.position.set(-0.03 - 0.27 * apart, 0, 0.2 * apart); right.position.set(0.03 + 0.27 * apart, 0, 0.2 * apart);
    },
  };
}
