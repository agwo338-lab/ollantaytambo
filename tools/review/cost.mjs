// What a frame costs, in numbers that do not depend on the machine: this
// container draws in software, so its frame times say little about a GPU's.
//
//   node tools/review/cost.mjs <views.json> <out.json> [--url U] [--query k=v&..]
//     [--size 1280x720] [--only a,b] [--walk s] [--timeout s]
//     [--eval js]: run in the page after loading, e.g. another draw order
//
// For each view (tools/review/README.md), once streaming has settled:
//
// - draws, triangles and vertices submitted by the scene pass, by part;
// - overdraw: fragments shaded per pixel of ground covered, in the viewer's
//   own draw order (every material swapped for one that adds one per
//   fragment passing the depth test, as early depth testing lets through),
//   split by material;
// - draw ms: the scene pass waited for, median of ten (software rendering:
//   only for comparing one build against another on the same machine).
//
// Then once per page the GPU memory of the scene's textures and buffers
// (from three's objects, mipmaps counted), and with --walk s the main
// thread's time a frame while walking forward for s seconds, by function
// (the CPU profiler; self time under the frame callback).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { args, enter, launch } from './lib.mjs';

const A = args(process.argv.slice(2));
const [file, out] = A._;
if (!file || !out) { console.error('usage: node tools/review/cost.mjs <views.json> <out.json> [--url U] [--query k=v&..] [--size WxH] [--only a,b] [--walk s] [--timeout s]'); process.exit(2); }
const { lonLatToFrame, SITES, regionOf, siteFrame } = await import('../../src/shared/config.js');
const [W, H] = (A.size ?? '1280x720').split('x').map(Number);
const timeout = Number(A.timeout ?? 180) * 1000;
const raw = JSON.parse(readFileSync(file, 'utf8'));
const only = A.only ? new Set(A.only.split(',')) : null;
const views = (Array.isArray(raw) ? raw : raw.views).filter((v) => !only || only.has(v.name)).map((v) => {
  const site = v.site ?? raw.site, f = siteFrame(site);
  // (Places and directions as shoot.mjs reads them.)
  const at = (q) => { const p = q.lon !== undefined ? lonLatToFrame(SITES[site].origin, q.lon, q.lat) : q; return { x: f.x + f.scaleX * p.x, z: f.z + p.z }; };
  const l = v.look && (Array.isArray(v.look) ? { x: v.look[0], z: v.look[1], y: v.look[2] } : v.look);
  return { name: v.name, site, page: regionOf(site)?.id ?? site, at: at(v), y: v.y ?? null, up: v.up ?? 1.6, look: l ? { ...at(l), y: l.y ?? null } : null, yaw: v.bearing !== undefined ? (-v.bearing * Math.PI) / 180 : v.yaw ?? 0, pitch: v.tilt !== undefined ? (v.tilt * Math.PI) / 180 : v.pitch ?? 0 };
});

const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => { console.error(`page error: ${e.message}`); process.exitCode = 1; });
let loaded = null;
const result = { query: A.query ?? '', size: [W, H], views: [], memory: {}, walk: null };

async function open(v) {
  const u = new URL(A.url ?? 'http://localhost:5173/');
  u.searchParams.set('site', v.site);
  u.searchParams.set('res', 'fixed');
  for (const [k, val] of new URLSearchParams(A.query ?? '')) u.searchParams.set(k, val);
  await page.goto(u.href);
  await enter(page);
  if (A.eval) await page.evaluate(A.eval); // an experiment, e.g. another draw order
  loaded = v.page;
}
const place = (v) => page.evaluate((v) => {
  const { player, camera, groundAt, world } = window.__app;
  const off = camera.position.y - player.position.y;
  const eye = v.y ?? (groundAt(v.at.x, v.at.z, 10000) ?? 3000) + v.up;
  let { yaw, pitch } = v;
  if (v.look) {
    const ty = v.look.y ?? (groundAt(v.look.x, v.look.z, 10000) ?? eye) + 1.6;
    const dx = v.look.x - v.at.x, dz = v.look.z - v.at.z;
    yaw = Math.atan2(-dx, -dz); pitch = Math.atan2(ty - eye, Math.hypot(dx, dz));
  }
  player.flying = true;
  Object.assign(player.velocity, { x: 0, y: 0, z: 0 });
  Object.assign(player.position, { x: v.at.x, y: eye - off, z: v.at.z });
  player.yaw = yaw; player.pitch = pitch;
  world.update({ x: v.at.x, y: eye, z: v.at.z });
}, v);
async function settle() {
  const t0 = Date.now();
  let calm = 0;
  while (calm < 3 && Date.now() - t0 < timeout) {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    await page.waitForTimeout(250);
    calm = (await page.evaluate(() => window.__app.world.busy())) === 0 ? calm + 1 : 0;
  }
  if (calm < 3) console.warn('not settled');
}

const measure = () => page.evaluate(async () => {
  const { renderer, scene, camera } = window.__app, gl = renderer.getContext();
  // Hold the viewer's own loop still while measuring.
  await new Promise((r) => requestAnimationFrame(() => r()));
  const auto = renderer.info.autoReset;
  const label = (m) => m.userData?.costLabel ?? (m.uniforms?.sunMap ? `surface ${m.defines?.SURFACE ?? 0}` : m.name || m.type);

  // Draws by part, taken from the render list as the viewer draws it.
  const parts = {};
  const drawn = [];
  scene.traverseVisible((o) => { if (o.isMesh) drawn.push(o); });
  const hooks = new Map();
  for (const o of drawn) { hooks.set(o, o.onBeforeRender); o.onBeforeRender = function (...a) {
    const k = o.userData.part ?? (o.name || 'other'), p = (parts[k] ??= { draws: 0, ktris: 0 });
    p.draws++; p.ktris += (o.geometry.drawRange.count !== Infinity ? o.geometry.drawRange.count : (o.geometry.index ?? o.geometry.attributes.position).count) / 3000 * (Number.isFinite(o.geometry.instanceCount) ? o.geometry.instanceCount : o.count ?? 1);
    return hooks.get(o)?.apply(this, a);
  }; }
  renderer.info.autoReset = false; renderer.info.reset();
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  for (const o of drawn) o.onBeforeRender = hooks.get(o);

  // Draw time, waited for.
  const px = new Uint8Array(4), ms = [];
  for (let k = 0; k < 12; k++) {
    const t = performance.now();
    renderer.render(scene, camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (k > 1) ms.push(performance.now() - t);
  }
  ms.sort((a, b) => a - b);

  // Overdraw: clones made in the materials' own order keep the draw order's ties.
  const mats = [...new Set(drawn.flatMap((o) => o.material))].sort((a, b) => a.id - b.id);
  const labels = [...new Set(mats.map(label))];
  const size = renderer.getDrawingBufferSize(camera.position.clone());
  const Color = mats.find((m) => m.uniforms?.sunDisc).uniforms.sunDisc.value.constructor;
  const clearColor = renderer.getClearColor(new Color()), clearAlpha = renderer.getClearAlpha();
  const count = (want) => {
    const map = new Map();
    for (const m of mats) {
      const c = m.clone();
      if (c.isShaderMaterial) for (const k in m.uniforms) c.uniforms[k] = m.uniforms[k];
      const v = want === null || label(m) === want ? '1.0 / 255.0' : '0.0';
      if (c.isShaderMaterial && !/\bdiscard\b/.test(m.fragmentShader)) c.fragmentShader = `void main() { gl_FragColor = vec4(${v}, 0.0, 0.0, 0.0); }`;
      else if (c.isShaderMaterial) c.fragmentShader = m.fragmentShader.replace(/\}\s*$/, `gl_FragColor = vec4(${v}, 0.0, 0.0, 0.0); }`);
      Object.assign(c, { blending: 5, blendSrc: 201, blendDst: 201, blendEquation: 100 }); // custom: one, one, add
      map.set(m, c);
    }
    const was = drawn.map((o) => o.material);
    drawn.forEach((o) => { if (map.has(o.material)) o.material = map.get(o.material); else o.visible = false; });
    renderer.setClearColor(0, 0);
    renderer.render(scene, camera);
    const buf = new Uint8Array(size.x * size.y * 4);
    gl.readPixels(0, 0, size.x, size.y, gl.RGBA, gl.UNSIGNED_BYTE, buf); // multisampled: means over the samples
    renderer.setClearColor(clearColor, clearAlpha);
    drawn.forEach((o, i) => { o.material = was[i]; o.visible = true; });
    for (const c of map.values()) c.dispose();
    let sum = 0, covered = 0;
    for (let i = 0; i < buf.length; i += 4) { sum += buf[i]; if (buf[i]) covered++; }
    return { sum, covered };
  };
  const all = count(null);
  const by = Object.fromEntries(labels.map((l) => [l, +(count(l).sum / (size.x * size.y)).toFixed(3)]).filter(([, v]) => v > 0));
  renderer.info.autoReset = auto;
  return { draws: calls, ktris: Math.round(triangles / 1000), drawMs: +ms[ms.length >> 1].toFixed(1), leastMs: +ms[0].toFixed(1),
    overdraw: +(all.sum / Math.max(1, all.covered)).toFixed(3), shadedPerPixel: +(all.sum / (size.x * size.y)).toFixed(3), bySurface: by,
    parts: Object.fromEntries(Object.entries(parts).sort((a, b) => b[1].ktris - a[1].ktris).map(([k, p]) => [k, [p.draws, Math.round(p.ktris)]])) };
});

const memory = () => page.evaluate(() => {
  const { scene, world, renderer } = window.__app;
  const bytesOf = (t) => {
    const w = t.image?.width ?? 0, h = t.image?.height ?? 0;
    const n = { 1028: 1, 1030: 2, 1022: 3, 1023: 4, 1033: 4 }[t.format] ?? 4;
    const b = { 1009: 1, 1015: 4, 1016: 2 }[t.type] ?? 1;
    return w * h * n * b * (t.generateMipmaps && t.minFilter !== 1006 && t.minFilter !== 1003 ? 4 / 3 : 1);
  };
  const tex = new Map(), buf = new Map();
  const seeM = (m) => { for (const u of Object.values(m.uniforms ?? {})) if (u.value?.isTexture) tex.set(u.value, bytesOf(u.value)); };
  for (const m of world.materials()) seeM(m);
  scene.traverse((o) => { if (!o.isMesh) return; seeM(o.material); for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) if (a) buf.set(a, a.count * a.itemSize * ({ 5120: 1, 5121: 1, 5122: 2, 5123: 2 }[a.gpuType] ?? a.array?.BYTES_PER_ELEMENT ?? a.bytesPerElement ?? 1)); });
  const sum = (m) => Math.round([...m.values()].reduce((s, v) => s + v, 0) / 1e6);
  return { texturesMB: sum(tex), buffersMB: sum(buf), textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6), groups: world.loadedGroups() };
});

for (const v of views) {
  if (loaded !== v.page) await open(v);
  await place(v); await settle(); await place(v); await settle();
  const m = await measure();
  result.views.push({ name: v.name, ...m });
  console.log(`${v.name}: ${m.draws} draws, ${m.ktris}k tris, overdraw ${m.overdraw} (${m.shadedPerPixel} per screen pixel), draw ${m.drawMs} ms (least ${m.leastMs}) ${JSON.stringify(m.bySurface)}`);
  result.memory[v.page] = await memory();
}
for (const [k, m] of Object.entries(result.memory)) console.log(`${k}: textures ${m.texturesMB} MB, buffers ${m.buffersMB} MB, JS heap ${m.heapMB} MB`);

if (A.walk) {
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => { const { player, controls, renderer } = window.__app; player.flying = false; controls.input.forward = true; renderer.setPixelRatio(0.1); window.__n = 0; const f = () => { window.__n++; requestAnimationFrame(f); }; f(); });
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  await page.waitForTimeout(Number(A.walk) * 1000);
  const { profile } = await cdp.send('Profiler.stop');
  const frames = await page.evaluate(() => { window.__app.controls.input.forward = false; return window.__n; });
  const self = new Map(), total = new Map(), nodes = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}`;
  profile.samples.forEach((id, i) => {
    const dt = profile.timeDeltas[i] / 1000;
    self.set(name(nodes.get(id)), (self.get(name(nodes.get(id))) ?? 0) + dt);
    const seen = new Set();
    for (let k = id; k !== undefined; k = parent.get(k)) { const s = name(nodes.get(k)); if (!seen.has(s)) { seen.add(s); total.set(s, (total.get(s) ?? 0) + dt); } }
  });
  const top = (m, n) => [...m].filter(([k]) => !/^\((idle|root)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => [k, +(t / frames).toFixed(3)]);
  result.walk = { frames, self: top(self, 25), total: top(total, 40) };
  console.log(`walk: ${frames} frames; self ms a frame:`); for (const [k, t] of result.walk.self.slice(0, 15)) console.log(`  ${t}  ${k}`);
  console.log('total ms a frame:'); for (const [k, t] of result.walk.total.slice(0, 25)) console.log(`  ${t}  ${k}`);
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(result, null, 1));
await browser.close();
