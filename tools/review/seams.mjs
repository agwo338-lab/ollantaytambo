// Where Machu Picchu's pieces meet: the faults a joint leaves, counted over
// the whole llaqta from the geometry alone (about a minute, no bake).
//   node tools/review/seams.mjs <dir> [--reuse] [--kinds] [--at x,z] [--back x,z]
// (--reuse: the last build again, 6 s; --kinds: breaks by what meets what;
// --at: the meetings at a place; --back: the lines of sight that end there;
// BAKE_TERRAIN=v2 in the environment for that target.)
// Prints and writes to <dir>/seams.json, each with its worst places (x, z):
//   sheets    fill or soil drawn over a wall that stands clear of the ground
//   through   from eye height on the walked ways, the first thing a line of
//             sight meets is the back of a face: a hole in a wall or the ground
//   inside    an eye on the ways standing inside a wall
//   cliffs    earth or turf standing upright (over 0.3 m) where a wall, a step
//             or rock should hold it (the granite's own faces do not count)
//   smears    masonry whose stones are stretched or squeezed (its unrolled frame)
//   breaks    a wall that runs on in line into another, set forward or back by
//             under 0.25 m: an upright line in the masonry
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { args, LOD } from './lib.mjs';
import { MASONRY_PATTERNS, wallCoords } from '../bake/masonry.mjs';
import { S_UNIT } from '../../src/shared/masonry.js';

process.chdir(fileURLToPath(new URL('../..', import.meta.url)));
process.env.BAKE_SITE = 'machu-picchu';
const A = args(process.argv.slice(2), ['reuse', 'kinds']);
const dir = A._[0];
if (!dir) throw new Error('usage: seams.mjs <dir> [--reuse]');
mkdirSync(dir, { recursive: true });
const PARTS = ['llaqta-ground', 'llaqta-hillside', 'llaqta-walls', 'llaqta-houses', 'llaqta-monuments', 'llaqta-carved', 'llaqta-rocks'];

if (!A.reuse) {
  const { siteParts } = await import('../bake/sites/machu-picchu.mjs');
  const log = console.log; console.log = () => {};
  let site; try { site = siteParts({ LOD }); } finally { console.log = log; }
  const P = [], K = [], keys = [], at = new Map(), S = [];
  for (const p of site.parts) {
    if (!p.name.startsWith('llaqta') || /roof|thatch|maize|works-wood|kantu/.test(p.name)) continue; // (leaves and stems have a face either way at one place)
    const pos = p.geometry.getAttribute('position').array, I = p.geometry.index?.array ?? Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), f = p.features, n = pos.length / 3;
    const keyOf = (v) => (f?.ids ? f.keys[f.ids[v]] : null);
    let wall = null;
    if (p.geometry.index && f?.keys?.some((k) => MASONRY_PATTERNS.includes(k?.pattern))) wall = wallCoords(p.geometry, (v) => MASONRY_PATTERNS.includes(keyOf(v)?.pattern), new Uint16Array(n * 2).fill(32768));
    for (let t = 0; t < I.length; t += 3) {
      const k = keyOf(I[t]), name = `${p.name}|${k?.key ?? ''}|${k?.pattern ?? ''}`;
      if (!at.has(name)) { at.set(name, keys.length); keys.push(name); }
      K.push(at.get(name));
      for (let c = 0; c < 3; c++) { const v = I[t + c]; P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); S.push(wall ? wall[v * 4] * S_UNIT : 0, wall ? (wall[v * 4 + 1] % 1600) / 100 : 0); }
    }
  }
  writeFileSync(join(dir, 'pos.bin'), Buffer.from(Float32Array.from(P).buffer)); writeFileSync(join(dir, 'key.bin'), Buffer.from(Uint16Array.from(K).buffer)); writeFileSync(join(dir, 'uv.bin'), Buffer.from(Float32Array.from(S).buffer));
  writeFileSync(join(dir, 'keys.json'), JSON.stringify(keys));
}
const load = (f, T) => { const b = readFileSync(join(dir, f)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const P = load('pos.bin', Float32Array), K = load('key.bin', Uint16Array), S = load('uv.bin', Float32Array), keys = JSON.parse(readFileSync(join(dir, 'keys.json'), 'utf8')).map((k) => k.split('|'));
const T = K.length, N = new Float32Array(T * 3), area = new Float32Array(T);
for (let t = 0; t < T; t++) {
  const o = t * 9, a = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]], b = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]];
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1e-12;
  for (let c = 0; c < 3; c++) N[t * 3 + c] = n[c] / l; area[t] = l / 2;
}
const mid = (t) => [0, 1, 2].map((c) => (P[t * 9 + c] + P[t * 9 + 3 + c] + P[t * 9 + 6 + c]) / 3);
const bvhOf = (list) => { const p = new Float32Array(list.length * 9); list.forEach((t, i) => p.set(P.subarray(t * 9, t * 9 + 9), i * 9)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return { bvh: new MeshBVH(g, { indirect: true }), list }; };
const ray = new THREE.Ray();
const cast = (B, o, d, far = 1e3) => { ray.origin.set(...o); ray.direction.set(...d); const h = B.bvh.raycastFirst(ray, THREE.DoubleSide, 0.02, far); return h && { t: B.list[h.faceIndex], d: h.distance }; };
const tris = (f) => { const r = []; for (let t = 0; t < T; t++) if (f(keys[K[t]], t)) r.push(t); return r; };
const ground = bvhOf(tris((k) => k[0] === 'llaqta-ground' || k[0] === 'llaqta-hillside'));
const every = bvhOf(tris(() => true));

// The worst places: amounts gathered over 4 m cells.
const places = (rows) => { const m = new Map(); for (const [x, z, w, note] of rows) { const k = `${Math.round(x / 4)},${Math.round(z / 4)}`, e = m.get(k) ?? { x: 0, z: 0, w: 0, note }; e.x += x * w; e.z += z * w; e.w += w; m.set(k, e); } return [...m.values()].sort((a, b) => b.w - a.w).map((e) => ({ x: +(e.x / e.w).toFixed(1), z: +(e.z / e.w).toFixed(1), amount: +e.w.toFixed(2), note: e.note })); };
const out = {};
const t0 = Date.now();
const tell = (name, unit, rows, total = rows.reduce((s, r) => s + r[2], 0)) => { const p = places(rows); out[name] = { total: +total.toFixed(2), unit, cells: p.length, worst: p.slice(0, 60) }; console.log(`${name.padEnd(8)} ${((Date.now() - t0) / 1000).toFixed(0)} s: ${total.toFixed(1)} ${unit} in ${p.length} places; ${p.slice(0, 6).map((q) => `(${q.x}, ${q.z}) ${q.amount} ${q.note ?? ''}`).join('; ')}`); };

// Sheets.
{
  const rows = [];
  for (const t of tris((k, t) => k[0] === 'llaqta-walls' && !['terrace', 'house', 'fitted', 'steps', 'outcrop', 'boulder', 'dressed'].includes(k[2]) && N[t * 3 + 1] > 0.5)) {
    const [x, y, z] = mid(t), h = cast(ground, [x, y + 3, z], [0, -1, 0], 12); // (under a roof of ground nothing is a sheet)
    const over = h ? y - (y + 3 - h.d) : 1;
    if (over > 0.02) rows.push([x, z, area[t], keys[K[t]][1]]);
  }
  tell('sheets', 'm²', rows);
}
// Cliffs.
{
  const rows = [];
  for (const t of ground.list) {
    if (keys[K[t]][0] !== 'llaqta-ground' || keys[K[t]][2] === 'outcrop' || Math.abs(N[t * 3 + 1]) > 0.35) continue;
    const ys = [P[t * 9 + 1], P[t * 9 + 4], P[t * 9 + 7]]; if (Math.max(...ys) - Math.min(...ys) < 0.3) continue;
    const [x, y, z] = mid(t), n = [N[t * 3], N[t * 3 + 1], N[t * 3 + 2]], h = cast(every, [x + n[0] * 0.03, y, z + n[2] * 0.03], [n[0], 0, n[2]], 1.2);
    if (h && keys[K[h.t]][0] !== 'llaqta-ground' && h.d < 0.8) continue; // a wall stands before it
    rows.push([x, z, area[t], keys[K[t]][1]]);
  }
  tell('cliffs', 'm²', rows);
}
// Smears.
{
  const rows = [];
  for (const t of tris((k, t) => MASONRY_PATTERNS.includes(k[2]) && k[0] !== 'llaqta-monuments' && Math.abs(N[t * 3 + 1]) < 0.7 && area[t] > 0.004)) {
    const o = t * 9, u = t * 6, e = [0, 1].map((i) => [0, 1, 2].map((c) => P[o + 3 * (i + 1) + c] - P[o + c])), n = [N[t * 3], N[t * 3 + 2]], h = Math.hypot(...n), tx = -n[1] / h, tz = n[0] / h;
    const m = e.map((v) => [v[0] * tx + v[2] * tz, v[1]]), w = [0, 1].map((i) => [S[u + 2 * (i + 1)] - S[u], S[u + 2 * (i + 1) + 1] - S[u + 1]]), det = m[0][0] * m[1][1] - m[1][0] * m[0][1];
    if (Math.abs(det) < 1e-6) continue;
    const G = [0, 1].map((c) => [(w[0][c] * m[1][1] - w[1][c] * m[0][1]) / det, (w[1][c] * m[0][0] - w[0][c] * m[1][0]) / det]);
    const bad = Math.max(Math.abs(Math.abs(G[0][0]) - 1), Math.abs(G[0][1]), Math.abs(G[1][0]), Math.abs(G[1][1] - 1));
    if (bad > 0.25) { const [x, , z] = mid(t); rows.push([x, z, area[t], `${keys[K[t]][1]} ${bad.toFixed(1)}`]); }
  }
  tell('smears', 'm²', rows);
}
// Through: eyes on the ways, every 4 m, rays all round.
{
  const rows = [], ways = JSON.parse(readFileSync('data/sites/machu-picchu/ways.json', 'utf8')).ways;
  const inWall = [];
  let eyes = 0, rays = 0;
  for (const w of ways) {
    let next = 0, acc = 0;
    for (let i = 1; i < w.points.length; i++) {
      const [a, b] = [w.points[i - 1], w.points[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; next <= acc + l; next += 6) {
        const f = l ? (next - acc) / l : 0, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
        const g = cast(ground, [x, 3000, z], [0, -1, 0]); if (!g) continue;
        const y = 3000 - g.d + 1.6, seen = [];
        for (let q = 0; q < 72; q++) for (const p of [-30, -12, 0, 10]) {
          const az = (q * 5 * Math.PI) / 180, el = (p * Math.PI) / 180, d = [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)], h = cast(every, [x, y, z], d, 60); rays++;
          if (!h || d[0] * N[h.t * 3] + d[1] * N[h.t * 3 + 1] + d[2] * N[h.t * 3 + 2] <= 0) continue;
          if (A.back && Math.hypot(x + d[0] * h.d - A.back.split(',')[0], z + d[2] * h.d - A.back.split(',')[1]) < 1.5) console.log('eye', [x, y, z].map((v) => v.toFixed(1)).join(' '), 'hit', [x + d[0] * h.d, y + d[1] * h.d, z + d[2] * h.d].map((v) => v.toFixed(2)).join(' '), 'n', [0, 1, 2].map((c) => N[h.t * 3 + c].toFixed(2)).join(' '), keys[K[h.t]].join('|'), 'tri y', [1, 4, 7].map((c) => P[h.t * 9 + c].toFixed(2)).join(' '));
          seen.push([x + d[0] * h.d, z + d[2] * h.d, 1, `${keys[K[h.t]][0]} ${keys[K[h.t]][1]} from (${x.toFixed(1)}, ${z.toFixed(1)})`]);
        }
        if (seen.length > 72) { inWall.push([x, z, 1, seen[0][3]]); continue; } // the eye itself is in a wall or a jamb
        eyes++; rows.push(...seen);
      }
      acc += l;
    }
  }
  tell('through', `of ${rays} sight lines from ${eyes} places`, rows);
  tell('inside', 'eyes on the ways inside a wall', inWall);
}
// Breaks: the outer ends of upright masonry, and the faces that run on beyond them.
{
  const walls = tris((k, t) => MASONRY_PATTERNS.includes(k[2]) && Math.abs(N[t * 3 + 1]) < 0.3 && area[t] > 0.02), B = bvhOf(walls), rows = [], kinds = [], seen = new Set();
  for (const t of walls) {
    const n = [N[t * 3], N[t * 3 + 2]], h = Math.hypot(...n), ux = -n[1] / h, uz = n[0] / h, nx = n[0] / h, nz = n[1] / h, y = mid(t)[1];
    for (const sg of [-1, 1]) {
      let best = -Infinity, bx = 0, bz = 0; for (let c = 0; c < 3; c++) { const x = P[t * 9 + c * 3], z = P[t * 9 + c * 3 + 2], s = sg * (x * ux + z * uz); if (s > best) { best = s; bx = x; bz = z; } }
      // Each face's plane carried to the edge between them, so that a bend is no break.
      const probe = (ds) => {
        const o = [bx + sg * ux * ds + nx * 0.6, y, bz + sg * uz * ds + nz * 0.6], h = cast(B, o, [-nx, 0, -nz], 1.2); if (!h) return null;
        const m = [N[h.t * 3], N[h.t * 3 + 1], N[h.t * 3 + 2]], c = m[0] * nx + m[2] * nz; if (c < 0.8 * Math.hypot(m[0], m[2])) return null;
        return { t: h.t, d: ((o[0] - nx * h.d - bx) * m[0] + (o[2] - nz * h.d - bz) * m[2]) / c };
      };
      const p0 = probe(-0.12), p1 = probe(0.15), here = p0?.d ?? 0, on = p1?.d ?? 0; if (!p0 || !p1 || Math.abs(on - here) < 0.03 || Math.abs(on - here) > 0.25) continue;
      const k = `${Math.round(bx * 2)},${Math.round(bz * 2)},${Math.round(y)}`; if (seen.has(k)) continue; seen.add(k);
      if (A.at && Math.hypot(bx - A.at.split(',')[0], bz - A.at.split(',')[1]) < 1.5) console.log(bx.toFixed(2), bz.toFixed(2), 'y', y.toFixed(2), here.toFixed(3), on.toFixed(3), [t, p0.t, p1.t].map((q) => `${keys[K[q]][1]} n ${[0, 1, 2].map((c) => N[q * 3 + c].toFixed(3)).join(' ')} m ${mid(q).map((v) => v.toFixed(2)).join(' ')}`).join(' | '));
      rows.push([bx, bz, 1, `${keys[K[t]][1]} > ${keys[K[p1.t]][1]} ${(on - here).toFixed(2)}`]); kinds.push([K[t], K[p1.t], on - here]);
    }
  }
  tell('breaks', 'm of upright line', rows); if (A.kinds) { const m = new Map(); for (const [a, b, d] of kinds) { const q = (k) => keys[k][0].slice(7) + ':' + keys[k][1].replace(/^plan:[^/]*\//, '').replace(/[-0-9a-z]*\d[-0-9a-z]*/g, '#'), k = `${q(a)} > ${q(b)}`, e = m.get(k) ?? [0, 0]; e[0]++; e[1] += Math.abs(d); m.set(k, e); } for (const [k, e] of [...m].sort((a, b) => b[1][0] - a[1][0]).slice(0, 25)) console.log('  ', e[0], (e[1] / e[0]).toFixed(3), k); }
}
writeFileSync(join(dir, 'seams.json'), JSON.stringify(out, null, 1));
