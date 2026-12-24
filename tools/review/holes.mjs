// Where one sees through Machu Picchu: from places all over the llaqta, in the
// running viewer, the pixels that show the back of a face or nothing at all.
//
//   node tools/review/holes.mjs <out.json> [--url http://localhost:5173/] [--from ways|air|all]
//     [--every 8] [--part 1/3] [--box x0,z0,x1,z1] [--shots dir] [--size 480x270] [--query k=v&..]
//
// Eyes: on the ways (data/sites/machu-picchu/ways.json) every --every m at eye
// height, four ways round and a little down; and over the ground on a 20 m
// grid, 14 m up, four ways round and steeply down. Every surface is drawn flat:
// in its feature's number, front and back told apart, with the distance; trees,
// sky and clouds are left out. What the viewer draws is what is tested: tiles,
// levels, quantized corners, terrain v2's rings and their mask. A pixel of
// nothing counts below the horizon only. Pixels are gathered over 1 m
// cells of the hole's rim, the nearest front face beside it: `what` is "rim | what
// shows through", `area` the largest area (m²) one eye saw of it. --part i/n: every nth
// eye, so that several processes share the work. `--merge a.json,b.json` joins
// their results.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { args, enter, launch } from './lib.mjs';

const A = args(process.argv.slice(2)), out = A._[0];
if (!out) { console.error('usage: node tools/review/holes.mjs <out.json> [--url U] [--from ways|air|all] [--every m] [--part i/n] [--box x0,z0,x1,z1] [--shots dir] | --merge a.json,b.json'); process.exit(2); }
mkdirSync(dirname(out), { recursive: true });

const tell = (cells) => {
  const list = [...cells.values()].sort((a, b) => b.area - a.area), by = new Map();
  for (const c of list) { const k = c.what, e = by.get(k) ?? { n: 0, area: 0 }; e.n++; e.area += c.area; by.set(k, e); }
  writeFileSync(out, JSON.stringify(list, null, 0).replaceAll('},{', '},\n{'));
  console.log(`${list.length} cells, ${list.reduce((s, c) => s + c.area, 0).toFixed(1)} m²`);
  for (const [k, e] of [...by].sort((a, b) => b[1].area - a[1].area).slice(0, 40)) console.log(`${e.area.toFixed(2).padStart(8)} m² ${String(e.n).padStart(5)}  ${k}`);
};
const add = (cells, c) => { const k = `${Math.floor(c.x)},${Math.floor(c.y)},${Math.floor(c.z)},${c.what}`, e = cells.get(k); if (!e) cells.set(k, { ...c }); else { e.eyes += c.eyes; if (c.area > e.area) Object.assign(e, { ...c, eyes: e.eyes }); } };
if (A.merge) {
  const cells = new Map();
  for (const f of A.merge.split(',')) for (const c of JSON.parse(readFileSync(f, 'utf8'))) add(cells, c);
  tell(cells);
  process.exit(0);
}

const { siteFrame } = await import('../../src/shared/config.js');
const F = siteFrame('machu-picchu'), [W, H] = (A.size ?? '480x270').split('x').map(Number), every = Number(A.every ?? 8), from = A.from ?? 'all';
const box = (A.box ?? '-110,-240,190,260').split(',').map(Number), eyes = [];
if (from !== 'air') for (const w of JSON.parse(readFileSync(new URL('../../data/sites/machu-picchu/ways.json', import.meta.url), 'utf8')).ways) {
  let next = 0, acc = 0;
  for (let i = 1; i < w.points.length; i++) {
    const [a, b] = [w.points[i - 1], w.points[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; next <= acc + l; next += every) { const f = l ? (next - acc) / l : 0; eyes.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, up: 1.6, pitch: -0.22 }); }
    acc += l;
  }
}
// Ways share their crossings: one eye in 3 m.
const seen = new Set(), kept = eyes.filter((e) => { const k = `${Math.round(e.x / 3)},${Math.round(e.z / 3)}`; return !seen.has(k) && seen.add(k); });
if (from !== 'ways') for (let z = box[1] + 10; z < box[3]; z += 20) for (let x = box[0] + 10; x < box[2]; x += 20) kept.push({ x, z, up: 14, pitch: -0.75 });
const [part, parts] = (A.part ?? '1/1').split('/').map(Number);
const mine = kept.filter((e) => e.x >= box[0] && e.x <= box[2] && e.z >= box[1] && e.z <= box[3]).filter((_, i) => i % parts === part - 1);

const browser = await launch(), page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.error(`page error: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') console.error(m.text().slice(0, 600)); });
// Without smoothing: a pixel is one face's, never a mixture.
await page.addInitScript(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, o) { return get.call(this, kind, /webgl/.test(kind) ? { ...o, antialias: false } : o); };
});
const u = new URL(A.url ?? 'http://localhost:5173/');
u.searchParams.set('site', 'machu-picchu'); u.searchParams.set('res', 'fixed'); u.searchParams.set('t2veg', '0');
for (const [k, v] of new URLSearchParams(A.query ?? '')) u.searchParams.set(k, v);
await page.goto(u.href);
await enter(page);
await page.waitForFunction(() => window.__app.world.busy() === 0, null, { timeout: 200000, polling: 300 });
const features = await page.evaluate(({ W, H }) => {
  const app = window.__app, { scene, renderer, camera, player } = app;
  const FLAT = '{ gl_FragColor = vec4(gl_FrontFacing ? 0.25 : 1.0, FEATURE, min(1.0, length(vRel) / 64.0)); return; }';
  const done = new WeakSet();
  const bare = () => scene.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (/vegetation|clouds|mist|sky|kantu|fringe|cords|maize/.test(o.name) || /vegetation/.test(o.parent?.name ?? '') || o.material.uniforms?.zenith) { o.visible = false; return; }
    const m = o.material;
    if (done.has(m) || !m.isShaderMaterial) return;
    done.add(m);
    if (!/varying vec3 [^;]*vRel/.test(m.fragmentShader)) { o.visible = false; return; }
    const ring = m.fragmentShader.includes('uniform vec4 holeBox');
    const feature = /flat varying int vFeature|varying .*vFeature/.test(m.fragmentShader) ? 'float(vFeature % 256) / 255.0, float(vFeature / 256) / 255.0' : '1.0, 1.0';
    const flat = FLAT.replace('FEATURE', feature);
    m.fragmentShader = ring ? m.fragmentShader.replace(/(> 0\.5\) discard;)/, `$1\n${flat}`) : m.fragmentShader.replace(/void main\(\) \{/, `void main() {\n${flat}`);
    m.side = 2;
    m.needsUpdate = true;
  });
  window.__holes = { bare, W, H, buf: new Uint8Array(W * H * 4) };
  bare();
  // The viewer's own frames move the rings and choose the tiles, but draw nothing: only the test's picture is drawn.
  window.__holes.render = renderer.render.bind(renderer);
  renderer.render = () => {};
  const rec = app.world.records.get('machu-picchu');
  return (rec.manifest?.features ?? rec.info?.features ?? rec.features ?? []).map((f) => `${f.key ?? f.label ?? ''}`);
}, { W, H });
console.log(`${mine.length} eyes of ${kept.length}, ${features.length} features`);
if (A.shots) mkdirSync(A.shots, { recursive: true });

const cells = new Map(), t0 = Date.now();
let n = 0, views = 0, within = 0;
for (const e of mine) for (let q = 0; q < 4; q++) {
  const v = { x: F.x + F.scaleX * e.x, z: F.z + e.z, up: e.up, yaw: (q * Math.PI) / 2 + (n % 2 ? 0.4 : 0), pitch: e.pitch };
  if (q === 3) n++;
  const r = await page.evaluate(async (v) => {
    const app = window.__app, { player: P, camera: C, renderer, scene } = app, S = window.__holes, gl = renderer.getContext();
    const off = C.position.y - P.position.y, g = app.groundAt(v.x, v.z, 10000);
    if (g === null) return null;
    P.flying = true; P.velocity.x = P.velocity.y = P.velocity.z = 0;
    P.position.x = v.x; P.position.z = v.z; P.position.y = g + v.up - off; P.yaw = v.yaw; P.pitch = v.pitch;
    C.position.set(v.x, g + v.up, v.z);
    app.world.update(C.position);
    const frame = () => new Promise((f) => requestAnimationFrame(f));
    await frame(); await frame();
    for (let k = 0; k < 200 && app.world.busy(); k++) await frame();
    S.bare();
    const bg = scene.background; scene.background = null;
    renderer.setClearColor(0x000000, 0);
    S.render(scene, C);
    gl.readPixels(0, 0, S.W, S.H, gl.RGBA, gl.UNSIGNED_BYTE, S.buf); // in the frame it was drawn in
    scene.background = bg;
    // Rows from below. A hole's rim: of the front faces that bound its row and its column, the nearest.
    const { W, H, buf } = S, hits = [], t = Math.tan((C.fov * Math.PI) / 360), pitch = P.pitch, ends = [];
    const hole = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) {
      const el = pitch + Math.atan(((2 * (j + 0.5)) / H - 1) * t);
      for (let i = 0; i < W; i++) { const o = j * W + i, r = buf[o * 4]; hole[o] = r >= 200 ? 2 : r <= 40 && el < -0.12 ? 1 : 0; }
    }
    for (const step of [1, -1, W, -W]) {
      const e = new Int32Array(W * H).fill(-1), n = W * H;
      for (let k = 0; k < n; k++) { const o = step > 0 ? k : n - 1 - k; if (!hole[o]) { e[o] = buf[o * 4] > 40 ? o : -1; continue; } const q = o - step; e[o] = q < 0 || q >= n || (Math.abs(step) === 1 && Math.floor(q / W) !== Math.floor(o / W)) ? -1 : e[q]; }
      ends.push(e);
    }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const o = j * W + i;
      if (!hole[o]) continue;
      let rim = -1; for (const e of ends) if (e[o] >= 0 && (rim < 0 || buf[e[o] * 4 + 3] < buf[rim * 4 + 3])) rim = e[o];
      if (rim < 0) continue;
      const d = hole[o] === 2 ? buf[o * 4 + 3] : buf[rim * 4 + 3], r = rim * 4;
      if (d >= 254 || buf[r + 3] > d + 1) continue;
      hits.push([i, j, hole[o] === 2 ? buf[o * 4 + 1] + 256 * buf[o * 4 + 2] : -1, (d / 255) * 64, rim % W, Math.floor(rim / W), buf[r + 1] + 256 * buf[r + 2], (buf[r + 3] / 255) * 64]);
    }
    return { eye: [C.position.x, C.position.y, C.position.z], hits, t };
  }, v);
  views++;
  if (r && r.hits.length > W * H * 0.04) within++;
  if (!r || r.hits.length > W * H * 0.04) continue; // no ground, or an eye inside something
  const near = new Map(), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), px = (2 * r.t) / H;
  const at = (i, j, d) => {
    const a = ((2 * (i + 0.5)) / W - 1) * r.t * (W / H), b = ((2 * (j + 0.5)) / H - 1) * r.t, l = Math.hypot(a, b, 1);
    const Y = (b * cp + sp) / l, fw = (cp - b * sp) / l, rt = a / l; // forward is (-sin yaw, -cos yaw), right (cos yaw, -sin yaw)
    return { x: (r.eye[0] + (-sy * fw + cy * rt) * d - F.x) / F.scaleX, y: r.eye[1] + Y * d, z: r.eye[2] + (-cy * fw - sy * rt) * d - F.z };
  };
  const name = (f) => (f < 0 ? 'nothing' : f === 65535 ? 'ground of terrain v2' : features[f] ?? `feature ${f}`);
  for (const [i, j, f, d, ri, rj, rf, rd] of r.hits) {
    const p = at(ri, rj, rd), what = `${name(rf)} | ${name(f)}`;
    const k = `${Math.floor(p.x)},${Math.floor(p.y)},${Math.floor(p.z)},${what}`, e2 = near.get(k) ?? { x: 0, y: 0, z: 0, what, n: 0, area: 0, eyes: 1, eye: [+e.x.toFixed(1), +e.z.toFixed(1), e.up, +v.yaw.toFixed(2), v.pitch] };
    e2.x += p.x; e2.y += p.y; e2.z += p.z; e2.n++; e2.area += (d * px) ** 2; near.set(k, e2);
  }
  for (const c of near.values()) { if (c.n < 2) continue; add(cells, { ...c, x: +(c.x / c.n).toFixed(2), y: +(c.y / c.n).toFixed(2), z: +(c.z / c.n).toFixed(2), area: +c.area.toFixed(4) }); }
  if (A.shots && r.hits.length > 20) writeFileSync(join(A.shots, `${n}-${q}.json`), JSON.stringify(r.hits));
}
console.log(`${views} views (${within} left out: the eye itself within something) in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
await browser.close();
tell(cells);
