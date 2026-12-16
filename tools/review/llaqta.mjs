// Machu Picchu's llaqta without a bake: builds the site's parts as the bake
// does (siteParts, about a minute, nothing traced) and prints the llaqta's
// lint, its walls by height and its levels against the scan; optionally
// dumps the plan within a box, and saves or compares every part's hashes
// (the check that a change left the other outputs as they were).
//
//   node tools/review/llaqta.mjs [--box x0,z0,x1,z1] [--dump out.json] [--log]
//     [--save parts.json] [--compare parts.json]
//
// Coordinates are Machu Picchu's scene frame (x east, z south, m). --box
// limits the wall statistics and the dump to walls, faces and stairs that
// reach into it; --log prints the whole build report, not only the
// llaqta's summary. --compare exits 1 when a part's hashes differ.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { args, compare, LOD, partHashes } from './lib.mjs';

process.chdir(fileURLToPath(new URL('../..', import.meta.url)));
process.env.BAKE_SITE = 'machu-picchu';
delete process.env.BAKE_TERRAIN; // v1: terrain v2's parts are built by its own bake
const A = args(process.argv.slice(2), ['log']);
const box = A.box ? (([x0, z0, x1, z1]) => ({ x0, z0, x1, z1 }))(A.box.split(',').map(Number)) : null;

const { siteParts } = await import('../bake/sites/machu-picchu.mjs');
const lines = [];
const log = console.log;
console.log = (...a) => lines.push(a.join(' '));
const t0 = Date.now();
let site;
try { site = siteParts({ LOD }); } finally { console.log = log; }
const T = site.llaqta.debug;
for (const l of lines) if (A.log || /^llaqta: (lint|network|sources|merges)/.test(l)) console.log(l);
console.log(`built in ${((Date.now() - t0) / 1000).toFixed(0)} s`);

// --- Walls by height (top over foot), within the box ------------------------------
const r2 = (v) => +v.toFixed(2);
const bounds = (g) => {
  const p = g.attributes.position.array;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
  return { x0, x1, z0, z1 };
};
const meets = (b) => !box || !(b.x1 < box.x0 || b.x0 > box.x1 || b.z1 < box.z0 || b.z0 > box.z1);
const inBox = (p) => !box || (p.x >= box.x0 && p.x <= box.x1 && p.z >= box.z0 && p.z <= box.z1);
const walls = T.walls.map((w) => ({ w, b: bounds(w.geometry), h: w.T - w.lowY })).filter((r) => meets(r.b) && Number.isFinite(r.h));
const BINS = [0, 1, 2, 3, 4, 6, 10, Infinity];
const byKind = {};
for (const { w, h } of walls) {
  const k = w.kind ?? '-';
  const row = (byKind[k] ??= BINS.slice(1).map(() => 0));
  row[BINS.findIndex((b, i) => h >= b && h < BINS[i + 1])] += w.length;
}
const head = BINS.slice(1).map((b, i) => `${BINS[i]}–${b === Infinity ? '' : b} m`.padStart(9)).join('');
console.log(`walls${box ? ` in ${A.box}` : ''}: ${walls.length} pieces, ${walls.reduce((s, r) => s + r.w.length, 0).toFixed(0)} m; length (m) by height:\n${'kind'.padEnd(10)}${head}`);
for (const [k, row] of Object.entries(byKind).sort()) console.log(`${k.padEnd(10)}${row.map((v) => v.toFixed(0).padStart(9)).join('')}`);
for (const { w, b, h } of walls.filter((r) => r.h > 10).sort((a, c) => c.h - a.h)) {
  console.log(`  over 10 m: ${h.toFixed(1)} m high, ${w.length.toFixed(1)} m long, ${w.kind}${w.tag?.key ? ` ${w.tag.key}` : ''} at ${((b.x0 + b.x1) / 2).toFixed(0)},${((b.z0 + b.z1) / 2).toFixed(0)}`);
}

// --- Levels against the scan ---------------------------------------------------------
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const faces = T.faces.filter((f) => f.level && f.rings[0].some(inBox));
const d = faces.filter((f) => f.scan.n >= 8 && f.measuredW > 0).map((f) => T.levels[f.id] - f.scan.median);
console.log(`faces: ${faces.length} levelled (${faces.filter((f) => f.measuredW > 0).length} on scan data); level − scan median over ${d.length}: median |d| ${d.length ? q(d.map(Math.abs), 0.5).toFixed(2) : '-'} m, p10 ${d.length ? q(d, 0.1).toFixed(2) : '-'}, p90 ${d.length ? q(d, 0.9).toFixed(2) : '-'}`);

// --- The plan within the box, for plots -----------------------------------------------
if (A.dump) {
  const pt = (p) => [r2(p.x), r2(p.z)];
  const N = T.network;
  const plan = {
    box,
    faces: faces.map((f) => ({ id: f.id, kind: f.kind, use: f.use, level: r2(T.levels[f.id]), area: r2(f.area), rings: f.rings.map((r) => r.map(pt)),
      scan: { n: f.scan.n, median: f.scan.n ? r2(f.scan.median) : null, cover: r2(f.scan.cover) }, measured: f.measuredW ?? 0 })),
    edges: N.E.filter((e) => inBox(N.V[e.a]) || inBox(N.V[e.b])).map((e) => ({ a: pt(N.V[e.a]), b: pt(N.V[e.b]), cls: e.tags.map((t) => t.tag.cls), keys: e.tags.map((t) => t.tag.key) })),
    walls: walls.map(({ w, b, h }) => ({ box: [b.x0, b.z0, b.x1, b.z1].map(r2), h: r2(h), top: r2(w.T), foot: r2(w.lowY), length: r2(w.length), kind: w.kind, use: w.use ?? null, key: w.tag?.key ?? null })),
    stairs: T.stairs.filter((s) => s.ring.some(inBox)).map((s) => ({ key: s.key, ring: s.ring.map(pt), width: s.w })),
    lint: T.lint,
  };
  writeFileSync(A.dump, JSON.stringify(plan));
  console.log(`dumped ${plan.faces.length} faces, ${plan.edges.length} edges, ${plan.walls.length} walls, ${plan.stairs.length} stairs to ${A.dump}`);
}

// --- Every part's hashes -----------------------------------------------------------------
const hashes = partHashes(site.parts);
for (const [name, h] of Object.entries(hashes)) if (name.startsWith('llaqta')) console.log(`${name.padEnd(16)} ${String(h.vertices).padStart(8)} v  ${h.geometry}  albedo ${h.albedo}  features ${h.features}`);
if (A.save) { writeFileSync(A.save, `${JSON.stringify(hashes, null, 1)}\n`); console.log(`saved ${Object.keys(hashes).length} parts' hashes to ${A.save}`); }
if (A.compare) process.exit(compare(JSON.parse(readFileSync(A.compare, 'utf8')), hashes, 'part ').length ? 1 : 0);
