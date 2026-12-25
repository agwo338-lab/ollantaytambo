// A field in terraces: its hillside cut into level treads along the contours,
// each step of the same height. A tread is given with a strip under the next
// one up, the higher ones before the lower (./ground.mjs: the first counts),
// so that every wall belongs to one tread.

import { noise } from '../terraces.mjs';
import { inRing } from './ground.mjs';

const CELL = 2; // m: the grid the contours are drawn from
const LEAST = 900; // m²: the smallest piece of a field worth its walls
const UNDER = 3; // m a tread reaches in under the next

/**
 * @param o.field [[x, z], …] @param o.riser m @param o.steepest the hillside, m a metre, beyond which no tread is laid
 * @param o.base (x, z) → ground @param o.out (x, z) → m outside what the field leaves free, negative in it
 * @returns [{ outline, y, step }], highest first
 */
export function terraces({ field, riser, base, steepest = Infinity, out = () => Infinity }) {
  const xs = field.map((p) => p[0]), zs = field.map((p) => p[1]), x0 = Math.min(...xs) - 2 * CELL, z0 = Math.min(...zs) - 2 * CELL, n = Math.ceil((Math.max(...xs) - x0) / CELL) + 3, m = Math.ceil((Math.max(...zs) - z0) / CELL) + 3;
  const depth = (x, z) => { let d = Infinity; for (let i = 0, j = field.length - 1; i < field.length; j = i++) { const [a, b] = [field[j], field[i]], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(a[0] + t * u - x, a[1] + t * v - z)); } return inRing(field, x, z) ? d : -d; };
  // The hill's broad form: treads run evenly past its small lumps.
  let H = new Float64Array(n * m), D = new Float64Array(n * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = x0 + i * CELL, z = z0 + j * CELL; H[j * n + i] = base(x, z); D[j * n + i] = Math.min(depth(x, z), out(x, z)); }
  for (let k = 0; k < 18; k++) { const B = Float64Array.from(H); for (let j = 1; j < m - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i; B[q] = (4 * H[q] + H[q - 1] + H[q + 1] + H[q - n] + H[q + n]) / 8; } H = B; }
  // The field ends unevenly, and before the hillside grows too steep.
  const slope = (i, j) => (i > 0 && j > 0 && i < n - 1 && j < m - 1 ? Math.hypot(H[j * n + i + 1] - H[j * n + i - 1], H[(j + 1) * n + i] - H[(j - 1) * n + i]) / (2 * CELL) : 0);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = x0 + i * CELL, z = z0 + j * CELL; D[j * n + i] = Math.min(D[j * n + i] - 7 * noise(x / 13, z / 13, 73), (steepest - slope(i, j)) * 60); }
  // What the field goes round is terraced with the rest: a hole there would lie at the level of another tread.
  const open = new Uint8Array(n * m), queue = [];
  const reach = (q) => { if (!open[q] && !(D[q] > 0)) { open[q] = 1; queue.push(q); } };
  for (let i = 0; i < n; i++) { reach(i); reach((m - 1) * n + i); }
  for (let j = 0; j < m; j++) { reach(j * n); reach(j * n + n - 1); }
  while (queue.length) { const q = queue.pop(), i = q % n; if (i > 0) reach(q - 1); if (i < n - 1) reach(q + 1); if (q >= n) reach(q - n); if (q < n * (m - 1)) reach(q + n); }
  for (let q = 0; q < n * m; q++) if (!open[q]) D[q] = Math.max(D[q], 1);
  // Scraps left between steep places are no field.
  const part = new Uint8Array(n * m);
  for (let s = 0; s < n * m; s++) {
    if (part[s] || !(D[s] > 0)) continue;
    const cells = [s]; part[s] = 1;
    for (let c = 0; c < cells.length; c++) for (const q of [cells[c] - 1, cells[c] + 1, cells[c] - n, cells[c] + n]) if (q >= 0 && q < n * m && !part[q] && D[q] > 0) { part[q] = 1; cells.push(q); }
    if (cells.length * CELL * CELL < LEAST) for (const q of cells) D[q] = -1;
  }
  let lo = Infinity, hi = -Infinity;
  for (let q = 0; q < n * m; q++) if (D[q] > 0) { lo = Math.min(lo, H[q]); hi = Math.max(hi, H[q]); }
  const treads = [], first = Math.floor(lo / riser);
  if (lo === Infinity) return treads;
  for (let k = first; k * riser < hi; k++) {
    // Above its contour, a little way in under the next, and in the field, all as distances of a like slope.
    const F = new Float64Array(n * m);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, gx = i > 0 && i < n - 1 ? (H[q + 1] - H[q - 1]) / (2 * CELL) : 0, gz = j > 0 && j < m - 1 ? (H[q + n] - H[q - n]) / (2 * CELL) : 0;
      const g = Math.max(0.12, Math.hypot(gx, gz));
      F[q] = Math.min(D[q], ((k + 1) * riser - H[q]) / g + UNDER, k === first ? Infinity : (H[q] - k * riser) / g);
    }
    for (const outline of loops(F, n, m, x0, z0)) treads.unshift({ outline, y: (k + 0.5) * riser, step: riser });
  }
  return treads;
}

/** The outlines round where F > 0, smoothed; islands under 25 m² left out. */
function loops(F, n, m, x0, z0) {
  const next = new Map(), at = new Map();
  const cut = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!at.has(k)) { const t = F[a] / (F[a] - F[b]), u = Math.min(0.92, Math.max(0.08, t)); at.set(k, [x0 + CELL * ((a % n) + ((b % n) - (a % n)) * u), z0 + CELL * (Math.floor(a / n) + (Math.floor(b / n) - Math.floor(a / n)) * u)]); } return k; };
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) {
    // Round the cell; the ways out of the field join those back into it, the inside kept on one hand.
    const c = [j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i], out = [], into = [];
    for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; if (F[a] > 0 !== F[b] > 0) (F[a] > 0 ? out : into).push([k, cut(a, b)]); }
    for (const [k, p] of out) { const q = into.sort((a, b) => ((a[0] - k + 4) % 4) - ((b[0] - k + 4) % 4)).find((e) => !e[2]); if (q) { q[2] = true; next.set(p, q[1]); } }
  }
  const found = [], seen = new Set();
  for (const s of next.keys()) {
    if (seen.has(s)) continue;
    let ring = [];
    for (let k = s; k !== undefined && !seen.has(k); k = next.get(k)) { seen.add(k); ring.push(at.get(k)); }
    for (let r = 0; r < 2; r++) ring = ring.map((p, i) => { const a = ring.at(i - 1), b = ring[(i + 1) % ring.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    // Points a few metres apart carry the curve.
    const thin = [];
    for (const p of ring) if (!thin.length || Math.hypot(p[0] - thin.at(-1)[0], p[1] - thin.at(-1)[1]) > 2.4) thin.push(p);
    const A = thin.reduce((q, [a, b], i) => { const [c, d] = thin[(i + 1) % thin.length]; return q + a * d - c * b; }, 0) / 2;
    // (A hole in the field runs the other way round, and is left out.)
    if (thin.length > 5 && A > 25) found.push(thin);
  }
  return found;
}
