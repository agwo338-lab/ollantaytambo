// The worn ways of the llaqta: where the feet of a day fall, from a walk of the site (tools/review/walk.mjs), frozen into
// data/sites/machu-picchu/ways.json; the bake wears the ground along them (tools/bake/parts/llaqta.mjs).
//
//   node tools/cast/plan/ways.mjs <walk dir> [--write]
//
// Every household goes to the gate, the fountains, the nearest open place and its neighbours, and the places to one
// another, each by the way that costs least: down the middle rather than along a wall, a stair rather than a climb, and
// where others already walk rather than a line of its own. What is counted is people passing; a way is a line with its count.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir] = process.argv.slice(2), out = 'data/sites/machu-picchu/ways.json';
const b = readFileSync(join(dir, 'cells.bin')), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const [W, H, X0, Z0, C] = new Float64Array(ab, 0, 5), Y = new Float32Array(ab, 40, W * H), comp = new Int32Array(ab, 40 + 4 * W * H, W * H);
const walk = JSON.parse(readFileSync(join(dir, 'walk.json'), 'utf8')), home = walk.home;
const X = (k) => X0 + ((k % W) + 0.5) * C, Z = (k) => Z0 + (Math.floor(k / W) + 0.5) * C;
const PLACES = { gate: [56, 164], court: [86, 88], fountains: [100, 74], sacred: [20, 18], intihuatana: [-8, -24], plaza: [30, -50], north: [18, -120], doorways: [85, -60], mortars: [70, -20], pisonay: [85, 40], condor: [112, 40], rock: [0, -165], guardhouse: [98, 226] };
const LEGS = [['gate', 'fountains', 30], ['gate', 'sacred', 20], ['gate', 'guardhouse', 20], ['sacred', 'intihuatana', 12], ['sacred', 'plaza', 20], ['fountains', 'pisonay', 20], ['pisonay', 'mortars', 15], ['fountains', 'condor', 12], ['fountains', 'court', 12], ['plaza', 'mortars', 12], ['plaza', 'pisonay', 12], ['mortars', 'doorways', 15], ['plaza', 'north', 12], ['north', 'rock', 12], ['fountains', 'sacred', 12]];
const OPEN = ['sacred', 'plaza', 'north', 'pisonay', 'condor', 'rock', 'guardhouse'];

const cellAt = (x, z, r = 10) => { let best = -1, bd = r; const i0 = Math.floor((x - X0) / C), j0 = Math.floor((z - Z0) / C), n = Math.ceil(r / C); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const k = (j0 + j) * W + i0 + i, d = Math.hypot(i, j) * C; if (d < bd && comp[k] === home) { bd = d; best = k; } } return best; };
const edge = new Float32Array(W * H);
for (let k = 3 * W + 3; k < W * H - 3 * W - 3; k++) if (comp[k] === home) { let n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const l = k + j * W + i; if (comp[l] !== home || Math.abs(Y[l] - Y[k]) > 0.7) n++; } edge[k] = n / 49; }
// (Nobody's house is a street: its floor costs four times as much.)
const SITE = new URL('../../../data/sites/machu-picchu/plan/', import.meta.url).pathname, rings = readdirSync(SITE).filter((f) => f.endsWith('.json')).flatMap((f) => (JSON.parse(readFileSync(SITE + f, 'utf8')).houses ?? []).map((h) => h.ring));
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [p, q] = r[i], [s, t] = r[j]; if ((q > z) !== (t > z) && x < ((s - p) * (z - q)) / (t - q) + p) c = !c; } return c; };
for (const r of rings) { const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]); for (let z = Math.min(...zs); z < Math.max(...zs); z += C) for (let x = Math.min(...xs); x < Math.max(...xs); x += C) if (inRing(r, x, z)) edge[Math.floor((z - Z0) / C) * W + Math.floor((x - X0) / C)] = 1.7; }
const use = new Float32Array(W * H), DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** The least-cost ways from a cell: to one cell, or to every cell within a cost. */
const ways = (a, { to = -1, within = Infinity } = {}) => {
  const D = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), Q = [[a]]; D[a] = 0;
  for (let q = 0; q < Q.length && q <= within * 4; q++) for (const k of Q[q] ?? []) {
    if (Math.floor(D[k] * 4) !== q) continue; if (k === to) { q = Q.length; break; }
    for (const [i, j] of DIRS) {
      const l = k + j * W + i, r = Math.abs(Y[l] - Y[k]); if (comp[l] !== home || r > 0.6) continue;
      const d = D[k] + C * Math.hypot(i, j) * (1 + 1.8 * edge[l]) * (use[l] > 0 ? 1 - 0.45 * Math.min(1, use[l] / 8) : 1) + 0.6 * r + (r > 0.32 ? 1.5 : 0);
      if (d < D[l] - 1e-4) { D[l] = d; from[l] = k; (Q[Math.floor(d * 4)] ??= []).push(l); }
    }
  }
  return { D, from };
};
const links = new Map(); // passing between two neighbouring cells
const tread = (from, end, n) => { for (let k = end; from[k] >= 0; k = from[k]) { const l = from[k], id = Math.min(k, l) * 8 + DIRS.findIndex(([i, j]) => Math.min(k, l) + j * W + i === Math.max(k, l)); links.set(id, (links.get(id) ?? 0) + n); use[k] += n; use[l] += n / 2; } };

const P = Object.fromEntries(Object.entries(PLACES).map(([n, p]) => [n, cellAt(...p)]));
for (const [a, c, n] of LEGS) { const w = ways(P[a], { to: P[c] }); if (w.from[P[c]] < 0) { console.log(`no way ${a} – ${c}`); continue; } tread(w.from, P[c], n); }
const doors = walk.doors.filter((d) => d.reached).map((d) => ({ ...d, k: cellAt(d.x + d.out[0] * 0.7, d.z + d.out[1] * 0.7, 1.5) })).filter((d) => d.k >= 0);
const trees = Object.fromEntries(['gate', 'fountains', ...OPEN].map((n) => [n, ways(P[n])]));
for (const d of doors) {
  tread(trees.gate.from, d.k, 1); tread(trees.fountains.from, d.k, 3);
  const near = OPEN.reduce((a, n) => (trees[n].D[d.k] < trees[a].D[d.k] ? n : a)); tread(trees[near].from, d.k, 2);
}
for (const d of doors) { const w = ways(d.k, { within: 30 }); for (const e of doors.filter((e) => e !== d && w.from[e.k] >= 0).sort((p, q) => w.D[p.k] - w.D[q.k]).slice(0, 3)) tread(w.from, e.k, 1); }

// The passages as lines: chains between forks and ends, smoothed and thinned.
const next = new Map(), put = (a, c, n) => { if (!next.has(a)) next.set(a, new Map()); next.get(a).set(c, n); };
for (const [id, n] of links) { const a = Math.floor(id / 8), [i, j] = DIRS[id % 8], c = a + j * W + i; put(a, c, n); put(c, a, n); }
const done = new Set(), lines = [], key = (a, c) => (a < c ? `${a},${c}` : `${c},${a}`);
const follow = (a, c) => {
  const p = [a, c], n = [next.get(a).get(c)]; done.add(key(a, c));
  while (next.get(p.at(-1)).size === 2) { const k = p.at(-1), l = [...next.get(k).keys()].find((v) => v !== p.at(-2)); if (l === undefined || done.has(key(k, l))) break; done.add(key(k, l)); n.push(next.get(k).get(l)); p.push(l); }
  lines.push({ p, n: n.sort((u, v) => u - v)[n.length >> 1] });
};
for (const [a, m] of next) if (m.size !== 2) for (const c of m.keys()) if (!done.has(key(a, c))) follow(a, c);
for (const [a, m] of next) for (const c of m.keys()) if (!done.has(key(a, c))) follow(a, c);
const thin = (p, tol) => { if (p.length < 3) return p; const [a, c] = [p[0], p.at(-1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]); let m = 0, mi = 0; for (let i = 1; i < p.length - 1; i++) { const d = l > 1e-6 ? Math.abs((p[i][0] - a[0]) * (c[1] - a[1]) - (p[i][1] - a[1]) * (c[0] - a[0])) / l : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > m) { m = d; mi = i; } } return m <= tol ? [a, c] : [...thin(p.slice(0, mi + 1), tol).slice(0, -1), ...thin(p.slice(mi), tol)]; };
const list = lines.map(({ p, n }) => {
  let q = p.map((k) => [X(k), Z(k)]);
  for (let t = 0; t < 12; t++) q = q.map((v, i) => (i && i < q.length - 1 ? [0, 1].map((c) => (q[i - 1][c] + 2 * v[c] + q[i + 1][c]) / 4) : v));
  return { use: Math.round(n), points: thin(q, 0.12).map((v) => v.map((c) => +c.toFixed(2))) };
}).sort((a, c) => c.use - a.use);
// From the head of the road of the river (road andenes-orientales, tools/bake/parts/inca-roads.mjs) over the open hillside to the lanes: outside the walk.
list.push({ use: 40, points: [[182.1, 24.6], [176, 27.5], [168, 34], [160, 40.5], [152, 44.5], [145.2, 44]] });
const len = (l) => l.points.slice(1).reduce((s, v, i) => s + Math.hypot(v[0] - l.points[i][0], v[1] - l.points[i][1]), 0);
const m = (f) => Math.round(list.filter(f).reduce((s, l) => s + len(l), 0));
console.log(`${doors.length} doorways; ${list.length} lines, ${m(() => true)} m: ${m((l) => l.use >= 60)} m of main ways (60 and more), ${m((l) => l.use >= 15 && l.use < 60)} m of lanes, ${m((l) => l.use < 15)} m of paths`);
if (process.argv.includes('--write')) writeFileSync(out, `{\n "note": "Where people walk: least-cost ways between the doorways, the gate, the fountains and the open places, with a count of the passing (tools/cast/plan/ways.mjs, from a walk of the site). Inferred.",\n "ways": [\n${list.map((l) => `  ${JSON.stringify(l)}`).join(',\n')}\n ]\n}\n`);
