// The easiest way over a hillside: from any place to the nearest of the seeds
// (a road, a street's end), over a grid of heights; and how far lines are.

import { toLine } from '../bake/village/plan.mjs';

/**
 * @param o.nx, o.nz, o.S, o.X0, o.Z0 the grid @param o.heights its heights @param o.rough what each node costs besides (0; Infinity: no way)
 * @param o.over (i, j) → whether a step from node i to j is barred @param o.seeds [[x, z], …]
 * @returns { cost, from (the next node a node goes to, or -1), costAt(p), path: from(p) → its line, or null }
 */
export function easiest({ nx, nz, S, X0, Z0, heights, rough, over = () => false, seeds }) {
  const cost = new Float64Array(nx * nz).fill(Infinity), next = new Int32Array(nx * nz).fill(-1), XZ = (i) => [X0 + (i % nx) * S, Z0 + Math.floor(i / nx) * S];
  const heap = [], push = (c, i) => { heap.push([c, i]); for (let k = heap.length - 1; k;) { const u = (k - 1) >> 1; if (heap[u][0] <= heap[k][0]) break; [heap[u], heap[k]] = [heap[k], heap[u]]; k = u; } };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; for (let k = 0; ;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  const cell = ([x, z]) => { const u = Math.round((x - X0) / S), v = Math.round((z - Z0) / S); return u < 0 || v < 0 || u >= nx || v >= nz ? -1 : v * nx + u; };
  for (const p of seeds) { const i = cell(p); if (i >= 0 && cost[i] > 0) { cost[i] = 0; push(0, i); } }
  const steps = [[1, 0], [0, 1], [1, 1], [1, -1], [2, 1], [1, 2], [2, -1], [1, -2]].flatMap(([a, b]) => [[a, b], [-a, -b]]);
  while (heap.length) {
    const [c, i] = pop(); if (c > cost[i]) continue;
    const u = i % nx, v = Math.floor(i / nx);
    for (const [a, b] of steps) { const x = u + a, z = v + b; if (x < 0 || z < 0 || x >= nx || z >= nz) continue; const j = z * nx + x, d = Math.hypot(a, b) * S, s = Math.abs(heights[j] - heights[i]) / d, w = c + d * (1 + (s / 0.16) ** 2 + rough[j]); if (w < cost[j] && !over(i, j)) { cost[j] = w; next[j] = i; push(w, j); } }
  }
  const costAt = (p) => cost[cell(p)] ?? Infinity;
  return { cost, next, costAt, from: (p) => { if (!(costAt(p) < Infinity)) return null; const out = [p]; for (let i = cell(p); ; i = next[i]) { out.push(XZ(i)); if (next[i] < 0) return out; } } };
}

/** Lines gathered in cells, for the distance to the nearest within `reach`. */
export function near(lines, reach) {
  const size = 100, m = new Map(), key = (u, v) => (u + 4096) * 16384 + v + 4096;
  for (const l of lines) for (let i = 0; i + 1 < l.length; i++) {
    const [a, b] = [l[i], l[i + 1]];
    for (let u = Math.floor((Math.min(a[0], b[0]) - reach) / size); u <= Math.floor((Math.max(a[0], b[0]) + reach) / size); u++) for (let v = Math.floor((Math.min(a[1], b[1]) - reach) / size); v <= Math.floor((Math.max(a[1], b[1]) + reach) / size); v++) { const k = key(u, v); if (!m.has(k)) m.set(k, []); m.get(k).push([a, b]); }
  }
  return (x, z) => { let d = Infinity; for (const s of m.get(key(Math.floor(x / size), Math.floor(z / size))) ?? []) d = Math.min(d, toLine(s, x, z)); return d; };
}
