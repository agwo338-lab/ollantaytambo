// The shortest walk between places, from a walk of the site (walk.mjs): its length, and views along it at eye level for
// shoot.mjs, each looking down the way, so that a route can be judged as someone walking it sees it.
//
//   node tools/review/route.mjs <walk dir> <out.json> <name> x,z x,z [x,z ...] [--every 14]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { args } from './lib.mjs';

const A = args(process.argv.slice(2), []), [dir, out, name, ...stops] = A._, EVERY = Number(A.every ?? 14);
const b = readFileSync(join(dir, 'cells.bin')), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const [W, H, X0, Z0, C] = new Float64Array(ab, 0, 5), Y = new Float32Array(ab, 40, W * H), comp = new Int32Array(ab, 40 + 4 * W * H, W * H);
const home = JSON.parse(readFileSync(join(dir, 'walk.json'), 'utf8')).home, X = (k) => X0 + ((k % W) + 0.5) * C, Z = (k) => Z0 + (Math.floor(k / W) + 0.5) * C;
const cell = (s) => { const [x, z] = s.split(',').map(Number); let best = -1, bd = 9; for (let k = 0; k < W * H; k++) if (comp[k] === home) { const d = Math.hypot(X(k) - x, Z(k) - z); if (d < bd) { bd = d; best = k; } } if (best < 0) throw new Error(`nothing walkable within 9 m of ${s}`); return best; };
// (Close to a wall costs more: people walk down the middle.)
const edge = new Float32Array(W * H); for (let k = 0; k < W * H; k++) if (comp[k] === home) { let n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (comp[k + j * W + i] !== home) n++; edge[k] = n / 49; }
// (And round the houses, not through them.)
const PLANS = 'data/sites/machu-picchu/plan/', inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [p, q] = r[i], [s, t] = r[j]; if ((q > z) !== (t > z) && x < ((s - p) * (z - q)) / (t - q) + p) c = !c; } return c; };
for (const r of readdirSync(PLANS).flatMap((f) => (JSON.parse(readFileSync(PLANS + f, 'utf8')).houses ?? []).map((h) => h.ring))) { const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]); for (let z = Math.min(...zs); z < Math.max(...zs); z += C) for (let x = Math.min(...xs); x < Math.max(...xs); x += C) if (inRing(r, x, z)) edge[Math.floor((z - Z0) / C) * W + Math.floor((x - X0) / C)] = 2; }
const path = (a, c) => {
  const D = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), Q = []; D[a] = 0;
  const put = (d, k) => { (Q[Math.floor(d * 4)] ??= []).push(k); }; put(0, a);
  for (let q = 0; q < Q.length; q++) for (const k of Q[q] ?? []) {
    if (Math.floor(D[k] * 4) !== q) continue; if (k === c) { q = Q.length; break; }
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const l = k + j * W + i, r = Y[l] - Y[k]; if (comp[l] !== home || Math.abs(r) > 0.6) continue; const d = D[k] + C * Math.hypot(i, j) * (1 + 1.5 * edge[l]) + 0.8 * Math.abs(r); if (d < D[l] - 1e-9) { D[l] = d; from[l] = k; put(d, l); } }
  }
  if (from[c] < 0) return null; const p = [c]; while (p[0] !== a) p.unshift(from[p[0]]); return p;
};
const ks = stops.map(cell), way = []; for (let i = 1; i < ks.length; i++) { const p = path(ks[i - 1], ks[i]); if (!p) throw new Error(`no way from ${stops[i - 1]} to ${stops[i]}`); way.push(...p.slice(i > 1 ? 1 : 0)); }
const S = [0]; for (let i = 1; i < way.length; i++) S.push(S[i - 1] + Math.hypot(X(way[i]) - X(way[i - 1]), Z(way[i]) - Z(way[i - 1])));
const at = (s) => { const i = Math.max(0, S.findIndex((v) => v >= s)), k = way[s >= S.at(-1) ? way.length - 1 : i]; return [X(k), Y[k], Z(k)]; };
const r = (v) => +v.toFixed(2), views = []; for (let s = 0, n = 1; s < S.at(-1) - 3; s += EVERY, n++) { const p = at(s), q = at(s + 7); views.push({ name: `${name}-${String(n).padStart(2, '0')}`, x: r(p[0]), z: r(p[2]), y: r(p[1] + 1.65), look: [r(q[0]), r(q[2]), r(q[1] + 1.1)], fov: 85 }); }
const had = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')).views.filter((v) => !v.name.startsWith(`${name}-`)) : [];
writeFileSync(out, `{\n "site": "machu-picchu",\n "note": "Views along the main ways of the llaqta at eye level (tools/review/route.mjs).",\n "views": [\n${[...had, ...views].map((v) => `  ${JSON.stringify(v)}`).join(',\n')}\n ]\n}\n`);
console.log(`${name}: ${S.at(-1).toFixed(0)} m, ${Math.round(Math.max(...way.map((k) => Y[k])) - Math.min(...way.map((k) => Y[k])))} m between its lowest and highest point, ${views.length} views`);
