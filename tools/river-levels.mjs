// The region's rivers as one falling line each: data/regions/urubamba/river.json,
// which every ground they cross reads (tools/bake/river.mjs), so that the water
// goes on from the corridor into a site's tile without a step.
//
//   node tools/river-levels.mjs [chinchero]
//
// The course is OpenStreetMap's. The 30 m elevation model follows the crowns
// and walls of the gorge where it is narrow, so along the river it climbs and
// falls by tens of metres; the level is the falling line through its low
// points (isotonic regression with unequal weights). In a site's tile the
// ground is the site's own (woods lowered, summits set), asked of its bake.
// With a region beside it, that region's own stretch, which ends at the point
// and the level the first begins with (data/regions/<region>/river.json).
// Parameters: src/shared/params/river.js.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, writeSync } from 'node:fs';

const asked = process.argv[2] === '--heights' ? process.argv[3] : null;
if (asked) { // a child, started with the site's environment: its ground at the points given on standard input
  console.log = () => {};
  const { nat } = (await import(`./bake/sites/${asked}.mjs`)).siteParts({ LOD: {}, only: 'base' });
  const out = Buffer.from(JSON.stringify(JSON.parse(readFileSync(0, 'utf8')).map(([x, z]) => +nat(x, z).toFixed(2))));
  for (let i = 0; i < out.length;) i += writeSync(1, out, i);
  process.exit(0);
}

const AT = process.argv[2] ?? 'urubamba';
process.env.BAKE_SITE = AT;
const { frameToLonLat, lonLatToFrame, regionBox, REGIONS, siteFrame, SITES, tileHalf } = await import('../src/shared/config.js');
const { HeightField } = await import('../src/shared/heightfield.js');
const { values } = await import('../src/shared/params/index.js');
const { RIVER } = await import('../src/shared/params/river.js');
const { readHeights } = await import('./bake/region.mjs');
const P = values(RIVER), C = P.channel, STEP = 6, EVERY = 2, REGION = REGIONS[AT], box = regionBox(REGION);
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const { meta, heights } = readHeights(`data/regions/${AT}`), corridor = new HeightField(heights, meta);

/** The ways joined end to end, every STEP m where they lie in the region's box, corners rounded off. */
function course(ways) {
  const all = ways.map((w) => w.coords.map(([lat, lon]) => lonLatToFrame(REGION.origin, lon, lat)));
  const same = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.6;
  const line = all.splice(all.findIndex((w) => !all.some((o) => o !== w && same(o.at(-1), w[0]))), 1)[0];
  for (let i; (i = all.findIndex((w) => same(w[0], line.at(-1)))) >= 0;) line.push(...all.splice(i, 1)[0].slice(1));
  const out = [];
  let left = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z);
    for (; left < l; left += STEP) out.push({ x: a.x + ((b.x - a.x) * left) / l, z: a.z + ((b.z - a.z) * left) / l });
    left -= l;
  }
  const inBox = (p) => p.x > box.x0 && p.x < box.x1 && p.z > box.z0 && p.z < box.z1;
  let pts = out.slice(out.findIndex(inBox), out.findLastIndex(inBox) + 1);
  for (let k = 0; k < 3; k++) pts = pts.map((p, i) => (i && i + 1 < pts.length ? { x: (pts[i - 1].x + 2 * p.x + pts[i + 1].x) / 4, z: (pts[i - 1].z + 2 * p.z + pts[i + 1].z) / 4 } : p));
  return pts;
}

/** The ground at region points: the sites' own in their tiles, the corridor's elsewhere. */
function groundAt(pts) {
  const out = pts.map(([x, z]) => corridor.heightAt(x, z));
  for (const id of REGION.members) {
    const f = siteFrame(id, REGION), h = tileHalf(SITES[id]) - 1, mine = [];
    pts.forEach(([x, z], i) => { const lx = (x - f.x) / f.scaleX, lz = z - f.z; if (Math.max(Math.abs(lx), Math.abs(lz)) < h) mine.push([lx, lz, i]); });
    if (!mine.length) continue;
    const run = spawnSync(process.execPath, [new URL(import.meta.url).pathname, '--heights', id], { input: JSON.stringify(mine), maxBuffer: 1 << 28,
      env: { ...process.env, BAKE_SITE: id, BAKE_TERRAIN: SITES[id].terrain2 ? 'v2' : 'v1' } });
    if (run.status) { process.stderr.write(run.stderr); process.exit(1); }
    JSON.parse(run.stdout).forEach((y, k) => { out[mine[k][2]] = y; });
  }
  return out;
}

const mean = (v, r) => { const sum = [0], n = v.length; for (const q of v) sum.push(sum.at(-1) + q); return v.map((_, i) => { const m = Math.min(r, i, n - 1 - i); return (sum[i + m + 1] - sum[i - m]) / (2 * m + 1); }); };

/** The falling line nearest to `h` in squares, what lies under it weighing (1 − low) and what lies over it `low`, by the kind of river; `least` the drop asked over each step. */
function falling(h, side, least) {
  const low = P.level.low[side];
  const drop = [0]; for (const d of least) drop.push(drop.at(-1) + d);
  const y = h.map((v, i) => v + drop[i]);
  let fit = y.slice();
  for (let it = 0; it < 40; it++) {
    const blocks = []; // pool adjacent violators
    for (let i = 0; i < y.length; i++) {
      const w = y[i] > fit[i] ? low : 1 - low;
      blocks.push([w * y[i], w, 1]);
      while (blocks.length > 1 && blocks.at(-1)[0] / blocks.at(-1)[1] > blocks.at(-2)[0] / blocks.at(-2)[1]) { const b = blocks.pop(), a = blocks.at(-1); for (const k of [0, 1, 2]) a[k] += b[k]; }
    }
    fit = blocks.flatMap(([s, w, m]) => new Array(m).fill(s / w));
  }
  const r = Math.round(P.level.ease[side] / STEP / 2); // evened by a running mean, twice: it still falls
  return mean(mean(fit, r), r).map((v, i) => v - drop[i]);
}
/** The fall about each point over 3 km, m a metre. */
const slopes = (y) => y.map((_, i) => { const a = Math.max(0, i - 250), b = Math.min(y.length - 1, i + 250); return (y[a] - y[b]) / ((b - a) * STEP); });

const OSM = JSON.parse(readFileSync(`data/regions/${AT}/osm/waterways.json`, 'utf8')).ways;
const goesOn = REGION.beside ? JSON.parse(readFileSync(`data/regions/${REGION.beside}/river.json`, 'utf8')).lines[0].points[0] : null;
const RIVERS = goesOn ? [{ id: 'urubamba', label: 'Río Urubamba', ways: OSM.filter((w) => ['Río Urubamba', 'Río Vilcanota'].includes(w.tags.name)) }] : [
  { id: 'urubamba', label: 'Río Urubamba', ways: OSM.filter((w) => w.tags.name === 'Río Urubamba') },
  // From above the trail's bridge over it to its mouth.
  { id: 'kusichaka', label: 'Río Kusichaka', ways: OSM.filter((w) => w.id === 342852456), from: -13.2592, into: 'urubamba' },
];
const lines = RIVERS.map((r) => {
  let pts = course(r.ways);
  if (goesOn) pts.push({ x: goesOn[0], z: goesOn[1] });
  if (r.from) pts = pts.slice(pts.findIndex((p) => frameToLonLat(REGION.origin, p.x, p.z).lat > r.from));
  return { ...r, pts };
});
const probes = [], ask = lines.map(({ pts }) => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
  return [-16, -8, 0, 8, 16].map((d) => probes.push([p.x + nx * d, p.z + nz * d]) - 1);
}));
const H = groundAt(probes), done = {};
const out = lines.map(({ id, label, into, pts }, q) => {
  const low = ask[q].map((k) => Math.min(...k.map((i) => H[i])));
  const side = into ? 1 : 0, free = falling(low, side, low.slice(1).map(() => 0)), s0 = slopes(free);
  let y = falling(low, side, s0.slice(1).map((s) => STEP * Math.min(P.level.fall[1], P.level.fall[0] * s)));
  if (into) { // steep and narrow: it stands nowhere over the model's low points, which its valley's works are built to
    let m = Infinity;
    const r = Math.round(30 / STEP), under = y.map((v, i) => (m = Math.min(m, v, low[i])));
    y = mean(under, r).map((v, i) => Math.min(v, under[Math.max(0, i - 2)])); m = Infinity; y = y.map((v) => (m = Math.min(m, v)));
  }
  if (into) { // it ends at the level of the river it runs into
    const m = pts.at(-1), to = done[into].reduce((a, p) => (Math.hypot(p.x - m.x, p.z - m.z) < Math.hypot(a.x - m.x, a.z - m.z) ? p : a)).y;
    const n = y.length; y = y.map((v, i) => { const t = smooth(((n - 1 - i) * STEP) / 150); return to + Math.max(0.0005 * (n - 1 - i) * STEP, v - to) * t; });
  }
  if (goesOn) { const by = goesOn[2] - y.at(-1), n = y.length; console.log(`the level at the seam: ${y.at(-1).toFixed(1)}, taken to ${goesOn[2]}`); y = y.map((v, i) => v + by * smooth(1 - ((n - 1 - i) * STEP) / 2500)); }
  const s = slopes(y), wide = (i, k) => { const t = smooth((s[i] - P.slopes[0]) / (P.slopes[1] - P.slopes[0])); return (into ? C.side[k] : C.valley[k] + ([C.width, C.water][k] - C.valley[k]) * t) / 2; };
  done[id] = pts.map((p, i) => ({ ...p, y: y[i] }));
  const over = low.map((v, i) => v - y[i]);
  console.log(`${label}: ${((pts.length * STEP) / 1000).toFixed(1)} km, from ${y[0].toFixed(0)} to ${y.at(-1).toFixed(0)} m; the model's low points stand up to ${Math.max(...over).toFixed(0)} m over it and ${Math.max(0, -Math.min(...over)).toFixed(0)} m under it`);
  return { id, label, points: pts.map((p, i) => [+p.x.toFixed(1), +p.z.toFixed(1), +y[i].toFixed(2), +wide(i, 0).toFixed(1), +wide(i, 1).toFixed(1)]).filter((_, i) => i % EVERY === 0 || i === pts.length - 1) };
});
const ABOUT = ('The rivers of the region, down their course: [x, z (m, the region\'s frame), level of the water (m), half its channel, half its water (m)]. Made by tools/river-levels.mjs from OpenStreetMap (© OpenStreetMap contributors, ODbL) and the Copernicus elevation model; not edited by hand.');
writeFileSync(`data/regions/${AT}/river.json`, `{"about": ${JSON.stringify(ABOUT)},\n"lines": [\n${out.map((l) => JSON.stringify(l)).join(',\n')}\n]}\n`);
