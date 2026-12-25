// The straw of the thatched roofs: a periodic picture of a slope seen square
// on, its straws laid one by one over each other by seeded code when the
// viewer starts (in a worker, strawsWorker.js). Layer 0 is new thatch, combed
// and close; layer 1 old thatch, long stalks lying across each other with
// dark gaps between. x runs along the eave, y up the slope. Parameters: STRAW
// (src/shared/params/straw.js). No DOM, no three.js.
//
// A texel (RGBA8) holds R: the albedo's multiplier, halved, times how much of
// the light reaches it (deep between the straws little), mean 1; G: how
// bleached (1) or grey-brown (0) the straw is; B, A: the slope of its surface
// along x and y, over STRAW_SLOPE (0.5: flat).

import { values } from '../shared/params/schema.js';
import { STRAW } from '../shared/params/straw.js';

const P = values(STRAW);

export const STRAW_KINDS = ['new', 'old'];
export const STRAW_SIZE = P.map.size; // m
export const STRAW_PIXELS = P.map.pixels;
export const STRAW_SLOPE = P.map.slope;

function random(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One layer: { data: RGBA8, stats: { straws, gaps } }. */
export function drawStraws(kind) {
  const k = STRAW_KINDS.indexOf(kind), rand = random(4711 + k), N = STRAW_PIXELS, px = STRAW_SIZE / N, mask = N - 1;
  const normal = () => (rand() + rand() + rand() + rand() - 2) * Math.sqrt(3);
  const [l0, l1] = P.length[k], [w0, w1] = P.width, depth = P.depth[k], sd = (P.jitter[k] * Math.PI) / 180;
  const top = new Float32Array(N * N).fill(-1), tone = new Float32Array(N * N), warm = new Float32Array(N * N), sx = new Float32Array(N * N), sy = new Float32Array(N * N);
  // Enough of them to lie about five deep.
  const mean = ((l0 + l1) / 2) * ((w0 + w1) / 2), count = Math.round((5.5 * STRAW_SIZE ** 2) / mean), loose = Math.round(count * P.stray[k]);
  for (let n = 0; n < count; n++) {
    const stray = n >= count - loose, length = ((l0 + (l1 - l0) * rand()) * (stray ? 0.6 : 1)) / px, half = (w0 + (w1 - w0) * rand()) / 2 / px;
    const angle = stray ? (rand() - 0.5) * 2.1 : normal() * sd, bend = normal() * (0.05 + 0.1 * k);
    const x0 = rand() * N, y0 = rand() * N, z = stray ? depth * (1 + 0.15 * rand()) : depth * rand(), shade = 1 + P.tone[k] * normal() * 0.8, hue = rand();
    // It lies with its upper end under the others and its lower end, nearer the light, on top.
    const dip = depth * 0.35, ux = Math.sin(angle), uy = Math.cos(angle);
    for (let t = 0; t <= length; t += 0.7) {
      const f = t / length, b = bend * (f - 0.5) * (f - 0.5) * length, cx = x0 + ux * t + uy * b, cy = y0 + uy * t - ux * b;
      const slim = half * Math.min(1, 0.45 + 4 * f, 0.45 + 4 * (1 - f)), zc = z - dip * f, r = Math.ceil(slim + 0.5);
      const at = shade * (1.1 - 0.2 * f);
      for (let d = -r; d <= r; d++) {
        const e = d / Math.max(0.6, slim);
        if (Math.abs(e) > 1) continue;
        const i = ((Math.round(cy - ux * d) & mask) * N) + (Math.round(cx + uy * d) & mask), h = zc + half * px * Math.sqrt(1 - e * e);
        if (h <= top[i]) continue;
        top[i] = h; tone[i] = at; warm[i] = hue;
        const s = Math.max(-STRAW_SLOPE, Math.min(STRAW_SLOPE, -e / Math.sqrt(1.15 - e * e)));
        sx[i] = s * uy; sy[i] = -s * ux;
      }
    }
  }
  // How open to the light each place is: its height against that of its surroundings.
  let low = Infinity;
  for (const h of top) if (h >= 0 && h < low) low = h;
  const h = Float32Array.from(top, (v) => (v < 0 ? low : v));
  const wide = blur(h, N, Math.round(0.011 / px)), near = blur(h, N, Math.round(0.004 / px));
  const L = new Float32Array(N * N);
  let sum = 0, gaps = 0;
  for (let i = 0; i < N * N; i++) {
    const under = Math.max(0, wide[i] - h[i]) / (0.32 * depth), beside = Math.max(0, near[i] - h[i]) / (0.25 * depth);
    const open = 1 / (1 + 2.2 * under * under + 0.8 * beside);
    if (open < 0.4) gaps++;
    L[i] = Math.max(0.1, (top[i] < 0 ? 0.5 : tone[i])) * (0.12 + 0.88 * open) * (1 + 0.25 * Math.min(1, Math.max(0, h[i] - wide[i]) / (0.4 * depth)));
    sum += L[i];
  }
  let average = sum / (N * N);
  for (let r = 0; r < 2; r++) { let m = 0; for (const v of L) m += Math.min(2, v / average); average *= m / (N * N); } // (values over 2 are clipped)
  const data = new Uint8Array(N * N * 4), byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < N * N; i++) {
    data[i * 4] = byte(L[i] / average / 2);
    data[i * 4 + 1] = byte(warm[i]);
    data[i * 4 + 2] = byte(sx[i] / STRAW_SLOPE / 2 + 0.5);
    data[i * 4 + 3] = byte(sy[i] / STRAW_SLOPE / 2 + 0.5);
  }
  return { data, stats: { straws: count, gaps: gaps / (N * N) } };
}

/** Box blur, twice, periodic; radius r in pixels. */
function blur(src, N, r) {
  let a = src, b;
  const w = 1 / (2 * r + 1), mask = N - 1;
  for (let pass = 0; pass < 2; pass++) for (const [step, line] of [[1, N], [N, 1]]) {
    b = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      const o = j * line;
      let s = 0;
      for (let i = -r; i <= r; i++) s += a[o + (i & mask) * step];
      for (let i = 0; i < N; i++) { b[o + i * step] = s * w; s += a[o + ((i + r + 1) & mask) * step] - a[o + ((i - r) & mask) * step]; }
    }
    a = b;
  }
  return a;
}
