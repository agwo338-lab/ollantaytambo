// Where the map (M) puts the player down beside the smaller places
// (`stand` in src/landmarks.js): in the viewer itself, tries points on the
// roads and ways round each place, then on the open ground, and keeps the one
// with level, unroofed ground, room about the body and the best view of the
// place. Prints the entries and photographs what one sees on arriving.
//
//   node tools/review/stands.mjs <outdir> [--url http://localhost:5173/] [--only "Yucay,Pumamarka"] [--check]
//
// --check: travels to the stands as they are, and only photographs them.
import { globSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REGIONS, frameToLonLat } from '../../src/shared/config.js';
import { args, enter, launch } from './lib.mjs';

const A = args(process.argv.slice(2), ['check']);
const [outdir] = A._;
if (!outdir) { console.error('usage: node tools/review/stands.mjs <outdir> [--url U] [--only a,b] [--check]'); process.exit(2); }
mkdirSync(outdir, { recursive: true });

// Every road and way, in degrees.
const lines = [];
for (const f of globSync('data/{regions,sites}/*/features/inca-roads.geojson')) for (const g of JSON.parse(readFileSync(f)).features) if (g.geometry.type === 'LineString') lines.push(g.geometry.coordinates.map(([a, b]) => [a, b]));
for (const f of globSync('data/regions/*/villages/*.json')) {
  const v = JSON.parse(readFileSync(f)), o = REGIONS.urubamba.origin;
  if (REGIONS[v.frame] || v.frame === 'ollantaytambo') for (const w of [...(v.ways ?? []).filter((q) => !q.id?.startsWith('door')), ...(v.paths ?? [])]) lines.push(w.line.map(([x, z]) => { const { lon, lat } = frameToLonLat(o, x, z); return [lon, lat]; }));
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.error(`page error: ${e.message}`));
const url = new URL(A.url ?? 'http://localhost:5173/');
url.searchParams.set('site', 'ollantaytambo'); url.searchParams.set('res', 'fixed');
await page.goto(url.href, { waitUntil: 'commit' });
await enter(page);
const names = await page.evaluate(async () => { window.__marks = Object.entries((await import('/src/landmarks.js')).LANDMARKS).flatMap(([id, l]) => l.filter((s) => s.about).map((s) => ({ ...s, id, spot: true }))); return window.__marks.map((s) => s.name); });
const only = A.only?.split(',');
for (const name of names.filter((n) => !only || only.includes(n))) {
  await page.evaluate(({ name, check }) => { const s = window.__marks.find((m) => m.name === name); window.__app.travelTo(check ? s : { ...s, stand: null }); }, { name, check: !!A.check });
  await page.waitForFunction(() => !document.body.classList.contains('arriving'), null, { timeout: 120000, polling: 300 });
  if (!A.check) {
    const got = await page.evaluate(async ({ name, lines }) => {
      const C = await import('/src/shared/config.js'), app = window.__app, m = window.__marks.find((q) => q.name === name), rec = app.world.records.get(m.id);
      const to = ([lon, lat]) => { const p = C.lonLatToFrame(C.SITES[m.id].origin, lon, lat), f = app.world.toFrame(rec, p.x, p.z); return [f.x, f.z]; };
      const c = to([m.lon, m.lat]), g = (x, z) => app.groundAt(x, z, 10000), gc = g(...c) ?? app.player.position.y;
      const on = [], off = [];
      for (const l of lines) for (let i = 1; i < l.length; i++) {
        if (Math.abs(l[i][0] - m.lon) > 0.004 || Math.abs(l[i][1] - m.lat) > 0.004) continue;
        const a = to(l[i - 1]), b = to(l[i]), n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
        for (let k = 0; k < n; k++) on.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
      }
      for (let r = 10; r <= 150; r += 7) for (let k = 0; k < 32; k++) off.push([c[0] + r * Math.cos(k * Math.PI / 16), c[1] + r * Math.sin(k * Math.PI / 16)]);
      let best = null;
      const judge = (p, bonus) => {
        const d = Math.hypot(p[0] - c[0], p[1] - c[1]);
        if (d < 8 || d > 170) return;
        const y = g(...p);
        if (y === null) return;
        for (const [r, most] of [[0.6, 0.3], [1.4, 0.6], [3, 2]]) for (let k = 0; k < 8; k++) { const h = g(p[0] + r * Math.cos(k * Math.PI / 4), p[1] + r * Math.sin(k * Math.PI / 4)); if (h === null || Math.abs(h - y) > most) return; }
        // The sight line to a few points across the place, a little over their ground; what stands close before the eye counts double.
        let seen = 0, n = 0;
        for (const side of [-0.35, -0.18, 0, 0.18, 0.35]) {
          const q = [c[0] - (c[1] - p[1]) * side, c[1] + (c[0] - p[0]) * side], e = y + 1.65, t1 = Math.max(gc, g(...q) ?? gc) + 1.5;
          let clear = 1;
          for (let t = 0.08; t < 0.95; t += 0.06) { const h = g(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t); if (h !== null && h > e + (t1 - e) * t) { clear = t * 0.7; break; } }
          seen += clear; n++;
        }
        const s = seen / n + bonus - Math.abs(Math.log(d / 55)) * 0.25 + Math.max(-0.2, Math.min(0.25, (y - gc) * 0.02));
        if (!best || s > best.s) best = { s, p, d, y, road: bonus > 0 };
      };
      for (const p of on) judge(p, 0.25);
      for (const p of off) judge(p, 0);
      if (!best) return null;
      const l = app.world.toLocal(rec, ...best.p), q = C.frameToLonLat(C.SITES[m.id].origin, l.x, l.z);
      app.travelTo({ ...m, stand: [q.lat, q.lon] });
      return { stand: [+q.lat.toFixed(6), +q.lon.toFixed(6)], s: +best.s.toFixed(2), d: Math.round(best.d), up: +(best.y - gc).toFixed(1), road: best.road };
    }, { name, lines });
    console.log(name, JSON.stringify(got));
    await page.waitForFunction(() => !document.body.classList.contains('arriving'), null, { timeout: 120000, polling: 300 });
  }
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(outdir, `${name.replace(/[^\p{L}]+/gu, '-')}.png`), timeout: 120000 });
}
await browser.close();
