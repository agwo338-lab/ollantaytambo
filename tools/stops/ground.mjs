// The model's ground under a stop plan: the site tile's heights with the
// forest lowered as terrain v2 lowers it (Machu Picchu's tile), else the
// corridor's 45 m grid. Sub-grid relief and the roads' benches are left out.
//   node tools/stops/ground.mjs [--write] [--list] data/regions/urubamba/stops/x.json ...
// --write puts the summary into each plan's `ground` block; --grid <file> writes
// the ground 100 m about the first plan's origin instead, every 2 m of the plan's
// frame ({ u0, v0, s, n, m, y }), for scripts that lay a plan out (winay_wayna.py).
import { writeFileSync } from 'node:fs';
process.env.BAKE_SITE = 'machu-picchu';
const { SITES, lonLatToFrame, tileHalf } = await import('../../src/shared/config.js');
const { HeightField } = await import('../../src/shared/heightfield.js');
const { readHeights } = await import('../bake/region.mjs');
const { forestCorrection } = await import('../bake/terrain2/index.mjs');
const { load, toLonLat, outlineOf, centroid } = await import('./plan.mjs');

const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); return i >= 0 && !!args.splice(i, 1); };
const write = flag('--write'), list = flag('--list'), gi = args.indexOf('--grid'), grid = gi >= 0 ? args.splice(gi, 2)[1] : null;

const site = SITES['machu-picchu'];
const mp = readHeights('data/sites/machu-picchu'), cor = readHeights('data/regions/urubamba');
const low = forestCorrection(mp.heights, mp.meta, () => 1e9);
const tile = new HeightField(low.heights, mp.meta), raw = new HeightField(mp.heights, mp.meta), corridor = new HeightField(cor.heights, cor.meta);
const R = SITES.ollantaytambo.origin, half = tileHalf(site);

function at(plan, p) {
  const { lon, lat } = toLonLat(plan, p);
  const a = lonLatToFrame(site.origin, lon, lat);
  if (Math.abs(a.x) < half && Math.abs(a.z) < half) return { y: tile.heightAt(a.x, a.z), raw: raw.heightAt(a.x, a.z), in: 'tile', x: a.x, z: a.z };
  const b = lonLatToFrame(R, lon, lat);
  const y = corridor.heightAt(b.x, b.z);
  return { y, raw: y, in: 'corridor', x: b.x, z: b.z };
}

/** The grid's bounds for a plan that reaches further: 70 m about what the plan's `extent` [u0, v0, u1, v1] gives. */
const gridBox = (plan) => { const e = plan.extent; return e ? { u0: e[0] - 70, v0: e[1] - 70, n: Math.ceil((e[2] - e[0] + 140) / 2) + 1, m: Math.ceil((e[3] - e[1] + 140) / 2) + 1 } : {}; };

if (grid) {
  // (A stop on the corridor's coarse ground is a town with its fields: a wider grid, no finer than that ground needs.)
  const plan = load(args[0]), wide = plan.frame === 'urubamba', G = wide ? { u0: -260, v0: -260, s: 4, n: 151, m: 161, y: [] } : { u0: -100, v0: -100, s: 2, n: 121, m: 101, y: [], ...gridBox(plan) };
  for (let j = 0; j < G.m; j++) for (let i = 0; i < G.n; i++) G.y.push(+at(plan, [G.u0 + i * G.s, G.v0 + j * G.s]).y.toFixed(wide ? 2 : 1));
  writeFileSync(grid, JSON.stringify(G)); args.length = 0;
}

const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const file of args) {
  const plan = load(file);
  const o = at(plan, [0, 0]);
  const rows = [];
  const add = (id, p, level) => rows.push({ id, level: plan.origin.datum + level, ground: at(plan, p).y });
  for (const b of plan.buildings ?? []) add(b.id, centroid(outlineOf(b)), b.floor);
  for (const f of plan.floors ?? []) add(f.id, centroid(outlineOf(f)), f.y);
  for (const w of plan.walls ?? []) {
    const i = Math.floor(w.line.length / 2);
    if (w.kind === 'terrace') add(w.id, w.line[i], Array.isArray(w.head) ? w.head[i] : w.head);
  }
  const diff = rows.map((r) => r.ground - r.level);
  const off = med(diff);
  const res = diff.map((d) => d - off);
  const rms = Math.sqrt(res.reduce((s, d) => s + d * d, 0) / res.length);
  // Fall of the model's ground and of the plan across the items.
  const span = (a) => Math.max(...a) - Math.min(...a);
  // Slope of the model's ground over 30 m round the origin.
  const g = (du, dv) => at(plan, [du, dv]).y;
  const slope = Math.atan(Math.hypot(g(15, 0) - g(-15, 0), g(0, 15) - g(0, -15)) / 30) * 180 / Math.PI;
  const summary = {
    model: o.in === 'tile' ? 'machu-picchu tile, 30 m DEM with the forest lowered' : 'urubamba corridor, 45 m DEM',
    frameXZ: [Math.round(o.x), Math.round(o.z)],
    atOrigin: +o.y.toFixed(1), surfaceModelAtOrigin: +o.raw.toFixed(1), datum: plan.origin.datum,
    slopeDeg: Math.round(slope), medianGroundMinusPlan: +off.toFixed(1), rmsAfterShift: +rms.toFixed(1),
    worstAfterShift: +Math.max(...res.map(Math.abs)).toFixed(1),
    fallModel: +span(rows.map((r) => r.ground)).toFixed(1), fallPlan: +span(rows.map((r) => r.level)).toFixed(1),
  };
  console.log(plan.id, JSON.stringify(summary));
  if (list) for (const r of rows) console.log(`  ${r.id.padEnd(22)} plan ${r.level.toFixed(1)}  ground ${r.ground.toFixed(1)}  ${(r.ground - r.level - off).toFixed(1)}`);
  if (write) { plan.ground = summary; writeFileSync(file, fmt(plan) + '\n'); }
}

// One item a line, so that the plans read and diff.
function fmt(plan) {
  const parts = Object.entries(plan).map(([k, v]) => (Array.isArray(v)
    ? ` ${JSON.stringify(k)}: [\n${v.map((e) => `  ${JSON.stringify(e)}`).join(',\n')}\n ]`
    : ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`));
  return `{\n${parts.join(',\n')}\n}`;
}
