// Machu Picchu's llaqta without a bake: builds the site's parts as the bake
// does (siteParts, about a minute, nothing traced) and prints the llaqta's
// lint, its walls by height and its levels against the scan; optionally
// dumps the plan within a box, and saves or compares every part's hashes
// (the check that a change left the other outputs as they were).
//
//   node tools/review/llaqta.mjs [--box x0,z0,x1,z1] [--dump out.json] [--log]
//     [--save parts.json] [--compare parts.json] [--lines dir] [--profile x0,z0,x1,z1[;...]] [--at x,z[;...]]
//
// Coordinates are Machu Picchu's scene frame (x east, z south, m). --box
// limits the wall statistics and the dump to walls, faces and stairs that
// reach into it; --log prints the whole build report, not only the
// llaqta's summary. --compare exits 1 when a part's hashes differ.
// --profile prints sections every 0.5 m along each line: the scan's ground
// there (edge cells included), the built ground,
// and the walls the line crosses (their head and foot), to read a flight's
// treads and risers against a photograph. --at says what owns the ground at
// each point (a face, its kind and level; a stair; the hillside's class).
// --lines writes what photos.mjs overlay draws over a photograph: dir/lines.json,
// the llaqta's edges in 3D (every wall's head, foot and ends, the stairs'
// steps and side walls, the houses, each levelled face's outline), each wall
// coloured by what placed its line as in llaqta-sources.svg (lineSource),
// with the wall's head corners as numbered candidates for control points
// (with --box, also the built ground over it every 0.5 m, for photos.mjs plan --built);
// and dir/occluder.bin, every part's triangles within 2 km (Float32 xyz,
// non-indexed), which hide the edges the model itself hides.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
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

// Where the hillside lint found ground above a wall's top or heaped at its
// foot (in the box, 3 m clusters, longest first).
{
  const spots = new Map();
  for (const w of T.lint?.hillside.where ?? []) {
    if (box && (w.x < box.x0 || w.x > box.x1 || w.z < box.z0 || w.z > box.z1)) continue;
    const k = `${w.kind} ${Math.round(w.x / 3) * 3},${Math.round(w.z / 3) * 3}`, e = spots.get(k) ?? { m: 0, by: 0 };
    e.m += 0.5; e.by = Math.max(e.by, w.by); spots.set(k, e);
  }
  const top = [...spots].sort((a, b) => b[1].m - a[1].m).slice(0, 12);
  if (top.length) console.log(`hillside against walls (kind x,z: length, most): ${top.map(([k, e]) => `${k}: ${e.m} m, ${e.by.toFixed(1)} m`).join('; ')}`);
}

// What placed a wall's line, as tools/bake/llaqta/sources.mjs colours it (its
// design tie-breaks, which need the merges, read as the line's own source),
// with the lines read from photographs (cast-photo-N) apart.
const LINE_CLASSES = {
  osm: '#009E73', scan: '#0072B2', fitted: '#56B4E9', photo: '#F0E442', closure: '#E69F00', hill: '#CC79A7', outline: '#bbbbbb',
  free: '#ffffff', stair: '#c07a3a', building: '#ff4040', face: '#ffffff',
};
function lineSource(w) {
  const t = w.tag;
  if (t) {
    if (t.cls === 'pad' || t.cls === 'plaza') return 'outline';
    if (t.cls === 'split') return 'fitted';
    if (t.key?.includes('cast-photo-')) return 'photo';
    return t.src === 'cast' ? 'scan' : 'osm';
  }
  return w.kind === 'cut' || w.kind === 'rock' || w.kind === 'return' ? 'hill' : 'closure';
}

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

// The built ground against the scan's lowest surface (edge cells included,
// so the flights' risers and narrow treads count) over the box, every 0.5 m:
// a flight read wrong shows here first.
if (box) {
  const { loadMeasured } = await import('../bake/measured.mjs');
  const M = loadMeasured(), g = [];
  for (let z = box.z0 + 0.25; z < box.z1; z += 0.5) for (let x = box.x0 + 0.25; x < box.x1; x += 0.5) {
    const y = M.atAll(x, z), b = site.llaqta.groundAt(x, z);
    if (Number.isFinite(y) && Number.isFinite(b)) g.push(b - y);
  }
  const a = g.map(Math.abs);
  // Among close-set houses a scan standing well over the model is a wall head, not ground (tools/cast/plan/README.md, 5).
  const floor = g.filter((v) => v >= -1.2).map(Math.abs);
  console.log(`ground − scan without wall heads (scan over 1.2 m above the model) over ${floor.length} cells: median |d| ${floor.length ? q(floor, 0.5).toFixed(2) : '-'} m`);
  console.log(`ground − scan (edge cells included) over ${g.length} cells: median |d| ${g.length ? q(a, 0.5).toFixed(2) : '-'} m, p10 ${g.length ? q(g, 0.1).toFixed(2) : '-'}, p90 ${g.length ? q(g, 0.9).toFixed(2) : '-'}, over 1 m ${g.length ? ((100 * a.filter((v) => v > 1).length) / g.length).toFixed(0) : '-'} %, over 3 m ${g.length ? ((100 * a.filter((v) => v > 3).length) / g.length).toFixed(0) : '-'} %`);
}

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

// --- Edges for photograph overlays (photos.mjs overlay) -----------------------------------
if (A.lines) {
  const THREE = await import('three');
  const DEG30 = 30;
  const segs = [];
  const push = (g, cls, key, angle = DEG30) => {
    const e = new THREE.EdgesGeometry(g, angle).attributes.position.array;
    for (let i = 0; i < e.length; i += 6) segs.push([cls, key, ...Array.from(e.subarray(i, i + 6), (v) => +v.toFixed(2))]);
  };
  for (const w of T.walls) push(w.geometry, lineSource(w), w.tag?.key ?? null);
  for (const w of T.free ?? []) push(w.geometry, 'free', w.key);
  for (const w of T.sides ?? []) push(w.geometry, 'stair', w.key);
  for (const w of T.steps ?? []) push(w.geometry, 'stair', w.key);
  for (const p of site.parts.filter((q) => q.name === 'llaqta-houses' || q.name === 'llaqta-roofs')) push(p.geometry, 'building', null, 40);
  // Each levelled face's outline at its level.
  for (const f of T.faces) {
    if (!f.level) continue;
    const y = +T.levels[f.id].toFixed(2);
    for (const r of f.rings) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; segs.push(['face', f.id, +a.x.toFixed(2), y, +a.z.toFixed(2), +b.x.toFixed(2), y, +b.z.toFixed(2)]); });
  }
  // Candidate control points: the corners and ends of the walls' heads (where
  // the head's edges turn by more than 25° in plan, or stop), merged within 0.3 m.
  const key = (x, z) => `${Math.round(x / 0.3)},${Math.round(z / 0.3)}`;
  const node = new Map();
  for (const w of T.walls) {
    const p = w.geometry.attributes.position.array;
    let top = -Infinity;
    for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
    const e = new THREE.EdgesGeometry(w.geometry, DEG30).attributes.position.array;
    for (let i = 0; i < e.length; i += 6) {
      const [x0, y0, z0, x1, y1, z1] = e.subarray(i, i + 6);
      if (y0 < top - 0.6 || y1 < top - 0.6 || Math.hypot(x1 - x0, z1 - z0) < 0.05) continue;
      for (const [x, y, z, ox, oz] of [[x0, y0, z0, x1, z1], [x1, y1, z1, x0, z0]]) {
        const k = key(x, z);
        const n = node.get(k) ?? { x, z, y, dirs: [], cls: lineSource(w) };
        n.y = Math.max(n.y, y);
        const l = Math.hypot(ox - x, oz - z);
        if (!n.dirs.some((d) => Math.abs(d.x - (ox - x) / l) < 1e-3 && Math.abs(d.z - (oz - z) / l) < 1e-3)) n.dirs.push({ x: (ox - x) / l, z: (oz - z) / l });
        node.set(k, n);
      }
    }
  }
  const corners = [];
  for (const n of node.values()) {
    const straight = n.dirs.length === 2 && n.dirs[0].x * n.dirs[1].x + n.dirs[0].z * n.dirs[1].z < -Math.cos(25 * Math.PI / 180);
    if (!straight) corners.push([+n.x.toFixed(2), +n.z.toFixed(2), +n.y.toFixed(2), n.cls]);
  }
  // The traced buildings' corners (OpenStreetMap's outlines, on which the houses
  // stand) at their floor: for control points on a corner's vertical edge.
  const { loadFeatures } = await import('../bake/features.mjs');
  const buildings = [];
  for (const f of loadFeatures().features.filter((q) => q.layer === 'llaqta-buildings' && q.ring)) {
    const y = T.floors?.[f.key]?.y ?? T.floors?.get?.(f.key)?.y ?? null;
    const r = f.ring.at(-1).x === f.ring[0].x && f.ring.at(-1).z === f.ring[0].z ? f.ring.slice(0, -1) : f.ring;
    r.forEach((b, i) => {
      const a = r[(i + r.length - 1) % r.length], c = r[(i + 1) % r.length];
      const u = { x: b.x - a.x, z: b.z - a.z }, w = { x: c.x - b.x, z: c.z - b.z };
      const cos = (u.x * w.x + u.z * w.z) / (Math.hypot(u.x, u.z) * Math.hypot(w.x, w.z) || 1);
      if (cos < Math.cos(25 * Math.PI / 180)) buildings.push([+b.x.toFixed(2), +b.z.toFixed(2), y === null ? null : +y.toFixed(2), f.key]);
    });
  }
  mkdirSync(A.lines, { recursive: true });
  // With --box, the built ground over it every 0.5 m (photos.mjs plan --built).
  let ground = null;
  if (box) {
    const R = 0.5, w = Math.round((box.x1 - box.x0) / R), h = Math.round((box.z1 - box.z0) / R), y = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) y.push(+site.llaqta.groundAt(box.x0 + (i + 0.5) * R, box.z0 + (j + 0.5) * R).toFixed(2));
    ground = { x0: box.x0, z0: box.z0, res: R, w, h, y };
  }
  writeFileSync(join(A.lines, 'lines.json'), JSON.stringify({ classes: LINE_CLASSES, segs, corners, buildings, ground }));
  // Occluder: every part's triangles within 2 km of the llaqta, non-indexed.
  const tris = [];
  let n = 0;
  for (const p of site.parts) {
    const g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry;
    const a = g.attributes.position.array;
    const keep = new Float32Array(a.length);
    let m = 0;
    for (let i = 0; i < a.length; i += 9) {
      if (Math.abs(a[i]) > 2000 || Math.abs(a[i + 2]) > 2000) continue;
      keep.set(a.subarray(i, i + 9), m); m += 9;
    }
    tris.push(keep.subarray(0, m)); n += m;
  }
  const all = new Float32Array(n);
  let o = 0;
  for (const t of tris) { all.set(t, o); o += t.length; }
  writeFileSync(join(A.lines, 'occluder.bin'), Buffer.from(all.buffer));
  console.log(`lines: ${segs.length} edges, ${corners.length} corners, ${buildings.length} building corners, ${(n / 9 / 1e6).toFixed(2)} M occluder triangles -> ${A.lines}`);
}

// --- Sections across flights ---------------------------------------------------------------
if (A.profile) {
  const { loadMeasured } = await import('../bake/measured.mjs');
  const M = loadMeasured();
  const G = M.grid;
  const scanAt = (x, z) => { const i = Math.floor((x - G.x0) / G.res), j = Math.floor((z - G.z0) / G.res); const v = i >= 0 && j >= 0 && i < G.width && j < G.height ? G.all[j * G.width + i] : NaN; return v; };
  // Wall pieces as plan segments (their head line), to report crossings.
  const pieces = T.walls.map((w) => {
    const p = w.geometry.attributes.position.array;
    let top = -Infinity; for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
    let best = null;
    for (let i = 0; i < p.length; i += 3) for (let k = i + 3; k < p.length; k += 3) {
      if (p[i + 1] < top - 0.05 || p[k + 1] < top - 0.05) continue;
      const d = Math.hypot(p[k] - p[i], p[k + 2] - p[i + 2]);
      if (!best || d > best.d) best = { d, a: { x: p[i], z: p[i + 2] }, b: { x: p[k], z: p[k + 2] } };
    }
    return best && { ...best, w, top };
  }).filter(Boolean);
  const cross = (a, b, c, d) => { const r = { x: b.x - a.x, z: b.z - a.z }, s2 = { x: d.x - c.x, z: d.z - c.z }, den = r.x * s2.z - r.z * s2.x; if (Math.abs(den) < 1e-9) return null; const t = ((c.x - a.x) * s2.z - (c.z - a.z) * s2.x) / den, u = ((c.x - a.x) * r.z - (c.z - a.z) * r.x) / den; return t >= 0 && t <= 1 && u >= -0.05 && u <= 1.05 ? t : null; };
  for (const line of A.profile.split(';')) {
    const [x0, z0, x1, z1] = line.split(',').map(Number), L = Math.hypot(x1 - x0, z1 - z0);
    console.log(`profile ${line} (${L.toFixed(1)} m): s, x, z, scan, built`);
    for (let s = 0; s <= L + 1e-6; s += 0.5) {
      const x = x0 + ((x1 - x0) * s) / L, z = z0 + ((z1 - z0) * s) / L, sc = scanAt(x, z), b = T.levelAt(x, z);
      console.log(`  ${s.toFixed(1).padStart(5)} ${x.toFixed(1).padStart(7)} ${z.toFixed(1).padStart(7)}  ${Number.isFinite(sc) ? sc.toFixed(2) : '   -   '}  ${Number.isFinite(b) ? b.toFixed(2) : '-'}`);
    }
    const hits = pieces.map((q) => ({ q, t: cross({ x: x0, z: z0 }, { x: x1, z: z1 }, q.a, q.b) })).filter((h) => h.t !== null).sort((a, b) => a.t - b.t);
    for (const { q, t } of hits) console.log(`  wall at s ${(t * L).toFixed(1)}: head ${q.top.toFixed(2)}, foot ${q.w.lowY.toFixed(2)} (${(q.top - q.w.lowY).toFixed(2)} m), ${q.w.kind} ${lineSource(q.w)} ${q.w.tag?.key ?? ''}`);
  }
}

// --- What owns the ground at points ------------------------------------------------------
if (A.at) {
  const H = T.hillside, CLS = ['none', 'grass', 'bank', 'rock', 'lane'];
  for (const s of A.at.split(';')) {
    const [x, z] = s.split(',').map(Number), o = H.ownerAt(x, z), f = o >= 0 ? T.faces[o] : null;
    const i = Math.round((x - H.BOX.x0) / H.S), j = Math.round((z - H.BOX.z0) / H.S), k = j * H.nx + i;
    const what = f ? `face ${f.id} ${f.kind}${f.rock ? ' rock' : ''} level ${Number.isFinite(T.levels[o]) ? T.levels[o].toFixed(2) : '-'} from ${f.levelFrom ?? '-'}, ${f.area?.toFixed(0)} m²` : o <= -2 ? `stair ${T.stairs[-2 - o]?.key}` : `hillside ${CLS[H.cls[k]] ?? '?'}`;
    console.log(`at ${x},${z}: ground ${T.levelAt(x, z).toFixed(2)}; ${what}`);
  }
}

// --- Every part's hashes -----------------------------------------------------------------
const hashes = partHashes(site.parts);
for (const [name, h] of Object.entries(hashes)) if (name.startsWith('llaqta')) console.log(`${name.padEnd(16)} ${String(h.vertices).padStart(8)} v  ${h.geometry}  albedo ${h.albedo}  features ${h.features}`);
if (A.save) { writeFileSync(A.save, `${JSON.stringify(hashes, null, 1)}\n`); console.log(`saved ${Object.keys(hashes).length} parts' hashes to ${A.save}`); }
if (A.compare) process.exit(compare(JSON.parse(readFileSync(A.compare, 'utf8')), hashes, 'part ').length ? 1 : 0);
