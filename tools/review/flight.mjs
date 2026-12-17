// A scripted flight through the running viewer, timed frame by frame.
//
//   node tools/review/flight.mjs <flight.json> <out.json> [--url http://localhost:5173/]
//     [--query terrain=v2] [--speed 1100] [--fps 60] [--size 1280x720] [--warm 20] [--timeout 600]
//
// The flight (tools/review/flights/*.json) is a polyline of waypoints in a
// site's own scene frame: { "site", "note", "points": [{ x, z, up }, ...] },
// `up` m above the ground under the eye (interpolated between waypoints, so
// the flight follows the ground). The page is loaded with ?res=fixed at half
// density, the camera placed at the first waypoint and left to settle
// (world.busy(), at most --warm s), then moved along the path at --speed
// m/s by the page's own clock: each frame, before the viewer updates, the
// eye is put where the clock says, looking along the path and a little down.
// So a slow frame covers more ground, as it does for someone flying. With
// --fps the eye moves speed / fps m each frame instead, whatever the frame
// took: the work per frame of someone flying at that speed on a machine that
// keeps up (software rendering takes 0.2–1 s a frame, so by the clock each
// frame would refill everything); the worker then has more time per metre.
//
// Records per frame the interval, the vegetation's and terrain v2's update
// (performance.now() round their update), the frame's callback from the
// viewer's update to the end of the render call, the chunks and tiles waiting, and
// after the flight the vegetation's stats (the worker's time per chunk) and
// memory: the main thread's JS heap (CDP), the GPU buffers and textures the
// scene holds (summed from three's objects, an estimate), terrain v2's and
// the vegetation's own counts. Writes them all to <out.json> and prints the
// summary (p50/p95/max of the intervals, the updates' mean and p95).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { args, launch } from './lib.mjs';

const A = args(process.argv.slice(2));
const [file, out] = A._;
if (!file || !out) {
  console.error('usage: node tools/review/flight.mjs <flight.json> <out.json> [--url U] [--query k=v&..] [--speed m/s] [--fps n] [--size WxH] [--warm s] [--timeout s]');
  process.exit(2);
}
const url = new URL(A.url ?? 'http://localhost:5173/');
const speed = Number(A.speed ?? 1100);
const fps = A.fps ? Number(A.fps) : 0;
const [W, H] = (A.size ?? '1280x720').split('x').map(Number);
const warm = Number(A.warm ?? 20) * 1000;
const timeout = Number(A.timeout ?? 600) * 1000;
const { siteFrame } = await import('../../src/shared/config.js');

const F = JSON.parse(readFileSync(file, 'utf8'));
const f = siteFrame(F.site);
const points = F.points.map((p) => ({ x: f.x + f.scaleX * p.x, z: f.z + p.z, up: p.up ?? 50 }));

const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.error(`page error: ${e.message}`); });
const u = new URL(url);
u.searchParams.set('site', F.site);
u.searchParams.set('res', 'fixed');
for (const [k, v] of new URLSearchParams(A.query ?? '')) u.searchParams.set(k, v);
const t0 = Date.now();
await page.goto(u.href);
await page.waitForFunction(() => document.getElementById('overlay')?.classList.contains('ready'), null, { timeout: 600000 });
await page.addStyleTag({ content: '#overlay, #keyhint, #flyspeed { display: none !important; }' });
console.log(`loaded ${u.href} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const cdp = await page.context().newCDPSession(page);

// The flight, in the page: a wrapper round world.frame puts the eye on the path before the viewer updates.
await page.evaluate(({ points, speed, fps }) => {
  const app = window.__app;
  app.renderer.setPixelRatio(0.5 * Math.min(devicePixelRatio, 2));
  const seg = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], len = Math.hypot(b.x - a.x, b.z - a.z);
    seg.push({ a, b, len, at: total });
    total += len;
  }
  const at = (s) => {
    s = Math.min(s, total - 1e-6);
    const g = seg.find((q) => s < q.at + q.len) ?? seg[seg.length - 1];
    const t = (s - g.at) / g.len;
    return { x: g.a.x + (g.b.x - g.a.x) * t, z: g.a.z + (g.b.z - g.a.z) * t, up: g.a.up + (g.b.up - g.a.up) * t, yaw: Math.atan2(-(g.b.x - g.a.x), -(g.b.z - g.a.z)) };
  };
  const eyeOffset = app.camera.position.y - app.player.position.y;
  const put = (s) => {
    const p = at(s), g = app.groundAt(p.x, p.z, 10000) ?? 2500, y = g + p.up;
    const P = app.player;
    P.flying = true;
    P.velocity.x = P.velocity.y = P.velocity.z = 0;
    P.position.x = p.x; P.position.y = y - eyeOffset; P.position.z = p.z;
    P.yaw = p.yaw; P.pitch = -0.12;
    app.camera.position.set(p.x, y, p.z);
    app.camera.rotation.set(P.pitch, P.yaw, 0);
    app.camera.updateMatrixWorld();
  };
  // Timing wrappers round each record's terrain v2 and vegetation.
  const F = (window.__flight = { total, state: 'warm', frames: [], start: 0, put });
  const timed = (o, key) => {
    if (!o || o.__timed) return;
    const f0 = o.update.bind(o);
    o.update = (...a) => { const t = performance.now(); f0(...a); F[key] += performance.now() - t; };
    o.__timed = true;
  };
  F.veg = 0; F.t2 = 0;
  const frame0 = app.world.frame.bind(app.world);
  app.world.frame = (camera, renderer) => {
    for (const rec of app.world.records.values()) { timed(rec.terrain2, 't2'); timed(rec.vegetation, 'veg'); }
    const now = performance.now();
    if (F.state === 'warm') put(0);
    else if (F.state === 'fly') {
      const s = fps ? (F.frames.length * speed) / fps : ((now - F.start) / 1000) * speed;
      if (s >= total) F.state = 'done';
      else put(s);
    }
    F.veg = 0; F.t2 = 0;
    frame0(camera, renderer);
    if (F.state === 'fly') {
      const rec = app.world.active, vs = rec.vegetation?.stats();
      F.frames.push({ t: now - F.start, cb: 0, veg: F.veg, t2: F.t2, vegPending: vs?.pending ?? 0, vegQueued: vs?.queued ?? null, t2Pending: rec.terrain2?.stats().pending ?? 0, draws: 0 });
    }
  };
  // Draw calls per frame, read after the render.
  const render0 = app.renderer.render.bind(app.renderer);
  app.renderer.render = (s, c) => {
    render0(s, c);
    const fr = F.frames[F.frames.length - 1];
    if (F.state === 'fly' && fr) { fr.cb = performance.now() - F.start - fr.t; fr.draws = app.renderer.info.render.calls; fr.tris = app.renderer.info.render.triangles; }
  };
}, { points, speed, fps });

// Warm up at the start, then fly.
const tw = Date.now();
while (Date.now() - tw < warm) {
  await page.waitForTimeout(500);
  if ((await page.evaluate(() => window.__app.world.busy())) === 0) break;
}
console.log(`warm in ${((Date.now() - tw) / 1000).toFixed(1)} s; flying ${(await page.evaluate(() => window.__flight.total)).toFixed(0)} m at ${speed} m/s`);
await page.evaluate(() => { window.__flight.start = performance.now(); window.__flight.state = 'fly'; });
await page.waitForFunction(() => window.__flight.state === 'done', null, { timeout, polling: 500 });

// Memory and stats at the end of the flight, then again after things settle at the last point.
async function memory() {
  const heap = await cdp.send('Runtime.getHeapUsage');
  const m = await page.evaluate(() => {
    const app = window.__app, seen = new Set();
    let buffers = 0, textures = 0;
    const tex = (t) => {
      if (!t || seen.has(t)) return;
      seen.add(t);
      const im = t.image ?? t.source?.data;
      if (im?.data?.byteLength) textures += im.data.byteLength;
      else if (im?.width) textures += im.width * im.height * (im.depth ?? 1) * 4;
    };
    app.scene.traverse((o) => {
      const g = o.geometry;
      if (g) for (const a of [...Object.values(g.attributes), g.index]) {
        const arr = a?.data?.array ?? a?.array;
        if (arr && !seen.has(arr)) { seen.add(arr); buffers += arr.byteLength; }
      }
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const mat of ms) for (const v of Object.values(mat.uniforms ?? {})) if (v.value?.isTexture) tex(v.value);
    });
    const rec = app.world.active;
    return { scene: { buffers, textures }, info: { ...app.renderer.info.memory }, terrain2: rec.terrain2?.stats() ?? null, vegetation: rec.vegetation?.stats() ?? null };
  });
  return { heapUsed: heap.usedSize, heapTotal: heap.totalSize, ...m };
}
const after = await memory();
const t1 = Date.now();
while (Date.now() - t1 < warm) {
  await page.waitForTimeout(500);
  if ((await page.evaluate(() => window.__app.world.busy())) === 0) break;
}
await cdp.send('HeapProfiler.collectGarbage');
const settled = await memory();
const frames = await page.evaluate(() => window.__flight.frames);
await browser.close();

const d = frames.slice(1).map((fr, i) => fr.t - frames[i].t);
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null; };
const mean = (a) => +(a.reduce((s, v) => s + v, 0) / Math.max(1, a.length)).toFixed(2);
const veg = frames.map((fr) => fr.veg), t2 = frames.map((fr) => fr.t2), cb = frames.map((fr) => fr.cb);
const summary = {
  url: u.href, speed, fps, frames: frames.length,
  interval: { p50: q(d, 0.5), p95: q(d, 0.95), max: q(d, 1) },
  callback: { mean: mean(cb), p95: q(cb, 0.95), max: q(cb, 1) },
  vegetationUpdate: { mean: mean(veg), p95: q(veg, 0.95), max: q(veg, 1) },
  terrain2Update: { mean: mean(t2), p95: q(t2, 0.95), max: q(t2, 1) },
  vegetationPendingMax: Math.max(...frames.map((fr) => fr.vegPending)),
  vegetationQueuedMax: Math.max(...frames.map((fr) => fr.vegQueued ?? fr.vegPending)),
  draws: { p50: q(frames.map((fr) => fr.draws), 0.5), max: q(frames.map((fr) => fr.draws), 1) },
  work: after.vegetation?.work ?? null,
  memoryAfterFlight: after, memorySettled: settled,
};
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ ...summary, frames }, null, 1));
const w = summary.work;
console.log(`${frames.length} frames: interval p50 ${summary.interval.p50} p95 ${summary.interval.p95} max ${summary.interval.max} ms; callback mean ${summary.callback.mean} p95 ${summary.callback.p95} ms; vegetation update mean ${summary.vegetationUpdate.mean} p95 ${summary.vegetationUpdate.p95} max ${summary.vegetationUpdate.max} ms; terrain2 update mean ${summary.terrain2Update.mean} ms; vegetation waiting at most ${summary.vegetationPendingMax} (queued for the worker ${summary.vegetationQueuedMax})`);
if (w) console.log(`worker per chunk: near ${((w.fine.ms + (w.place ?? 0)) / Math.max(1, w.fine.n)).toFixed(1)} ms (n ${w.fine.n}, max ${w.fine.max.toFixed(0)}), far ${(w.coarse.ms / Math.max(1, w.coarse.n)).toFixed(1)} ms (n ${w.coarse.n}, max ${w.coarse.max.toFixed(0)})`);
const mb = (b) => (b / 1048576).toFixed(1);
console.log(`memory settled: heap ${mb(settled.heapUsed)} MB, scene buffers ${mb(settled.scene.buffers)} MB, textures ${mb(settled.scene.textures)} MB, terrain2 store ${mb(settled.terrain2?.storeBytes ?? 0)} MB, vegetation worker ${mb(settled.vegetation?.workerBytes ?? 0)} MB, chunks ${mb(settled.vegetation?.chunkBytes ?? 0)} MB`);
process.exit(errors.length ? 1 : 0);
