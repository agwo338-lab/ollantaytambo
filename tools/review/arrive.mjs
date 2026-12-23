// Arriving at a site: what the main thread does while its groups stream in.
//
//   node tools/review/arrive.mjs <out.json> [--url http://localhost:5173/] [--from ollantaytambo]
//     [--to machu-picchu | --at x,z (the region's frame: a stop of the corridor)] [--away 3600] [--speed 120] [--query k=v&..] [--stall 25]
//
// Loads the page at one site of a region, waits until it has settled, puts the
// eye `away` m east of the other site's near region (outside streaming
// distance), settles again, then flies in at `speed` m/s while the main thread
// is sampled every 0.5 ms (CDP profiler). Drawing itself is tiny (320 × 180),
// so what is left is the work of loading, which a graphics card does not take
// over. Prints every stretch of at least `stall` ms without a pause, with the
// functions that took it, the frame times and the browser's long tasks (any
// single piece of work over 50 ms; `over` sums what each took beyond that);
// writes them to <out.json>.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { args, enter, launch } from './lib.mjs';

const A = args(process.argv.slice(2));
const out = A._[0];
if (!out) { console.error('usage: node tools/review/arrive.mjs <out.json> [--url U] [--from id] [--to id] [--away m] [--speed m/s] [--query k=v&..] [--stall ms]'); process.exit(2); }
const { SITES, siteFrame } = await import('../../src/shared/config.js');
const from = A.from ?? 'ollantaytambo', to = A.to ?? 'machu-picchu';
const speed = Number(A.speed ?? 120), away = Number(A.away ?? 3600), stall = Number(A.stall ?? 25);
const f = siteFrame(to), near = SITES[to].near;
const at = A.at?.split(',').map(Number);
const goal = at ? { x: at[0], z: at[1] } : { x: f.x + (f.scaleX * (near.x0 + near.x1)) / 2, z: f.z + (near.z0 + near.z1) / 2 };
const begin = { x: (at ? goal.x : f.x + f.scaleX * near.x1) + away, z: goal.z };

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
page.on('pageerror', (e) => console.error(`page error: ${e.message}`));
const u = new URL(A.url ?? 'http://localhost:5173/');
u.searchParams.set('site', from);
u.searchParams.set('res', 'fixed');
for (const [k, v] of new URLSearchParams(A.query ?? '')) u.searchParams.set(k, v);
await page.goto(u.href);
await enter(page);
const settle = () => page.waitForFunction(() => window.__app.world.busy() === 0, null, { timeout: 200000, polling: 300 });
await settle();
await page.evaluate(({ begin }) => {
  const app = window.__app;
  app.renderer.setPixelRatio(0.5);
  const F = (window.__arrive = { state: 'wait', frames: [], tasks: [], p: { ...begin } });
  new PerformanceObserver((l) => { if (F.state === 'fly') for (const e of l.getEntries()) F.tasks.push([Math.round(e.startTime - F.start), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] });
  const eye = app.camera.position.y - app.player.position.y;
  F.put = (x, z) => {
    const P = app.player, y = Math.max((app.groundAt(x, z, 10000) ?? 2500) + 80, 2700);
    P.flying = true; P.velocity.x = P.velocity.y = P.velocity.z = 0;
    P.position.x = x; P.position.z = z; P.position.y = y; P.yaw = Math.PI / 2; P.pitch = -0.12;
    app.camera.position.set(x, y + eye, z);
    app.camera.rotation.set(P.pitch, P.yaw, 0);
    app.camera.updateMatrixWorld();
  };
  const frame0 = app.world.frame.bind(app.world);
  app.world.frame = (c, r) => {
    const now = performance.now();
    if (F.state === 'fly') { F.p.x = Math.max(F.goal.x, begin.x - ((now - F.start) / 1000) * F.speed); F.frames.push(now - F.start); }
    F.put(F.p.x, F.p.z);
    frame0(c, r);
  };
}, { begin });
await page.waitForTimeout(1500);
await settle();
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
await cdp.send('Profiler.start');
await page.evaluate(({ goal, speed }) => { const F = window.__arrive; F.goal = goal; F.speed = speed; F.start = performance.now(); F.state = 'fly'; }, { goal, speed });
await page.waitForFunction((x) => window.__arrive.p.x <= x + 1500 && window.__app.world.busy() === 0, goal.x, { timeout: 200000, polling: 300 });
await page.waitForTimeout(1500);
const { profile } = await cdp.send('Profiler.stop');
const { frames, tasks } = await page.evaluate(() => window.__arrive);
await browser.close();

// Stretches without a pause, and who took them.
const nodes = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}`;
const stretches = [];
let cur = null, t = profile.startTime;
for (let i = 0; i < profile.samples.length; i++) {
  t += profile.timeDeltas[i];
  const n = nodes.get(profile.samples[i]), dt = (profile.timeDeltas[i + 1] ?? 0) / 1000;
  if (n.callFrame.functionName === '(idle)') { cur = null; continue; }
  if (!cur) stretches.push((cur = { at: (t - profile.startTime) / 1000, ms: 0, self: {}, total: {} }));
  cur.ms += dt;
  cur.self[name(n)] = (cur.self[name(n)] ?? 0) + dt;
  const seen = new Set();
  for (let k = n.id; k !== undefined; k = parent.get(k)) { const s = name(nodes.get(k)); if (!seen.has(s)) { seen.add(s); cur.total[s] = (cur.total[s] ?? 0) + dt; } }
}
const top = (o, k, min) => Object.entries(o).filter(([s, v]) => v > min && !s.startsWith('(root)')).sort((a, b) => b[1] - a[1]).slice(0, k).map(([s, v]) => `${s} ${v.toFixed(0)}`);
const long = stretches.filter((s) => s.ms >= stall).map((s) => ({ at: Math.round(s.at), ms: Math.round(s.ms), total: top(s.total, 14, 5), self: top(s.self, 6, 3) }));
const d = frames.slice(1).map((v, i) => v - frames[i]).sort((a, b) => a - b);
const pick = (p) => +(d[Math.min(d.length - 1, Math.floor(p * d.length))] ?? 0).toFixed(0);
const summary = { frames: d.length, p50: pick(0.5), p95: pick(0.95), max: pick(1), longTasks: tasks.length, longest: Math.max(0, ...tasks.map((x) => x[1])), over: tasks.reduce((a, x) => a + x[1] - 50, 0), stalls: long.length, over100: long.filter((s) => s.ms > 100).length, blocked: long.reduce((a, s) => a + s.ms, 0) };
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ summary, tasks, long }, null, 1));
console.log(JSON.stringify(summary));
for (const s of [...long].sort((a, b) => b.ms - a.ms).slice(0, Number(A.show ?? 8))) console.log(`\n${s.ms} ms at ${s.at} ms\n  total: ${s.total.join(' | ')}\n  self: ${s.self.join(' | ')}`);
