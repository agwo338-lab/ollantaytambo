// Whether Machu Picchu's llaqta can be walked: builds the site's parts as the
// bake does (nothing traced), then walks them on a grid by the player's own
// rules (src/player/physics.js, src/main.js: the step it climbs, the body's
// width and height), both ways, and finds what hangs together.
//
//   node tools/review/walk.mjs <dir> [--reuse] [--from x,z] [--cell 0.25] [--step 0.6]
//
// Writes to dir: soup.bin (the colliding triangles; --reuse walks those again
// without building), walk.png (top view: green what can be walked to from the
// gate, other colours what hangs together without it, dark walls), walk.json:
// the pieces (area, extent, the planned faces and houses in them, and where
// each comes nearest to a larger one: the gap to close), every doorway, stair
// and planned face with the share of it that is reached. Prints the summary.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { PLAYER } from '../../src/player/physics.js';
import { encodeRgbPng } from '../bake/png.mjs';
import { args, LOD } from './lib.mjs';

process.chdir(fileURLToPath(new URL('../..', import.meta.url)));
process.env.BAKE_SITE = 'machu-picchu';
delete process.env.BAKE_TERRAIN;
const A = args(process.argv.slice(2), ['reuse', 'time']);
const dir = A._[0];
if (!dir) throw new Error('usage: walk.mjs <dir> [--reuse]');
mkdirSync(dir, { recursive: true });
const DATA = 'data/sites/machu-picchu/plan';
const plans = readdirSync(DATA).filter((f) => f.endsWith('.json')).sort().map((f) => ({ area: f.slice(0, -5), ...JSON.parse(readFileSync(join(DATA, f), 'utf8')) }));
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [p, q] = r[j]; if ((b > z) !== (q > z) && x < ((p - a) * (z - b)) / (q - b) + a) c = !c; } return c; };
const rings = plans.map((p) => p.ring.points ?? p.ring);
for (const p of plans) for (const t of p.stairs ?? []) for (let i = 1; i < t.points.length; i++) { // (a stair may run on outside the areas)
  const [a, b] = [t.points[i - 1], t.points[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], w = t.width / 2;
  rings.push([[1, 0, 0], [1, 1, 0], [-1, 1, 0], [-1, 0, 0]].map(([s, e]) => { const q = e ? b : a, d = e ? 1 : -1; return [q[0] + u[0] * d - u[1] * w * s, q[1] + u[1] * d + u[0] * w * s]; }));
}
const all = rings.flat(), M = 14;
const B = { x0: Math.floor(Math.min(...all.map((p) => p[0]))) - M, x1: Math.ceil(Math.max(...all.map((p) => p[0]))) + M, z0: Math.floor(Math.min(...all.map((p) => p[1]))) - M, z1: Math.ceil(Math.max(...all.map((p) => p[1]))) + M };

// --- The colliding triangles --------------------------------------------------
if (!A.reuse) {
  const { siteParts } = await import('../bake/sites/machu-picchu.mjs');
  const log = console.log; console.log = () => {};
  let site; try { site = siteParts({ LOD }); } finally { console.log = log; }
  const out = { ground: [], solid: [] };
  for (const p of site.parts) {
    if (!p.collide) continue;
    const P = p.geometry.getAttribute('position').array, I = p.geometry.index?.array ?? null, n = I ? I.length : P.length / 3, to = out[p.collide];
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = I ? [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3] : [i * 3, i * 3 + 3, i * 3 + 6];
      if (Math.max(P[a], P[b], P[c]) < B.x0 || Math.min(P[a], P[b], P[c]) > B.x1 || Math.max(P[a + 2], P[b + 2], P[c + 2]) < B.z0 || Math.min(P[a + 2], P[b + 2], P[c + 2]) > B.z1) continue;
      to.push(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]);
    }
  }
  const head = Float64Array.of(out.ground.length, out.solid.length);
  writeFileSync(join(dir, 'soup.bin'), Buffer.concat([Buffer.from(head.buffer), Buffer.from(Float32Array.from(out.ground).buffer), Buffer.from(Float32Array.from(out.solid).buffer)]));
  // The designed ground, to know which of the surfaces over a point is meant to be stood on.
  const c = 0.25, W = Math.round((B.x1 - B.x0) / c), H = Math.round((B.z1 - B.z0) / c), G = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) G[j * W + i] = site.llaqta.groundAt(B.x0 + (i + 0.5) * c, B.z0 + (j + 0.5) * c) ?? NaN;
  // (Steps let into a wall's face are stood on well above the ground under them.)
  for (const l of site.llaqta.plans.flatMap((p) => p.flying)) {
    const [q, r] = l.points, n = Math.hypot(r.x - q.x, r.z - q.z), u = [(r.x - q.x) / n, (r.z - q.z) / n];
    for (let s = 0; s <= n; s += c / 4) for (let o = 0; o <= 1; o += c / 4) {
      const i = Math.floor((q.x + u[0] * s + l.out.x * o - B.x0) / c), j = Math.floor((q.z + u[1] * s + l.out.z * o - B.z0) / c);
      G[j * W + i] = l.foot + ((l.head - l.foot) * s) / n;
    }
  }
  writeFileSync(join(dir, 'ground.bin'), Buffer.from(G.buffer));
  // The retaining walls as built, for tools/cast/plan/links.mjs.
  writeFileSync(join(dir, 'walls.json'), JSON.stringify(site.llaqta.debug.chains.flatMap((c) => (c.spanPts ?? []).map((pts) => pts.map((q) => [+q.x.toFixed(3), +q.z.toFixed(3)])))));
}
const buf = readFileSync(join(dir, 'soup.bin')), [ng, ns] = new Float64Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + 16));
const floats = new Float32Array(buf.buffer.slice(buf.byteOffset + 16));
const tree = (a) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); return new MeshBVH(g, { targetLeafSize: 4 }); };
const T0 = Date.now(), lap = (n) => { if (A.time) console.log(n, ((Date.now() - T0) / 1000).toFixed(1)); };
const solids = tree(floats.slice(ng, ng + ns)), ground = tree(floats.slice(0, ng + ns));
const gb = readFileSync(join(dir, 'ground.bin')), G0 = new Float32Array(gb.buffer.slice(gb.byteOffset, gb.byteOffset + gb.length));

// --- The walk --------------------------------------------------------------------
const C = Number(A.cell ?? 0.25), STEP = Number(A.step ?? PLAYER.stepHeight), R = PLAYER.radius;
const W = Math.round((B.x1 - B.x0) / C), H = Math.round((B.z1 - B.z0) / C);
const ray = new THREE.Ray(), DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0), dir3 = new THREE.Vector3();
const under = (x, z, y) => { ray.origin.set(x, y, z); ray.direction.copy(DOWN); const h = ground.raycastFirst(ray, THREE.FrontSide); return h ? y - h.distance : null; };
const HEIGHTS = [STEP + 0.05, 1.0, PLAYER.height - 0.05];
/** Whether the body passes from (x, y, z) a cell along (dx, dz): the player's nine rays. */
const passes = (x, y, z, dx, dz) => {
  const d = Math.hypot(dx, dz); dir3.set(dx / d, 0, dz / d);
  for (const h of HEIGHTS) for (const o of [-R, 0, R]) {
    ray.origin.set(x - dir3.z * o, y + h, z + dir3.x * o); ray.direction.copy(dir3);
    if (solids.raycastFirst(ray, THREE.FrontSide, 0, d + R)) return false;
  }
  return true;
};
const X = (i) => B.x0 + (i + 0.5) * C, Z = (j) => B.z0 + (j + 0.5) * C;
lap('trees');
const inside = new Uint8Array(W * H), Y = new Float32Array(W * H).fill(NaN), comp = new Int32Array(W * H).fill(-1);
/** Every triangle of a soup over the cells whose middles it covers: fn(cell, y, facing up). */
const raster = (T, fn) => {
  for (let t = 0; t < T.length; t += 9) {
    const ax = T[t], ay = T[t + 1], az = T[t + 2], ux = T[t + 3] - ax, uy = T[t + 4] - ay, uz = T[t + 5] - az, vx = T[t + 6] - ax, vy = T[t + 7] - ay, vz = T[t + 8] - az;
    const n = uz * vx - ux * vz; if (Math.abs(n) < 1e-9) continue; // upright
    const i0 = Math.max(0, Math.ceil((ax + Math.min(0, ux, vx) - B.x0) / C - 0.5)), i1 = Math.min(W - 1, Math.floor((ax + Math.max(0, ux, vx) - B.x0) / C - 0.5));
    const j0 = Math.max(0, Math.ceil((az + Math.min(0, uz, vz) - B.z0) / C - 0.5)), j1 = Math.min(H - 1, Math.floor((az + Math.max(0, uz, vz) - B.z0) / C - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = X(i) - ax, pz = Z(j) - az, v = (uz * px - ux * pz) / n, u = (vx * pz - vz * px) / n;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) fn(j * W + i, ay + u * uy + v * vy, n > 0);
    }
  }
};
for (const r of rings) {
  const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
  for (let j = Math.max(0, Math.floor((Math.min(...zs) - B.z0) / C)); j <= Math.min(H - 1, (Math.max(...zs) - B.z0) / C); j++)
    for (let i = Math.max(0, Math.floor((Math.min(...xs) - B.x0) / C)); i <= Math.min(W - 1, (Math.max(...xs) - B.x0) / C); i++) if (!inside[j * W + i] && inRing(r, X(i), Z(j))) inside[j * W + i] = 1;
}
const reach = Float32Array.from(inside, (_, k) => { // how high over the point a surface may be and still be its ground
  const i = k % W, j = (k - i) / W, g = G0[Math.min(Math.round((B.z1 - B.z0) / 0.25) - 1, Math.floor((Z(j) - B.z0) / 0.25)) * Math.round((B.x1 - B.x0) / 0.25) + Math.floor((X(i) - B.x0) / 0.25)];
  return (Number.isNaN(g) ? 2500 : g) + PLAYER.stepHeight;
});
raster(floats.subarray(0, ng + ns), (k, y, up) => { if (up && inside[k] && y <= reach[k] && !(Y[k] >= y)) Y[k] = y; });
// Room to stand: nothing over the head, not within a wall.
const low = new Uint8Array(W * H);
raster(floats.subarray(ng, ng + ns), (k, y) => { if (y > Y[k] + 0.7 && y < Y[k] + PLAYER.height - 0.05) low[k] = 1; });
for (let k = 0; k < W * H; k++) if (low[k]) Y[k] = NaN;
lap('stand0');
const near = new Int8Array(W * H).fill(-1), box3 = new THREE.Box3(), M4 = new THREE.Matrix4();
const walled = (k) => {
  if (near[k] < 0) {
    const i = k % W, x = X(i), z = Z((k - i) / W), r = R + 2 * C;
    box3.min.set(x - r, Y[k], z - r); box3.max.set(x + r, Y[k] + PLAYER.height + STEP, z + r);
    near[k] = solids.intersectsBox(box3, M4) ? 1 : 0;
  }
  return near[k];
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const joined = (k, l, dx, dz) => {
  if (Math.abs(Y[k] - Y[l]) > STEP) return false;
  if (!walled(k)) return true;
  const i = k % W, j = (k - i) / W;
  return passes(X(i), Math.max(Y[k], Y[l] - 0.05), Z(j), dx * C, dz * C) || passes(X(i + dx), Math.max(Y[l], Y[k] - 0.05), Z(j + dz), -dx * C, -dz * C);
};
const pieces = [];
for (let s = 0; s < W * H; s++) {
  if (comp[s] >= 0 || Number.isNaN(Y[s])) continue;
  const id = pieces.length, q = [s]; comp[s] = id;
  for (let h = 0; h < q.length; h++) {
    const k = q[h], i = k % W, j = (k - i) / W;
    for (const [dx, dz] of DIRS) {
      const a = i + dx, b = j + dz, l = b * W + a;
      if (a < 0 || b < 0 || a >= W || b >= H || comp[l] >= 0 || Number.isNaN(Y[l]) || !joined(k, l, dx, dz)) continue;
      comp[l] = id; q.push(l);
    }
  }
  let sx = 0, sz = 0, sy = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const k of q) { const i = k % W, x = X(i), z = Z((k - i) / W); sx += x; sz += z; sy += Y[k]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  pieces.push({ id, cells: q, area: q.length * C * C, x: sx / q.length, z: sz / q.length, y: sy / q.length, box: [x0, z0, x1, z1] });
}
lap('flood');
const from = A.from ? A.from.split(',').map(Number) : null;
let home = pieces.reduce((a, b) => (b.area > a.area ? b : a)).id;
if (from) { const k = Math.floor((from[1] - B.z0) / C) * W + Math.floor((from[0] - B.x0) / C); if (comp[k] >= 0) home = comp[k]; }

// --- What is in the pieces --------------------------------------------------------
const nearest = (x, z, r, y = null) => { // the piece at a point: the nearest cell to stand on within r (and near height y)
  let best = -1, bd = r * r + 1e-9; const n = Math.ceil(r / C), i0 = Math.floor((x - B.x0) / C), j0 = Math.floor((z - B.z0) / C);
  for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
    const i = i0 + a, j = j0 + b; if (i < 0 || j < 0 || i >= W || j >= H) continue;
    const k = j * W + i, d = (X(i) - x) ** 2 + (Z(j) - z) ** 2;
    if (comp[k] < 0 || d > bd || (y !== null && Math.abs(Y[k] - y) > 0.8)) continue;
    bd = d; best = comp[k];
  }
  return best;
};
const share = (ring) => {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), by = new Map(); let n = 0;
  for (let j = Math.max(0, Math.floor((Math.min(...zs) - B.z0) / C)); j <= Math.min(H - 1, Math.floor((Math.max(...zs) - B.z0) / C)); j++)
    for (let i = Math.max(0, Math.floor((Math.min(...xs) - B.x0) / C)); i <= Math.min(W - 1, Math.floor((Math.max(...xs) - B.x0) / C)); i++) {
      if (!inRing(ring, X(i), Z(j))) continue;
      const c = comp[j * W + i]; if (c < 0) continue; n++; by.set(c, (by.get(c) ?? 0) + 1);
    }
  const top = [...by].sort((a, b) => b[1] - a[1])[0];
  return { cells: n, piece: top?.[0] ?? -1, reached: n ? (by.get(home) ?? 0) / n : 0 };
};
const houses = [], stairs = [], levels = [], doors = [];
for (const p of plans) {
  for (const h of p.houses ?? []) {
    const ring = h.ring, c = ring.reduce((s, q) => [s[0] + q[0] / ring.length, s[1] + q[1] / ring.length], [0, 0]);
    const inner = ring.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]), t = Math.max(0, 1 - ((h.thickness ?? 0.8) * 1.4) / d); return [c[0] + (x - c[0]) * t, c[1] + (z - c[1]) * t]; });
    const s = share(inner);
    houses.push({ area: p.area, id: h.id, label: h.label, x: +c[0].toFixed(1), z: +c[1].toFixed(1), ...s });
    for (const [n, d] of (h.doors ?? []).entries()) {
      const a = ring[d.side], b = ring[(d.side + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      let o = [u[1], -u[0]]; const m = [a[0] + u[0] * d.s, a[1] + u[1] * d.s];
      if ((m[0] - c[0]) * o[0] + (m[1] - c[1]) * o[1] < 0) o = [-o[0], -o[1]];
      const t = h.thickness ?? 0.8, out = nearest(m[0] + o[0] * 0.55, m[1] + o[1] * 0.55, 0.6), inn = nearest(m[0] - o[0] * (t + 0.5), m[1] - o[1] * (t + 0.5), 0.6);
      const yo = under(m[0] + o[0] * 0.6, m[1] + o[1] * 0.6, (h.y ?? 2500) + 6), yi = under(m[0] - o[0] * (t + 0.5), m[1] - o[1] * (t + 0.5), (h.y ?? 2500) + 1);
      doors.push({ area: p.area, id: `${h.id}#${n}`, x: +m[0].toFixed(1), z: +m[1].toFixed(1), out: [+o[0].toFixed(2), +o[1].toFixed(2)], evidence: d.evidence, inside: inn, outside: out, through: inn >= 0 && inn === out, sill: yi !== null && yo !== null ? +(yi - yo).toFixed(2) : null, reached: inn === home });
    }
  }
  for (const s of p.stairs ?? []) {
    const a = s.points[0], b = s.points.at(-1), a1 = s.points[1], b1 = s.points.at(-2), un = (p0, p1) => { const l = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) || 1; return [(p0[0] - p1[0]) / l, (p0[1] - p1[1]) / l]; };
    const ua = un(a, a1), ub = un(b, b1), yOf = (q, u, o) => under(q[0] + u[0] * o, q[1] + u[1] * o, 2600);
    const foot = nearest(a[0] + ua[0] * 0.6, a[1] + ua[1] * 0.6, 0.7), head = nearest(b[0] + ub[0] * 0.6, b[1] + ub[1] * 0.6, 0.7), mid = nearest((a[0] + a1[0]) / 2, (a[1] + a1[1]) / 2, 0.6);
    const jump = (q, u) => { const y0 = yOf(q, u, -0.3), y1 = yOf(q, u, 0.6); return y0 === null || y1 === null ? null : +(y1 - y0).toFixed(2); };
    stairs.push({ area: p.area, name: s.name, foot: a.map((v) => +v.toFixed(1)), head: b.map((v) => +v.toFixed(1)), pieces: [foot, mid, head], joins: foot >= 0 && foot === mid && mid === head, jumps: [jump(a, ua), jump(b, ub)], reached: mid === home });
  }
  for (const l of p.levels ?? []) if (l.at) { const c = nearest(l.at[0], l.at[1], 1.5); levels.push({ area: p.area, name: l.name, label: l.label, kind: l.kind, m2: l.area, x: l.at[0], z: l.at[1], piece: c, reached: c === home }); }
}
// Where each piece comes nearest to another: the lowest step (or the wall) between neighbouring cells up to 1 m apart.
const gaps = new Map();
for (let k = 0; k < W * H; k++) {
  if (comp[k] < 0) continue;
  const i = k % W, j = (k - i) / W;
  for (const [dx, dz] of [[1, 0], [0, 1], [2, 0], [0, 2], [4, 0], [0, 4], [6, 0], [0, 6]]) {
    const l = (j + dz) * W + i + dx; if (i + dx >= W || j + dz >= H || comp[l] < 0 || comp[l] === comp[k]) continue;
    const a = Math.min(comp[k], comp[l]), b = Math.max(comp[k], comp[l]), d = Math.abs(Y[k] - Y[l]), key = `${a},${b}`, cost = d + 0.15 * (Math.max(dx, dz) - 1), e = gaps.get(key);
    if (!e || cost < e.cost) gaps.set(key, { a, b, cost, drop: +d.toFixed(2), across: +(Math.max(dx, dz) * C).toFixed(2), x: +X(i).toFixed(1), z: +Z(j).toFixed(1) });
  }
}
// For plots: every cell's height and piece.
writeFileSync(join(dir, 'cells.bin'), Buffer.concat([Buffer.from(Float64Array.of(W, H, B.x0, B.z0, C).buffer), Buffer.from(Y.buffer), Buffer.from(comp.buffer)]));
const big = pieces.filter((p) => p.area >= 3).sort((a, b) => b.area - a.area);
const list = big.map((p) => ({
  id: p.id, home: p.id === home, area: +p.area.toFixed(0), at: [+p.x.toFixed(1), +p.z.toFixed(1)], y: +p.y.toFixed(1), box: p.box.map((v) => +v.toFixed(1)),
  faces: levels.filter((l) => l.piece === p.id).map((l) => `${l.area}/${l.name}`), houses: houses.filter((h) => h.piece === p.id).map((h) => `${h.area}/${h.id}`),
  gaps: [...gaps.values()].filter((g) => (g.a === p.id || g.b === p.id) && pieces[g.a === p.id ? g.b : g.a].area >= 3).sort((a, b) => a.cost - b.cost).slice(0, 5).map((g) => ({ to: g.a === p.id ? g.b : g.a, drop: g.drop, across: g.across, x: g.x, z: g.z })),
}));
// --- How far it is to walk ----------------------------------------------------------
// Between places a day would take one to: the walk against the straight line. A long way round means a way is missing.
const PLACES = { gate: [56, 164], 'royal court': [86, 88], fountains: [100, 74], 'sacred plaza': [20, 18], intihuatana: [-8, -24], 'main plaza': [30, -50], 'three doorways': [85, -60], mortars: [70, -20], pisonay: [85, 40], condor: [112, 40], 'sacred rock': [0, -165], guardhouse: [98, 226] };
const LEGS = [['gate', 'fountains'], ['gate', 'guardhouse'], ['gate', 'sacred plaza'], ['fountains', 'royal court'], ['fountains', 'sacred plaza'], ['fountains', 'pisonay'], ['fountains', 'condor'], ['sacred plaza', 'intihuatana'], ['sacred plaza', 'main plaza'], ['main plaza', 'mortars'], ['main plaza', 'three doorways'], ['main plaza', 'pisonay'], ['main plaza', 'sacred rock'], ['pisonay', 'condor'], ['mortars', 'three doorways']];
const spread = (a) => { // metres walked from a cell, over what hangs together with it
  const D = new Float32Array(W * H).fill(Infinity), Q = [[a]]; D[a] = 0;
  for (let q = 0; q < Q.length; q++) for (const k of Q[q] ?? []) {
    if (Math.floor(D[k] * 4) !== q) continue;
    for (const [i, j] of DIRS) { const l = k + j * W + i, d = D[k] + C * Math.hypot(i, j); if (comp[l] === comp[k] && d < D[l] - 1e-4 && Math.abs(Y[l] - Y[k]) <= STEP) { D[l] = d; (Q[Math.floor(d * 4)] ??= []).push(l); } }
  }
  return D;
};
const cellAt = ([x, z]) => { let best = -1, bd = 10; const i0 = Math.floor((x - B.x0) / C), j0 = Math.floor((z - B.z0) / C); for (let j = -40; j <= 40; j++) for (let i = -40; i <= 40; i++) { const k = (j0 + j) * W + i0 + i, d = Math.hypot(i, j) * C; if (d < bd && comp[k] === home) { bd = d; best = k; } } return best; };
const from1 = new Map(), legs = LEGS.map(([a, b]) => { if (!from1.has(a)) { const k = cellAt(PLACES[a]); from1.set(a, k < 0 ? null : spread(k)); } const k = cellAt(PLACES[b]), D = from1.get(a); return { from: a, to: b, walk: D && k >= 0 && D[k] < 1e9 ? Math.round(D[k]) : null, straight: Math.round(Math.hypot(PLACES[a][0] - PLACES[b][0], PLACES[a][1] - PLACES[b][1])) }; });
const far = from1.get('gate');
lap('ways');

writeFileSync(join(dir, 'walk.json'), JSON.stringify({ home, box: B, pieces: list, doors, stairs, houses, levels, legs }, null, 1));

// --- The map ------------------------------------------------------------------------
const rgb = new Uint8Array(W * H * 3), hue = (n) => { const h = (n * 0.61803) % 1, f = (o) => { const t = (h + o) % 1; return Math.max(0, Math.min(1, Math.abs(t * 6 - 3) - 1)); }; return [f(0), f(2 / 3), f(1 / 3)]; };
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const k = j * W + i, c = comp[k]; let col = inside[k] ? [0.16, 0.15, 0.17] : [0.05, 0.05, 0.06];
  if (c >= 0) {
    const r = i + 1 < W && !Number.isNaN(Y[k + 1]) ? Y[k + 1] - Y[k] : 0, s = Math.max(0.45, Math.min(1, 0.85 + r * 0.6));
    const g = c === home && far ? far[k] : NaN, t = Math.min(1, g / 600); // (the gate's ground by the walk from it: green near, red at 600 m, a dark line every 50 m)
    col = c === home ? (g % 50 < 0.8 ? [0.1, 0.1, 0.1] : [(0.3 + 0.6 * t) * s, (0.75 - 0.5 * t) * s, 0.3 * s]) : pieces[c].area < 3 ? [0.35, 0.32, 0.36] : hue(c).map((v) => (0.35 + 0.6 * v) * s);
  }
  rgb.set(col.map((v) => Math.round(v * 255)), k * 3);
}
writeFileSync(join(dir, 'walk.png'), encodeRgbPng(rgb, W, H));
const sum = (l, f) => l.filter(f).length, stood = pieces.reduce((s, p) => s + p.area, 0);
console.log(`ground to stand on ${stood.toFixed(0)} m² in ${big.length} pieces of 3 m² and more; reached from the gate ${pieces[home].area.toFixed(0)} m² (${(100 * pieces[home].area / stood).toFixed(0)} %)`);
console.log(`doorways ${doors.length}: ${sum(doors, (d) => d.through)} passable, ${sum(doors, (d) => d.reached)} reached; houses ${houses.length}: ${sum(houses, (h) => h.reached > 0.5)} reached`);
console.log(`stairs ${stairs.length}: ${sum(stairs, (s) => s.joins)} join foot and head, ${sum(stairs, (s) => s.reached)} reached; planned faces ${levels.length}: ${sum(levels, (l) => l.reached)} reached`);
console.log(`ways (walked / straight, m): ${legs.map((l) => `${l.from} – ${l.to} ${l.walk ?? 'none'}/${l.straight}`).join(', ')}`);
