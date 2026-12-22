// Measured levels of a site's built ground from laser scans
// (data/sites/<site>/levels/: Machu Picchu's CAST 2005 cloud, made by
// tools/cast/, format in that folder's README): the 0.5 m ground grid and the
// per-feature levels, moved into the frame of the traced features, for the
// level network (./parts/llaqta.mjs, ./llaqta/).
//
// - Frame. The cloud's frame is the site's: registered once to
//   OpenStreetMap as a whole (rotation and offset, scale held at 1;
//   registration in cast-levels.json), and the traced features moved onto it
//   (tools/cast/plan/reframe.mjs, 2026-12-21; before that the grid was moved
//   onto the features, sector by sector). Nothing is shifted here.
// - Ground. Cells the scan calls ground (mask 1), less those within a cell of
//   a wall foot, wall top or vegetation (the steps and walls themselves).
// - Hillside. `hill(base)` fills the grid's holes: the difference between
//   the measured ground and the elevation model (`base`) is spread into the
//   holes by push-pull (coarse to fine), so a hole takes the levels of the
//   ground round it, and falls to the elevation model away from the
//   outline. `liftHeights` moves the elevation grid itself by the same
//   difference on the 30 m scale, round the llaqta and fading out beyond it,
//   so the hillside outside meets the measured edge.
// - Beyond the outline the grid stops at, a coarse layer (ground-beyond.json).

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { SITE_DATA } from '../../src/shared/config.js';
import { inRing, ringDistance } from './features.mjs';
import { decodeGreyPng } from './png.mjs';

const DIR = `${SITE_DATA}/levels`;
const MASK = { NONE: 0, GROUND: 1, EDGE: 2, TOP: 3, PLANT: 4, OUT: 5 };

// Sector boxes of the registration report (scene E, N: tools/cast/register_cloud.py).
const SECTORS = {
  'Sacred Rock and north plaza': [-60, 120, 30, 220],
  'Main Plaza': [-10, 30, 60, 130],
  'Intihuatana and western terraces': [-80, -20, 10, 70],
  'Sacred Plaza and Principal Temple': [0, -60, 50, -10],
  'Eastern group (Three Doorways, Mortars)': [50, -10, 140, 150],
  'Condor and Pisonay': [90, -60, 150, -10],
  'Royal Residence and Torreon': [40, -120, 100, -60],
  'Southern group and main gate': [20, -180, 90, -120],
  'Eastern agricultural terraces': [110, -170, 250, -50],
  'Guardhouse and upper agricultural terraces': [60, -280, 200, -170],
};
export const SECTOR_NAMES = Object.keys(SECTORS);
/** The sector (registration report's boxes) a scene point lies in, or null; the first box wins. */
export function sectorOf(x, z) {
  const N = -z;
  for (const [name, [E0, N0, E1, N1]] of Object.entries(SECTORS)) if (x >= E0 && x < E1 && N >= N0 && N < N1) return name;
  return null;
}

let cached;
/** The site's measured levels, or null when it has none. */
export function loadMeasured() {
  if (cached !== undefined) return cached;
  if (!existsSync(`${DIR}/cast-levels.json`)) return (cached = null);
  const json = JSON.parse(readFileSync(`${DIR}/cast-levels.json`, 'utf8'));
  const G = json.grid;
  const png = (f) => decodeGreyPng(readFileSync(`${DIR}/${f}`));
  const ground = png(G.files.ground), mask = png(G.files.mask);
  const W = G.width, H = G.height, R = G.res;
  if (ground.width !== W || ground.height !== H || mask.width !== W) throw new Error('measured: grid size does not match cast-levels.json');

  // Outlines a plan calls plants ("plants" in its sketch): what the scan's grid took for ground there is bushes.
  const plants = existsSync(`${SITE_DATA}/plan`) ? readdirSync(`${SITE_DATA}/plan`).filter((f) => f.endsWith('.json')).sort()
    .flatMap((f) => JSON.parse(readFileSync(`${SITE_DATA}/plan/${f}`, 'utf8')).plants ?? []).map((r) => r.map(([x, z]) => ({ x, z }))) : [];
  // The ground grid, steps and walls left out.
  const raw = new Float32Array(W * H).fill(NaN), rawAll = new Float32Array(W * H).fill(NaN), rawMask = mask.data;
  for (let k = 0; k < W * H; k++) {
    if ((rawMask[k] === MASK.GROUND || rawMask[k] === MASK.EDGE) && ground.data[k]) rawAll[k] = G.base + ground.data[k] / 100;
    if (rawMask[k] !== MASK.GROUND || !ground.data[k]) continue;
    const i = k % W, j = (k - i) / W;
    if (plants.length && plants.some((r) => inRing(r, G.x0 + (i + 0.5) * R, G.z0 + (j + 0.5) * R))) { rawAll[k] = NaN; continue; }
    let near = false;
    for (let b = -1; b <= 1 && !near; b++) for (let a = -1; a <= 1; a++) {
      const ii = i + a, jj = j + b;
      if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
      const m = rawMask[jj * W + ii];
      if (m === MASK.EDGE || m === MASK.TOP || m === MASK.PLANT) { near = true; break; }
    }
    if (!near) raw[k] = G.base + ground.data[k] / 100;
  }
  // What is known of the ground beyond the outline the grid stops at (ground-beyond.json, tools/cast/plan/ground.py):
  // the scan's thin coverage there in coarse cells, and points set by hand (each a 3 m square). The coarse cells also
  // stand in inside the outline where the grid has next to nothing (steep rock, seen in single points).
  let known = [];
  if (existsSync(`${DIR}/ground-beyond.json`)) {
    const B = JSON.parse(readFileSync(`${DIR}/ground-beyond.json`, 'utf8')), v = (i, j) => (i < 0 || j < 0 || i >= B.width || j >= B.height ? null : B.cm[j * B.width + i]);
    // Cells of measured ground in the 5.5 m square round each cell.
    const near = new Uint16Array(W * H), row = new Uint16Array(W * H), rn = 5;
    for (let j = 0; j < H; j++) { let c = 0; for (let i = -rn; i < W; i++) { if (i + rn < W && !Number.isNaN(raw[j * W + i + rn])) c++; if (i - rn - 1 >= 0 && !Number.isNaN(raw[j * W + i - rn - 1])) c--; if (i >= 0) row[j * W + i] = c; } }
    for (let i = 0; i < W; i++) { let c = 0; for (let j = -rn; j < H; j++) { if (j + rn < H) c += row[(j + rn) * W + i]; if (j - rn - 1 >= 0) c -= row[(j - rn - 1) * W + i]; if (j >= 0) near[j * W + i] = c; } }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (rawMask[k] !== MASK.OUT && (near[k] > 12 || rawMask[k] === MASK.GROUND)) continue;
      const fx = (G.x0 + (i + 0.5) * R - B.x0) / B.res - 0.5, fz = (G.z0 + (j + 0.5) * R - B.z0) / B.res - 0.5, a = Math.floor(fx), b = Math.floor(fz), u = fx - a, w = fz - b;
      const q = [v(a, b), v(a + 1, b), v(a, b + 1), v(a + 1, b + 1)];
      if (q.includes(null)) continue;
      raw[k] = rawAll[k] = B.base + ((q[0] * (1 - u) + q[1] * u) * (1 - w) + (q[2] * (1 - u) + q[3] * u) * w) / 100;
    }
    known = [...B.points, ...B.flank ?? []];
    for (const [x, z, y] of B.points) for (let d = -3; d < 3; d++) for (let c = -3; c < 3; c++) {
      const i = Math.floor((x - G.x0) / R) + c, j = Math.floor((z - G.z0) / R) + d;
      if (i >= 0 && j >= 0 && i < W && j < H && (rawMask[j * W + i] === MASK.OUT || Number.isNaN(raw[j * W + i]))) raw[j * W + i] = y;
    }
  }
  const cell = (x, z) => { const i = Math.floor((x - G.x0) / R), j = Math.floor((z - G.z0) / R); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  const grid = raw, all = rawAll, outside = Uint8Array.from(rawMask, (m) => (m === MASK.OUT ? 1 : 0));
  const at = (x, z) => { const k = cell(x, z); return k < 0 ? NaN : grid[k]; };
  // With the cells at wall feet and steps (their lowest surface), for profiles across walls.
  const atAll = (x, z) => { const k = cell(x, z); return k < 0 ? NaN : all[k]; };

  const features = new Map(json.features.map((f) => [f.key, f]));

  /**
   * The hillside of the works: the measured ground, its holes filled from
   * the ground round them relative to base(x, z) (the elevation model as the
   * bake has it), falling to base away from the outline.
   * @param ring the outline of the works (scene x/z)
   * @returns (x, z) => y, bilinear over the grid; base(x, z) off it
   */
  const hill = (base, ring, { smooth = 0, blur = 0 } = {}) => {
    // Inside the outline the holes are filled relative to the elevation
    // model blurred over `blur` metres (two box passes each way), faded
    // back to the model itself 40 m beyond the outline: the model's 30 m
    // facets (and the scan moved onto its nodes) otherwise show in the
    // holes as mounds and hollows between the measured works.
    const corr = new Float32Array(W * H);
    if (blur > 0) {
      const B = new Float32Array(W * H), tmp = new Float32Array(W * H), rb = Math.round(blur / R);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) B[j * W + i] = base(G.x0 + (i + 0.5) * R, G.z0 + (j + 0.5) * R);
      const box = (src, dst, n, m, stride, step) => { // running mean over ±rb along one axis
        for (let a = 0; a < m; a++) {
          let sum = 0, cnt = 0;
          const at = (t) => a * stride + t * step;
          for (let t = 0; t <= Math.min(n - 1, rb); t++) { sum += src[at(t)]; cnt++; }
          for (let t = 0; t < n; t++) {
            dst[at(t)] = sum / cnt;
            if (t + rb + 1 < n) { sum += src[at(t + rb + 1)]; cnt++; }
            if (t - rb >= 0) { sum -= src[at(t - rb)]; cnt--; }
          }
        }
      };
      const Bb = Float32Array.from(B);
      for (let pass = 0; pass < 2; pass++) { box(Bb, tmp, W, H, W, 1); box(tmp, Bb, H, W, 1, W); }
      const xs = ring.map((q) => q.x), zs = ring.map((q) => q.z), x0 = Math.min(...xs) - 40, x1 = Math.max(...xs) + 40, z0 = Math.min(...zs) - 40, z1 = Math.max(...zs) + 40;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = G.x0 + (i + 0.5) * R, z = G.z0 + (j + 0.5) * R, k = j * W + i;
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        const d = inRing(ring, x, z) ? 0 : ringDistance(ring, x, z);
        if (d >= 40) continue;
        const t = Math.min(1, d / 40), wo = 1 - t * t * (3 - 2 * t);
        corr[k] = wo * (Bb[k] - B[k]);
      }
    }
    // Push-pull of the residual: level 0 the grid, each level above sums 2 × 2.
    const levels = [];
    let w = W, h = H;
    const V0 = new Float64Array(W * H), C0 = new Float64Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = G.x0 + (i + 0.5) * R, z = G.z0 + (j + 0.5) * R;
      if (!Number.isNaN(grid[k])) { V0[k] = grid[k] - base(x, z) - corr[k]; C0[k] = 1; }
      // Away from the outline the elevation model holds (a residual of 0).
      else if (j % 4 === 0 && i % 4 === 0 && !inRing(ring, x, z) && ringDistance(ring, x, z) > 8) { C0[k] = 0.25; }
    }
    levels.push({ w, h, V: V0, C: C0 });
    while (w > 2 || h > 2) {
      const nw = Math.ceil(w / 2), nh = Math.ceil(h / 2), V = new Float64Array(nw * nh), C = new Float64Array(nw * nh);
      const P = levels.at(-1);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = (j >> 1) * nw + (i >> 1);
        V[k] += P.V[j * w + i]; C[k] += P.C[j * w + i];
      }
      levels.push({ w: nw, h: nh, V, C });
      w = nw; h = nh;
    }
    // Pull: each level's value where it has weight, the coarser level's
    // (bilinear) where it has less than one cell's.
    let F = null;
    for (let l = levels.length - 1; l >= 0; l--) {
      const L = levels[l], out = new Float32Array(L.w * L.h);
      const up = F && levels[l + 1];
      const sample = (i, j) => {
        if (!up) return 0;
        const fx = Math.min(up.w - 1, Math.max(0, (i + 0.5) / 2 - 0.5)), fz = Math.min(up.h - 1, Math.max(0, (j + 0.5) / 2 - 0.5));
        const a = Math.floor(fx), b = Math.floor(fz), a1 = Math.min(up.w - 1, a + 1), b1 = Math.min(up.h - 1, b + 1), u = fx - a, v = fz - b;
        return (F[b * up.w + a] * (1 - u) + F[b * up.w + a1] * u) * (1 - v) + (F[b1 * up.w + a] * (1 - u) + F[b1 * up.w + a1] * u) * v;
      };
      for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) {
        const k = j * L.w + i, c = L.C[k], m = Math.min(1, c);
        out[k] = (c > 0 ? m * (L.V[k] / c) : 0) + (1 - m) * sample(i, j);
      }
      F = out;
    }
    // Smoothed over `smooth` metres (two box passes each way): the scan's
    // ground carries today's rubble, fallen blocks and the ruin's bumps.
    const res = F, rad = Math.round(smooth / R);
    if (rad > 0) {
      const tmp = new Float32Array(W * H);
      for (let pass = 0; pass < 2; pass++) {
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, c = 0; for (let d = -rad; d <= rad; d++) { const ii = i + d; if (ii >= 0 && ii < W) { s += res[j * W + ii]; c++; } } tmp[j * W + i] = s / c; }
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, c = 0; for (let d = -rad; d <= rad; d++) { const jj = j + d; if (jj >= 0 && jj < H) { s += tmp[jj * W + i]; c++; } } res[j * W + i] = s / c; }
      }
    }
    if (blur > 0) for (let k = 0; k < W * H; k++) res[k] += corr[k];
    return (x, z) => {
      const fx = (x - G.x0) / R - 0.5, fz = (z - G.z0) / R - 0.5;
      if (fx < 0 || fz < 0 || fx > W - 1 || fz > H - 1) return base(x, z);
      const a = Math.floor(fx), b = Math.floor(fz), a1 = Math.min(W - 1, a + 1), b1 = Math.min(H - 1, b + 1), u = fx - a, v = fz - b;
      const r = (res[b * W + a] * (1 - u) + res[b * W + a1] * u) * (1 - v) + (res[b1 * W + a] * (1 - u) + res[b1 * W + a1] * u) * v;
      return base(x, z) + r;
    };
  };

  /**
   * Moves the elevation grid (heights, meta as tools/bake/parts/terrain.mjs
   * reads them) by the measured ground's mean difference from it round each
   * node (±15 m), where the scan covers a sixth of that, else by the points
   * set by hand round it (ground-beyond.json); between and round
   * those nodes the difference is spread smoothly (a Laplace fill) to nothing
   * at P.fade metres beyond the outline.
   * @returns {{ heights: Float32Array, nodes, max }}
   */
  const liftHeights = (heights, meta, ring, { fade = 120 } = {}) => {
    const n = meta.size, s = meta.spacing;
    const bil = (x, z) => {
      const fx = (x - meta.originX) / s, fz = (z - meta.originZ) / s, c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r;
      const hh = (rr, cc) => heights[rr * n + cc];
      return (hh(r, c) * (1 - u) + hh(r, c + 1) * u) * (1 - v) + (hh(r + 1, c) * (1 - u) + hh(r + 1, c + 1) * u) * v;
    };
    const xs = ring.map((q) => q.x), zs = ring.map((q) => q.z);
    const c0 = Math.floor((Math.min(...xs) - fade - 30 - meta.originX) / s), c1 = Math.ceil((Math.max(...xs) + fade + 30 - meta.originX) / s);
    const r0 = Math.floor((Math.min(...zs) - fade - 30 - meta.originZ) / s), r1 = Math.ceil((Math.max(...zs) + fade + 30 - meta.originZ) / s);
    const nc = c1 - c0 + 1, nr = r1 - r0 + 1;
    const off = new Float64Array(nc * nr), fixed = new Uint8Array(nc * nr);
    let nodes = 0;
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      const X = meta.originX + (c0 + c) * s, Z = meta.originZ + (r0 + r) * s, k = r * nc + c;
      const d = inRing(ring, X, Z) ? 0 : ringDistance(ring, X, Z);
      if (d >= fade || c === 0 || r === 0 || c === nc - 1 || r === nr - 1) { fixed[k] = 1; continue; }
      const diffs = [];
      for (let z = Z - 15; z < Z + 15; z += R) for (let x = X - 15; x < X + 15; x += R) { const v = at(x + R / 2, z + R / 2); if (!Number.isNaN(v)) diffs.push(v - bil(x + R / 2, z + R / 2)); }
      if (diffs.length >= (30 / R) ** 2 / 6) {
        diffs.sort((a, b) => a - b);
        off[k] = diffs[diffs.length >> 1]; fixed[k] = 1; nodes++;
        continue;
      }
      // Too thinly scanned: the points set by hand within the node's reach, the nearer the heavier.
      let w = 0, o = 0;
      for (const [x, z, y] of known) { const u = (1 - Math.abs(x - X) / 20) * (1 - Math.abs(z - Z) / 20); if (Math.abs(x - X) < 20 && Math.abs(z - Z) < 20) { w += u; o += u * (y - bil(x, z)); } }
      if (w > 0.25) { off[k] = o / w; fixed[k] = 1; nodes++; }
    }
    for (let it = 0; it < 400; it++) {
      for (let r = 1; r < nr - 1; r++) for (let c = 1; c < nc - 1; c++) {
        const k = r * nc + c;
        if (!fixed[k]) off[k] = (off[k - 1] + off[k + 1] + off[k - nc] + off[k + nc]) / 4;
      }
    }
    const out = Float32Array.from(heights);
    let max = 0;
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      const rr = r0 + r, cc = c0 + c;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
      out[rr * n + cc] += off[r * nc + c];
      if (Math.abs(off[r * nc + c]) > Math.abs(max)) max = off[r * nc + c];
    }
    return { heights: out, nodes, max };
  };

  /**
   * Levels either side of a wall along a line (with `at(s, o)`, o positive
   * on the upper side, and `length`), as tools/cast/levels.py measures them:
   * every `step` m, the wall found as the largest drop across the line
   * within `reach` m, the upper level the median of the ground 0.75-2.5 m
   * behind it, the lower 0.75-2.5 m before it.
   * `bound(s)`, where given, returns { up, down }: how far the next traced
   * wall stands behind and before the line at s. On a flight of narrow
   * terraces the windows then stay on this wall's own treads (from 0.5 m
   * off the edge where they are narrow) instead of reading the tread behind
   * the next wall up, which made one wall carry the rise of several.
   * @returns [{ s, upper, lower, off }] at the stations where both sides have ground
   */
  const profile = (line, { step = 1, reach = 2.5, bound = null, near = 1 } = {}) => {
    const out = [], offs = [];
    for (let o = -reach - 2.5; o <= reach + 2.5 + 1e-9; o += 0.25) offs.push(o);
    const med = (a) => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
    for (let s = step / 2; s < line.length; s += step) {
      const h = offs.map((o) => { const q = line.at(s, o); return atAll(q.x, q.z); });
      const b = bound?.(s) ?? null, bu = b ? b.up - 0.25 : Infinity, bd = b ? -(b.down - 0.25) : -Infinity;
      const cand = [];
      for (let c = Math.max(-reach, bd + 1); c <= Math.min(reach, bu - 1) + 1e-9; c += 0.25) {
        const up = [], lo = [];
        const gu = bu - c < 1.75 ? 0.5 : 0.75, gd = c - bd < 1.75 ? 0.5 : 0.75;
        offs.forEach((o, i) => { if (Number.isNaN(h[i])) return; if (o >= c + gu && o <= Math.min(c + 2.5, bu)) up.push(h[i]); else if (o >= Math.max(c - 2.5, bd) && o <= c - gd) lo.push(h[i]); });
        if (up.length < 3 || lo.length < 3) { cand.push(null); continue; }
        const u = med(up), l = med(lo);
        cand.push({ s, upper: u, lower: l, off: c });
      }
      // The largest drop, unless it lies 1.5 m or more off the line and a
      // drop at least `near` times as large stands nearer (bounded profiles
      // only): two steps within reach (a narrow passage before a platform,
      // an untraced terrace) are then told apart, and the wall takes its own.
      let best = null;
      for (const q of cand) if (q && (!best || q.upper - q.lower > best.upper - best.lower)) best = q;
      if (best && bound && near < 1 && Math.abs(best.off) >= 1.5) {
        const top = best.upper - best.lower;
        cand.forEach((q, i) => {
          if (!q || q.upper - q.lower < Math.max(0.5, near * top)) return;
          const d = q.upper - q.lower, a = cand[i - 1], b = cand[i + 1];
          if ((a && a.upper - a.lower > d) || (b && b.upper - b.lower > d)) return; // local maxima only
          if (Math.abs(q.off) < Math.abs(best.off) - 0.5) best = q;
        });
      }
      if (best) out.push(best);
    }
    return out;
  };

  cached = { json, grid: { x0: G.x0, z0: G.z0, res: R, width: W, height: H, ground: grid, all, outside }, at, atAll, features, hill, liftHeights, profile, source: json.source };
  return cached;
}
