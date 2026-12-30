/** A ripe cocoa pod: ten ridges in five pairs, warty waxy skin, and a front half that lifts off the beans. */
import { CatmullRomCurve3, Color, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector2, Vector3 } from 'three';
import { breathe, bump, cells, clamp, type Crop, grid, merge, mix, noise, normalTexture, random, smooth, toGeometry, tube } from './stage';

const TAU = Math.PI * 2;

/* Outline of the pod, stem to tip, as (radius, height). */
const line = (pts: [number, number][]) => new CatmullRomCurve3(pts.map(([x, y]) => new Vector3(x, y, 0)), false, 'centripetal');
const OUTER = line([
  [0, 1.19], [0.1, 1.21], [0.19, 1.255], [0.29, 1.235], [0.385, 1.13], [0.455, 0.95], [0.53, 0.68], [0.585, 0.38], [0.6, 0.06],
  [0.572, -0.26], [0.5, -0.58], [0.39, -0.88], [0.265, -1.12], [0.16, -1.29], [0.088, -1.41], [0.045, -1.5], [0, -1.535],
]);
const INNER = line([
  [0, 1.0], [0.13, 0.985], [0.25, 0.92], [0.345, 0.76], [0.42, 0.5], [0.455, 0.2], [0.45, -0.1], [0.405, -0.42], [0.31, -0.74], [0.19, -0.97], [0.08, -1.08], [0, -1.1],
]);
/* The whole pod leans a little to one side, like a real one that hung against a trunk. */
const lean = (y: number) => -0.055 * y * y + 0.05 * Math.max(0, -y - 0.7) ** 2;

export async function buildPod(detail: number): Promise<Crop> {
  const q = new Vector3();
  const nu = Math.round(48 * detail) * 4, nv = Math.round(130 * detail);

  /* ---- skin ---- */
  const wine = new Color('#2c060d'), crimson = new Color('#74121b'), rust = new Color('#a03018'), amber = new Color('#d58a24'), fleck = new Color('#2a0a0b');
  const station = new Vector3();
  let known = -1;
  const skin = await grid(nu, nv, (u, v, p, c) => {
    if (v !== known) { OUTER.getPointAt(v, station); known = v; } // even steps along the length
    const r0 = station.x, y = station.y, a = -u * TAU;
    const cx = Math.cos(a), cz = Math.sin(a);
    // Ridges wander a little along the pod.
    const calm = Math.abs(Math.sin(a)); // keeps the cut edge true
    const wander = 0.055 * noise(cx * 1.1 + 4, y * 1.3, cz * 1.1) * calm;
    const f = (((u + wander) * 5) % 1 + 1) % 1;
    const deep = Math.max(bump(f, 0.15), bump(1 - f, 0.15));
    const shallow = bump(f - 0.5, 0.105);
    const body = smooth(0.05, 0.24, v) * (1 - 0.35 * smooth(0.82, 1, v));
    const uneven = 1 + 0.35 * noise(cx * 1.6, y * 1.2 + 9, cz * 1.6);
    const furrow = (deep * 0.15 + shallow * 0.075) * uneven;
    const n1 = noise(cx * r0 * 7.5 + 11, y * 5.2, cz * r0 * 7.5);
    const n2 = noise(cx * r0 * 15 + 3, y * 11, cz * r0 * 15 + 5);
    const n3 = noise(cx * r0 * 2.6 + 1, y * 2 + 7, cz * r0 * 2.6);
    const n4 = noise(cx * r0 * 27, y * 22, cz * r0 * 27 + 3);
    const flank = 0.45 + 0.55 * (1 - deep);
    const warts = (Math.max(0, n1) ** 1.3 * 0.05 + Math.max(0, n2) * 0.026 + n4 * 0.0045 - 0.006) * body * flank;
    const r = r0 * (1 + 0.045 * body - furrow * (0.25 + 0.75 * body)) + warts * smooth(0, 0.25, r0) + n3 * 0.014 * body;
    p.set(cx * r + lean(y), y + 0.012 * n3 * body, cz * r);

    const top = clamp(1 - deep * 1.05 - shallow * 0.72);
    const crest = Math.max(bump(f - 0.27, 0.07), bump(f - 0.73, 0.07)); // the line along each ridge top
    const tone = top + n3 * 0.2 + n1 * 0.16 + n2 * 0.12;
    c.copy(wine).lerp(crimson, smooth(0.05, 0.62, tone));
    c.lerp(rust, 0.6 * smooth(0.72, 1.12, tone) + 0.25 * crest);
    const tip = smooth(0.62, 0.98, v), neck = 1 - smooth(0.1, 0.24, v);
    c.lerp(amber, clamp(crest * smooth(0.7, 1.5, tone + n3 * 0.5 + n2 * 0.5 + tip * 0.8 + neck * 0.2) * 0.85 + tip * 0.42 * smooth(0.1, 0.8, top)));
    c.lerp(wine, 0.4 * deep * (1 - tip * 0.6));
    c.lerp(fleck, clamp(0.55 * smooth(0.1, 0.5, n4) * (0.4 + 0.6 * smooth(-0.2, 0.4, n1))));
  }, true, [6, 5]);
  await breathe();

  const pores = await normalTexture(320, 320, (u, v) => {
    const [d] = cells(u * 14, v * 14, 14);
    const [e] = cells(u * 37, v * 37, 37);
    return 0.62 * smooth(0.62, 0.1, d) * (0.5 + 0.5 * noise(u * 5, v * 5, 2, 5)) + 0.13 * smooth(0.5, 0.1, e) + 0.3 * noise(u * 10, v * 10, 4, 10) + 0.12 * noise(u * 48, v * 48, 1, 48);
  }, 2.4);
  await breathe();
  const skinMat = new MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.46, normalMap: pores, normalScale: new Vector2(0.55, 0.55),
    clearcoat: 0.38, clearcoatRoughness: 0.4, clearcoatNormalMap: pores, clearcoatNormalScale: new Vector2(0.25, 0.25), specularIntensity: 0.8,
  });

  /* ---- rind: the cut face and the hollow ---- */
  const cutLine = new Color('#6d1518'), under = new Color('#c98d4a'), flesh = new Color('#efd9a4'), white = new Color('#f6ead0'), shade = new Color('#b98a55');
  const steps = [0, 0.03, 0.07, 0.13, 0.24, 0.4, 0.55, 0.7, 0.84, 0.93, 0.98, 1];
  const o = new Vector3(), inn = new Vector3();
  const ncut = Math.round(96 * detail);
  const row = nu + 1;
  const outlineAt = (i: number, t: number, out: Vector3) => { // the skin's real edge, so the cut always meets it
    const f = t * nv, j = Math.min(nv - 1, Math.floor(f));
    out.fromArray(skin.pos, (j * row + i) * 3).lerp(inn.fromArray(skin.pos, ((j + 1) * row + i) * 3), f - j);
  };
  const cut = (side: 0 | 1) => (front: 1 | -1) => grid(steps.length - 1, ncut, (u, v, p, c) => {
    const w = steps[Math.round(u * (steps.length - 1))];
    outlineAt(side ? nu / 2 : 0, v, o);
    INNER.getPoint(v, inn);
    const s = side ? -1 : 1;
    p.set(mix(o.x, inn.x * s + lean(inn.y), w), mix(o.y, inn.y, w), 0);
    const n = noise(p.x * 9, p.y * 9, 3), fine = noise(p.x * 34, p.y * 34, 8);
    p.z = front * ((0.007 * smooth(0, 0.05, w) + 0.012 * n * smooth(0.06, 0.2, w)) * (1 - smooth(0.88, 0.98, w)) - 0.045 * smooth(0.9, 1, w));
    c.copy(cutLine).lerp(under, smooth(0.02, 0.075, w)).lerp(flesh, smooth(0.05, 0.22, w + n * 0.03)).lerp(white, 0.75 * smooth(0.45, 0.95, w));
    c.lerp(shade, clamp(0.22 * Math.max(0, fine) * 1.6 + 0.35 * bump(w - 0.36, 0.05) * smooth(0.05, 0.4, fine)));
  });
  const hollow = await grid(nu / 2, Math.round(46 * detail), (u, v, p, c) => {
    INNER.getPoint(v, q);
    const a = -u * TAU, cx = Math.cos(a), cz = Math.sin(a), y = q.y;
    const calm = smooth(0, 0.25, Math.abs(Math.sin(a)));
    const n = noise(cx * 2.2, y * 5, cz * 2.2), fib = noise(u * 46, y * 2.4, 5);
    const dent = 0.5 + 0.5 * Math.cos(y * TAU / 0.205 + Math.cos(a * 2.5) * 2);
    const r = q.x * (1 + (0.075 * dent * calm + 0.03 * n * calm) * smooth(0, 0.15, v) * (1 - smooth(0.85, 1, v)));
    p.set(cx * r + lean(y), y, cz * r);
    c.copy(white).lerp(flesh, 0.45 + 0.4 * n).lerp(shade, clamp(0.24 * calm * (1 - dent) ** 1.5 + 0.2 * calm + 0.25 * fib));
  }, true, [6, 6]);
  await breathe();
  const fibre = await normalTexture(192, 192, (u, v) => 0.5 * noise(u * 30, v * 7, 1, 210) + 0.5 * noise(u * 12, v * 12, 3, 12), 1.5);
  const rindMat = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, normalMap: fibre, normalScale: new Vector2(0.4, 0.4), clearcoat: 0.18, clearcoatRoughness: 0.45 });

  /* ---- beans in their pulp ---- */
  type Bean = { at: Vector3; x: Vector3; y: Vector3; z: Vector3; s: Vector3; seed: number };
  const beans: Bean[] = [];
  const rnd = random(41);
  const rows = [90, 90 + 68, 90 - 68, 90 + 140, 90 - 140];
  rows.forEach((deg, k) => {
    const pitch = 0.212, half = k % 2 ? 0.5 : 0;
    for (let i = 0; i < 11; i++) {
      const y = 0.86 - (i + half) * pitch - rnd() * 0.012;
      if (y < -1.02) continue;
      // Cavity radius at this height
      let R = 0; for (let s = 0; s <= 40; s++) { INNER.getPoint(s / 40, q); if (Math.abs(q.y - y) < 0.045) R = Math.max(R, q.x); }
      if (R < 0.1) continue;
      const a = (deg + (rnd() - 0.5) * 7) * Math.PI / 180;
      const out = new Vector3(Math.cos(a), 0, Math.sin(a));
      const size = clamp(R / 0.44, 0.45, 1.02) * (0.95 + rnd() * 0.1);
      const ax = new Vector3(Math.sin(a), 0, -Math.cos(a)); // across
      const tilt = (k % 2 ? 1 : -1) * (k > 2 ? -1 : 1) * 0.36 + (rnd() - 0.5) * 0.34;
      const up = new Vector3(0, 1, 0).applyAxisAngle(out, tilt), across = ax.applyAxisAngle(out, tilt);
      beans.push({ at: out.clone().multiplyScalar(R - 0.135 * size).add(new Vector3(lean(y), y, 0)), x: across, y: up, z: out, s: new Vector3(0.232 * size, 0.124 * (0.94 + 0.06 * size), 0.17 * size), seed: rnd() * 90 });
    }
  });
  const milk = new Color('#f2e0b9'), cream = new Color('#ddbb7e'), crease = new Color('#8a5228');
  const rel = new Vector3(), dir = new Vector3();
  const lumps: ReturnType<typeof toGeometry>[] = [];
  for (const b of beans.filter((k) => k.z.z > -0.35)) {
    const near = beans.filter((o2) => o2 !== b && o2.at.distanceTo(b.at) < 0.55);
    lumps.push(toGeometry(await grid(Math.round(22 * detail), Math.round(16 * detail), (u, v, p, c) => {
      const a = u * TAU, h = v * Math.PI, sh = Math.sin(h);
      dir.set(Math.cos(h), sh * Math.cos(a), sh * Math.sin(a));
      // Plump almond: blunter than an ellipsoid at the ends, one end fuller.
      const n = noise(dir.x * 1.5 + b.seed, dir.y * 1.5, dir.z * 1.5), m = noise(dir.x * 4 + b.seed, dir.y * 6, dir.z * 6);
      const k = 1 + 0.13 * n + 0.04 * m;
      const lx = Math.sign(dir.x) * Math.abs(dir.x) ** 0.86 * b.s.x * k, belly = 1 + 0.09 * dir.x;
      p.copy(b.at).addScaledVector(b.x, lx).addScaledVector(b.y, dir.y * b.s.y * k * belly).addScaledVector(b.z, dir.z * b.s.z * k * belly);
      // How close is the next bean? Pulp gathers and darkens there.
      let press = 0;
      for (const o2 of near) {
        rel.subVectors(p, o2.at);
        const d = Math.hypot(rel.dot(o2.x) / o2.s.x, rel.dot(o2.y) / o2.s.y, rel.dot(o2.z) / o2.s.z);
        press = Math.max(press, smooth(1.42, 0.96, d));
      }
      const deep = smooth(0.35, -0.45, dir.z);
      c.copy(milk).lerp(cream, clamp(0.3 + 0.75 * n + 0.5 * m));
      c.lerp(crease, clamp(0.85 * press ** 1.3 + 0.55 * deep));
    }, true, [2, 1.4])));
  }
  await breathe();
  const pulp = await normalTexture(192, 192, (u, v) => 0.7 * noise(u * 6, v * 6, 3, 6) + 0.3 * noise(u * 17, v * 13, 6, 221), 1.5);
  const beanMat = new MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.42, normalMap: pulp, normalScale: new Vector2(0.3, 0.3),
    clearcoat: 0.7, clearcoatRoughness: 0.22, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new Color('#ffe9c8'),
  });
  // The pale cord the beans hang from; seen only in the gaps.
  const cord = toGeometry(await tube((t, p) => p.set(lean(mix(0.95, -1, t)), mix(0.95, -1, t), -0.02), (t) => 0.23 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.6, (_t, _a, c) => c.copy(crease).lerp(cream, 0.25), 14, 24));

  /* ---- stem ---- */
  const bark = new Color('#4a3826'), barkLight = new Color('#8d7552');
  const stem = toGeometry(await tube(
    (t, p) => p.set(lean(1.2) + 0.13 * t * t - 0.01, 1.14 + t * 0.44, 0.05 * t),
    (t, a) => (0.062 + 0.045 * bump(t - 0.13, 0.13) + 0.03 * smooth(0.78, 1, t)) * (t > 0.985 ? 0.02 : 1) * (1 + 0.16 * noise(Math.cos(a * TAU) * 2.4, Math.sin(a * TAU) * 2.4, t * 5)),
    (t, a, c) => c.copy(bark).lerp(barkLight, clamp(0.4 + 0.8 * noise(a * 12, t * 5, 2) + (t > 0.97 ? 0.5 : 0))), 24, 48, [1, 2]));
  const stemMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, normalMap: fibre, normalScale: new Vector2(1.1, 1.1) });

  /* ---- assembly. Columns 0..nu/2 are z <= 0 (the back half), the rest is the lid. ---- */
  const mesh = (g: ReturnType<typeof toGeometry>, m: MeshPhysicalMaterial | MeshStandardMaterial) => { const k = new Mesh(g, m); k.castShadow = k.receiveShadow = true; return k; };
  const base = new Group(), lid = new Group(), hinge = new Group(), pod = new Group(), root = new Group();
  const half = nu / 2;
  base.add(mesh(toGeometry(skin, 0, half), skinMat), mesh(toGeometry(hollow, 0, hollow.nu / 2, true), rindMat));
  base.add(mesh(merge([toGeometry(await cut(0)(1), 0, steps.length - 1, true), toGeometry(await cut(1)(1), 0, steps.length - 1, false)]), rindMat));
  base.add(mesh(merge([...lumps, cord]), beanMat), mesh(stem, stemMat));
  lid.add(mesh(toGeometry(skin, half, nu), skinMat), mesh(toGeometry(hollow, hollow.nu / 2, hollow.nu, true), rindMat));
  lid.add(mesh(merge([toGeometry(await cut(0)(-1), 0, steps.length - 1, false), toGeometry(await cut(1)(-1), 0, steps.length - 1, true)]), rindMat));
  const HX = 0.6;
  hinge.position.x = HX; lid.position.x = -HX;
  hinge.add(lid);
  pod.add(base, hinge);
  root.add(pod);

  return {
    root, table: -0.66, half: 1.62,
    pose(p, turn) {
      const e = smooth(0.05, 0.95, p), open = smooth(0.14, 0.97, p);
      pod.rotation.set(0, mix(-1.15, 0.16, e), 0);
      hinge.rotation.y = open * 2.05;
      hinge.position.set(HX + 0.02 * open, 0, 0.03 * open);
      root.rotation.set(mix(-0.02, -0.1, e), turn, 0, 'XYZ');
      root.rotation.z = mix(-0.86, -0.7, e);
      root.scale.setScalar(mix(1.06, 0.84, open));
      root.position.set(mix(0.02, -0.4, open), mix(0, 0.34, open), 0);
    },
  };
}
