// The map (M) in use, in a browser: opens it, wheels, drags, flies to a site
// and closes it, photographs it at several places and zooms, and measures the
// main thread while it moves.
//
//   node tools/review/map.mjs <outdir> [--url http://localhost:5173/] [--site ollantaytambo] [--scale 1] [--size 1280x720] [--shots only|none]
//
// Main-thread time a frame is Chromium's own count (Performance.getMetrics:
// task, script, layout and style time over the gesture, divided by the frames
// the page was given); `longest` is the longest single task that held it (the
// browser reports those over 50 ms). Drawing here is in software, on a thread of its own
// but on the same cores: compare two builds, do not read frame rates.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { args, enter, launch } from './lib.mjs';

const A = args();
const [outdir] = A._;
if (!outdir) {
  console.error('usage: node tools/review/map.mjs <outdir> [--url U] [--scale N] [--size WxH] [--shots only|none]');
  process.exit(2);
}
mkdirSync(outdir, { recursive: true });
const [width, height] = String(A.size ?? '1280x720').split('x').map(Number);
const url = new URL(A.url ?? 'http://localhost:5173/');
url.searchParams.set('site', A.site ?? 'ollantaytambo');

const browser = await launch();
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(A.scale ?? 1) });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.error(`page error: ${e.message}`); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.error(`console: ${m.text()}`); } });
await page.goto(url.href, { waitUntil: 'commit' });
await enter(page);
await page.waitForFunction(() => !window.__app.world.busy(), null, { timeout: 300000, polling: 500 });
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));

const out = {};
// Runs a gesture and says what it cost the main thread a frame.
async function measure(name, gesture) {
  await page.evaluate(() => {
    const s = (window.__frames = { n: 0, gaps: [], last: 0, on: true });
    const f = (t) => { if (!s.on) return; if (s.last) s.gaps.push(t - s.last); s.last = t; s.n++; requestAnimationFrame(f); };
    requestAnimationFrame(f);
    s.long = 0;
    s.watch = new PerformanceObserver((l) => { for (const e of l.getEntries()) s.long = Math.max(s.long, e.duration); });
    s.watch.observe({ type: 'longtask' });
    s.drawn = window.__app.renderer.info.render.frame;
  });
  const a = await metrics();
  await gesture();
  const b = await metrics();
  const f = await page.evaluate(() => { const s = window.__frames; s.on = false; s.watch.disconnect(); return { n: s.n, long: s.long, scene: window.__app.renderer.info.render.frame - s.drawn, gaps: s.gaps.sort((p, q) => p - q) }; });
  const per = (k) => ((b[k] - a[k]) * 1000) / f.n, q = (p) => f.gaps[Math.floor(p * (f.gaps.length - 1))] ?? 0;
  out[name] = { frames: f.n, task: per('TaskDuration'), script: per('ScriptDuration'), layout: per('LayoutDuration') + per('RecalcStyleDuration'), layouts: (b.LayoutCount - a.LayoutCount) / f.n, p50: q(0.5), p95: q(0.95), max: q(1), longest: f.long, sceneDraws: f.scene };
  const r = out[name];
  console.log(`${name.padEnd(12)} ${r.frames} frames; main thread ${r.task.toFixed(2)} ms a frame (script ${r.script.toFixed(2)}, layout and style ${r.layout.toFixed(2)}); interval ${r.p50.toFixed(1)} ms, p95 ${r.p95.toFixed(1)}, max ${r.max.toFixed(1)}; longest task ${r.longest ? `${r.longest} ms` : 'under 50 ms'}; scene drawn ${r.sceneDraws} times`);
}
const shot = async (name) => { await page.waitForTimeout(700); await page.screenshot({ path: join(outdir, `${name}.png`), timeout: 120000 }); };
const cx = width / 2, cy = height / 2;
const wheel = async (dy, n) => { for (let i = 0; i < n; i++) { await page.mouse.wheel(0, dy); await page.waitForTimeout(16); } };

if (A.shots !== 'only') await measure('open', async () => { await page.keyboard.press('KeyM'); await page.waitForTimeout(3000); });
else await page.keyboard.press('KeyM');
await page.waitForTimeout(3000);
if (A.shots !== 'none') await shot('open');
if (A.shots !== 'only') {
  await page.mouse.move(cx + 80, cy - 40);
  await measure('still', () => page.waitForTimeout(2000));
  await measure('zoom out', async () => { await wheel(60, 60); await page.waitForTimeout(400); });
  await measure('drag wide', async () => {
    await page.mouse.down();
    for (let i = 0; i < 90; i++) { await page.mouse.move(cx + 80 + 160 * Math.sin(i / 14), cy - 40 + 90 * Math.sin(i / 9)); await page.waitForTimeout(16); }
    await page.mouse.up();
  });
  await measure('zoom in', async () => { await wheel(-60, 60); await page.waitForTimeout(400); });
  await measure('drag near', async () => {
    await page.mouse.down();
    for (let i = 0; i < 90; i++) { await page.mouse.move(cx + 80 + 160 * Math.sin(i / 14), cy - 40 + 90 * Math.sin(i / 9)); await page.waitForTimeout(16); }
    await page.mouse.up();
  });
}
// Places: [name, lon, lat, px per degree].
if (A.shots !== 'none') {
  const go = await page.evaluate(() => typeof window.__app.andesMap.look === 'function');
  if (go) {
    for (const [name, lon, lat, scale] of [['empire', -72, -16, 16], ['peru', -75, -11.5, 60], ['altiplano', -70.5, -15.3, 150], ['cusco-region', -72.3, -13.4, 420],
      ['valley', -72.4, -13.24, 1500], ['machu-picchu', -72.52, -13.19, 5000], ['chile', -70.3, -30.5, 90], ['quito', -78.6, -1, 150]]) {
      await page.evaluate((v) => window.__app.andesMap.look(...v), [lon, lat, scale]);
      await shot(name);
    }
  }
}
// The other site: hovered, picked and travelled to; then the map again, and closed.
if (await page.evaluate(() => typeof window.__app.andesMap.markOf === 'function')) {
  const other = url.searchParams.get('site') === 'machu-picchu' ? 'ollantaytambo' : 'machu-picchu';
  const active = () => page.evaluate(() => window.__app.world.active.id);
  const again = async () => { await page.keyboard.press('KeyM'); await page.waitForTimeout(600); };
  await again(); await again(); // closed and opened, so that it stands at the player
  await page.waitForTimeout(1500);
  const mark = () => page.evaluate((id) => window.__app.andesMap.markOf(id), other);
  await page.mouse.move(...await mark());
  if (A.shots !== 'none') await shot('hover');
  await page.mouse.click(...await mark());
  if (A.shots !== 'none') { await page.waitForTimeout(1500); await shot('picked'); }
  await measure('fly to', async () => { await page.click(`#map [data-site="cusco"] > button`); await page.waitForTimeout(2000); });
  await page.click(`#map [data-site="${other}"] > button`);
  await page.waitForTimeout(1500);
  await page.click('#map .map-card .go');
  await page.waitForFunction((id) => window.__app.world.active.id === id && document.getElementById('map').hidden, other, { timeout: 60000 });
  console.log(`travelled to ${await active()}`);
  await again();
  await page.waitForTimeout(1500);
  if (A.shots !== 'none') await shot('arrived');
  // A smaller place: hovered, picked, travelled to.
  const place = () => page.evaluate(() => window.__app.andesMap.markOf('Yucay'));
  await page.evaluate(() => window.__app.andesMap.look(-72.08, -13.33, 4000));
  await page.waitForTimeout(1200);
  await page.mouse.move(...await place());
  if (A.shots !== 'none') await shot('place-hover');
  await page.mouse.click(...await place());
  await page.waitForTimeout(500);
  if (A.shots !== 'none') await shot('place-card');
  await page.click('#map .map-card .go');
  await page.waitForFunction(() => !document.body.classList.contains('arriving'), null, { timeout: 120000 });
  console.log(`at Yucay: ${await page.evaluate(() => JSON.stringify(window.__app.player.position))}`);
  if (A.shots !== 'none') await shot('place');
  await again();
  await page.waitForTimeout(1500);
  await measure('close', async () => { await page.click('#map .map-close'); await page.waitForTimeout(800); });
  console.log(`closed: map ${await page.evaluate(() => (window.__app.andesMap.open || !document.getElementById('map').hidden ? 'STILL SHOWN' : 'away'))}`);
}
writeFileSync(join(outdir, 'map.json'), `${JSON.stringify(out, null, 1)}\n`);
await browser.close();
process.exit(errors.length ? 1 : 0);
