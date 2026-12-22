// The stone maps of Machu Picchu's masonry: one periodic picture of a wall per
// kind, drawn by seeded code when the viewer starts (in a worker,
// stonesWorker.js). The stones are laid as a mason would on a strip that
// repeats both ways: the few large ones first, then from the bottom up into
// the free places, their corners cut to many sides, then small stones packed
// into the gaps left over. Parameters: MP_MASONRY
// (src/shared/params/sites/machu-picchu/masonry.js). No DOM, no three.js.
//
// A texel (RGBA8) holds R: the albedo's multiplier over the stored albedo,
// halved, times how much of the light reaches it (joints are dark for being
// deep), mean 1; G: the shift of the stone towards warm (1) or cool (0);
// B, A: the face's slope along the wall and up it, over `slope` (0.5: flat).

import { values } from '../shared/params/schema.js';
import { MP_MASONRY } from '../shared/params/sites/machu-picchu/masonry.js';

const P = values(MP_MASONRY);

/** Layers of the map, in order. `ashlar` is the place for the sacred core's coursed ashlar, not drawn yet. */
export const STONE_KINDS = ['terrace', 'house', 'fitted'];
export const STONE_SIZE = P.map.size; // m
export const STONE_PIXELS = P.map.pixels;
export const STONE_SLOPE = P.map.slope;
/** Red and blue over green for a stone's warmth w (-1..1): the shader's own. */
export const WARMTH = [P.stone.warmth, 0, -1.2 * P.stone.warmth];

function random(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Value noise over the tile, periodic, with cells of about `size` m: a lattice sampled bilinearly, 0..1. */
function lattice(rand, size) {
  const [W, H] = STONE_SIZE;
  const nx = Math.max(1, Math.round(W / size)), ny = Math.max(1, Math.round(H / size));
  const v = Float32Array.from({ length: nx * ny }, rand);
  const kx = nx / W, ky = ny / H;
  return (x, y) => {
    let u = x * kx, w = y * ky;
    const i = Math.floor(u), j = Math.floor(w);
    u -= i; w -= j;
    u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
    const i0 = ((i % nx) + nx) % nx, j0 = ((j % ny) + ny) % ny;
    const i1 = i0 + 1 === nx ? 0 : i0 + 1, j1 = j0 + 1 === ny ? 0 : j0 + 1;
    const a = v[j0 * nx + i0], b = v[j0 * nx + i1], c = v[j1 * nx + i0], d = v[j1 * nx + i1];
    return a + (b - a) * u + (c - a + (a - b - c + d) * u) * w;
  };
}

/** Lays the stones' boxes { x, y, w, h } (m) on the periodic tile. */
function layBoxes(K, rand) {
  const [W, H] = STONE_SIZE, CELL = 0.02;
  const nx = Math.round(W / CELL), ny = Math.round(H / CELL), cw = W / nx, ch = H / ny;
  const owner = new Int32Array(nx * ny).fill(-1);
  const boxes = [];
  const at = (i, j) => (((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx);
  const free = (i, j) => owner[at(i, j)] === -1;
  const mark = (i0, j0, ni, nj, id) => { for (let j = j0; j < j0 + nj; j++) for (let i = i0; i < i0 + ni; i++) owner[at(i, j)] = id; };
  const between = ([a, b]) => a + (b - a) * rand();
  const add = (i, j, ni, nj, big = false) => { mark(i, j, ni, nj, boxes.length); boxes.push({ x: i * cw, y: j * ch, w: ni * cw, h: nj * ch, big }); };

  const [count, l0, l1, h0, h1] = K.large;
  for (let k = 0, tries = 0; k < count && tries < 4000; tries++) {
    const ni = Math.round(between([l0, l1]) / cw), nj = Math.round(between([h0, h1]) / ch);
    const i = Math.floor(rand() * nx);
    const j = rand() < K.footShare ? Math.floor(rand() * Math.max(1, Math.round(1 / ch) - nj)) : Math.floor(rand() * ny);
    let clear = true;
    for (let y = j - 3; clear && y < j + nj + 3; y++) for (let x = i - 3; x < i + ni + 3; x++) if (!free(x, y)) { clear = false; break; }
    if (clear) { add(i, j, ni, nj, true); k++; }
  }

  const [lmin, lmax] = K.length;
  const minI = Math.round(lmin / cw), maxI = Math.round(lmax / cw);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (!free(i, j)) continue;
    let a = i;
    while (a > i - nx && free(a - 1, j)) a--;
    let run = 0;
    while (run < nx && free(a + run, j)) run++;
    // Lengths lean to the short end: a few long stones among many short.
    // A sliver is left to the packing stones.
    if (run < minI * 0.8) { for (let x = 0; x < run; x++) owner[at(a + x, j)] = -2; continue; }
    let ni = Math.round((lmin + (lmax - lmin) * rand() ** 1.6) / cw);
    if (run - ni < minI) ni = run <= maxI * 1.3 ? run : run - minI;
    ni = Math.max(1, Math.min(ni, run));
    let nj = Math.max(3, Math.round((ni * cw * between(K.aspect)) / ch));
    nj = Math.min(nj, Math.round((lmax * 0.8) / ch));
    // Level with the neighbour's head: a bed that runs on a little.
    const left = owner[at(a - 1, j)];
    if (left >= 0 && rand() < K.courses) {
      const top = Math.round((boxes[left].y + boxes[left].h) / ch);
      const n = (((top - j) % ny) + ny) % ny;
      if (n > 0.6 * nj && n < 1.6 * nj) nj = n;
    }
    // Free height over the run; stop the stone short of a neighbour that intrudes.
    const heightAt = (x) => { let n = 0; while (n < nj + 3 && free(x, j + n)) n++; return n; };
    let tall = nj + 3, wide = 0;
    for (; wide < ni; wide++) {
      const n = heightAt(a + wide);
      if (n < Math.min(4, nj) && wide >= minI) break;
      tall = Math.min(tall, n);
    }
    nj = tall < nj + 3 ? tall : nj;
    add(a, j, Math.max(1, wide), Math.max(1, nj));
  }
  return boxes;
}

/** A stone's many-sided outline from its box: half-planes [nx, ny, d], inside where all n·p < d. */
function outline(b, K, rand) {
  const grow = K.joint * 0.5 + 0.007;
  const x0 = b.x - grow, x1 = b.x + b.w + grow, y0 = b.y - grow, y1 = b.y + b.h + grow;
  const short = Math.min(b.w, b.h);
  const tilt = () => (rand() - 0.5) * 2 * K.cut * 0.4 * Math.min(b.h, 0.35);
  const corners = [[x0, y0 + tilt() * 0.5], [x1, y0 + tilt() * 0.5], [x1, y1 + tilt()], [x0, y1 + tilt()]];
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const c = corners[i], p = corners[(i + 3) % 4], n = corners[(i + 1) % 4];
    const cut = K.cut * short * (0.15 + 1.3 * rand() * rand());
    if (cut < 0.012) { pts.push(c); continue; }
    for (const to of [p, n]) {
      const l = Math.hypot(to[0] - c[0], to[1] - c[1]), k = Math.min(0.45, (cut * (0.6 + 0.8 * rand())) / l);
      pts.push([c[0] + (to[0] - c[0]) * k, c[1] + (to[1] - c[1]) * k]);
    }
  }
  // Laid on its own bed, a little off level.
  const a = (rand() - 0.5) * K.cut * 0.5 * Math.min(1, (1.4 * short) / Math.max(b.w, b.h));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, c = Math.cos(a), s = Math.sin(a);
  return halfPlanes(pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]));
}

/** max(0, d) with its corner rounded over some 5 cm (d in m). */
const blunt = (d) => 0.5 * (d + Math.sqrt(d * d + 0.0025));

/** The half-planes of the convex hull of points. */
function halfPlanes(pts) {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  const hull = [...half(s), ...half(s.reverse())]; // anticlockwise
  return hull.map((a, i) => {
    const b = hull[(i + 1) % hull.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
    return [nx, ny, nx * a[0] + ny * a[1]];
  });
}

/** Chamfer distance (in texels) to the texels where `seed` is set, on the periodic map. */
function distance(seed, W, H) {
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = seed[i] ? 0 : 1e6;
  const D = Math.SQRT2;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      const row = y * W, up = (y === 0 ? H - 1 : y - 1) * W;
      for (let x = 0; x < W; x++) {
        const l = x === 0 ? W - 1 : x - 1, r = x === W - 1 ? 0 : x + 1;
        const v = Math.min(d[row + l] + 1, d[up + x] + 1, d[up + l] + D, d[up + r] + D);
        if (v < d[row + x]) d[row + x] = v;
      }
    }
    for (let y = H - 1; y >= 0; y--) {
      const row = y * W, dn = (y === H - 1 ? 0 : y + 1) * W;
      for (let x = W - 1; x >= 0; x--) {
        const l = x === 0 ? W - 1 : x - 1, r = x === W - 1 ? 0 : x + 1;
        const v = Math.min(d[row + r] + 1, d[dn + x] + 1, d[dn + r] + D, d[dn + l] + D);
        if (v < d[row + x]) d[row + x] = v;
      }
    }
  }
  return d;
}

/**
 * The map of one kind: Uint8Array RGBA of STONE_PIXELS, and with `stats` the
 * numbers for checks.
 */
export function drawStones(kind) {
  const K = P[kind], S = P.stone;
  const rand = random(1911 + 71 * STONE_KINDS.indexOf(kind));
  const [Wm, Hm] = STONE_SIZE, [W, H] = STONE_PIXELS;
  const px = Wm / W, py = Hm / H, N = W * H;
  const wrapX = (x) => (x < 0 ? x + W : x >= W ? x - W : x);
  const wrapY = (y) => (y < 0 ? y + H : y >= H ? y - H : y);

  // Ragged edges: each point is looked up a little off its place.
  const wx = lattice(rand, 0.09), wy = lattice(rand, 0.09), wx2 = lattice(rand, 0.03), wy2 = lattice(rand, 0.03);
  const ragged = kind === 'fitted' ? 0.004 : 0.009;
  const warpX = new Float32Array(N), warpY = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = (x + 0.5) * px, Y = (y + 0.5) * py, i = y * W + x;
    warpX[i] = ragged * (2 * wx(X, Y) - 1) + 0.4 * ragged * (2 * wx2(X, Y) - 1);
    warpY[i] = ragged * (2 * wy(X, Y) - 1) + 0.4 * ragged * (2 * wy2(X, Y) - 1);
  }

  // Each texel's nearest and second nearest stone by signed distance to the outline.
  const boxes = layBoxes(K, rand);
  const d1 = new Float32Array(N).fill(1), d2 = new Float32Array(N).fill(1), own = new Int32Array(N).fill(-1);
  const stones = [];
  // Fitted blocks meet everywhere: their outlines reach over the gaps, and
  // each texel goes to the nearest.
  const fitted = kind === 'fitted';
  const paint = (b, planes, id) => {
    const m = fitted ? 0.22 : 0.05;
    const i0 = Math.floor((b.x - m) / px), i1 = Math.ceil((b.x + b.w + m) / px), j0 = Math.floor((b.y - m) / py), j1 = Math.ceil((b.y + b.h + m) / py);
    for (let j = j0; j < j1; j++) {
      const y = wrapY(j % H), Y = (j + 0.5) * py;
      for (let i = i0; i < i1; i++) {
        const k = y * W + wrapX(i % W), X = (i + 0.5) * px + warpX[k], Yw = Y + warpY[k];
        let s = -1;
        for (const [a, c, d] of planes) { const v = a * X + c * Yw - d; if (v > s) s = v; }
        if (s < d1[k]) { d2[k] = d1[k]; d1[k] = s; own[k] = id; } else if (s < d2[k]) d2[k] = s;
      }
    }
  };
  const stoneOf = (b, small) => {
    const gauss = () => (rand() + rand() + rand() - 1.5) * 2; // about unit spread
    const tone = Math.max(0.68, Math.min(1.45, 1 + S.tone * gauss()));
    const angle = rand() * Math.PI * 2;
    return {
      cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: b.w, h: b.h, small,
      tone, warm: Math.max(-1, Math.min(1, 0.7 * gauss())),
      stand: K.relief[0] * (small ? -0.6 - rand() : rand()),
      gx: K.relief[1] * gauss() * 0.6, gy: K.relief[1] * gauss() * 0.6,
      // A second split plane: the face breaks along a line.
      ux: Math.cos(angle), uy: Math.sin(angle), off: (rand() - 0.5) * 0.6 * Math.min(b.w, b.h), kink: K.relief[1] * (kind === 'fitted' ? 0.3 : 1.1) * rand(),
      round: K.round * (0.5 + rand()), crust: rand(),
      vx: Math.cos(angle + 2.1), vy: Math.sin(angle + 2.1), off2: (0.1 + 0.4 * rand()) * Math.min(b.w, b.h), kink2: K.relief[1] * 1.6 * rand(),
    };
  };
  boxes.forEach((b) => {
    if (b.w < 0.05 || b.h < (fitted ? 0.13 : 0.045)) return;
    paint(b, outline(b, K, rand), stones.length);
    stones.push(stoneOf(b, false));
  });

  // Joints: where two stones come nearer each other than the joint's width,
  // which wanders down to nothing; outside every stone, a gap.
  const jn = lattice(rand, 0.17), jn2 = lattice(rand, 0.06);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (own[i] < 0) continue;
    const X = (x + 0.5) * px, Y = (y + 0.5) * py;
    const t = Math.max(0, 0.65 * jn(X, Y) + 0.35 * jn2(X, Y) - 0.25) / 0.75;
    const width = fitted ? K.joint : K.joint * 1.8 * t;
    if ((!fitted && d1[i] > 0) || d2[i] - d1[i] < width) own[i] = -1;
  }

  // Packing stones: the widest gaps first, each as large as its gap allows.
  if (K.packing < 0.5) {
    const solid = new Uint8Array(N);
    for (let i = 0; i < N; i++) solid[i] = own[i] >= 0 ? 1 : 0;
    const gap = distance(solid, W, H);
    const spots = [];
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const i = y * W + x; if (gap[i] * px > K.packing) spots.push(i); }
    spots.sort((a, b) => gap[b] - gap[a] || a - b);
    for (const i of spots) {
      if (own[i] >= 0) continue;
      const x = i % W, y = (i / W) | 0, r = Math.min(0.09, gap[i] * px);
      const rx = r / px;
      // Still free round about (an earlier packing stone may have taken it).
      let free = true;
      for (let k = 0; free && k < 8; k++) {
        const a = (k * Math.PI) / 4;
        free = own[wrapY(y + Math.round(0.7 * rx * Math.sin(a))) * W + wrapX(x + Math.round(0.7 * rx * Math.cos(a)))] < 0;
      }
      if (!free) continue;
      const a = (rand() - 0.5) * 1.2, long = r * (1.3 + 0.9 * rand()), short = r * (0.85 + 0.3 * rand());
      const pts = Array.from({ length: 6 }, (_, k) => {
        const t = ((k + 0.6 * (rand() - 0.5)) / 6) * Math.PI * 2, u = Math.cos(t) * long * (0.8 + 0.4 * rand()), v = Math.sin(t) * short * (0.8 + 0.4 * rand());
        return [(x + 0.5) * px + u * Math.cos(a) - v * Math.sin(a), (y + 0.5) * py + u * Math.sin(a) + v * Math.cos(a)];
      });
      const planes = halfPlanes(pts), id = stones.length;
      const R = Math.ceil((long * 1.25) / px);
      let n = 0;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const k = wrapY((y + dy) % H) * W + wrapX((x + dx) % W);
        if (own[k] >= 0 || gap[k] * px < 0.005) continue;
        const X = (x + dx + 0.5) * px + warpX[k], Y = (y + dy + 0.5) * py + warpY[k];
        if (planes.every(([p, q, d]) => p * X + q * Y < d)) { own[k] = id; n++; }
      }
      if (n) stones.push(stoneOf({ x: (x + 0.5) * px - long, y: (y + 0.5) * py - short, w: 2 * long, h: 2 * short }, true));
    }
  }

  // Distances: within a stone to its edge, within a joint to the nearest stone.
  const edge = new Uint8Array(N), solid = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = own[i];
    solid[i] = o >= 0 ? 1 : 0;
    edge[i] = o < 0 || own[y * W + wrapX(x + 1)] !== o || own[wrapY(y + 1) * W + x] !== o ? 1 : 0;
  }
  const inward = distance(edge, W, H), gap = distance(solid, W, H);

  // The surface: each face on its own split planes, rough, breaking away into
  // its joints.
  const rough = lattice(rand, 0.11), rough2 = lattice(rand, 0.04);
  const amp = kind === 'fitted' ? 0.0025 : kind === 'house' ? 0.008 : 0.014;
  const height = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = own[i];
    if (o < 0) { height[i] = -K.depth; continue; }
    const s = stones[o], X = (x + 0.5) * px, Y = (y + 0.5) * py;
    let dx = X - s.cx, dy = Y - s.cy;
    dx -= Wm * Math.round(dx / Wm); dy -= Hm * Math.round(dy / Hm);
    // (The planes' edges are blunt and wander, not ruled across the stone.)
    const wander = 0.05 * (rough(X, Y) - 0.5) + 0.03 * (rough2(X, Y) - 0.5);
    let h = s.stand + s.gx * dx + s.gy * dy - s.kink * blunt(dx * s.ux + dy * s.uy - s.off + wander)
      - s.kink2 * blunt(dx * s.vx + dy * s.vy - s.off2 - wander)
      + amp * (rough(X, Y) - 0.5) + 0.35 * amp * (rough2(X, Y) - 0.5);
    const R = s.small ? 0.018 : s.round, e = inward[i] * px;
    if (e < R) { const t = 1 - e / R; h -= 0.55 * R * (kind === 'fitted' ? 1 - Math.sqrt(1 - t * t * 0.96) : t * t); }
    height[i] = h;
  }

  // The slopes are taken from the surface smoothed within each stone, or the
  // broken edges would draw a stitched line round it.
  const smooth = Float32Array.from(height);
  for (let pass = 0; pass < 2; pass++) {
    const from = Float32Array.from(smooth);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = own[i];
      if (o < 0) continue;
      let sum = 2 * from[i], n = 2;
      for (const k of [y * W + wrapX(x - 1), y * W + wrapX(x + 1), wrapY(y - 1) * W + x, wrapY(y + 1) * W + x]) if (own[k] === o) { sum += from[k]; n++; }
      smooth[i] = sum / n;
    }
  }

  // Colour and light.
  const crust = lattice(rand, 0.23), crust2 = lattice(rand, 0.055), crust3 = lattice(rand, 0.022), streakX = lattice(rand, 0.09), streakY = lattice(rand, 0.9);
  const [crustShare, crustTone] = S.crust;
  // The level the crust noise exceeds over that share of the face.
  const sample = Float32Array.from({ length: 4000 }, () => { const X = rand() * Wm, Y = rand() * Hm; return 0.5 * crust(X, Y) + 0.3 * crust2(X, Y) + 0.2 * crust3(X, Y); }).sort();
  const crustAt = sample[Math.floor((1 - crustShare) * (sample.length - 1))];
  const L = new Float32Array(N), warm = new Float32Array(N);
  const reach = Math.max(1, Math.round(0.018 / py));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = own[i], X = (x + 0.5) * px, Y = (y + 0.5) * py;
    if (o < 0) {
      // A joint: the narrower it is, the more of it its stones light; under
      // a stone's lower edge it lies in that stone's shade.
      const wide = Math.min(1, (gap[i] * px) / 0.02);
      const above = own[wrapY(y + reach) * W + x] >= 0 || own[wrapY(y + 2 * reach) * W + x] >= 0;
      if (kind === 'house') {
        const c = P.house.clay;
        L[i] = (above ? 0.45 : 0.8) * (1 - 0.3 * wide) * (0.85 + 0.3 * rough2(X, Y)) * (0.33 * (c[0] + c[1] + c[2]));
        warm[i] = 1.6;
      } else {
        L[i] = (kind === 'fitted' ? 0.42 : 0.26 - 0.18 * wide) * (above ? 0.6 : 1) * (0.7 + 0.6 * rough2(X, Y));
        warm[i] = 0.3;
      }
      continue;
    }
    const s = stones[o];
    let v = s.tone, w = s.warm;
    const c = 0.5 * crust(X, Y) + 0.3 * crust2(X, Y) + 0.2 * crust3(X, Y) + 0.16 * (s.crust - 0.5);
    const dark = Math.max(0, Math.min(1, (c - crustAt) / 0.16 + 0.5));
    v *= 1 - (1 - crustTone) * dark * (kind === 'fitted' ? 0.6 : 1);
    w -= 0.25 * dark;
    const streak = Math.max(0, streakX(X, Y * 0.12) - 0.62) * 2.6 * Math.max(0, streakY(X, Y) - 0.35);
    v *= 1 - 0.3 * Math.min(1, streak);
    v *= 1 + 0.14 * (crust2(X + 3.1, Y + 1.7) - 0.5) + 0.2 * (crust3(X + 1.3, Y + 0.4) - 0.5) + 0.16 * (rand() - 0.5);
    if (rand() < 0.012) v *= 0.55; // pits and dark mica
    // Under a stone that stands out above it, in its shade.
    const above = own[wrapY(y + reach * 2) * W + x];
    if (above !== o && above >= 0 && height[wrapY(y + reach * 2) * W + x] > height[i] + 0.012) v *= 0.7;
    if (s.small) v *= 0.82;
    // The arris catches less of the sky.
    const e = inward[i] * px;
    if (e < 0.009) v *= 0.9 + 0.1 * (e / 0.009);
    L[i] = v;
    warm[i] = w;
  }

  // Pale lichen: spots a few centimetres across with ragged edges.
  const [density, radius, pale] = S.lichen;
  const ragged2 = lattice(rand, 0.025);
  for (let n = Math.round(density * Wm * Hm * (kind === 'fitted' ? 0.4 : 1)); n > 0; n--) {
    const cx = Math.floor(rand() * W), cy = Math.floor(rand() * H), r = radius * (0.25 + 1.2 * rand() * rand());
    const R = Math.ceil((1.5 * r) / px), k = 0.4 + 0.6 * rand();
    const o = own[cy * W + cx];
    if (o < 0) continue;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = wrapX((cx + dx) % W), y = wrapY((cy + dy) % H), i = y * W + x;
      if (own[i] !== o) continue;
      const d = Math.hypot(dx * px, dy * py) / r + 1.4 * (ragged2((x + 0.5) * px, (y + 0.5) * py) - 0.5);
      if (d < 1) { L[i] *= 1 + (pale - 1) * k; warm[i] *= 0.4; }
    }
  }

  // The mean over the map is 1: joints, crust and lichen are part of the
  // measured rock.
  let mean = 0;
  for (let i = 0; i < N; i++) mean += L[i];
  mean /= N;
  // (Twice: values clipped at 2 leave the mean a shade low.)
  for (let k = 0; k < 2; k++) {
    let m = 0;
    for (let i = 0; i < N; i++) m += Math.min(2, L[i] / mean);
    mean *= m / N;
  }

  const data = new Uint8Array(N * 4);
  const SM = STONE_SLOPE;
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const rgb = [0, 0, 0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = own[i];
    let sx = 0, sy = 0;
    if (o >= 0) {
      // Differences within the stone alone.
      const l = y * W + wrapX(x - 1), r = y * W + wrapX(x + 1), b = wrapY(y - 1) * W + x, t = wrapY(y + 1) * W + x;
      const nl = own[l] === o ? l : i, nr = own[r] === o ? r : i, nb = own[b] === o ? b : i, nt = own[t] === o ? t : i;
      if (nl !== nr) sx = (smooth[nr] - smooth[nl]) / (px * ((nl !== i) + (nr !== i)));
      if (nb !== nt) sy = (smooth[nt] - smooth[nb]) / (py * ((nb !== i) + (nt !== i)));
    }
    const v = Math.min(2, L[i] / mean), w = Math.max(-1, Math.min(1, warm[i]));
    data[i * 4] = byte(v / 2);
    data[i * 4 + 1] = byte(w * 0.5 + 0.5);
    data[i * 4 + 2] = byte((sx / SM) * 0.5 + 0.5);
    data[i * 4 + 3] = byte((sy / SM) * 0.5 + 0.5);
    for (let c = 0; c < 3; c++) rgb[c] += v * (1 + WARMTH[c] * w);
  }
  let count = 0, joint = 0;
  for (let i = 0; i < N; i++) if (own[i] < 0) joint++;
  for (const s of stones) if (!s.small) count++;
  return { data, stats: { mean: rgb.map((c) => c / N), stones: count, packing: stones.length - count, joint: joint / N } };
}
