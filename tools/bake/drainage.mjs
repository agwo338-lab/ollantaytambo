// Gullies cut by running water, below the elevation model's resolution.
// Copernicus GLO-30 draws the valley's flanks as smooth humps: the ribs and
// gullies that make a mountainside read as one are 20-80 m apart, finer than
// its 30 m grid. Random relief (ridged noise) roughens the slope but runs
// across the fall line as often as down it, so the slope reads as lumpy, not
// as carved. Here the gullies come from the water instead:
//
// 1. the measured surface, on the near mesh's grid, with a perturbation of
//    a metre or two at the scale of the gullies' spacing (so that a smooth
//    slope does not shed its water in parallel sheets);
// 2. depressions filled (priority flood), then each cell's water shared
//    among its lower neighbours (multiple flow directions), which gives
//    every cell the area it drains;
// 3. a channel cut where that area exceeds the area at which channels begin,
//    deeper as the area grows, and widened into a V by the side slope;
// 4. the cut less its broad average, so that the surface keeps the measured
//    heights on average: the spurs between the gullies rise as the gullies
//    sink, which sharpens the crests.
//
// The parameters are in src/shared/params/terrain.js (drainage). Returns the
// offset grid, and the log of the drained area for the shader's ground cover.

import { valueNoise } from './landcover.mjs';

const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * @param heightAt (x, z) => metres: the surface the gullies are cut into
 * @param grid { x0, z0, step, nx, nz }
 * @param weight (x, z) => 0..1: where the cut applies (steep, away from the
 *   town and the near region's edge, off levelled ground)
 * @param P the drainage parameters
 * @returns { offset: Float32Array, area: Float32Array (log10 m²), sample(arr, x, z) }
 */
export function drainage(heightAt, grid, weight, P) {
  const { x0, z0, step, nx, nz } = grid;
  const n = nx * nz;
  const h = new Float64Array(n), w = new Float32Array(n);
  for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) {
    const i = r * nx + c, x = x0 + c * step, z = z0 + r * step;
    let p = 0, a = 1, norm = 0;
    for (let k = 0, wl = P.perturbWaves[1]; wl >= P.perturbWaves[0] - 1e-6; wl /= 2, k++) {
      p += a * valueNoise(x / wl + k * 5.3, z / wl - k * 9.1, 211 + k); norm += a; a *= 0.6;
    }
    h[i] = heightAt(x, z) + P.perturb * p / norm;
    w[i] = weight(x, z);
  }

  // Priority flood: fill depressions so that every cell drains to the edge.
  const filled = Float64Array.from(h);
  const done = new Uint8Array(n);
  const heap = new MinHeap(filled);
  for (let c = 0; c < nx; c++) { heap.push(c); heap.push((nz - 1) * nx + c); done[c] = done[(nz - 1) * nx + c] = 1; }
  for (let r = 1; r < nz - 1; r++) { heap.push(r * nx); heap.push(r * nx + nx - 1); done[r * nx] = done[r * nx + nx - 1] = 1; }
  const order = new Int32Array(n); let o = 0;
  while (heap.size) {
    const i = heap.pop(); order[o++] = i;
    const c = i % nx, r = (i - c) / nx;
    for (const [dc, dr] of N8) {
      const cc = c + dc, rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= nx || rr >= nz) continue;
      const j = rr * nx + cc;
      if (done[j]) continue;
      done[j] = 1;
      if (filled[j] <= filled[i]) filled[j] = filled[i] + 1e-4;
      heap.push(j);
    }
  }

  // Multiple flow directions (Holmgren): from the highest cell down, share
  // each cell's area among its lower neighbours in proportion to the drop
  // to them raised to a power. A single steepest neighbour (D8) would draw
  // the channels along the grid's eight directions; a high power keeps them
  // convergent. `order` runs from low to high.
  const area = new Float64Array(n).fill(step * step);
  const wts = new Float64Array(8);
  for (let k = n - 1; k >= 0; k--) {
    const i = order[k], c = i % nx, r = (i - c) / nx;
    let sum = 0;
    for (let q = 0; q < 8; q++) {
      const [dc, dr] = N8[q], cc = c + dc, rr = r + dr;
      wts[q] = 0;
      if (cc < 0 || rr < 0 || cc >= nx || rr >= nz) continue;
      const d = (filled[i] - filled[rr * nx + cc]) / Math.hypot(dc, dr);
      if (d > 0) { wts[q] = Math.pow(d, P.flowExponent) * (dc && dr ? Math.SQRT1_2 : 1); sum += wts[q]; }
    }
    if (sum > 0) for (let q = 0; q < 8; q++) if (wts[q] > 0) area[(r + N8[q][1]) * nx + c + N8[q][0]] += area[i] * wts[q] / sum;
  }

  // The channel: depth from the drained area, past the area where channels
  // begin, up to the deepest cut.
  const cut = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = area[i];
    if (a <= P.initiation || w[i] <= 0) continue;
    const ramp = Math.min(1, (a - P.initiation) / P.initiation);
    cut[i] = w[i] * ramp * Math.min(P.maxDepth, P.depthCoeff * Math.pow(a, P.depthExponent));
  }
  // Soften the channel line by a cell, then widen it into a V: a cell stands at most (distance × side slope) above the
  // channel floor beside it. Two chamfer passes of a max-dilation.
  cut.set(blur(cut, nx, nz, 1));
  const fall = P.sideSlope * step, diag = fall * Math.SQRT2;
  for (let pass = 0; pass < 2; pass++) {
    for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) {
      const i = r * nx + c;
      let v = cut[i];
      if (c > 0) v = Math.max(v, cut[i - 1] - fall);
      if (r > 0) { v = Math.max(v, cut[i - nx] - fall); if (c > 0) v = Math.max(v, cut[i - nx - 1] - diag); if (c < nx - 1) v = Math.max(v, cut[i - nx + 1] - diag); }
      cut[i] = v;
    }
    for (let r = nz - 1; r >= 0; r--) for (let c = nx - 1; c >= 0; c--) {
      const i = r * nx + c;
      let v = cut[i];
      if (c < nx - 1) v = Math.max(v, cut[i + 1] - fall);
      if (r < nz - 1) { v = Math.max(v, cut[i + nx] - fall); if (c < nx - 1) v = Math.max(v, cut[i + nx + 1] - diag); if (c > 0) v = Math.max(v, cut[i + nx - 1] - diag); }
      cut[i] = v;
    }
  }
  // Keep the measured heights on average: subtract the cut's broad mean
  // (a box blur, three times, about a Gaussian), weighted as the cut.
  const broad = blur(cut, nx, nz, Math.max(1, Math.round(P.meanRadius / step)));
  const offset = new Float32Array(n);
  for (let i = 0; i < n; i++) offset[i] = w[i] * broad[i] - cut[i];

  const logArea = new Float32Array(n);
  for (let i = 0; i < n; i++) logArea[i] = Math.log10(area[i]);

  const sample = (arr, x, z) => {
    const fc = Math.min(nx - 1.0001, Math.max(0, (x - x0) / step)), fr = Math.min(nz - 1.0001, Math.max(0, (z - z0) / step));
    const c = Math.floor(fc), r = Math.floor(fr), u = fc - c, v = fr - r, i = r * nx + c;
    return (arr[i] * (1 - u) + arr[i + 1] * u) * (1 - v) + (arr[i + nx] * (1 - u) + arr[i + nx + 1] * u) * v;
  };
  return { offset, area: logArea, sample };
}

function blur(src, nx, nz, rad) {
  let a = Float32Array.from(src), b = new Float32Array(src.length);
  for (let it = 0; it < 3; it++) {
    for (let r = 0; r < nz; r++) {
      let s = 0, cnt = 0;
      for (let c = -rad; c <= rad; c++) if (c >= 0 && c < nx) { s += a[r * nx + c]; cnt++; }
      for (let c = 0; c < nx; c++) {
        b[r * nx + c] = s / cnt;
        const out = c - rad, inn = c + rad + 1;
        if (out >= 0) { s -= a[r * nx + out]; cnt--; }
        if (inn < nx) { s += a[r * nx + inn]; cnt++; }
      }
    }
    for (let c = 0; c < nx; c++) {
      let s = 0, cnt = 0;
      for (let r = -rad; r <= rad; r++) if (r >= 0 && r < nz) { s += b[r * nx + c]; cnt++; }
      for (let r = 0; r < nz; r++) {
        a[r * nx + c] = s / cnt;
        const out = r - rad, inn = r + rad + 1;
        if (out >= 0) { s -= b[out * nx + c]; cnt--; }
        if (inn < nz) { s += b[inn * nx + c]; cnt++; }
      }
    }
  }
  return a;
}

class MinHeap {
  constructor(key) { this.key = key; this.a = []; }
  get size() { return this.a.length; }
  push(i) {
    const a = this.a, k = this.key; a.push(i);
    let j = a.length - 1;
    while (j > 0) { const p = (j - 1) >> 1; if (k[a[p]] <= k[a[j]]) break; [a[p], a[j]] = [a[j], a[p]]; j = p; }
  }
  pop() {
    const a = this.a, k = this.key, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let j = 0;
      for (;;) {
        const l = 2 * j + 1, r = l + 1; let m = j;
        if (l < a.length && k[a[l]] < k[a[m]]) m = l;
        if (r < a.length && k[a[r]] < k[a[m]]) m = r;
        if (m === j) break;
        [a[m], a[j]] = [a[j], a[m]]; j = m;
      }
    }
    return top;
  }
}
