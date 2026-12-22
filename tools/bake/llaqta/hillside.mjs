// The hillside of the llaqta's plan (./build.mjs): the ground of the faces
// left unlevelled (the slopes between the flights, the rock) and round the
// network, as one surface fitted on the ground grid, then given a surface
// class by slope and evidence.
//
// - Fit. Each hillside node of the 0.5 m grid takes the measured ground (the
//   scan's ground, smoothed, where it sees it; its lowest surface on the
//   rock) as data, strongly where the scan sees it and weakly in its holes,
//   where the elevation model moved onto the scan stands in; a membrane ties
//   each node to its neighbours, so the holes are filled by the smoothest
//   surface between the measured ground round them (a membrane has no
//   maximum inside a hole: no humps), and the faces of the plan bound it:
//   across an edge with no wall the hillside meets the face's level (a bank,
//   the data's weight let down over the bank's reach); across a wall it is
//   held between the wall's foot and its top: never above the head of a wall
//   that faces it (nor rising towards it faster than a bank), never below the
//   face a cut wall holds it above.
// - Classes. Gentle ground is grass; banks (beside a face, or medium
//   slopes) are grass and scrub; ground the scan sees steeper than earth can
//   lie, and the rock of the plan, is granite outcrop; small courts the
//   works enclose are trodden lanes. A surface edit (llaqta-edits.json)
//   sets the class where a photograph shows what the scan cannot.

import { smooth } from '../terraces.mjs';
import { closestOnSeg } from './planar.mjs';

/**
 * Solves the hillside heights (projected Gauss–Seidel, over-relaxed, on the
 * red and black nodes in turn).
 * @param o.nx, o.nz grid size; o.free (k) → whether node k is solved
 * @param o.data, o.weight per node: the data's height and weight
 * @param o.link (k, q) → coupling weight between free node k and neighbour q (0 for none); a neighbour not free contributes its fixed value
 * @param o.fixed (q) → the fixed height of a neighbour that is not free
 * @param o.lo, o.hi bounds per node (or null)
 * @param o.init starting heights
 * @returns Float32Array of heights (the free nodes solved, the rest as init)
 */
export function solveMembrane({ nx, nz, free, data, weight, link, fixed, lo = null, hi = null, init, iterations = 400, omega = 1.6, tol = 1e-4 }) {
  const n = nx * nz, H = Float32Array.from(init);
  // Per free node: four neighbour weights (E, W, S, N), the constant term of the fixed neighbours, the diagonal.
  const idx = [];
  for (let k = 0; k < n; k++) if (free(k)) idx.push(k);
  const m = idx.length, cw = new Float32Array(m * 4), nb = new Int32Array(m * 4).fill(-1), cst = new Float64Array(m), diag = new Float64Array(m);
  const isFree = new Uint8Array(n);
  for (const k of idx) isFree[k] = 1;
  for (let t = 0; t < m; t++) {
    const k = idx[t], i = k % nx, j = (k - i) / nx;
    let d = weight[k], c = weight[k] * data[k];
    const ns = [i + 1 < nx ? k + 1 : -1, i > 0 ? k - 1 : -1, j + 1 < nz ? k + nx : -1, j > 0 ? k - nx : -1];
    for (let a = 0; a < 4; a++) {
      const q = ns[a];
      if (q < 0) continue;
      const w = link(k, q);
      if (!(w > 0)) continue;
      d += w;
      if (isFree[q]) { cw[t * 4 + a] = w; nb[t * 4 + a] = q; } else c += w * fixed(q);
    }
    cst[t] = c; diag[t] = d || 1e-9;
  }
  // Red-black order: (i + j) even first.
  const order = [[], []];
  for (let t = 0; t < m; t++) { const k = idx[t], i = k % nx, j = (k - i) / nx; order[(i + j) & 1].push(t); }
  const R = order.map((o) => Int32Array.from(o));
  let it = 0;
  for (; it < iterations; it++) {
    let moved = 0;
    for (const list of R) for (let u = 0; u < list.length; u++) {
      const t = list[u], k = idx[t];
      let s = cst[t];
      for (let a = 0; a < 4; a++) { const q = nb[t * 4 + a]; if (q >= 0) s += cw[t * 4 + a] * H[q]; }
      let y = H[k] + omega * (s / diag[t] - H[k]);
      if (lo && y < lo[k]) y = lo[k];
      if (hi && y > hi[k]) y = hi[k];
      const dy = Math.abs(y - H[k]);
      if (dy > moved) moved = dy;
      H[k] = y;
    }
    if (moved < tol) break;
  }
  return { H, iterations: it, nodes: m };
}

/**
 * Bounds on the hillside from the walls round it: before a wall whose head
 * is a face's level (the hillside on its lower side) the ground stands at
 * least `show` below the head within a metre of its face, rising from there
 * at most at `rise` per metre; behind a cut wall (the hillside its upper side) the
 * ground stands at least `show` above the face the wall rises from, within
 * `reach` of it.
 * @param spans [{ pts: [{x, z}], top: y | null, lo: y | null }] the high side on the left of pts
 * @param grid { nx, nz, X, Z, free(k) }
 * @returns {{ lo: Float32Array, hi: Float32Array, front: Float32Array (distance to the wall a node stands before, Infinity if none) }}
 */
export function wallBounds(spans, grid, { show = 0.25, rise = 0.8, reach = 3, behind = 1 } = {}) {
  const { nx, nz, X, Z, x0, z0, S, free } = grid;
  const lo = new Float32Array(nx * nz).fill(-Infinity), hi = new Float32Array(nx * nz).fill(Infinity), front = new Float32Array(nx * nz).fill(Infinity);
  for (const sp of spans) {
    for (let k = 1; k < sp.pts.length; k++) {
      const A = sp.pts[k - 1], B = sp.pts[k], L = Math.hypot(B.x - A.x, B.z - A.z);
      if (L < 1e-3) continue;
      const ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, r = Math.max(reach, behind);
      const i0 = Math.max(0, Math.floor((Math.min(A.x, B.x) - r - x0) / S)), i1 = Math.min(nx - 1, Math.ceil((Math.max(A.x, B.x) + r - x0) / S));
      const j0 = Math.max(0, Math.floor((Math.min(A.z, B.z) - r - z0) / S)), j1 = Math.min(nz - 1, Math.ceil((Math.max(A.z, B.z) + r - z0) / S));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const q = j * nx + i;
        if (!free(q)) continue;
        const p = { x: X(i), z: Z(j) }, c = closestOnSeg(p, A, B);
        // Before or behind the span itself, not round its ends.
        const along = (p.x - A.x) * ux + (p.z - A.z) * uz;
        if (along < -0.25 || along > L + 0.25) continue;
        // The left of A → B (x east, z south) is (uz, −ux): the high side.
        const left = (p.x - A.x) * uz - (p.z - A.z) * ux > 0;
        const d = c.d;
        if (!left && sp.top !== null && d <= reach) {
          const h = sp.top - show + Math.max(0, d - 1) * rise;
          if (h < hi[q]) hi[q] = h;
          if (d < front[q]) front[q] = d;
        } else if (left && sp.top === null && sp.lo !== null && d <= behind) {
          const h = sp.lo + show;
          if (h > lo[q]) lo[q] = h;
        }
      }
    }
  }
  // Where a node is held both ways (in a corner between walls), the upper bound wins.
  for (let k = 0; k < lo.length; k++) if (lo[k] > hi[k]) lo[k] = hi[k];
  return { lo, hi, front };
}

/** Surface classes of the hillside. */
export const HILL = { NONE: 0, GRASS: 1, BANK: 2, ROCK: 3, LANE: 4 };

/**
 * The class of each hillside node: rock where the plan's rock is (rockW > 0.5)
 * or where the fitted ground, seen by the scan, stands steeper than
 * `steep[1]` over a patch of at least `minRock` m² clear of the masonry;
 * and whatever stands steeper than `steep[2]`, seen or not, a face's bank
 * included: neither earth nor a bank lies so;
 * bank in a bank's reach or steeper than `steep[0]`; lane on a small court
 * the works enclose; grass elsewhere. `force` (per node, a HILL class or 0)
 * overrides them: the edits file's surface edits.
 */
export function classify({ nx, nz, S, H, free, rockW, bankW, seen, masonry, court, steep: [bankSlope, rockSlope, sheer], minRock, force = null }) {
  const n = nx * nz, slope = new Float32Array(n), cls = new Uint8Array(n);
  // Slope over ±1 m (one-sided where the neighbour is not hillside).
  const R = Math.max(1, Math.round(1 / S));
  const g = (k, di, dj) => {
    const i = k % nx, j = (k - i) / nx;
    const ia = Math.min(nx - 1, i + di * R), ib = Math.max(0, i - di * R), ja = Math.min(nz - 1, j + dj * R), jb = Math.max(0, j - dj * R);
    let a = ja * nx + ia, b = jb * nx + ib;
    if (!free(a)) a = k;
    if (!free(b)) b = k;
    const span = (Math.abs((a % nx) - (b % nx)) + Math.abs(Math.floor(a / nx) - Math.floor(b / nx))) * S;
    return span > 0 ? (H[a] - H[b]) / span : 0;
  };
  for (let k = 0; k < n; k++) if (free(k)) slope[k] = Math.hypot(g(k, 1, 0), g(k, 0, 1));
  // Rock: steep over ±1.5 m, seen, clear of masonry; opened by a node (no
  // strips a node wide: the steep edges between treads), patches under
  // minRock dropped.
  const R3 = Math.max(1, Math.round(1.5 / S)), wide = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    if (!free(k)) continue;
    const i = k % nx, j = (k - i) / nx;
    const e = j * nx + Math.min(nx - 1, i + R3), w = j * nx + Math.max(0, i - R3), so = Math.min(nz - 1, j + R3) * nx + i, no = Math.max(0, j - R3) * nx + i;
    wide[k] = free(e) && free(w) && free(so) && free(no) ? Math.hypot(H[e] - H[w], H[so] - H[no]) / (2 * R3 * S) : slope[k];
  }
  let steepRock = new Uint8Array(n);
  for (let k = 0; k < n; k++) if (free(k) && (rockW[k] > 0.5 || (Math.min(slope[k], wide[k]) >= sheer && masonry[k] > 0.5) || (Math.min(slope[k], wide[k]) >= rockSlope && seen[k] && bankW[k] < 0.5 && masonry[k] > 0.8))) steepRock[k] = 1;
  const morph = (src, keep) => {
    const out = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      const i = k % nx, nb = [k, i + 1 < nx ? k + 1 : k, i > 0 ? k - 1 : k, k + nx < n ? k + nx : k, k - nx >= 0 ? k - nx : k];
      out[k] = keep === 'all' ? (nb.every((q) => src[q]) ? 1 : 0) : (nb.some((q) => src[q]) && free(k) ? 1 : 0);
    }
    return out;
  };
  const opened = morph(morph(steepRock, 'all'), 'any');
  for (let k = 0; k < n; k++) if (rockW[k] <= 0.5) steepRock[k] = steepRock[k] & opened[k];
  const comp = new Int32Array(n).fill(-1), stack = [];
  let id = 0;
  for (let k = 0; k < n; k++) {
    if (!steepRock[k] || comp[k] >= 0) continue;
    const members = [];
    comp[k] = id; stack.push(k);
    let plan = false;
    while (stack.length) {
      const c = stack.pop(); members.push(c);
      if (rockW[c] > 0.5) plan = true;
      const i = c % nx;
      for (const q of [i + 1 < nx ? c + 1 : -1, i > 0 ? c - 1 : -1, c + nx < n ? c + nx : -1, c - nx]) if (q >= 0 && steepRock[q] && comp[q] < 0) { comp[q] = id; stack.push(q); }
    }
    if (!plan && members.length * S * S < minRock) for (const c of members) steepRock[c] = 0;
    id++;
  }
  for (let k = 0; k < n; k++) {
    if (!free(k)) continue;
    cls[k] = force?.[k] ? force[k] : steepRock[k] ? HILL.ROCK : bankW[k] >= 0.3 || slope[k] >= bankSlope ? HILL.BANK : court(k) && slope[k] < bankSlope / 2 ? HILL.LANE : HILL.GRASS;
  }
  return { cls, slope };
}

/** Weight of the bank against the data, 0 at a face's edge rising to 1 at the bank's reach. */
export const bankShare = (d, reach) => smooth(d / reach);
