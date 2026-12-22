// Loading, from navigation to a picture and to everything loaded: what is
// fetched when, and what the page waits for.
//
//   node tools/review/load.mjs <dist-dir> <out.json> [--site a,b] [--net 50] [--rtt 40]
//     [--cpu 1] [--warm] [--runs 1] [--flat] [--profile] [--query k=v&..] [--settle s]
//
// Serves a build (`npx vite build --outDir <dir>`) as Vercel does: /assets/
// immutable, text and .glb in Brotli (quality 3 gives its sizes to 1 %), and
// opens it with an empty cache over a line of `net` Mbit/s (0: no limit) and
// `rtt` ms, kept by the server, since the browser's own throttle leaves out
// workers; the main thread slowed `cpu` times (workers are not). --warm opens
// it a second time in the same profile, with the disk cache the first left. Prints, from navigation:
// the stages the status line shows, when exploring could start (`ready`), the
// first frame drawn after it, when streaming had settled, the main thread's
// blocked time (long tasks, `over` 50 ms), and the requests. With --profile,
// the main thread's functions up to `ready`. The window is small, but drawing
// and above all compiling the shaders is software here, and takes several
// seconds of all cores: --flat puts a one-line fragment shader in place of
// each, which leaves the line's and the processor's share. With --runs, give
// several builds separated by commas: they take turns, since the machine is
// shared, and the medians are printed at the end.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, normalize } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { args, launchProfile } from './lib.mjs';

const A = args(process.argv.slice(2), ['warm', 'profile', 'flat']);
const [dists, out] = A._;
if (!dists || !out) { console.error('usage: node tools/review/load.mjs <dist-dir[,dist-dir..]> <out.json> [--site a,b] [--net Mbit/s] [--rtt ms] [--cpu n] [--warm] [--runs n] [--flat] [--profile] [--query k=v&..] [--settle s]'); process.exit(2); }
const net = Number(A.net ?? 50), rtt = Number(A.rtt ?? 40), cpu = Number(A.cpu ?? 1), runs = Number(A.runs ?? 1);

// The server.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
const packed = new Map();
const pack = (file) => {
  if (!packed.has(file)) { const d = readFileSync(file); packed.set(file, brotliCompressSync(d, { params: { [constants.BROTLI_PARAM_QUALITY]: 3, [constants.BROTLI_PARAM_SIZE_HINT]: d.length } })); }
  return packed.get(file);
};
let dist = null; // the build being served
for (const d of dists.split(',')) for (const f of readdirSync(join(d, 'assets'))) if (/\.(glb|js)$/.test(f)) pack(join(d, 'assets', f)); // before anything is timed
// One line for every request: each sends a piece in turn as the line comes free.
const PIECE = 16384;
let free = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function send(res, status, head, body) {
  await wait(rtt);
  res.writeHead(status, { ...head, 'content-length': body.length });
  for (let at = 0; at < body.length && !res.destroyed; at += PIECE) {
    const piece = body.subarray(at, at + PIECE);
    if (net) {
      free = Math.max(performance.now() - 20, free) + (piece.length * 8) / (net * 1000);
      if (free > performance.now()) await wait(free - performance.now());
    }
    if (!res.write(piece)) await new Promise((r) => { const on = () => { res.off('drain', on).off('close', on); r(); }; res.on('drain', on).on('close', on); });
  }
  res.end();
}
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(dist, normalize(path.endsWith('/') ? `${path}index.html` : path));
  if (!file.startsWith(normalize(dist)) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  const ext = extname(file), type = TYPES[ext] ?? 'application/octet-stream';
  const head = { 'content-type': type, 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate' };
  if (['.html', '.js', '.glb', '.json', '.svg'].includes(ext)) send(res, 200, { ...head, 'content-encoding': 'br' }, pack(file));
  else send(res, 200, head, readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

// Runs before the page's own code: the status line's changes, long tasks, the first frames.
const watch = () => {
  const L = (window.__load = { stages: [], got: {}, tasks: [], ready: null, frames: [] });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) L.tasks.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] });
  if (window !== top) return; // the article panel's frame
  document.addEventListener('DOMContentLoaded', () => {
    const status = document.getElementById('status'), overlay = document.getElementById('overlay');
    const see = () => {
      const got = Number(status.textContent.match(/(\d+)%/)?.[1] ?? NaN);
      for (const p of [25, 50, 75, 100]) if (got >= p) L.got[p] ??= Math.round(performance.now());
      const text = status.textContent.replace(/\d+%/, 'n%'); if (L.stages.at(-1)?.[1] !== text) L.stages.push([Math.round(performance.now()), text]);
    };
    see();
    new MutationObserver(see).observe(status, { childList: true, characterData: true, subtree: true });
    new MutationObserver(() => {
      if (L.ready !== null || !overlay.classList.contains('ready')) return;
      L.ready = Math.round(performance.now());
      const f = () => { L.frames.push(Math.round(performance.now())); if (L.frames.length < 5) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }).observe(overlay, { attributes: true });
  });
};

const flat = () => {
  const G = WebGL2RenderingContext.prototype, { createShader, shaderSource } = G, kinds = new WeakMap();
  G.createShader = function (kind) { const s = createShader.call(this, kind); kinds.set(s, kind); return s; };
  G.shaderSource = function (s, text) { shaderSource.call(this, s, kinds.get(s) === this.FRAGMENT_SHADER ? '#version 300 es\nprecision mediump float;\nout vec4 c;\nvoid main() { c = vec4(0.5); }' : text); };
};
async function visit(context, site) {
  const page = await context.newPage();
  page.on('pageerror', (e) => { console.error(`page error: ${e.message}`); process.exitCode = 1; });
  await page.addInitScript(watch);
  if (A.flat) await page.addInitScript(flat);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const requests = new Map();
  let origin = null;
  const listen = (session, from) => {
    const key = (e) => `${from}${e.requestId}`;
    session.on('Network.requestWillBeSent', (e) => { origin ??= e.timestamp; requests.set(key(e), { url: e.request.url.replace(base, '').slice(0, 80), start: Math.round((e.timestamp - origin) * 1000), end: null, bytes: 0 }); });
    session.on('Network.responseReceived', (e) => { const r = requests.get(key(e)); if (r && (e.response.fromDiskCache || e.response.fromPrefetchCache)) r.cached = true; });
    session.on('Network.requestServedFromCache', (e) => { const r = requests.get(key(e)); if (r) r.cached = true; });
    session.on('Network.loadingFinished', (e) => { const r = requests.get(key(e)); if (r) { r.end = Math.round((e.timestamp - origin) * 1000); r.bytes = r.cached ? 0 : e.encodedDataLength; } });
  };
  listen(cdp, '');
  // What workers fetch is reported to them alone.
  let workers = 0;
  const calls = new Map();
  let call = 0;
  cdp.on('Target.attachedToTarget', ({ sessionId }) => {
    const from = `worker ${workers++} `, heard = {};
    listen({ on: (name, f) => { heard[name] = f; } }, from);
    calls.set(sessionId, heard);
    for (const method of ['Network.enable', 'Runtime.runIfWaitingForDebugger']) cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id: ++call, method }) }).catch(() => {});
  });
  cdp.on('Target.receivedMessageFromTarget', ({ sessionId, message }) => { const m = JSON.parse(message); calls.get(sessionId)?.[m.method]?.(m.params); });
  await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: false });
  if (A.profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  const u = new URL(base);
  u.searchParams.set('site', site);
  for (const [k, v] of new URLSearchParams(A.query ?? '')) u.searchParams.set(k, v);
  await page.goto(u.href, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__load?.frames.length >= 2, null, { timeout: 600000, polling: 100 });
  let profile = null;
  if (A.profile) ({ profile } = await cdp.send('Profiler.stop'));
  await page.waitForFunction(() => window.__app.world.busy() === 0, null, { timeout: Number(A.settle ?? 300) * 1000, polling: 200 });
  const settled = Math.round(await page.evaluate(() => performance.now()));
  const L = await page.evaluate(() => ({ ...window.__load, paint: Math.round(performance.getEntriesByType('paint').find((e) => e.name === 'first-contentful-paint')?.startTime ?? 0) }));
  await page.close();
  const before = L.tasks.filter(([at]) => at < L.ready);
  const list = [...requests.values()];
  const run = { site, paint: L.paint, stages: L.stages, got: L.got, ready: L.ready, firstFrame: L.frames[1], settled,
    blocked: { tasks: before.length, longest: Math.max(0, ...before.map((t) => t[1])), over: before.reduce((s, t) => s + t[1] - 50, 0) },
    MBtoReady: +(list.filter((r) => r.end !== null && r.end <= L.ready).reduce((s, r) => s + r.bytes, 0) / 1e6).toFixed(1),
    MB: +(list.reduce((s, r) => s + r.bytes, 0) / 1e6).toFixed(1), requests: list, tasks: L.tasks };
  if (profile) run.functions = functions(profile, L.ready);
  return run;
}

// Self and total time by function on the main thread.
function functions(profile) {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}:${n.callFrame.columnNumber}`;
  const self = {}, total = {};
  profile.samples.forEach((id, i) => {
    const dt = profile.timeDeltas[i] / 1000, me = name(nodes.get(id)), seen = new Set();
    self[me] = (self[me] ?? 0) + dt;
    for (let k = id; k !== undefined; k = parent.get(k)) { const s = name(nodes.get(k)); if (!seen.has(s)) { seen.add(s); total[s] = (total[s] ?? 0) + dt; } }
  });
  const top = (o, n) => Object.entries(o).filter(([k]) => !/^\((idle|root|program)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v)]);
  return { self: top(self, 30), total: top(total, 45) };
}

const show = (r, label) => {
  console.log(`\n${r.site} (${label}): ready ${r.ready} ms, first frame ${r.firstFrame}, settled ${r.settled}; card ${r.paint}; ${r.MBtoReady} MB to ready, ${r.MB} in all; blocked ${r.blocked.over} ms over 50 in ${r.blocked.tasks} tasks, longest ${r.blocked.longest}`);
  console.log(`  stages: ${r.stages.map(([t, s]) => `${t} ${s}`).join(' | ')}; loaded ${Object.entries(r.got).map(([p, t]) => `${p}% ${t}`).join(', ')}`);
  for (const q of r.requests.filter((q) => q.bytes > 2e4 || q.cached || /glb|manifest/.test(q.url))) console.log(`  ${String(q.start).padStart(6)} - ${String(q.end).padStart(6)}  ${q.cached ? ' cache' : `${(q.bytes / 1e6).toFixed(2).padStart(5)} MB`}  ${q.url}`);
  if (r.functions) { console.log('  self ms:'); for (const [k, v] of r.functions.self.slice(0, 18)) console.log(`    ${v}  ${k}`); console.log('  total ms:'); for (const [k, v] of r.functions.total.slice(0, 30)) console.log(`    ${v}  ${k}`); }
};
const all = [];
for (const site of (A.site ?? 'ollantaytambo,machu-picchu').split(',')) {
  for (let i = 0; i < runs * dists.split(',').length; i++) {
    dist = dists.split(',')[i % dists.split(',').length];
    const build = basename(dist);
    const dir = mkdtempSync(join(tmpdir(), 'load-'));
    const context = await launchProfile(dir, { width: 320, height: 180 });
    const cold = await visit(context, site);
    all.push({ build, cache: 'cold', ...cold }); show(cold, `${build}, cold`);
    if (A.warm) { const warm = await visit(context, site); all.push({ build, cache: 'warm', ...warm }); show(warm, `${build}, warm`); }
    await context.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
if (runs > 1) {
  const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  console.log('\nmedians, ms (range):');
  for (const key of new Set(all.map((r) => `${r.site}, ${r.cache}, ${r.build}`))) {
    const rows = all.filter((r) => `${r.site}, ${r.cache}, ${r.build}` === key);
    const col = (f) => { const v = rows.map(f); return `${mid([...v])} (${Math.min(...v)}-${Math.max(...v)})`; };
    console.log(`  ${key}: ready ${col((r) => r.ready)}, first frame ${col((r) => r.firstFrame)}, settled ${col((r) => r.settled)}, blocked ${col((r) => r.blocked.over)}, longest ${col((r) => r.blocked.longest)}`);
  }
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ net, rtt, cpu, query: A.query ?? '', runs: all }, null, 1));
server.close();
