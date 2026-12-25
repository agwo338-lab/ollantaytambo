// Lays out the country round the city of Cusco: the eleven districts of
// settlers that Garcilaso names, the rivers below the city in their walled
// channels, the paths, the plots of the valley floor beside them, and three
// villages surveyed at the valley's edge. Writes plans as those of the other
// villages (data/regions/urubamba/villages/README.md):
//
//     BAKE_SITE=cusco node tools/cusco/outskirts.mjs
//
// Names and places are known to some hundreds of metres; every house is laid
// out by rule. Coordinates are metres of Cusco's scene.
// Sources: research/cusco/*, research/empire/2026-12-24-common-people-of-the-valley-and-cusco.md.

import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { lonLatToScene, SITE } from '../../src/shared/config.js';
import { CU_CITY, values } from '../../src/shared/params/index.js';
import { RURAL } from '../../src/shared/params/rural.js';
import { plotsIn, streams } from '../bake/cusco-ground.mjs';
import { COVER } from '../bake/landcover.mjs';
import { siteParts } from '../bake/sites/cusco.mjs';
import { loadTerrain, NEAR, nearHeightAt } from '../bake/parts/terrain.mjs';
import { inRing, walk } from '../bake/village/ground.mjs';
import { corners, toLine } from '../bake/village/plan.mjs';
import { bendRound, dist, gapped, leadRound, lerp, random, round } from '../villages/kit.mjs';
import { villageRules } from '../villages/rules.mjs';
import { easiest, near as nearLines } from '../villages/ways.mjs';

const OUT = 'data/regions/chinchero/villages', P = values(CU_CITY), R = values(RURAL), CELL = NEAR.step, ARTICLE = 'districts-of-cusco';
// The cells the city's own parts draw take a minute to work out: HOLES=<file> keeps them from one run to the next.
const kept = process.env.HOLES, known = kept && existsSync(kept), { holes = known && JSON.parse(readFileSync(kept, 'utf8')) } = siteParts({ only: known ? 'ground' : 'outskirts' }), t = loadTerrain();
if (kept && !known) writeFileSync(kept, JSON.stringify(holes));
const isNear = (x, z) => x > NEAR.x0 && x < NEAR.x1 && z > NEAR.z0 && z < NEAR.z1, H = (x, z) => (isNear(x, z) ? nearHeightAt(x, z) : t.hf.heightAt(x, z));
const FALL = 30, broad = (x, z) => (2 * H(x, z) + H(x + 25, z) + H(x - 25, z) + H(x, z + 25) + H(x, z - 25)) / 6;
const fall = (x, z) => { const u = (broad(x + FALL, z) - broad(x - FALL, z)) / (2 * FALL), v = (broad(x, z + FALL) - broad(x, z - FALL)) / (2 * FALL), s = Math.hypot(u, v) || 1e-6; return { up: [u / s, v / s], s }; };

// --- What is there already ------------------------------------------------------------------------------------------------
const id = (i, j) => (i + 4096) * 8192 + j + 4096, cellOf = (x, z) => [Math.floor(x / CELL), Math.floor(z / CELL)];
const built = new Set();
for (const h of holes) for (let i = Math.round(h.x0 / CELL); i < Math.round(h.x1 / CELL); i++) for (let j = Math.round(h.z0 / CELL); j < Math.round(h.z1 / CELL); j++) built.add(id(i, j));
const beside = (i, j) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => built.has(id(i + a, j + b))));
const line = (f) => f.geometry.coordinates.map(([lon, lat]) => { const p = lonLatToScene(lon, lat); return [p.x, p.z]; });
const roads = JSON.parse(readFileSync('data/sites/cusco/features/inca-roads.geojson', 'utf8')).features.map(line);
const bridges = JSON.parse(readFileSync('data/sites/cusco/features/inca-bridges.geojson', 'utf8')).features.map(line);
const toRoad = nearLines(roads, 60);

// --- The rivers ------------------------------------------------------------------------------------------------------------
const [SAPHI, TULLU, CHUN, WATA] = P.rivers.size, MEET = [786, 1128];
const river = (rid, name, L, [width, depth], more, ref) => ({ id: rid, name, line: smoothLine(L), width, depth, ref, ...more });
function smoothLine(L) { let l = walk(L, 12); for (let k = 0; k < 3; k++) l = l.map((q, i) => (i && i < l.length - 1 ? [0, 1].map((c) => (l[i - 1][c] + 2 * q[c] + l[i + 1][c]) / 4) : q)); return l.map((q) => q.map(round)); }
const REF = 'Garcilaso (VII, 11) and Cieza (XXXV) tell of the rivers led in walled channels with paved floors through the city and beyond it. The line is that of the street over it today (© OpenStreetMap contributors, ODbL); width and depth are inferred';
const rivers = [
  river('saphi', 'The Saphi below the city', [[407, 580], [428, 622], [468, 712], [520, 830], [557, 932], [612, 1010], [700, 1080], MEET], SAPHI, { mouth: true, from: [400, 571.5] }, REF),
  river('tullumayu', 'The Tullumayu below the city', [[614, 622], [625, 660], [645, 750], [660, 821], [699, 933], [735, 1010], MEET], TULLU, { mouth: true, from: [609, 603] }, REF),
  river('chunchullmayo', 'The Chunchullmayo', [[-1484, 624], [-1400, 614], [-1270, 606], [-1130, 596], [-1010, 590], [-953, 604], [-889, 622], [-829, 657], [-700, 684], [-475, 739], [-172, 819], [-24, 840], [113, 892], [276, 936], [395, 983], [520, 1022], [659, 1068], MEET], CHUN, { rise: 60 }, REF),
  river('watanay', 'The Watanay', [MEET, [815, 1163], [842, 1192]], WATA, { taper: 60 }, REF),
];
const toRiver = ((f) => (x, z) => Math.min(...f.map(([g, w]) => g(x, z) - w / 2)))(rivers.map((r) => [nearLines([r.line], 60), r.width]));

const inTile = (x, z, m) => Math.max(Math.abs(x), Math.abs(z)) < SITE.extent / 2 - m;
const freeAt = (x, z) => { const [i, j] = cellOf(x, z); return !beside(i, j); };
const toStream = nearLines(streams().map((s) => s.line), 60);
const dry = (x, z) => freeAt(x, z) && toRoad(x, z) > 11 && toRiver(x, z) > 8 && toStream(x, z) > 9;
const rules = villageRules({ H, fall, dry, inLand: (x, z, m) => inTile(x, z, m), toRoad, toLake: () => Infinity, toStream: toRiver, inLake: () => false, S: t.meta.spacing, X0: t.meta.originX, Z0: t.meta.originZ });

// --- Compounds: walled courts of two or three houses along lanes ----------------------------------------------------------------
/** Rows of courts about c, the lanes along `turn` (radians, from x to z). */
function compounds(V, c, { count, reach, rand, turn }) {
  const [[wide, deep]] = [P.court.size], lane = P.court.lane, e = [Math.cos(turn), Math.sin(turn)], phase = rand() * 6;
  const at = (u, v) => { const a = u + 5 * Math.sin(v / 47 + phase), b = v + 4 * Math.sin(u / 61 + 2 * phase); return [c[0] + e[0] * a - e[1] * b, c[1] + e[1] * a + e[0] * b]; };
  const [height, thick] = P.court.wall, wall = (pts) => V.walls.push({ id: `court${V.walls.length + 1}`, line: walk(pts, 5).map((q) => at(...q).map(round)), height: round(height * lerp(0.92, 1.06, rand())), thick });
  const bearing = (f) => ((Math.atan2(f[1], f[0]) * 180) / Math.PI + 360) % 360;
  const house = (u, v, l, w, face, cid) => {
    const m = at(u, v), q = at(u + face[0], v + face[1]), f = [q[0] - m[0], q[1] - m[1]];
    V.buildings.push({ id: `b${V.buildings.length + 1}`, c: m.map(round), l: round(l), w: round(w), turn: round(bearing(f)), height: round(lerp(...R.house.long.wall, rand())), thick: 0.6, doors: [['front', round(0.5 + 0.2 * (rand() - 0.5))]], apron: 0.55, court: cid });
  };
  let left = count, v = -reach;
  const lanes = [], mid = [];
  while (v < reach) {
    const D = lerp(...deep, rand()), v0 = v + lane;
    let lo = Infinity, hi = -Infinity;
    for (const s of [1, -1]) {
      let u = lane / 2 + 0.3, run = [];
      const close = () => {
        if (!run.length) return;
        const a = run[0][0], b = run.at(-1)[1], S = (k) => s * k;
        wall([[S(a), v0], [S(a), v0 + D], [S(b), v0 + D], [S(b), v0]]);
        run.slice(1).forEach(([k]) => wall([[S(k), v0], [S(k), v0 + D]]));
        let from = a; for (const [p, q, gate] of run) { wall([[S(from), v0], [S(gate - 0.75), v0]]); from = gate + 0.75; if (q === b) wall([[S(from), v0], [S(b), v0]]); }
        u += lane; run = [];
      };
      while (u < reach) {
        const W = lerp(...wide, rand()), ring = [[u, v0], [u + W, v0], [u + W, v0 + D], [u, v0 + D]].map(([a, b]) => at(s * a, b)), m = at(s * (u + W / 2), v0 + D / 2);
        const ok = left > 0 && dist(m, c) < reach && walk(ring, 4, true).every((q) => dry(...q) && fall(...q).s < 0.27) && !rules.taken(V, ring, -1);
        if (!ok || rand() < P.court.empty) { close(); u += ok ? W : 7; continue; }
        // The gate toward one end of the front, so that the house at the back is not seen from the lane.
        const gate = u + W * (rand() < 0.5 ? 0.36 : 0.64), cid = `c${V.courts.length + 1}`, w = () => lerp(4, 4.8, rand()), G = 1;
        run.push([u, u + W, gate]); lo = Math.min(lo, s * u, s * (u + W)); hi = Math.max(hi, s * u, s * (u + W));
        V.courts.push({ id: cid, outline: walk([[u + 0.3, v0 + 0.3], [u + W - 0.3, v0 + 0.3], [u + W - 0.3, v0 + D - 0.3], [u + 0.3, v0 + D - 0.3]], 6, true).map(([a, b]) => at(s * a, b).map(round)), sloping: true, ground: 'yard' });
        const wb = w(), lb = lerp(8, 10.4, rand()), sides = rand() < 0.62 ? [0, 1] : [rand() < 0.5 ? 0 : 1];
        house(s * (u + W / 2 + 1.2 * (rand() - 0.5)), v0 + D - G - wb / 2, lb, wb, [0, -1], cid); left--;
        for (const k of sides) { if (left <= 0) break; const ws = w(), room = D - wb - 2 * G - 2.4, ls = Math.min(room, lerp(6.2, 8.4, rand())); house(s * (k ? u + W - G - ws / 2 : u + G + ws / 2), v0 + 1 + room / 2, ls, ws, [s * (k ? -1 : 1), 0], cid); left--; }
        u += W;
        if (run.length === 3 || (run.length === 2 && rand() < 0.5)) close();
      }
      close();
    }
    if (hi > lo) { lanes.push([lo, hi, v + lane / 2]); mid.push(v); }
    v += D + lane;
  }
  for (const [a, b, y] of lanes) V.ways.push({ id: `lane${V.ways.length + 1}`, width: 2.1, line: walk([[Math.min(a, -1) - 1.5, y], [Math.max(b, 1) + 1.5, y]], 8).map((q) => at(...q).map(round)) });
  if (lanes.length) { const L = walk([[0, lanes[0][2] - 1], [0, lanes.at(-1)[2] + 1]], 8).map((q) => at(...q).map(round)); V.ways.push({ id: 'street', width: 2.4, line: L }); return [L[0], L.at(-1)]; }
  return [];
}

// --- The districts --------------------------------------------------------------------------------------------------------
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''), plans = [], report = [];
const HOUSES = 'A district of settlers from one of the provinces (Garcilaso VII, 8). It lay near the place that keeps its name; its houses, courts and lanes are laid out by rule, after excavated villages of common people in the valley';
P.districts.forEach(([name, x, z, reach, count, kind], n) => {
  const V = rules.blank(), rand = random(4100 + n), c = [x, z], { up, s } = fall(x, z);
  let near = { d: Infinity }; for (const l of roads) for (let i = 0; i + 1 < l.length; i++) { const d = toLine([l[i], l[i + 1]], x, z); if (d < near.d) near = { d, a: Math.atan2(l[i + 1][1] - l[i][1], l[i + 1][0] - l[i][0]) }; }
  const turn = s > 0.07 ? Math.atan2(up[0], -up[1]) : near.d < reach * 1.4 ? near.a : (P.plot.turn * Math.PI) / 180;
  const gates = kind === 'courts' ? compounds(V, c, { count, reach, rand, turn }) : rules.yards(V, c, { count, reach: [reach, reach * 0.8], rand, long: 0.8, apart: 27 }).slice(0, 1);
  if (kind === 'yards') rules.corral(V, rules.climb(c, reach * 0.7), 7, rand);
  plans.push({ id: `cusco-${slug(name)}`, name, article: ARTICLE, source: 'garcilaso1609', evidence: 'inferred', middle: c, reach: reach + 14, gates: gates.length ? gates : [c], seed: 4200 + n, V, notes: { houses: HOUSES, fields: 'The land between the districts was sown (Garcilaso VII, 8); what grew on each plot is a choice' } });
  report.push(`${name}: ${rules.count(V)} of ${count} houses, slope ${s.toFixed(2)}, ${Math.round(H(x, z))} m`);
});

// --- Villages at the valley's edge, surveyed ----------------------------------------------------------------------------------
const EDGE = [
  { id: 'cusco-qotakalli', name: 'Qotakalli', source: 'minceturQotakalli', p: [-13.5443, -71.9441], find: 300, slope: 0.08, seed: 4301, make: (V, c, rand) => rules.rows(V, c, { rows: 8, each: 11, rand, pitch: 17 }), most: 88,
    notes: { houses: 'A planned village of workers: about 82 enclosures and 110 structures with one main street and four side streets (national inventory of tourist sites). Rows and lanes are kept in kind; each house is laid out by rule' } },
  { id: 'cusco-qhataqasapatallaqta', name: 'Qhataqasapatallaqta', source: 'arnoldGonzales2025', p: [-13.5343, -71.9893], find: 300, slope: 0.18, seed: 4302, make: (V, c, rand) => { rules.rows(V, c, { rows: 5, each: 9, rand }); rules.rows(V, rules.climb(c, 66), { rows: 2, each: 7, rand, store: true, size: [[9, 12], [4, 4.6]], pitch: 14, lane: false }); }, most: 65,
    notes: { houses: 'A planned village of 65 structures, excavated, which is known here only from summaries; each house is laid out by rule', stores: 'Storehouses were found with the village; their number here is inferred' } },
  { id: 'cusco-wimpillay', name: 'Wimpillay', source: 'osm', p: [-13.5402, -71.9525], find: 260, slope: 0.1, seed: 4303, make: (V, c, rand) => rules.yards(V, c, { count: 46, reach: [120, 62], rand, long: 0.65 }), most: 60,
    notes: { houses: 'The place is the archaeological site of that name on the map (© OpenStreetMap contributors, ODbL). That it was lived in in 1520, its size and its houses are inferred' } },
];
const S = t.meta.spacing;
for (const k of EDGE) {
  const o0 = lonLatToScene(k.p[1], k.p[0]), o = [o0.x, o0.z], sites = [];
  for (let i = -k.find; i <= k.find; i += 40) for (let j = -k.find; j <= k.find; j += 40) { const p = [o[0] + i, o[1] + j]; if (Math.hypot(i, j) > k.find || !dry(...p)) continue; let v = 0; for (const [a, b] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]]) v += Math.abs(fall(p[0] + a, p[1] + b).s - k.slope); sites.push({ p, v: v + Math.hypot(i, j) / 900 }); }
  sites.sort((a, b) => a.v - b.v);
  let best = null;
  for (const { p } of sites.slice(0, 14)) { const V = rules.blank(); k.make(V, p, random(k.seed)); V.buildings.length = Math.min(V.buildings.length, k.most + 14); if (!best || rules.count(V) > rules.count(best.V) * 1.08) best = { V, p }; }
  plans.push({ id: k.id, name: k.name, article: ARTICLE, source: k.source, evidence: 'inferred', middle: best.p, far: true, gates: [best.p], seed: k.seed + 50, V: best.V, notes: { ...k.notes, fields: 'What grew where, and which plots are cut, is a choice' } });
  report.push(`${k.name}: ${rules.count(best.V)} houses, ${Math.round(dist(best.p, o))} m from its point, slope ${fall(...best.p).s.toFixed(2)}, ${Math.round(H(...best.p))} m`);
}

// --- Paths: from each to the nearest road or street ---------------------------------------------------------------------------
const paths = [];
{
  const s = 15, X0 = -1500, Z0 = -1200, nx = 381, nz = 321, XZ = (i) => [X0 + (i % nx) * s, Z0 + Math.floor(i / nx) * s], h = Float32Array.from({ length: nx * nz }, (_, i) => H(...XZ(i)));
  const rough = Float32Array.from(h, (_, i) => { const p = XZ(i); if (built.has(id(...cellOf(...p)))) return Infinity; if (plans.some((v) => Math.hypot(p[0] - v.middle[0], p[1] - v.middle[1]) < 200 && (v.V.buildings.some((b) => inRing(corners(b, 1.5), ...p)) || v.V.courts.some((c) => inRing(c.outline, ...p))))) return 8; return toRiver(...p) < 14 ? 3 : 0; });
  const ends = [[-82, 158], [-140, 126], [611, 616], [-319, -290], [-196, 5]];
  const W = easiest({ nx, nz, S: s, X0, Z0, heights: h, rough, seeds: [...roads.flatMap((l) => walk(l, 10)), ...ends] });
  for (const v of plans) {
    const gate = v.gates.reduce((a, b) => (W.costAt(a) <= W.costAt(b) ? a : b)), L = W.from(gate);
    if (!L) { report.push(`${v.name}: no way out`); continue; }
    let e = null, d = 40; for (const l of roads) for (const r of walk(l, 3)) if (dist(r, L.at(-1)) < d) { d = dist(r, L.at(-1)); e = r; }
    let l = walk(e ? [...L, e] : L, 10); for (let k = 0; k < 10; k++) l = l.map((q, i) => (i && i < l.length - 1 ? [0, 1].map((c) => (l[i - 1][c] + 2 * q[c] + l[i + 1][c]) / 4) : q));
    paths.push({ id: `path-${v.id.slice(6)}`, width: 1.7, line: leadRound(bendRound(walk(l, 5).map((q) => q.map(round)), 1.7, { ...v.V, courts: v.V.courts.map((c) => ({ ...c, sloping: false })) }), 1.7, v.V), of: v });
  }
}

// --- The ground each draws: whole cells of the near mesh, or of the 30 m grid -----------------------------------------------------
const owner = new Map(), roadCell = (x, z) => toRoad(x, z) < 9.5 && !bridges.some((l) => Math.hypot(x - (l[0][0] + l.at(-1)[0]) / 2, z - (l[0][1] + l.at(-1)[1]) / 2) < 7);
const inNear = (x, z) => x > NEAR.x0 + 15 && x < NEAR.x1 && z > NEAR.z0 + 15 && z < NEAR.z1;
const claim = (v, x, z, touching = false) => { const [i, j] = cellOf(x, z), k = id(i, j), m = [(i + 0.5) * CELL, (j + 0.5) * CELL]; if (owner.has(k) || !inNear(...m) || roadCell(...m) || (touching ? built.has(k) : beside(i, j))) return; owner.set(k, v); };
const about = (v, l, r, touching) => { if (l.length > 1) for (const [x, z] of walk(l, 3)) for (let a = -r; a <= r; a += CELL / 2) for (let b = -r; b <= r; b += CELL / 2) if (Math.hypot(a, b) <= r) claim(v, x + a, z + b, touching); };
const RIVERS = { id: 'cusco-rivers', name: 'Rivers of Cusco', article: ARTICLE, source: 'garcilaso1609', evidence: 'inferred', middle: MEET, V: rules.blank(), notes: { fields: 'What grew on each plot is a choice' } };
for (const r of rivers) about(RIVERS, r.line, 11, true);
for (const v of plans) if (!v.far) for (let a = -v.reach; a <= v.reach; a += CELL / 2) for (let b = -v.reach; b <= v.reach; b += CELL / 2) if (Math.hypot(a, b) < v.reach) claim(v, v.middle[0] + a, v.middle[1] + b);
// Plots that lie mostly within a district's reach, whole, so that their edges are drawn and not cut by the ground's.
for (const v of plans) if (!v.far) for (const p of plotsIn({ x0: v.middle[0] - v.reach - 20, x1: v.middle[0] + v.reach + 20, z0: v.middle[1] - v.reach - 20, z1: v.middle[1] + v.reach + 20 })) {
  const m = [0, 1].map((k) => p.ring.reduce((s, q) => s + q[k] / 4, 0));
  if (dist(m, v.middle) > v.reach + 22 || t.classAt(...m) !== COVER.FIELD) continue;
  const q = [0, 1].map((k) => p.ring.map((c) => c[k]));
  for (let x = Math.min(...q[0]); x <= Math.max(...q[0]); x += CELL / 2) for (let z = Math.min(...q[1]); z <= Math.max(...q[1]); z += CELL / 2) if (inRing(p.ring, x, z)) claim(v, x, z);
}
for (const w of paths) about(w.of, w.line.filter((p) => inNear(...p)), 5);
/** Rows of cells as boxes, equal ones in neighbouring rows made one. */
function boxes(v) {
  const rows = new Map(); for (const [k, o] of owner) if (o === v) { const i = Math.floor(k / 8192) - 4096, j = (k % 8192) - 4096; if (!rows.has(j)) rows.set(j, []); rows.get(j).push(i); }
  const out = [], open = new Map();
  for (const j of [...rows.keys()].sort((a, b) => a - b)) {
    const I = rows.get(j).sort((a, b) => a - b), runs = []; for (const i of I) if (runs.at(-1)?.[1] === i) runs.at(-1)[1]++; else runs.push([i, i + 1]);
    for (const [a, b] of runs) { const k = `${a},${b}`, q = open.get(k); if (q && q[3] === j) q[3]++; else { const n = [a, j, b, j + 1]; out.push(n); open.set(k, n); } }
  }
  return out.map((q) => q.map((n) => n * CELL));
}

// --- Ways and fields of each, and what is written --------------------------------------------------------------------------------
const holds = (v, x, z) => (v.far ? x > v.g.x0 && x < v.g.x1 && z > v.g.z0 && z < v.g.z1 : owner.get(id(...cellOf(x, z))) === v);
/** The stretches of a line on a plan's own ground, run on a little beyond it. */
const within = (v, l) => { const out = []; let run = null; const L = walk(l, 1.5); L.forEach((p, i) => { if (holds(v, ...p)) { if (!run) out.push((run = i ? [L[i - 1]] : [])); run.push(p); } else if (run) { run.push(p); run = null; } }); return out.filter((r) => r.length > 3).map((r) => r.filter((_, i) => i % 3 === 0 || i === r.length - 1).map((p) => p.map(round))); };
for (const v of [...plans, RIVERS]) if (v.far) v.g = rules.patchOf(v.V);
RIVERS.V.ways = paths.flatMap((w) => within(RIVERS, w.line).map((l, i) => ({ id: `${w.id}-${i}`, width: w.width, line: l })));
/** The share of a ring that lies off a plan's ground. */
const cut = (v, ring) => { let n = 0, off = 0; const q = [0, 1].map((k) => ring.map((p) => p[k])); for (let x = Math.min(...q[0]); x < Math.max(...q[0]); x += 4) for (let z = Math.min(...q[1]); z < Math.max(...q[1]); z += 4) if (inRing(ring, x, z)) { n++; off += !holds(v, x, z); } return off / Math.max(1, n); };
let plots = 0, drying = 0;
for (const v of [...plans, RIVERS]) {
  const V = v.V, rand = random(v.seed ?? 4400);
  // Round the houses, as the valley's villages do (lanes between walled courts keep their line).
  if (v !== RIVERS) for (const w of V.ways) if (!/^(lane|street)/.test(w.id)) w.line = leadRound(bendRound(w.line, w.width, V), w.width, V);
  if (v !== RIVERS) { for (const w of paths.filter((w) => w.of === v)) V.ways.push(...within(v, w.line).map((l, i) => ({ id: `${w.id}-${i}`, width: w.width, line: l }))); rules.doorsteps(V); }
  v.rects = v.far ? null : boxes(v);
  const ground = v.far ? v.g : { x0: Math.min(...v.rects.map((r) => r[0])), z0: Math.min(...v.rects.map((r) => r[1])), x1: Math.max(...v.rects.map((r) => r[2])), z1: Math.max(...v.rects.map((r) => r[3])), rects: v.rects };
  const homes = [...V.houses.map((h) => h.at), ...V.buildings.map((b) => b.c)];
  for (const p of plotsIn(ground)) {
    const m = [0, 1].map((k) => p.ring.reduce((s, q) => s + q[k] / 4, 0));
    if (t.classAt(...m) !== COVER.FIELD || fall(...m).s > 0.3) continue;
    // Its sides drawn in by the balk; seen from above the corners run clockwise.
    const ring = p.ring.map((q, i) => { const a = p.ring[(i + 3) % 4], b = p.ring[(i + 1) % 4], n = (r, s) => { const l = dist(r, s) || 1; return [-(s[1] - r[1]) / l, (s[0] - r[0]) / l]; }, e = n(a, q), f = n(q, b), g = [e[0] + f[0], e[1] + f[1]], k = (2 * P.plot.balk) / Math.max(0.6, g[0] ** 2 + g[1] ** 2); return [q[0] + g[0] * k, q[1] + g[1] * k].map(round); });
    // A plot cut to scraps by the edge of the ground drawn here is left to the land's own colour.
    if (cut(v, ring) > (v === RIVERS ? 0 : 0.25) || walk(ring, 4, true).some((q) => toStream(...q) < 3 || toRiver(...q) < 0.6) || rules.taken(V, walk(ring, 4, true), 1) || homes.some((h) => inRing(ring, ...h))) continue;
    const by = homes.length && Math.min(...homes.map((h) => dist(h, m))) < 95, state = p.kind === 'stooked' && !by ? 'stubble' : p.kind;
    V.fields.push({ id: `plot${V.fields.length + 1}`, plot: true, outline: ring, states: [state] }); plots++; if (state === 'stooked') drying++;
  }
  if (homes.length) rules.trees(V, 0.34, rand);
  if (v === RIVERS) V.trees = rivers.flatMap((r) => walk(r.line, 26).flatMap((p) => { const a = rand() * 6.283, q = [p[0] + 8.4 * Math.cos(a), p[1] + 8.4 * Math.sin(a)]; return rand() < 0.26 && toRiver(...q) > 3.2 && toRoad(...q) > 6 && holds(v, ...q) && !V.ways.some((w) => toLine(w.line, ...q) < 3) ? [{ at: q.map(round), species: rand() < 0.75 ? 'alder' : 'kiswar', scale: round(lerp(0.7, 1.1, rand())) }] : []; }));
  V.walls = V.walls.flatMap((w) => gapped([w], V.ways.filter((q) => !/^door/.test(q.id))));
  v.ground = [ground];
}
for (const f of readdirSync(OUT)) if (/^cusco-.*\.json$/.test(f)) rmSync(`${OUT}/${f}`);
for (const v of [...plans, RIVERS]) {
  const plan = { id: v.id, name: v.name, article: v.article, source: v.source, evidence: v.evidence, frame: 'cusco', light: true, area: v.id, at: v.middle.map(round), ground: v.ground, notes: v.notes };
  for (const k of ['houses', 'buildings', 'courts', 'walls', 'ways', 'fields', 'trees']) plan[k] = v.V[k];
  if (v === RIVERS) plan.rivers = rivers;
  // Beyond the near ground a path is a strip draped on the hillside.
  if (v.far) { const w = paths.find((q) => q.of === v); plan.paths = []; let run = []; const end = () => { if (run.length > 1) plan.paths.push({ width: w.width, line: run }); run = []; }; for (const p of w ? walk(w.line, 8) : []) if (holds(v, ...p) || inNear(...p)) { if (run.length) run.push(p.map(round)); end(); } else run.push(p.map(round)); end(); }
  writeFileSync(`${OUT}/${v.id}.json`, `{\n${Object.entries(plan).map(([k, x]) => `${JSON.stringify(k)}: ${Array.isArray(x) && x.length && typeof x[0] === 'object' ? `[\n${x.map((e) => ` ${JSON.stringify(e)}`).join(',\n')}\n]` : JSON.stringify(x)}`).join(',\n')}\n}\n`);
}
console.log(report.join('\n'), `\n${plans.reduce((s, v) => s + rules.count(v.V), 0)} houses, ${plots} plots (${drying} with stooks), ${owner.size} cells, paths ${paths.map((w) => `${w.id.slice(5)} ${Math.round(w.line.slice(1).reduce((s, p, i) => s + dist(p, w.line[i]), 0))} m`).join(', ')}`);
