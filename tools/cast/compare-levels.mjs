// Measured levels against the current Machu Picchu build, by sector: the
// scan's ground cells against the built ground, and the per-feature levels
// (building floors, the treads above terrace walls, risers) against the
// floors and tread levels the build gives them. No tracing.
//
//   BAKE_SITE=machu-picchu node tools/cast/compare-levels.mjs [out.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { SITE_DATA } from '../../src/shared/config.js';
import { loadMeasured, SECTOR_NAMES, sectorOf } from '../bake/measured.mjs';
import { decodeGreyPng } from '../bake/png.mjs';
import { siteParts } from '../bake/sites/machu-picchu.mjs';
import { loadFeatures } from '../bake/features.mjs';

const LOD = { town: [{ far: 60, error: 0.03 }], vegetation: [{ far: 150, error: 0.08 }], life: [{ far: 20, error: 0.015 }] };
const { llaqta } = siteParts({ LOD });
const T = llaqta.debug;
const M = loadMeasured();
const G = M.json.grid;
const q = (a, p) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const stats = (a) => ({ n: a.length, p10: +q(a, 0.1).toFixed(2), median: +q(a, 0.5).toFixed(2), p90: +q(a, 0.9).toFixed(2), mad: +q(a.map(Math.abs), 0.5).toFixed(2) });
const bySector = () => Object.fromEntries([...SECTOR_NAMES, 'All', 'Outside the sectors'].map((n) => [n, []]));

// 1. Ground cells (mask 1, the cloud's own positions, as research §7 read them).
const ground = decodeGreyPng(readFileSync(`${SITE_DATA}/levels/${G.files.ground}`)), mask = decodeGreyPng(readFileSync(`${SITE_DATA}/levels/${G.files.mask}`));
const cells = bySector();
for (let j = 0; j < G.height; j += 2) for (let i = 0; i < G.width; i += 2) {
  const k = j * G.width + i;
  if (mask.data[k] !== 1 || !ground.data[k]) continue;
  const x = G.x0 + (i + 0.5) * G.res, z = G.z0 + (j + 0.5) * G.res;
  const d = G.base + ground.data[k] / 100 - llaqta.groundAt(x, z);
  const s = sectorOf(x, z);
  cells.All.push(d);
  if (s) cells[s].push(d);
}

// 2. Features with coverage of 30 % or more.
const F = new Map(loadFeatures().features.map((f) => [f.key, f]));
const floors = bySector(), treads = bySector(), risers = bySector(), stairs = [];
const runOf = (key) => {
  let best = null, n = 0;
  for (const r of T.runs) { if (r.kind !== 'terrace') continue; const c = r.line.keys.filter((k) => k === key).length; if (c > n) { n = c; best = r; } }
  return best;
};
const rows = [];
for (const [key, rec] of M.features) {
  const f = F.get(key);
  if (!f || !(rec.coverage >= 0.3) || !rec.measured) continue;
  const c = f.ring ? { x: f.ring.reduce((s, p) => s + p.x, 0) / f.ring.length, z: f.ring.reduce((s, p) => s + p.z, 0) / f.ring.length } : f.points[Math.floor(f.points.length / 2)];
  const sec = sectorOf(c.x, c.z) ?? 'Outside the sectors';
  if (rec.kind === 'claim') {
    const fl = llaqta.floors.get(key);
    if (!fl) continue;
    const d = rec.measured.median - fl.y;
    floors[sec].push(d); floors.All.push(d);
    rows.push({ key, kind: 'floor', sector: sec, measured: rec.measured.median, model: +fl.y.toFixed(2), d: +d.toFixed(2) });
  } else if (rec.kind === 'platform') {
    const pd = T.pads.find((p) => p.key === key);
    if (!pd) continue;
    const d = rec.measured.median - pd.y;
    floors[sec].push(d); floors.All.push(d);
    rows.push({ key, kind: 'plaza', sector: sec, measured: rec.measured.median, model: +pd.y.toFixed(2), d: +d.toFixed(2) });
  } else if (rec.kind === 'terrace') {
    const r = runOf(key);
    if (!r || !rec.measured.upper) continue;
    const d = rec.measured.upper.median - r.T;
    treads[sec].push(d); treads.All.push(d);
    // The model's riser: its level over the built ground 1.5 m before the wall's foot (on the traced line's right).
    const L = r.line, lows = [];
    for (let s = 0.5; s < L.length; s += 1) { const p = L.at(s, -1.5 - 0.3); lows.push(llaqta.groundAt(p.x, p.z)); }
    const mr = r.T - q(lows, 0.5);
    const dr = rec.measured.riser.median - mr;
    risers[sec].push(dr); risers.All.push(dr);
    rows.push({ key, kind: 'tread', sector: sec, measured: rec.measured.upper.median, model: +r.T.toFixed(2), d: +d.toFixed(2), riser: rec.measured.riser.median, modelRiser: +mr.toFixed(2) });
  } else if (rec.kind === 'path' && rec.measured.top) {
    const st = T.stairs.find((s) => s.key === key);
    if (!st) continue;
    const a = st.ramp[0], b = st.ramp.at(-1);
    stairs.push({ key, measured: [rec.measured.start, rec.measured.end], model: [+a.toFixed(2), +b.toFixed(2)], d: [+(rec.measured.start - a).toFixed(2), +(rec.measured.end - b).toFixed(2)] });
  }
}
// 3. Every traced wall at the scan's stations (../bake/measured.mjs, profile:
// the wall found within 2.5 m of the line): the built ground behind and
// before the scan's wall against the scan's upper and lower levels.
const { Line } = await import('../bake/terraces.mjs');
const wUp = bySector(), wLo = bySector(), wRise = bySector();
for (const f of F.values()) {
  if (f.kind !== 'terrace' || !f.layer.startsWith('llaqta')) continue;
  const L = new Line(f.points), st = M.profile(L);
  if (st.length < 5 || st.length < 0.3 * L.length) continue;
  for (const p of st) {
    const side = (o0, o1) => { const v = []; for (let o = o0; o <= o1 + 1e-9; o += 0.25) { const c = L.at(p.s, p.off + o); v.push(llaqta.groundAt(c.x, c.z)); } return q(v, 0.5); };
    const mu = side(0.75, 2.5), ml = side(-2.5, -0.75), c = L.at(p.s), sec = sectorOf(c.x, c.z) ?? 'Outside the sectors';
    for (const [o, d] of [[wUp, p.upper - mu], [wLo, p.lower - ml], [wRise, (p.upper - p.lower) - (mu - ml)]]) { o[sec].push(d); o.All.push(d); }
  }
}
const table = (name, o) => {
  console.log(`\n${name}: sector, n, p10, median, p90, median |d|`);
  for (const [s, a] of Object.entries(o)) if (a.length) { const t = stats(a); console.log(`  ${s.padEnd(44)} ${String(t.n).padStart(6)} ${t.p10.toFixed(1).padStart(6)} ${t.median.toFixed(1).padStart(6)} ${t.p90.toFixed(1).padStart(6)} ${t.mad.toFixed(2).padStart(6)}`); }
};
table('Ground cells, measured minus model (m)', cells);
table('Floors and plazas, measured minus model', floors);
table('Treads above terrace walls, measured minus model', treads);
table('Terrace risers, measured minus model', risers);
table('Walls at the scan\'s stations: upper level, measured minus model', wUp);
table('Walls at the scan\'s stations: lower level, measured minus model', wLo);
table('Walls at the scan\'s stations: riser, measured minus model', wRise);
console.log('\nStairs (start, end): measured minus model', stairs.map((s) => `${s.key.split(':')[1]} ${s.d.join('/')}`).join('; '));
const out = process.argv[2];
if (out) writeFileSync(out, JSON.stringify({ cells: Object.fromEntries(Object.entries(cells).map(([k, a]) => [k, stats(a)])), floors: Object.fromEntries(Object.entries(floors).map(([k, a]) => [k, stats(a)])),
  treads: Object.fromEntries(Object.entries(treads).map(([k, a]) => [k, stats(a)])), wallUpper: Object.fromEntries(Object.entries(wUp).map(([k, a]) => [k, stats(a)])), wallLower: Object.fromEntries(Object.entries(wLo).map(([k, a]) => [k, stats(a)])), wallRiser: Object.fromEntries(Object.entries(wRise).map(([k, a]) => [k, stats(a)])), risers: Object.fromEntries(Object.entries(risers).map(([k, a]) => [k, stats(a)])), stairs, rows }, null, 1));
