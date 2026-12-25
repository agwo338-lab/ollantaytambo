// Lays out the villages of common people between the upper Urubamba valley and
// Cusco and writes their plans (data/regions/chinchero/villages/*.json):
//
//     node tools/villages/valley.mjs
//
// KNOWN are places that surveys, excavations or early documents name; what
// their sources say of kind, size and number is kept, the single houses are
// laid out by rule on the elevation model. HAMLETS fill the land between them
// by rule alone (slope, water, height, distance from each other) and are
// marked as a choice. Paths follow the easiest way over the slope to the Inca
// road. Coordinates are metres of the region's frame (x east, z south).
// Sources and rules: research/empire/2026-12-24-common-people-of-the-valley-and-cusco.md.

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { lonLatToFrame, memberTile, regionBox, REGIONS } from '../../src/shared/config.js';
import { HeightField } from '../../src/shared/heightfield.js';
import { inRing, walk } from '../bake/village/ground.mjs';
import { readHeights } from '../bake/region.mjs';
import { bendRound, dist, gapped, leadRound, lerp, random, round } from './kit.mjs';
import { villageRules } from './rules.mjs';
import { easiest, near } from './ways.mjs';

const REGION = REGIONS.chinchero, DIR = 'data/regions/chinchero', OUT = `${DIR}/villages`, BOX = regionBox(REGION), ARTICLE = 'villages-of-common-people';
const { meta, heights } = readHeights(DIR), hf = new HeightField(heights, meta), S = meta.spacing, X0 = meta.originX, Z0 = meta.originZ;
const read = (f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')), at = (lat, lon) => { const p = lonLatToFrame(REGION.origin, lon, lat); return [p.x, p.z]; };
const tile = memberTile('cusco', REGION);

// --- The land ----------------------------------------------------------------------------------------------------------
const roadLines = read('features/inca-roads.geojson').features.map((f) => f.geometry.coordinates.map(([lon, lat]) => at(lat, lon))), lakes = read('osm/lakes.json').lakes.map((l) => l.ring.map(([lat, lon]) => at(lat, lon)));
const toRoad = near(roadLines, 60), toStream = near(read('osm/waterways.json').ways.filter((w) => w.tags.waterway === 'stream').map((w) => w.coords.map(([lat, lon]) => at(lat, lon))), 300), toRiver = near(read('river.json').lines.map((l) => l.points.map((p) => [p[0], p[1]])), 260), toLake = near(lakes.map((r) => [...r, r[0]]), 300);
const rims = lakes.map((r) => ({ r, x0: Math.min(...r.map((p) => p[0])), x1: Math.max(...r.map((p) => p[0])), z0: Math.min(...r.map((p) => p[1])), z1: Math.max(...r.map((p) => p[1])) })), inLake = (x, z) => rims.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inRing(b.r, x, z)), H = (x, z) => hf.heightAt(x, z);
/** The hill's broad form, and its fall: the way up and m a metre. */
const smoothed = new HeightField(Float32Array.from(heights, (h, i) => { const n = meta.width, u = i % n, v = Math.floor(i / n); let t = 0, w = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (u + a >= 0 && u + a < n && v + b >= 0 && v + b < meta.height) { const k = (2 - Math.abs(a)) * (2 - Math.abs(b)); t += k * heights[i + a + b * n]; w += k; } return t / w; }), meta), broad = (x, z) => smoothed.heightAt(x, z);
const fall = (x, z) => { const u = (broad(x + 20, z) - broad(x - 20, z)) / 40, v = (broad(x, z + 20) - broad(x, z - 20)) / 40, s = Math.hypot(u, v) || 1e-6; return { up: [u / s, v / s], s }; };
const inLand = (x, z, m) => x > BOX.x0 + m && x < BOX.x1 - m && z > BOX.z0 + m && z < BOX.z1 - m && !(x > tile.x0 - m && x < tile.x1 + m && z > tile.z0 - m && z < tile.z1 + m);
const dry = (x, z) => toStream(x, z) > 12 && toRoad(x, z) > 12 && toLake(x, z) > 40 && !inLake(x, z);

const { contour, climb, blank, count, rows, yards, land, corral, doorsteps, trees, patchOf } = villageRules({ H, fall, dry, inLand, toRoad, toLake, toStream, inLake, S, X0, Z0 });
const patches = [];
const clearPatch = (g) => {
  for (const q of patches) if (g.x0 < q.x1 + 2 * S && g.x1 > q.x0 - 2 * S && g.z0 < q.z1 + 2 * S && g.z1 > q.z0 - 2 * S) return 'another';
  if (!inLand(g.x0, g.z0, 100) || !inLand(g.x1, g.z1, 100) || !inLand(g.x0, g.z1, 100) || !inLand(g.x1, g.z0, 100)) return 'edge';
  for (let x = g.x0 - S; x <= g.x1 + S; x += 15) for (let z = g.z0 - S; z <= g.z1 + S; z += 15) { if (toRiver(x, z) < 112) return 'river'; if (x > g.x0 - 8 && x < g.x1 + 8 && z > g.z0 - 8 && z < g.z1 + 8 && toRoad(x, z) < 8) return 'road'; if (inLake(x, z)) return 'lake'; }
  return null;
};

// --- Known places ----------------------------------------------------------------------------------------------------------
const estate = (n, each, field = { from: 0, to: 110, half: 130 }, most = Infinity) => (V, c, rand) => { rows(V, climb(c, 24), { rows: n, each, rand }); V.buildings.length = Math.min(V.buildings.length, most); return land(V, climb(c, 24 - (n * 15.5) / 2 - 12), { ...field, rand }); };
const DOCS = 'covey2025', SPOT = 'the position is the modern village\'s, moved to the nearest fit slope above the fields';
const KNOWN = [
  { id: 'yucay', name: 'Yucay', p: [-13.3211, -72.0848], find: 1300, slope: 0.17, source: 'covey2025', seed: 1501, make: estate(6, 9, { from: 0, to: 126, half: 170 }),
    notes: { houses: `Huayna Capac's estate held about 2,000 retainer households (documents of the Yucay valley); where their villages stood is not known: ${SPOT}. Rows and sizes after the excavated farm villages of San Jerónimo.` } },
  { id: 'huayllabamba-valle', name: 'Huayllabamba', p: [-13.3383, -72.0651], find: 1300, slope: 0.17, source: 'covey2025', seed: 1502, make: estate(4, 7),
    notes: { houses: `A village of the Yucay estate in early documents; ${SPOT}. Rows and sizes after the farm villages of San Jerónimo.` } },
  { id: 'urquillos', name: 'Urquillos', p: [-13.3372, -72.0475], find: 1300, slope: 0.17, source: 'heffernan1989', seed: 1503, make: estate(4, 8),
    notes: { houses: `An estate village at the foot of the road from Chinchero (Villanueva 1970, through Heffernan 1989); ${SPOT}. Rows and sizes after the farm villages of San Jerónimo.` } },
  { id: 'cheqoq', name: 'Cheqoq', p: [-13.3462, -72.1504], find: 260, slope: 0.12, source: 'huQuave2020', seed: 1504,
    make: (V, c, rand) => { rows(V, climb(c, 62), { rows: 3, each: 7, rand, store: true, size: [[11, 14], [4.2, 4.8]], pitch: 14, lane: false }); yards(V, climb(c, -8), { count: 24, reach: [105, 34], rand, long: 0.55 }); return land(V, climb(c, -52), { from: 0, to: 84, half: 110, rand }); },
    notes: { houses: 'Retainers of a royal estate, farmers and potters, lived beside the storehouses (excavated by Quave). Numbers and places of the houses are inferred.', stores: 'Rows of rectangular storehouses above the settlement; their number and size here are inferred.' } },
  { id: 'machuqolqa', name: 'Machuqolqa', p: [-13.3640, -72.0636], find: 420, slope: 0.2, source: 'covey2025', seed: 1505,
    make: (V, c, rand) => { rows(V, climb(c, 52), { rows: 2, each: 6, rand, store: true, size: [[9, 13], [4, 4.6]], pitch: 14, lane: false }); yards(V, c, { count: 20, reach: [100, 34], rand, long: 0.3, back: 0.3 }); return land(V, climb(c, -44), { from: 0, to: 84, half: 100, rand }); },
    notes: { houses: 'A small dispersed village that became a storage centre in the fifteenth century (Delgado et al. 2024). Numbers and places are inferred.', stores: 'Storehouses of the fifteenth century on; their number and size here are inferred.' } },
  { id: 'umasbamba', name: 'Umasbamba', p: [-13.4217, -72.0082], find: 900, slope: 0.12, source: 'covey2025', seed: 1506,
    make: (V, c, rand) => { yards(V, c, { count: 38, reach: [135, 52], rand, long: 0.5, apart: 29 }); corral(V, climb(contour(c, 60).line[0], 74), 9, rand); return land(V, climb(c, -62), { from: 0, to: 126, half: 150, rand }); },
    notes: { houses: `A village (ayllu) on the road from Chinchero to Cusco in colonial documents (Alcina Franch 1970); ${SPOT}. Its houses are inferred.` } },
  { id: 'raqaraqayniyoq', name: 'Raqaraqayniyoq', p: [-13.5295, -71.8779], find: 220, slope: 0.25, source: 'garciaLuna2020', seed: 1507, make: estate(6, 8, { from: 0, to: 84, half: 110 }, 47),
    notes: { houses: 'A planned village of farm workers: 47 enclosures, rectangles 9.9–10.7 by 5.0–6.3 m in rows of one to three that step up the slope. Sizes and rows are the surveyors\', the place of each house is laid out by rule.' } },
  { id: 'chimaraqay', name: 'Chimaraqay', p: [-13.5330, -71.8754], find: 260, slope: 0.25, source: 'garciaLuna2020', seed: 1508, make: estate(3, 6, { from: 0, to: 70, half: 80 }, 17),
    notes: { houses: 'A small village of farm workers: 17 enclosures. Sizes and rows are the surveyors\', the place of each house is laid out by rule.' } },
  { id: 'ankasmarka', name: 'Ankasmarka', p: [-13.2366, -71.9068], find: 220, slope: 0.22, source: 'covey2025', seed: 1509,
    make: (V, c, rand) => { yards(V, c, { count: 120, reach: [125, 62], rand, apart: 20, r: [2.8, 4.8] }); return land(V, climb(c, -76), { from: 0, to: 84, half: 120, rand }); },
    notes: { houses: 'A hill village of round houses and storehouses, said to number hundreds; older than the Inca and used under them (Kendall 1985, through Covey et al.). A part of them is built here, each placed by rule.' } },
  { id: 'qhapaqkancha', name: 'Qhapaqkancha', p: [-13.4057, -71.9176], find: 260, slope: 0.16, source: 'bauerCovey2002', seed: 1510,
    make: (V, c, rand) => { yards(V, c, { count: 78, reach: [150, 58], rand, apart: 25, back: 0.85, r: [3.4, 5.4] }); corral(V, climb(c, 78), 10, rand); corral(V, climb(contour(c, 50).line[0], 80), 8, rand); return land(V, climb(c, -70), { from: 0, to: 84, half: 120, rand }); },
    notes: { houses: 'Over 4 ha of semicircular houses on a ridge at about 4,000 m (Bauer and Covey 2002, p. 856). Each is placed by rule; how many were still lived in by 1520 is not known.' } },
];

const plans = [], report = [];
const score = (p, want) => { const s = [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60], [45, 45], [-45, -45], [45, -45], [-45, 45]].map(([a, b]) => fall(p[0] + a, p[1] + b).s); return s.reduce((t, v) => t + Math.abs(v - want) + (v > 0.4 ? 1 : 0) + (v < 0.04 ? 0.2 : 0), 0) / s.length; };
const finish = (V, share, rand) => { for (const w of V.ways) w.line = leadRound(bendRound(w.line, w.width, V), w.width, V); doorsteps(V); trees(V, share, rand); };

for (const k of KNOWN) {
  const o = at(...k.p), sites = [];
  for (let i = -k.find; i <= k.find; i += 60) for (let j = -k.find; j <= k.find; j += 60) { const p = [o[0] + i, o[1] + j]; if (Math.hypot(i, j) <= k.find && dry(...p) && inLand(...p, 200) && toRiver(...p) > 200) sites.push({ p, v: score(p, k.slope) * 3 + Math.hypot(i, j) / 1500 }); }
  sites.sort((a, b) => a.v - b.v);
  let best = null, why = {};
  for (const { p } of sites.slice(0, 160)) {
    const V = blank();
    const ok = k.make(V, p, random(k.seed)), g = patchOf(V), no = ok ? clearPatch(g) : 'fields';
    if (no) { why[no] = (why[no] ?? 0) + 1; continue; }
    if (!best || count(V) > count(best.V) * 1.12) best = { V, g, p };
    if (++best.tried > 14) break;
    best.tried ??= 1;
  }
  if (!best) { console.log(`${k.name}: no place`, why); continue; }
  finish(best.V, k.id === 'ankasmarka' || k.id === 'qhapaqkancha' ? 0.12 : 0.4, random(k.seed + 7)); patches.push(best.g);
  plans.push({ id: k.id, name: k.name, article: ARTICLE, source: k.source, evidence: 'inferred', middle: best.p, ground: [best.g], notes: { ...k.notes, fields: 'What grew where, and which are cut, is a choice' }, ...best.V });
  report.push(`${k.name}: ${best.V.houses.length} round, ${best.V.buildings.length} rectangular, ${best.V.fields.length} fields, ${Math.round(dist(best.p, o))} m from its point, ${Math.round(H(...best.p))} m, slope ${fall(...best.p).s.toFixed(2)}`);
}

// --- Hamlets between them ----------------------------------------------------------------------------------------------------
{
  const rand = random(1520), spots = [], mids = [];
  const wanted = (p) => Math.min(...[...roadLines].map((l) => { let d = Infinity; for (let i = 0; i < l.length; i += 6) d = Math.min(d, dist(l[i], p)); return d; }));
  for (let k = 0; k < 60000; k++) {
    const p = [lerp(BOX.x0 + 300, BOX.x1 - 300, rand()), lerp(BOX.z0 + 300, BOX.z1 - 300, rand())], y = H(...p);
    if (y > 3950 || !inLand(...p, 300) || !dry(...p) || toRiver(...p) < 230 || Math.min(toStream(...p), toLake(...p)) > 300) continue;
    const s = fall(...p).s; if (s < 0.06 || s > 0.34) continue;
    const d = wanted(p); if (d > 2600) continue;
    spots.push({ p, v: score(p, 0.16) + 0.12 * rand() + (d < 900 ? 0 : 0.05) });
  }
  spots.sort((a, b) => a.v - b.v);
  for (const { p } of spots) {
    if (mids.length >= 34) break;
    const y = H(...p), apart = y > 3500 ? 1700 : 1150;
    if (mids.some((m) => dist(m.p, p) < apart) || plans.some((v) => dist(v.middle, p) < 1100)) continue;
    const V = blank(), own = random(2000 + mids.length), n = 3 + Math.floor(own() * 6);
    yards(V, p, { count: n, reach: [34, 17], rand: own, long: 0.45, apart: 25 });
    if (count(V) < 3) continue;
    const ok = land(V, climb(p, -28), { from: 0, to: 42 + 42 * Math.round(own()), half: 48 + 30 * own(), rand: own });
    if (own() < 0.45) corral(V, climb(p, 32), 5 + 2.5 * own(), own);
    const g = patchOf(V);
    if (!ok || clearPatch(g)) continue;
    finish(V, 0.7, own); patches.push(g); mids.push({ p, V, g });
  }
  // Neighbours go into one file: from the west on, up to four within 4 km.
  const left = [...mids].sort((a, b) => a.p[0] - b.p[0]);
  for (let n = 1; left.length; n++) {
    const a = left.shift(), group = [a, ...left.filter((q) => dist(q.p, a.p) < 4000).sort((x, z) => dist(x.p, a.p) - dist(z.p, a.p)).slice(0, 3)], V = blank();
    for (const q of group.slice(1)) left.splice(left.indexOf(q), 1);
    group.forEach((q, i) => { const t = (o) => ({ ...o, id: `${'abcd'[i]}-${o.id}` }); for (const k of Object.keys(V)) V[k].push(...q.V[k].map(t)); });
    plans.push({ id: `hamlets-${n}`, name: 'Hamlet', article: ARTICLE, source: null, evidence: 'choice', middle: a.p, gates: group.map((q) => q.p), ground: group.map((q) => q.g), notes: { houses: 'Invented: no source records a hamlet here. It is placed by rule, on a gentle slope near water between known villages, and stands for the many small settlements that surveys have counted', fields: 'A choice, by height: maize below, tubers and quinoa above' }, ...V });
  }
  report.push(`${mids.length} hamlets of ${spots.length} spots, ${mids.reduce((s, m) => s + count(m.V), 0)} houses`);
}

// --- Paths: the easiest way from each to the Inca road ---------------------------------------------------------------------------
{
  const nx = meta.width, nz = meta.height, P = (i) => [X0 + (i % nx) * S, Z0 + Math.floor(i / nx) * S], cell = ([x, z]) => Math.round((z - Z0) / S) * nx + Math.round((x - X0) / S);
  const rough = Float32Array.from({ length: nx * nz }, (_, i) => { const p = P(i); return !inLand(...p, 20) || inLake(...p) || toRiver(...p) < 62 ? Infinity : toStream(...p) < 25 ? 1.5 : 0; });
  // No path wades the great river: the road's bridge is the way over.
  const over = (i, j) => { const a = P(i), b = P(j); if (toRiver(...a) > 170) return false; return [0.1, 0.3, 0.5, 0.7, 0.9].some((t) => toRiver(lerp(a[0], b[0], t), lerp(a[1], b[1], t)) < 24); };
  const { cost, next: from } = easiest({ nx, nz, S, X0, Z0, heights, rough, over, seeds: roadLines.flatMap((l) => walk(l, 20)).filter((p) => inLand(...p, 20)) });
  const used = new Uint8Array(nx * nz), patchAt = ([x, z]) => patches.findIndex((g) => x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1), ownerOf = new Map(plans.flatMap((v) => v.ground.map((g) => [patches.indexOf(g), v])));
  let total = 0;
  for (const v of plans) v.paths = [];
  const starts = plans.flatMap((v) => (v.gates ?? [v.middle]).map((p) => ({ v, p }))).sort((a, b) => cost[cell(a.p)] - cost[cell(b.p)]);
  for (const { v, p } of starts) {
    let line = [p], i = cell(p);
    if (!(cost[i] < Infinity)) { console.log(`${v.id}: no way to the road`); continue; }
    for (; from[i] >= 0 && !used[i]; i = from[i]) { used[i] = 1; line.push(P(i)); }
    line.push(P(i));
    if (from[i] < 0) { const q = P(i); let e = null, d = Infinity; for (const l of roadLines) for (const r of walk(l, 5)) if (dist(r, q) < d) { d = dist(r, q); e = r; } line.push(e); }
    line = walk(line, 15);
    for (let k = 0; k < 14; k++) line = line.map((q, n) => (n && n < line.length - 1 ? [0, 1].map((c) => (line[n - 1][c] + 2 * q[c] + line[n + 1][c]) / 4) : q));
    line = walk(line, 6);
    // Within a village's own ground it is worn into that; outside, draped on the hillside.
    let run = [line[0]], where = patchAt(line[0]);
    const close = () => {
      if (run.length > 1) { const L = run.map((q) => q.map(round)), o = ownerOf.get(where); if (where >= 0) { if (o) o.ways.push({ id: `road${o.ways.length + 1}`, width: 1.3, line: leadRound(bendRound(L, 1.3, o), 1.3, o) }); } else { v.paths.push({ width: 1.2, line: L.filter((_, n) => n % 2 === 0 || n === L.length - 1) }); for (let n = 1; n < L.length; n++) total += dist(L[n - 1], L[n]); } }
    };
    for (const q of line.slice(1)) { const w = patchAt(q); run.push(q); if (w !== where) { close(); run = [run.at(-2), q]; where = w; } }
    close();
  }
  report.push(`${(total / 1000).toFixed(1)} km of paths`);
}

mkdirSync(OUT, { recursive: true });
// (Cusco's districts lie there too: ../cusco/outskirts.mjs.)
for (const f of readdirSync(OUT)) if (f.endsWith('.json') && !f.startsWith('cusco-')) rmSync(`${OUT}/${f}`);
for (const { middle, gates, ...v } of plans) {
  v.walls = v.walls.flatMap((w) => (/(^|-)yard/.test(w.id) ? gapped([w], v.ways) : [w]));
  const plan = { id: v.id, name: v.name, article: v.article, source: v.source, evidence: v.evidence, frame: 'chinchero', light: true, area: v.id, at: middle.map(round), ground: v.ground, notes: v.notes };
  for (const k of ['houses', 'buildings', 'courts', 'walls', 'ways', 'paths', 'fields', 'trees']) plan[k] = v[k];
  writeFileSync(`${OUT}/${v.id}.json`, `{\n${Object.entries(plan).map(([k, x]) => `${JSON.stringify(k)}: ${Array.isArray(x) && typeof x[0] === 'object' ? `[\n${x.map((e) => ` ${JSON.stringify(e)}`).join(',\n')}\n]` : JSON.stringify(x)}`).join(',\n')}\n}\n`);
}
console.log(report.join('\n'));
