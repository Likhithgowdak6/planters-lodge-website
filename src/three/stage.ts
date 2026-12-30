/**
 * Shared studio for the small 3D crops: one renderer and one lighting set-up for all of them.
 * On the site it runs inside a worker (worker.ts), so the page itself never waits for it;
 * live.ts is the page's side. scripts/render_stills.py runs it directly to make the stills.
 */
import {
  ACESFilmicToneMapping,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  NoBlending,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

/* ------------------------------------------------------------------ maths */

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const bump = (x: number, w: number) => Math.exp(-(x * x) / (w * w));

export function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const perm = new Uint8Array(512);
{
  const r = random(7);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h: number, x: number, y: number, z: number) => {
  const k = h & 15;
  const u = k < 8 ? x : y;
  const v = k < 4 ? y : k === 12 || k === 14 ? x : z;
  return ((k & 1) === 0 ? u : -u) + ((k & 2) === 0 ? v : -v);
};

/** Gradient noise, about -1 to 1. With `wrap`, x and y repeat every `wrap` cells. */
export function noise(x: number, y: number, z = 0, wrap = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const X = ((xi % wrap) + wrap) % wrap, Y = ((yi % wrap) + wrap) % wrap, Z = zi & 255;
  const X1 = (X + 1) % wrap, Y1 = (Y + 1) % wrap;
  const u = fade(xf), v = fade(yf), w = fade(zf);
  const h = (a: number, b: number, c: number) => perm[perm[perm[a & 255] + (b & 255)] + (c & 255)];
  return mix(
    mix(
      mix(grad(h(X, Y, Z), xf, yf, zf), grad(h(X1, Y, Z), xf - 1, yf, zf), u),
      mix(grad(h(X, Y1, Z), xf, yf - 1, zf), grad(h(X1, Y1, Z), xf - 1, yf - 1, zf), u), v),
    mix(
      mix(grad(h(X, Y, Z + 1), xf, yf, zf - 1), grad(h(X1, Y, Z + 1), xf - 1, yf, zf - 1), u),
      mix(grad(h(X, Y1, Z + 1), xf, yf - 1, zf - 1), grad(h(X1, Y1, Z + 1), xf - 1, yf - 1, zf - 1), u), v),
    w,
  );
}

/** Distances to the nearest and second nearest scattered point, repeating every `wrap` cells. */
export function cells(x: number, y: number, wrap: number): [number, number] {
  const xi = Math.floor(x), yi = Math.floor(y);
  let a = 81, b = 81; // squared until the end
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = (((xi + i) % wrap) + wrap) % wrap, cy = (((yi + j) % wrap) + wrap) % wrap;
      const h1 = perm[perm[cx] + cy], h2 = perm[h1 + 31];
      const dx = xi + i + 0.1 + (h1 / 255) * 0.8 - x, dy = yi + j + 0.1 + (h2 / 255) * 0.8 - y, d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
  return [Math.sqrt(a), Math.sqrt(b)];
}

/* Building a crop takes a few hundred milliseconds of sums. It is done in slices of about
   12 ms, and between slices the work can be held back while the visitor is scrolling. */
let slice = 0;
let hold: () => Promise<void> | undefined = () => undefined;
export const holdWhile = (f: typeof hold) => { hold = f; };
const tired = () => performance.now() - slice > 12;
export const breathe = async () => {
  await new Promise((r) => setTimeout(r, 0));
  await hold();
  slice = performance.now();
};

/* --------------------------------------------------------------- surfaces */

export type Sample = (u: number, v: number, pos: Vector3, col: Color) => void;

export interface Grid {
  nu: number; nv: number;
  pos: Float32Array; nrm: Float32Array; col: Float32Array; uv: Float32Array;
}

/** Samples a surface on a (nu+1) x (nv+1) grid. `closed` joins u = 0 and u = 1 without a seam in the shading. */
export async function grid(nu: number, nv: number, sample: Sample, closed = false, uvScale: [number, number] = [1, 1]): Promise<Grid> {
  nu = Math.max(3, Math.round(nu)); nv = Math.max(2, Math.round(nv));
  const n = (nu + 1) * (nv + 1);
  const g: Grid = { nu, nv, pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), col: new Float32Array(n * 3), uv: new Float32Array(n * 2) };
  const p = new Vector3(), c = new Color(1, 1, 1);
  for (let j = 0, k = 0; j <= nv; j++) {
    if (tired()) await breathe();
    for (let i = 0; i <= nu; i++, k++) {
      c.setRGB(1, 1, 1);
      sample(i / nu, j / nv, p, c);
      p.toArray(g.pos, k * 3);
      g.col[k * 3] = c.r; g.col[k * 3 + 1] = c.g; g.col[k * 3 + 2] = c.b;
      g.uv[k * 2] = (i / nu) * uvScale[0]; g.uv[k * 2 + 1] = (j / nv) * uvScale[1];
    }
  }
  const at = (i: number, j: number, out: Vector3) => out.fromArray(g.pos, (j * (nu + 1) + i) * 3);
  const a = new Vector3(), b = new Vector3(), d = new Vector3(), e = new Vector3();
  for (let j = 0, k = 0; j <= nv; j++) {
    if (tired()) await breathe();
    for (let i = 0; i <= nu; i++, k++) {
      const i0 = closed ? (i - 1 + nu) % nu : Math.max(0, i - 1);
      const i1 = closed ? (i + 1) % nu : Math.min(nu, i + 1);
      at(i1, j, a).sub(at(i0, j, d));
      at(i, Math.min(nv, j + 1), b).sub(at(i, Math.max(0, j - 1), e));
      if (a.lengthSq() < 1e-10) { // pole: borrow the direction from the next ring
        const jj = j === 0 ? 1 : j - 1;
        at(i1, jj, a).sub(at(i0, jj, d));
      }
      b.cross(a).normalize().toArray(g.nrm, k * 3);
    }
  }
  return g;
}

/** Turns columns i0..i1 of a grid into geometry. `flip` turns the faces inside out. */
export function toGeometry(g: Grid, i0 = 0, i1 = g.nu, flip = false) {
  // A column between two grid points would read past the arrays and fill the shape with NaN.
  if (!Number.isInteger(i0) || !Number.isInteger(i1) || i0 < 0 || i1 > g.nu || i1 <= i0) throw new RangeError(`columns ${i0} to ${i1} of ${g.nu}`);
  const w = i1 - i0 + 1, n = w * (g.nv + 1);
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const s = flip ? -1 : 1;
  for (let j = 0, k = 0; j <= g.nv; j++)
    for (let i = i0; i <= i1; i++, k++) {
      const q = j * (g.nu + 1) + i;
      for (let c = 0; c < 3; c++) {
        pos[k * 3 + c] = g.pos[q * 3 + c];
        nrm[k * 3 + c] = g.nrm[q * 3 + c] * s;
        col[k * 3 + c] = g.col[q * 3 + c];
      }
      uv[k * 2] = g.uv[q * 2]; uv[k * 2 + 1] = g.uv[q * 2 + 1];
    }
  const index: number[] = [];
  for (let j = 0; j < g.nv; j++)
    for (let i = 0; i < w - 1; i++) {
      const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
      if (flip) index.push(a, b, c, b, d, c); else index.push(a, c, b, b, c, d);
    }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('normal', new BufferAttribute(nrm, 3));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

/** Joins geometries that share the same attributes, applying each one's transform beforehand. */
export function merge(list: BufferGeometry[]) {
  const out = new BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'uv']) {
    const size = name === 'uv' ? 2 : 3;
    const all = new Float32Array(list.reduce((s, g) => s + g.attributes[name].array.length, 0));
    let o = 0;
    for (const g of list) { all.set(g.attributes[name].array as Float32Array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new Float32BufferAttribute(all, size));
  }
  const index: number[] = [];
  let base = 0;
  for (const g of list) {
    const ix = g.index!.array;
    for (let i = 0; i < ix.length; i++) index.push(ix[i] + base);
    base += g.attributes.position.count;
    g.dispose();
  }
  out.setIndex(index);
  return out;
}

/** Round tube along a list of points with a radius for each position; used for stems and twigs. */
export function tube(curve: (t: number, out: Vector3) => void, radius: (t: number, a: number) => number, colour: (t: number, a: number, c: Color) => void, nu = 16, nv = 40, uvScale: [number, number] = [1, 3]) {
  const c = new Vector3(), c2 = new Vector3(), tan = new Vector3(), n = new Vector3(), b = new Vector3(), ref = new Vector3(0.31, 0.2, 0.93).normalize();
  return grid(nu, nv, (u, v, p, col) => {
    curve(v, c); curve(Math.min(1, v + 0.004), c2); curve(Math.max(0, v - 0.004), tan);
    tan.subVectors(c2, tan).normalize();
    n.crossVectors(ref, tan).normalize(); b.crossVectors(tan, n);
    const a = -u * Math.PI * 2, r = radius(v, u);
    p.copy(c).addScaledVector(n, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r);
    colour(v, u, col);
  }, true, uvScale);
}

/* --------------------------------------------------------------- textures */

function finish(data: Uint8Array, w: number, h: number, repeat: boolean, srgb: boolean) {
  const t = new DataTexture(data, w, h, RGBAFormat);
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** Normal map from a height function on 0..1 x 0..1. `strength` is the slope multiplier. */
export async function normalTexture(w: number, h: number, height: (u: number, v: number) => number, strength: number, repeat = true) {
  const H = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    if (tired()) await breathe();
    for (let x = 0; x < w; x++) H[y * w + x] = height(x / w, y / h);
  }
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const l = H[y * w + ((x - 1 + w) % w)], r = H[y * w + ((x + 1) % w)];
      const d = H[((y - 1 + h) % h) * w + x], t = H[((y + 1) % h) * w + x];
      const nx = (l - r) * strength, ny = (d - t) * strength, q = 1 / Math.sqrt(nx * nx + ny * ny + 1), k = (y * w + x) * 4;
      data[k] = (nx * q * 0.5 + 0.5) * 255; data[k + 1] = (ny * q * 0.5 + 0.5) * 255; data[k + 2] = (q * 0.5 + 0.5) * 255; data[k + 3] = 255;
    }
  return finish(data, w, h, repeat, false);
}

export async function colourTexture(w: number, h: number, paint: (u: number, v: number, c: Color) => void, repeat = true) {
  const data = new Uint8Array(w * h * 4), c = new Color();
  for (let y = 0; y < h; y++) {
    if (tired()) await breathe();
    for (let x = 0; x < w; x++) {
      paint(x / w, y / h, c);
      const k = (y * w + x) * 4;
      data[k] = clamp(c.r) * 255; data[k + 1] = clamp(c.g) * 255; data[k + 2] = clamp(c.b) * 255; data[k + 3] = 255;
    }
  }
  return finish(data, w, h, repeat, true);
}



/* ------------------------------------------------------------------ crops */

export interface Crop {
  root: Group;
  /** Height of the imaginary table (world z) that the object rests on. */
  table: number;
  /** Half the height of the picture, in world units. */
  half: number;
  /** p: 0 closed to 1 open. turn: extra turn from the visitor, in radians. */
  pose(p: number, turn: number): void;
}
export type Kind = 'pod' | 'cherry';

function disposeTree(root: Group) {
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mat of ([] as Material[]).concat(m.material)) {
      for (const v of Object.values(mat)) if (v instanceof Texture) v.dispose();
      mat.dispose();
    }
  });
}

const SHADOW = 256;

export class Studio {
  renderer: WebGLRenderer;
  scene = new Scene();
  camera = new PerspectiveCamera(17, 1, 1, 30);
  key = new DirectionalLight(0xfff1e0, 2.6);
  env?: WebGLRenderTarget;
  private room = new Scene();
  floor: Mesh<PlaneGeometry, ShaderMaterial>;
  a: WebGLRenderTarget; b: WebGLRenderTarget;
  cast: ShaderMaterial; blur: ShaderMaterial;
  quad: Mesh; quadScene = new Scene(); quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(canvas?: OffscreenCanvas) {
    const r = (this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'default', failIfMajorPerformanceCaveat: true }));
    r.setPixelRatio(1);
    r.setClearColor(0x000000, 0);
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.debug.checkShaderErrors = import.meta.env.DEV; // the check blocks the page while shaders compile

    // Softboxes. Big key upper left, tall strip on the right for the edge, low fill, dark floor.
    const room = this.room;
    const wall = new Mesh(new SphereGeometry(20, 24, 16), new MeshBasicMaterial({ side: BackSide, color: new Color(0.3, 0.31, 0.31) }));
    room.add(wall);
    const box = (x: number, y: number, z: number, w: number, h: number, power: number, tint: [number, number, number] = [1, 1, 1]) => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ side: DoubleSide, color: new Color(tint[0] * power, tint[1] * power, tint[2] * power) }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    box(-8, 8, 7, 7, 5, 9, [1, 0.96, 0.9]);
    box(10, 1, 4, 1.6, 10, 5, [0.92, 0.97, 1]);
    box(0, 3, 14, 7, 3, 1.4);
    box(-3, -11, 5, 10, 3, 0.7, [1, 0.95, 0.88]);
    box(1, 0, -12, 18, 18, 0.12);
    this.scene.environmentIntensity = 0.85;

    const k = this.key;
    k.position.set(-3.6, 4.6, 6.2);
    k.castShadow = true;
    k.shadow.mapSize.set(1536, 1536);
    k.shadow.camera.left = k.shadow.camera.bottom = -2.4;
    k.shadow.camera.right = k.shadow.camera.top = 2.4;
    k.shadow.camera.near = 2; k.shadow.camera.far = 15;
    k.shadow.bias = -0.0004; k.shadow.normalBias = 0.014; k.shadow.radius = 5;
    this.scene.add(k, k.target);

    // Soft shadow on the table, made from the object's own outline.
    const rt = { type: HalfFloatType, depthBuffer: true } as const;
    this.a = new WebGLRenderTarget(SHADOW, SHADOW, rt);
    this.b = new WebGLRenderTarget(SHADOW, SHADOW, { ...rt, depthBuffer: false });
    this.cast = new ShaderMaterial({
      side: DoubleSide, blending: NoBlending,
      uniforms: { table: { value: 0 }, span: { value: 1 } },
      vertexShader: `uniform float table; uniform float span; varying float h;
        void main(){ vec4 w = modelMatrix * vec4(position,1.0); h = max(0.0, w.z - table);
        gl_Position = vec4((w.xy + vec2(0.34,-0.44)*h)/span, h*0.2, 1.0); }`,
      fragmentShader: `varying float h; void main(){ gl_FragColor = vec4(0.0,0.0,0.0, exp(-h*1.35)); }`,
    });
    this.blur = new ShaderMaterial({
      blending: NoBlending, depthTest: false, depthWrite: false,
      uniforms: { map: { value: null }, dir: { value: new Vector2() } },
      vertexShader: `varying vec2 p; void main(){ p = uv; gl_Position = vec4(position.xy,0.0,1.0); }`,
      fragmentShader: `uniform sampler2D map; uniform vec2 dir; varying vec2 p;
        void main(){ float s = 0.0, t = 0.0; for(int i=-8;i<=8;i++){ float f=float(i)/8.0, w=exp(-f*f*3.0); s+=w*texture2D(map,p+dir*f).a; t+=w; } gl_FragColor=vec4(0.0,0.0,0.0,s/t); }`,
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.blur);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.floor = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: null } },
      vertexShader: `varying vec2 p; void main(){ p = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 p;
        void main(){ vec2 e = 1.0 - smoothstep(vec2(0.27), vec2(0.385), abs(p-0.5)); float a = texture2D(map,p).a * e.x*e.y; gl_FragColor = vec4(0.006,0.012,0.009, a*0.62); }`,
    }));
    this.floor.renderOrder = -1;
  }

  /** Compiles the helper shaders, then bakes the softboxes. Call once before drawing. */
  async warm() {
    const r = this.renderer, room = this.room, helpers = new Scene();
    helpers.add(new Mesh(this.quad.geometry, this.cast), new Mesh(this.quad.geometry, new MeshDepthMaterial({ side: BackSide })));
    const pm = new PMREMGenerator(r);
    r.setRenderTarget(this.a); // shaders differ between a texture and the screen
    const baked = [r.compileAsync(room, this.camera), r.compileAsync(this.quadScene, this.quadCam), r.compileAsync(helpers, this.camera, this.scene)];
    r.setRenderTarget(null);
    await Promise.all([...baked, r.compileAsync(this.floor, this.camera, this.scene)]);
    await breathe();
    this.env = pm.fromScene(room, 0, 0.1, 40);
    this.scene.environment = this.env.texture;
    pm.dispose();
    room.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as Material).dispose(); } });
  }

  private softShadow(crop: Crop) {
    const r = this.renderer, span = crop.half * 1.25;
    this.floor.visible = false;
    this.scene.overrideMaterial = this.cast;
    this.cast.uniforms.table.value = crop.table; this.cast.uniforms.span.value = span;
    r.shadowMap.autoUpdate = false; // the real shadow map is not needed for this pass
    r.setRenderTarget(this.a); r.clear(); r.render(this.scene, this.camera);
    r.shadowMap.autoUpdate = true;
    this.scene.overrideMaterial = null;
    const u = this.blur.uniforms;
    for (const s of [0.045, 0.028]) {
      u.map.value = this.a.texture; u.dir.value.set(s, 0);
      r.setRenderTarget(this.b); r.render(this.quadScene, this.quadCam);
      u.map.value = this.b.texture; u.dir.value.set(0, s);
      r.setRenderTarget(this.a); r.render(this.quadScene, this.quadCam);
    }
    r.setRenderTarget(null);
    this.floor.visible = true;
    this.floor.material.uniforms.map.value = this.a.texture;
    this.floor.position.set(0, 0, crop.table);
    this.floor.scale.setScalar(span * 2);
  }

  /** Compiles a crop's materials and sends its textures to the graphics card, one step at a time. */
  async load(crop: Crop) {
    const r = this.renderer;
    crop.pose(0, 0);
    this.scene.add(crop.root);
    const compiled = r.compileAsync(this.scene, this.camera);
    this.scene.remove(crop.root);
    await compiled;
    const maps = new Set<Texture>();
    crop.root.traverse((o) => { const m = o as Mesh; if (m.isMesh) for (const v of Object.values(m.material)) if (v instanceof Texture) maps.add(v); });
    for (const t of maps) { await breathe(); r.initTexture(t); }
    await breathe();
  }

  frame(crop: Crop, w: number, h: number) {
    const c = this.camera;
    c.aspect = w / h;
    // The object must also fit when the box is narrower than it is tall.
    const half = crop.half / Math.min(1, c.aspect);
    c.position.set(0, 0, half / Math.tan((c.fov * Math.PI) / 360));
    c.updateProjectionMatrix();
  }

  /** Draws a crop, w x h pixels. */
  draw(crop: Crop, w: number, h: number, p: number, turn: number, shadow = true) {
    const r = this.renderer, size = r.getSize(new Vector2());
    if (size.x !== w || size.y !== h) r.setSize(w, h, false);
    this.frame(crop, w, h);
    crop.pose(p, turn);
    this.scene.add(crop.root, this.floor);
    if (shadow) this.softShadow(crop);
    this.floor.visible = shadow;
    r.render(this.scene, this.camera);
    this.scene.remove(crop.root, this.floor);
    return r.domElement;
  }

  dispose() {
    this.env?.dispose(); this.a.dispose(); this.b.dispose(); this.cast.dispose(); this.blur.dispose();
    this.quad.geometry.dispose(); this.floor.geometry.dispose(); this.floor.material.dispose(); this.key.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

type Make = (detail: number) => Promise<Crop>;

/** Visual checks and stills: one picture as a data URL. See scripts/render_stills.py. */
export async function still(make: Make, size: number, p: number, turn = 0, shadow = true, detail = 1) {
  const s = new Studio();
  await s.warm();
  const crop = await make(detail);
  const out = document.createElement('canvas'); out.width = out.height = size;
  out.getContext('2d')!.drawImage(s.draw(crop, size, size, p, turn, shadow), 0, 0);
  let triangles = 0;
  crop.root.traverse((o) => { const m = o as Mesh; if (m.isMesh) triangles += m.geometry.index!.count / 3; });
  disposeTree(crop.root); s.dispose();
  return { url: out.toDataURL('image/png'), triangles };
}

/** Counts bad numbers in every shape of a crop: attributes, indices past the end, bounding spheres. */
export async function scan(make: Make, detail: number) {
  const crop = await make(detail);
  let values = 0, bad = 0, flat = 0;
  crop.root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const g = m.geometry, count = g.attributes.position.count;
    for (const a of Object.values(g.attributes)) for (const x of a.array) { values++; if (!Number.isFinite(x)) bad++; }
    const n = g.attributes.normal.array;
    for (let i = 0; i < n.length; i += 3) if (Math.hypot(n[i], n[i + 1], n[i + 2]) < 0.5) flat++;
    for (const i of g.index!.array) if (!(i < count)) bad++;
    g.computeBoundingSphere();
    if (!Number.isFinite(g.boundingSphere!.radius)) bad++;
  });
  disposeTree(crop.root);
  return { values, bad, zeroNormals: flat };
}
