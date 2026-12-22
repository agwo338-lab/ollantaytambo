// The landscape's three periodic patterns (./landscape.js draws them), made
// once at start by seeded code, off the main thread (landWorker.js). Their
// mipmaps are what filters them: each fades to its mean as it shrinks below
// a pixel, so the far slopes neither shimmer nor go flat before their time.
//
// Every layer is N × N texels, RGBA8:
//   0 canopy  a closed forest seen from above as a height field: domed
//             crowns of uneven size and height, lobed, over the dark floor.
//             R the slope along the sun's azimuth (± SLOPE), G the tangent
//             of the horizon towards the sun (0 .. HORIZON), so that a slope
//             of any tilt finds which crowns lie in their neighbours'
//             shadow; B the open sky; A the crown's own number (its tint,
//             and which crowns stand where the forest thins).
//   1 rock    a face of jointed slabs in three sizes (u along, v up):
//             R, G the slope along u and v (± SLOPE), B tone (joints, seepage),
//             A plants on the ledges.
//   2 relief  ridged noise: R, G the slope east and south (± 1, to be
//             scaled), B height (hollows dark), A another noise, evenly
//             spread over 0..1, for edges and patches.
//   3 leaves  overlapping leaves seen from outside a crown, for the trees of
//             terrain v2 (../terrain2/vegetation/material.js): R tone, G, B
//             each leaf's tilt, A its depth in the foliage, by rank (0 the
//             deepest), where a crown's edge is cut out.
// The canopy's shade depends on the sun, which is the moment's.
import { LANDSCAPE } from '../shared/params/landscape.js';
import { values } from '../shared/params/schema.js';

const P = values(LANDSCAPE);
export const LAND_N = 1024;
export const LAND_TEXEL = [0.5, 0.35, 2.5, 0.0035]; // m a texel, by layer
export const SLOPE = 3, HORIZON = 3;
/** The slopes along the sun's azimuth the canopy's mean light is tabulated for: from −1.6 (facing the sun) in steps of 0.4. */
export const MEAN_FROM = -1.6, MEAN_STEP = 0.4, MEANS = 9;

function hash(i, j, k) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Adds value noise of m cells a side (periodic), amplitude `amp` about 0, to `out`; `shape` maps −1..1 first. */
function addNoise(out, N, m, amp, seed, shape = null) {
  const lat = new Float32Array(m * m);
  for (let i = 0; i < m * m; i++) lat[i] = hash(i % m, (i / m) | 0, seed) * 2 - 1;
  const at = new Int32Array(N), u = new Float32Array(N);
  for (let x = 0; x < N; x++) { const f = (x / N) * m, i = Math.floor(f), t = f - i; at[x] = i; u[x] = t * t * t * (t * (t * 6 - 15) + 10); }
  for (let y = 0; y < N; y++) {
    const r0 = at[y] * m, r1 = ((at[y] + 1) % m) * m, v = u[y];
    for (let x = 0; x < N; x++) {
      const a = at[x], b = (a + 1) % m, t = u[x];
      const top = lat[r0 + a] + (lat[r0 + b] - lat[r0 + a]) * t, low = lat[r1 + a] + (lat[r1 + b] - lat[r1 + a]) * t;
      const n = top + (low - top) * v;
      out[y * N + x] += amp * (shape ? shape(n) : n);
    }
  }
}

/** Adds gradient noise of m cells a side (periodic), about -1..1 times `amp`, read at positions bent by `bu`, `bv` (in shares of the side), to `out`. */
function addGradient(out, N, m, amp, seed, shape = null, bu = null, bv = null) {
  const gx = new Float32Array(m * m), gy = new Float32Array(m * m);
  for (let i = 0; i < m * m; i++) { const a = hash(i % m, (i / m) | 0, seed) * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x;
    const fu = (x / N + (bu ? bu[o] : 0)) * m, fv = (y / N + (bv ? bv[o] : 0)) * m, i = Math.floor(fu), j = Math.floor(fv), u = fu - i, v = fv - j;
    const i0 = ((i % m) + m) % m, i1 = (i0 + 1) % m, j0 = (((j % m) + m) % m) * m, j1 = (((j + 1) % m + m) % m) * m;
    const a = gx[j0 + i0] * u + gy[j0 + i0] * v, b = gx[j0 + i1] * (u - 1) + gy[j0 + i1] * v;
    const c = gx[j1 + i0] * u + gy[j1 + i0] * (v - 1), d = gx[j1 + i1] * (u - 1) + gy[j1 + i1] * (v - 1);
    const s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10);
    const n = 1.6 * (a + (b - a) * s + (c + (d - c) * s - a - (b - a) * s) * t);
    out[o] += amp * (shape ? shape(n) : n);
  }
}

/** Box blur of radius r texels, periodic, twice. */
function blur(src, N, r) {
  let a = src, b = new Float32Array(N * N);
  const w = 1 / (2 * r + 1);
  for (let pass = 0; pass < 4; pass++) {
    const across = pass % 2 === 0;
    for (let l = 0; l < N; l++) {
      const at = across ? (k) => l * N + (k & (N - 1)) : (k) => (k & (N - 1)) * N + l;
      let s = 0;
      for (let k = -r; k <= r; k++) s += a[at(k)];
      for (let k = 0; k < N; k++) { b[at(k)] = s * w; s += a[at(k + r + 1)] - a[at(k - r)]; }
    }
    const t = a === src ? new Float32Array(N * N) : a; a = b; b = t;
  }
  return a;
}

/** @param sun the direction to the sun (x east, y up, z south) */
export function drawCanopy(sun, N = LAND_N) {
  const T = (LAND_TEXEL[0] * LAND_N) / N, L = N * T, C = P.canopy, M = N - 1;
  const n = Math.round(L / C.crown[0]), cell = L / n;
  const FLOOR = -8;
  const h = new Float32Array(N * N).fill(-1e3), id = new Float32Array(N * N), near = new Float32Array(N * N).fill(1e9);
  const stand = new Float32Array(N * N);
  addNoise(stand, N, 5, C.relief[1], 1); addNoise(stand, N, 13, 0.6 * C.relief[1], 2);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5 + 0.75 * (hash(i, j, 3) - 0.5)) * cell, z = (j + 0.5 + 0.75 * (hash(i, j, 4) - 0.5)) * cell;
    const big = hash(i, j, 7) < C.emergents;
    const r = (C.crown[1] + (C.crown[2] - C.crown[1]) * hash(i, j, 5) ** 1.3) * (big ? 1.2 : 1);
    const cx = Math.round(x / T) & M, cz = Math.round(z / T) & M;
    const top = stand[cz * N + cx] + C.relief[0] * (hash(i, j, 6) * 2 - 1) + (big ? C.relief[2] : 0);
    const own = hash(i, j, 8), flat = 0.7 + 0.5 * hash(i, j, 9), R = Math.ceil((1.5 * r) / T);
    // Each crown a little out of round.
    const e1 = 0.16 * (hash(i, j, 10) - 0.5) * 2, e2 = 0.16 * (hash(i, j, 11) - 0.5) * 2;
    const tx = Math.floor(x / T), tz = Math.floor(z / T);
    for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
      const dx = (tx + a) * T - x, dz = (tz + b) * T - z;
      const q = Math.sqrt(dx * dx * (1 + e1) + dz * dz * (1 - e1) + 2 * e2 * dx * dz) / r;
      if (q > 1.5) continue;
      const o = ((tz + b) & M) * N + ((tx + a) & M);
      const v = q < 1 ? top - flat * r * q * q : FLOOR;
      if (v > h[o] || (v === FLOOR && h[o] <= FLOOR && q < near[o])) { h[o] = Math.max(h[o], v); id[o] = own; }
      if (q < near[o]) near[o] = q;
    }
  }
  for (let o = 0; o < N * N; o++) if (h[o] < FLOOR) h[o] = FLOOR;
  // Lobes of the crowns, about 2 m and 1 m.
  addNoise(h, N, Math.round(L / 2.4), 0.75, 12); addNoise(h, N, Math.round(L / 1.2), 0.35, 13);
  // The sky each point sees: how far it lies below what is round it.
  const b1 = blur(h, N, Math.round(1.5 / T)), b2 = blur(h, N, Math.round(4.5 / T));
  const len = Math.hypot(sun[0], sun[2]) || 1, ux = sun[0] / len, uz = sun[2] / len, tan = sun[1] / len;
  const steps = [0.6, 1.1, 1.7, 2.4, 3.2, 4.1, 5.1, 6.3, 7.7, 9.4, 11.5, 14, 17.5, 22, 28].map((t) => ({ t, dx: Math.round((ux * t) / T), dz: Math.round((uz * t) / T) }));
  const data = new Uint8Array(N * N * 4), G = new Float32Array(N * N), H = new Float32Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const o = z * N + x, here = h[o];
    const gx = (h[z * N + ((x + 1) & M)] - h[z * N + ((x - 1) & M)]) / (2 * T), gz = (h[((z + 1) & M) * N + x] - h[((z - 1) & M) * N + x]) / (2 * T);
    G[o] = Math.max(-SLOPE, Math.min(SLOPE, gx * ux + gz * uz));
    let top = 0;
    for (const s of steps) { const v = (h[((z + s.dz) & M) * N + ((x + s.dx) & M)] - here) / s.t; if (v > top) top = v; }
    H[o] = Math.min(HORIZON, top);
    data[o * 4] = byte(0.5 + G[o] / (2 * SLOPE));
    data[o * 4 + 1] = byte(H[o] / HORIZON);
    data[o * 4 + 2] = byte(Math.min(1, Math.max(0.12, 1 - 0.2 * Math.max(0, b1[o] - here) - 0.11 * Math.max(0, b2[o] - here))));
    data[o * 4 + 3] = byte(id[o]);
  }
  // The canopy's mean light against that of its smooth slope, by the slope along the sun's azimuth; its mean sky.
  const mean = [];
  for (let k = 0; k < MEANS; k++) {
    const g = MEAN_FROM + k * MEAN_STEP, flat = tan - g;
    let s = 0;
    if (flat > 0.05) for (let o = 0; o < N * N; o += 3) if (H[o] < flat) s += Math.max(0, flat - G[o]) / Math.sqrt(1 + G[o] * G[o] * 0.35);
    mean.push(flat > 0.05 ? Math.max(0.15, s / Math.ceil((N * N) / 3) / flat) : mean[k - 1] ?? 0.4);
  }
  let sky = 0;
  for (let o = 0; o < N * N; o++) sky += data[o * 4 + 2] / 255;
  return { data, mean, sky: sky / (N * N) };
}

/** The nearest two cells of a periodic, jittered grid of nu × nv cells: into `out` [id i, id j, F1, F2, du, dv] (distances in cells). */
function cells(u, v, nu, nv, seed, out) {
  const i = Math.floor(u), j = Math.floor(v);
  let d1 = 9, d2 = 9;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const ci = (((i + a) % nu) + nu) % nu, cj = (((j + b) % nv) + nv) % nv;
    const du = i + a + 0.12 + 0.76 * hash(ci, cj, seed) - u, dv = j + b + 0.12 + 0.76 * hash(ci, cj, seed + 1) - v;
    // Between a box's distance and a circle's: slabs have straight joints and blunt corners.
    const x = Math.abs(du), y = Math.abs(dv), d = 0.6 * Math.max(x, y) + 0.4 * Math.sqrt(x * x + y * y);
    if (d < d1) { d2 = d1; d1 = d; out[0] = ci; out[1] = cj; out[4] = du; out[5] = dv; } else if (d < d2) d2 = d;
  }
  out[2] = d1; out[3] = d2;
}

export function drawRock(N = LAND_N) {
  const T = (LAND_TEXEL[1] * LAND_N) / N, L = N * T, R = P.rock;
  const warpU = new Float32Array(N * N), warpV = new Float32Array(N * N), fine = new Float32Array(N * N), streak = new Float32Array(N * N), patch = new Float32Array(N * N);
  addGradient(warpU, N, 14, 5, 21); addGradient(warpU, N, 60, 1.6, 22); addGradient(warpV, N, 11, 7, 23); addGradient(warpV, N, 70, 1.5, 24);
  addGradient(fine, N, 256, 0.2, 25); addGradient(fine, N, 110, 0.3, 26);
  addGradient(patch, N, 9, 0.8, 27); addGradient(patch, N, 31, 0.5, 28);
  // Seepage: narrow across, long down the face.
  {
    const mu = 120, mv = 7, lat = new Float32Array(mu * mv);
    for (let i = 0; i < mu * mv; i++) lat[i] = hash(i % mu, (i / mu) | 0, 29);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fu = ((x / N) * mu + 0.25 * warpU[y * N + x] + mu) % mu, fv = (y / N) * mv, i = Math.floor(fu), j = Math.floor(fv), a = smooth(0, 1, fu - i), b = smooth(0, 1, fv - j);
      const q = (ii, jj) => lat[(jj % mv) * mu + (ii % mu)];
      streak[y * N + x] = (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
    }
  }
  // Each size's lattice leans its own way (whole cells over the side, so that it repeats).
  const sizes = R.slabs.map(([w, h], k) => ({ nu: Math.round(L / w), nv: Math.round(L / h), su: [5, -17, 60][k], sv: [-3, 9, 31][k], w, h, tilt: R.tilt[k], seed: 40 + 10 * k }));
  const data = new Uint8Array(N * N * 4), q = new Float64Array(6);
  let tone = 0;
  const B = new Float32Array(N * N), A = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x;
    let gu = 0, gv = 0, dark = 1, plant = 0;
    for (let k = 0; k < 3; k++) {
      const S = sizes[k], wob = [1.3, 0.55, 0.35][k], fu = (x * T + warpU[o] * wob) / L, fv = (y * T + warpV[o] * wob) / L;
      cells(fu * S.nu + fv * S.su, fv * S.nv + fu * S.sv, S.nu, S.nv, S.seed, q);
      const a = hash(q[0], q[1], S.seed + 2) * Math.PI * 2, m = S.tilt * (0.3 + hash(q[0], q[1], S.seed + 3));
      gu += m * Math.cos(a); gv += 0.8 * m * Math.sin(a);
      // The joint: metres to it, about. Half of the finer ones are closed.
      const e = (q[3] - q[2]) * 0.5 * Math.min(S.w, S.h), h4 = hash(q[0], q[1], S.seed + 4), open = k === 0 ? h4 : Math.max(0, 2 * h4 - 1);
      const width = [1.1, 0.5, 0.3][k] * (0.3 + open);
      const joint = (1 - smooth(0.15 * width, width, e)) * (k === 0 ? 0.35 + 0.65 * open : open);
      dark *= 1 - joint * [0.62, 0.5, 0.3][k];
      // Arrises round over into the joint, the upper ones catching the light.
      const round = (1 - smooth(width, 3 * width, e)) * 0.7 * (k === 0 ? 0.4 + open : open);
      const l = Math.hypot(q[4] * S.w, q[5] * S.h) || 1;
      gu -= (round * -q[4] * S.w) / l; gv -= (round * -q[5] * S.h) / l;
      // Ledges: the tops of the larger slabs (the centre lies below), where soil gathers.
      if (k < 2) plant = Math.max(plant, (1 - smooth(1.2, 3.8, e)) * smooth(0.2, 0.75, (-q[5] * S.h) / l) * (hash(q[0], q[1], S.seed + 5) < 2 * R.ledges ? 1 : 0));
      dark *= 1 + [0.3, 0.2, 0.12][k] * (hash(q[0], q[1], S.seed + 6) - 0.5);
    }
    const wet = smooth(0.5, 0.85, streak[o]) * smooth(-0.3, 0.35, patch[o]);
    B[o] = dark * (1 - R.streak * wet) * (1 + fine[o] * 0.6);
    A[o] = Math.min(1, plant * smooth(-0.1, 0.25, fine[o] + 0.6 * patch[o] + 0.12) + smooth(0.42, 0.62, patch[o] + 0.5 * fine[o]) * 0.8);
    gu += fine[o] * 0.9; gv += fine[(o + 7 * N + 3) % (N * N)] * 0.9;
    data[o * 4] = byte(0.5 + gu / (2 * SLOPE)); data[o * 4 + 1] = byte(0.5 + gv / (2 * SLOPE));
    tone += B[o];
  }
  tone /= N * N;
  for (let o = 0; o < N * N; o++) { data[o * 4 + 2] = byte((0.5 * B[o]) / tone); data[o * 4 + 3] = byte(A[o]); }
  return { data };
}

export function drawRelief(N = LAND_N) {
  const T = (LAND_TEXEL[2] * LAND_N) / N, h = new Float32Array(N * N), M = N - 1;
  // Ridged octaves, each finer one rougher where the coarser stand high (crests sharp, hollows smooth).
  const ridge = (n) => { const r = 1 - Math.abs(n); return 2 * r * r - 1; };
  let amp = 1, m = 7;
  const oct = new Float32Array(N * N), bu = new Float32Array(N * N), bv = new Float32Array(N * N);
  addGradient(bu, N, 6, 0.035, 50); addGradient(bv, N, 6, 0.035, 51); addGradient(bu, N, 23, 0.004, 52); addGradient(bv, N, 23, 0.004, 53);
  for (let k = 0; k < 7; k++) {
    oct.fill(0); addGradient(oct, N, m, 1, 60 + k, ridge, bu, bv);
    for (let o = 0; o < N * N; o++) h[o] += amp * oct[o] * (k === 0 ? 1 : Math.min(1.3, Math.max(0.35, 0.75 + 0.5 * h[o])));
    m = Math.round(m * 2.07); amp *= 0.5;
  }
  const other = new Float32Array(N * N);
  for (let k = 0, a = 1, c = 15; k < 6; k++, a *= 0.62, c = Math.round(c * 2.1)) addGradient(other, N, c, a, 80 + k);
  // Slopes, their root mean square 1/3; heights over ± 2 standard deviations; the other noise by its rank.
  const gx = new Float32Array(N * N), gz = new Float32Array(N * N);
  let s2 = 0, mh = 0, vh = 0;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const o = z * N + x;
    gx[o] = (h[z * N + ((x + 1) & M)] - h[z * N + ((x - 1) & M)]) / (2 * T); gz[o] = (h[((z + 1) & M) * N + x] - h[((z - 1) & M) * N + x]) / (2 * T);
    s2 += gx[o] ** 2 + gz[o] ** 2; mh += h[o];
  }
  mh /= N * N;
  for (let o = 0; o < N * N; o++) vh += (h[o] - mh) ** 2;
  const ks = 1 / 3 / Math.sqrt(s2 / 2 / (N * N)), kh = 1 / (4 * Math.sqrt(vh / (N * N)));
  let lo = Infinity, hi = -Infinity;
  for (const v of other) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const bins = new Float64Array(4096), bin = (v) => Math.min(4095, Math.floor(((v - lo) / (hi - lo)) * 4096));
  for (const v of other) bins[bin(v)]++;
  for (let i = 1; i < 4096; i++) bins[i] += bins[i - 1];
  const data = new Uint8Array(N * N * 4);
  for (let o = 0; o < N * N; o++) {
    data[o * 4] = byte(0.5 + 0.5 * ks * gx[o]); data[o * 4 + 1] = byte(0.5 + 0.5 * ks * gz[o]);
    data[o * 4 + 2] = byte(0.5 + kh * (h[o] - mh)); data[o * 4 + 3] = byte(bins[bin(other[o])] / (N * N));
  }
  return { data };
}

export function drawLeaves(N = LAND_N) {
  const T = (LAND_TEXEL[3] * LAND_N) / N, M = N - 1, L = P.leaves;
  const tone = new Float32Array(N * N).fill(0.35), gx = new Float32Array(N * N), gy = new Float32Array(N * N), depth = new Float32Array(N * N);
  const side = N * T, count = Math.round((L.layers * side * side) / (0.78 * L.length * L.length * L.width));
  for (let k = 0; k < count; k++) {
    const x = hash(k, 1, 90) * N, y = hash(k, 2, 90) * N, a = hash(k, 3, 90) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const len = (0.5 * L.length * (0.7 + 0.6 * hash(k, 4, 90))) / T, wid = len * L.width, R = Math.ceil(len);
    const up = (k + 1) / count, b = (0.55 + 0.45 * up) * (0.8 + 0.4 * hash(k, 5, 90)), ta = hash(k, 6, 90) * Math.PI * 2, tm = 0.45 * hash(k, 7, 90);
    const ix = Math.floor(x), iy = Math.floor(y);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const u = (c * i + s * j) / len, v = (-s * i + c * j) / wid;
      // Pointed at the tip, round at the base.
      const w = 1 - Math.abs(u) ** (u > 0 ? 1.4 : 2.6);
      if (w <= 0 || Math.abs(v) > w) continue;
      const o = ((iy + j) & M) * N + ((ix + i) & M);
      tone[o] = b * (1 + 0.12 * (1 - Math.abs(v)) - (Math.abs(v) < 0.07 ? 0.1 : 0)) * (1 - 0.25 * smooth(0.75, 1, Math.abs(v) / w));
      // Tilted as a whole, and folded along the midrib.
      const fold = 0.35 * Math.sign(v) * w;
      gx[o] = tm * Math.cos(ta) - s * fold; gy[o] = tm * Math.sin(ta) + c * fold; depth[o] = up;
    }
  }
  let mean = 0;
  for (const t of tone) mean += t / (N * N);
  const order = Float32Array.from(depth).sort(), data = new Uint8Array(N * N * 4), cdf = new Float32Array(1025);
  for (let i = 0; i <= 1024; i++) { let lo = 0, hi = order.length; while (lo < hi) { const m = (lo + hi) >> 1; if (order[m] <= i / 1024) lo = m + 1; else hi = m; } cdf[i] = lo / order.length; }
  for (let o = 0; o < N * N; o++) {
    data[o * 4] = byte((0.5 * tone[o]) / mean); data[o * 4 + 1] = byte(0.5 + 0.5 * gx[o]); data[o * 4 + 2] = byte(0.5 + 0.5 * gy[o]);
    data[o * 4 + 3] = byte(cdf[Math.round(depth[o] * 1024)]);
  }
  return { data };
}
