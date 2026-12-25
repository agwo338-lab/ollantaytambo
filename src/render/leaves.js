// The leaf maps: what the trees, shrubs and cacti near by are covered with
// (surface `foliage` of ./bakedMaterial.js; the sprays' places come from
// tools/bake/vegetation/trees.mjs). Drawn by seeded code in a worker at start;
// nothing is downloaded. Layers 0 to 5 are sprays of leaves on a twig that
// grows from the middle of the map's foot (v = 0) to its head, 6 the cushions
// of spines along half a metre of a cactus's rib, 7 a periodic picture of a
// crown's leaves seen from outside, for the clumps beneath the sprays.
//
// Texels: R brightness (0.5: the stored albedo), G dryness (0 green, 0.5
// yellowed, 1 a molle's pink fruit), B how deep it lies among the others
// (1 on top), A coverage: 0.5 on a leaf's edge.
// Forms and sizes: VEGETATION.leaf (src/shared/params/vegetation.js).

export const LEAF_N = 512;
export const LEAF_LAYERS = 8;
export const CROWN_LAYER = 7;
/** Side of the crown's periodic picture, m. */
export const CROWN_TILE = 0.9;

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function random(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Paints leaves one over another; coordinates 0..1 across and up the map. */
function painter(N, wrap = false) {
  const R = new Float32Array(N * N).fill(0.5), G = new Float32Array(N * N), B = new Float32Array(N * N), A = new Float32Array(N * N);
  let laid = 0;
  const dab = (x0, y0, x1, y1, f, order) => {
    for (let y = Math.floor(y0 * N); y <= Math.ceil(y1 * N); y++) for (let x = Math.floor(x0 * N); x <= Math.ceil(x1 * N); x++) {
      if (!wrap && (x < 0 || y < 0 || x >= N || y >= N)) continue;
      const q = f((x + 0.5) / N, (y + 0.5) / N); // [distance inside the edge (map units), tone, dry]
      if (!q) continue;
      const a = clamp(0.5 + (q[0] * N) / 3), i = (((y % N) + N) % N) * N + (((x % N) + N) % N);
      if (a <= 0) continue;
      if (a >= 0.5) { R[i] = q[1]; G[i] = q[2]; B[i] = order; A[i] = Math.max(A[i], a); }
      else if (A[i] < 0.5) { if (a > A[i]) { R[i] = q[1]; G[i] = q[2]; B[i] = order; } A[i] = Math.max(A[i], a); }
    }
  };
  return {
    R, G, B, A,
    /** A leaf from (x, y) at angle `a` (0 along +x): length l, half width w; `form` its outline over 0..1; `veins` pairs of side veins. */
    leaf(x, y, a, l, w, { form = (t) => Math.sin(Math.PI * t ** 0.8), tone = 1, dry = 0, veins = 0, bend = 0, order = 1, fold = 0.18 } = {}) {
      const c = Math.cos(a), s = Math.sin(a), pad = w + Math.abs(bend) * l + 0.006, X = x + c * l, Y = y + s * l;
      laid++;
      dab(Math.min(x, X) - pad, Math.min(y, Y) - pad, Math.max(x, X) + pad, Math.max(y, Y) + pad, (px, py) => {
        const dx = px - x, dy = py - y, t = (dx * c + dy * s) / l;
        if (t < -0.05 || t > 1.05) return null;
        const T = clamp(t), v = -dx * s + dy * c - bend * l * T * T, half = w * Math.max(0, form(T)), d = Math.min(half - Math.abs(v), t * l + 0.004, (1 - t) * l + 0.002);
        const side = v / Math.max(half, 1e-4);
        let k = tone * (1 + fold * Math.sign(v) * (1 - 0.4 * Math.abs(side))) * (0.92 + 0.16 * T);
        if (Math.abs(v) < Math.max(0.0012, w * 0.07)) k *= 1.28; // the midrib
        else if (veins) { const q = (T * veins - Math.abs(side) * 0.9) % 1; k *= 1 - 0.13 * (Math.abs(q) < 0.16 ? 1 : 0); }
        return [d, 0.5 * k, dry, 0];
      }, order);
    },
    /** A twig or spine through points, half widths w0 to w1. */
    twig(pts, w0, w1, { tone = 0.8, dry = 0.4, order = 0.6 } = {}) {
      for (let i = 0; i + 1 < pts.length; i++) {
        const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = pts.length - 1;
        dab(Math.min(a[0], b[0]) - w0 - 0.01, Math.min(a[1], b[1]) - w0 - 0.01, Math.max(a[0], b[0]) + w0 + 0.01, Math.max(a[1], b[1]) + w0 + 0.01, (x, y) => {
          const t = clamp(((x - a[0]) * u[0] + (y - a[1]) * u[1]) / l), v = (x - a[0]) * -u[1] + (y - a[1]) * u[0], d = Math.hypot(x - a[0] - u[0] * l * t, y - a[1] - u[1] * l * t), w = w0 + ((w1 - w0) * (i + t)) / n;
          return [w - d, 0.5 * tone * (1 - 0.35 * v / w), dry, 0];
        }, order);
      }
    },
    dot(x, y, r, { tone = 1, dry = 1, order = 1 } = {}) { dab(x - r, y - r, x + r, y + r, (px, py) => { const d = Math.hypot(px - x, py - y); return [r - d, 0.5 * tone * (1.15 - 0.5 * (d / r) ** 2 + 0.25 * ((y - py) / r) * -1), dry, 0]; }, order); },
    get laid() { return laid; },
  };
}

/** A twig's line from the foot of the map: points, and its place and heading at t. */
function stemOf(rand, x0, top, sway, n = 7) {
  const pts = [], k = rand() * TAU;
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x0 + (top[0] - x0) * t + sway * Math.sin(k + t * 4) * t * (1 - 0.5 * t), top[1] * t]); }
  const at = (t) => { const q = Math.min(n - 1e-6, t * n), i = Math.floor(q), f = q - i; return { p: [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f], a: Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) }; };
  return { pts, at };
}
const LANCE = (t) => Math.sin(Math.PI * t ** 0.7), OVATE = (t) => Math.sin(Math.PI * t ** 0.62) ** 0.75;

const DRAW = [
  // Willow: slender twigs with long narrow leaves set along them, all towards the tip.
  (P, rand) => {
    for (let k = 0; k < 6; k++) {
      const order = 0.35 + 0.13 * k, S = stemOf(rand, 0.5 + 0.03 * (rand() - 0.5), [0.12 + 0.76 * ((k * 0.62) % 1), 0.82 + 0.14 * rand()], 0.05);
      P.twig(S.pts, 0.0045, 0.002, { order: order * 0.8, dry: 0.45, tone: 0.95 });
      for (let i = 0; i < 17; i++) { const t = 0.1 + 0.9 * (i / 17), q = S.at(t), side = i % 2 ? 1 : -1; P.leaf(...q.p, q.a + side * (0.35 + 0.35 * rand()), 0.15 + 0.07 * rand(), 0.0095, { form: LANCE, order, tone: 0.6 + 0.7 * order * (0.75 + 0.5 * rand()), dry: rand() < 0.12 ? 0.5 : 0.12 * rand(), bend: -side * 0.12 }); }
    }
  },
  // Alder: broad, toothed, strongly veined leaves on a zigzag twig.
  (P, rand) => {
    for (let k = 0; k < 3; k++) {
      const order = 0.45 + 0.25 * k, S = stemOf(rand, 0.5, [[0.2, 0.8, 0.5][k], 0.8], 0.04);
      P.twig(S.pts, 0.008, 0.003, { order: order * 0.8, tone: 0.75, dry: 0.4 });
      for (let i = 0; i < 6; i++) {
        const t = 0.25 + 0.75 * (i / 5), q = S.at(t), side = i % 2 ? 1 : -1, l = 0.19 + 0.08 * rand();
        P.leaf(...q.p, q.a + side * (0.55 + 0.4 * rand()) * (i === 5 ? 0.1 : 1), l, l * 0.29, { form: (u) => OVATE(u) * (0.96 + 0.05 * Math.sin(u * 70)), veins: 8, order, tone: 0.55 + 0.65 * order * (0.8 + 0.4 * rand()), dry: rand() < 0.16 ? 0.3 + 0.2 * rand() : 0.08 * rand() });
      }
    }
  },
  // Molle: hanging compound leaves of linear leaflets, a few clusters of pink fruit.
  (P, rand) => {
    for (let k = 0; k < 9; k++) {
      const order = 0.3 + 0.08 * k, x = 0.5 + 0.12 * (rand() - 0.5), from = k < 5 ? 0 : 0.25 * rand(), S = stemOf(rand, x, [0.1 + 0.8 * ((k * 0.618 + 0.2) % 1), 0.7 + 0.27 * rand()], 0.06);
      P.twig(S.pts.slice(Math.floor(from * 7)), 0.0035, 0.0018, { order: order * 0.8, tone: 1.0, dry: 0.25 });
      for (let i = 0; i < 24; i++) for (const side of [-1, 1]) {
        const t = 0.16 + from + (0.84 - from) * (i / 23), q = S.at(Math.min(1, t)), l = 0.085 * (0.65 + 0.5 * Math.sin(Math.PI * Math.min(1, (t - 0.1) * 1.05)));
        P.leaf(...q.p, q.a + side * (0.75 + 0.25 * rand()), l, 0.0062, { form: LANCE, order, tone: 0.6 + 0.75 * order * (0.8 + 0.4 * rand()), dry: rand() < 0.06 ? 0.45 : 0.1 * rand(), fold: 0.1 });
      }
    }
    for (let k = 0; k < 3; k++) { const x = 0.25 + 0.5 * rand(), y = 0.25 + 0.4 * rand(); for (let i = 0; i < 14; i++) P.dot(x + 0.055 * (rand() - 0.5), y + 0.12 * (rand() - 0.3), 0.0085, { tone: 0.8 + 0.5 * rand(), order: 0.7 + 0.3 * rand() }); }
  },
  // Kiswar, chachacomo: stiff leaves in close opposite pairs.
  (P, rand) => {
    for (let k = 0; k < 7; k++) {
      const order = 0.35 + 0.1 * k, S = stemOf(rand, 0.5, [0.1 + 0.8 * ((k * 0.62 + 0.1) % 1), 0.68 + 0.24 * rand()], 0.03);
      P.twig(S.pts, 0.0075, 0.004, { order: order * 0.8, tone: 0.85, dry: 0.45 });
      for (let i = 0; i < 9; i++) for (const side of [-1, 1]) { const t = 0.22 + 0.78 * (i / 8), q = S.at(t); P.leaf(...q.p, q.a + side * (0.4 + 0.6 * (1 - i / 9) + 0.2 * rand()), 0.115 + 0.04 * rand(), 0.021, { form: OVATE, order, tone: (rand() < 0.16 ? 1.5 : 1) * (0.5 + 0.7 * order * (0.8 + 0.4 * rand())), dry: rand() < 0.08 ? 0.5 : 0.1 * rand() }); }
    }
  },
  // Polylepis: rosettes of leaves of three leaflets at the ends of rough twigs.
  (P, rand) => {
    for (let k = 0; k < 9; k++) {
      const order = 0.3 + 0.08 * k, S = stemOf(rand, 0.5, [0.14 + 0.72 * ((k * 0.62) % 1), 0.4 + 0.46 * rand()], 0.05);
      P.twig(S.pts, 0.012, 0.007, { order: order * 0.7, tone: 0.95, dry: 0.6 });
      for (let i = 0; i < 15; i++) {
        const q = S.at(1 - 0.35 * rand()), a = q.a + (rand() - 0.5) * 4, r = 0.03 + 0.05 * rand(), x = q.p[0] + Math.cos(a) * r, y = q.p[1] + Math.sin(a) * r, tone = 0.55 + 0.7 * order * (0.75 + 0.5 * rand()), dry = rand() < 0.1 ? 0.5 : 0.12 * rand();
        for (const d of [-0.95, 0.95, 0]) P.leaf(x, y, a + d, 0.055 + 0.015 * rand(), 0.0135, { form: OVATE, order, tone, dry, fold: 0.22 });
      }
    }
  },
  // Scrub: fine upright twigs, small leaves close along them.
  (P, rand) => {
    for (let k = 0; k < 17; k++) {
      const order = 0.3 + 0.042 * k, S = stemOf(rand, 0.5 + 0.18 * (rand() - 0.5), [0.04 + 0.92 * ((k * 0.62) % 1), 0.55 + 0.4 * rand()], 0.05);
      P.twig(S.pts, 0.005, 0.002, { order: order * 0.8, tone: 1.05, dry: 0.55 });
      for (let i = 0; i < 20; i++) { const t = 0.2 + 0.8 * (i / 19), q = S.at(t), side = i % 2 ? 1 : -1; P.leaf(...q.p, q.a + side * (0.4 + 0.4 * rand()), 0.042 + 0.018 * rand(), 0.0088, { form: OVATE, order, tone: 0.6 + 0.7 * order * (0.75 + 0.5 * rand()), dry: rand() < 0.2 ? 0.5 : 0.2 * rand() }); }
    }
  },
  // A cactus's rib, seen from its side: cushions every 2.5 to 3 cm, about a dozen spines from each.
  (P, rand) => {
    const n = 17;
    for (let i = 0; i < n; i++) {
      const y = (i + 0.5 + 0.2 * (rand() - 0.5)) / n;
      for (let k = 0; k < 8; k++) { const a = (rand() - 0.5) * 2.6, l = k < 2 ? 0.4 + 0.45 * rand() : 0.14 + 0.24 * rand(), m = 0.24; P.twig([[0.08, y], [0.08 + Math.cos(a) * l, y + Math.sin(a) * l * m]], k < 2 ? 0.009 : 0.006, 0.0015, { tone: 0.55 + 0.7 * rand(), dry: 0.5, order: 0.5 + 0.5 * rand() }); }
      P.dot(0.07, y, 0.02, { tone: 0.75, dry: 0.5, order: 1 });
    }
  },
  // A crown from outside: leaves over leaves, those beneath in their shade.
  (P, rand) => {
    const n = 4200;
    for (let i = 0; i < n; i++) {
      const order = i / n, a = rand() * TAU, l = 0.05 + 0.045 * rand();
      P.leaf(rand(), rand(), a, l, l * 0.2, { form: OVATE, order, tone: (0.3 + 0.95 * order ** 1.5) * (0.8 + 0.4 * rand()), dry: rand() < 0.08 ? 0.5 : 0.1 * rand() });
    }
  },
];

/** One layer: RGBA bytes, N × N, row 0 at the twig's foot. */
export function drawLeaves(layer, N = LEAF_N) {
  const P = painter(N, layer === CROWN_LAYER), rand = random(311 + 97 * layer);
  DRAW[layer](P, rand);
  const { R, G, B, A } = P, data = new Uint8Array(N * N * 4), byte = (v) => Math.round(255 * clamp(v));
  let mean = 1;
  if (layer === CROWN_LAYER) { mean = 0; for (const v of R) mean += v / (N * N); mean *= 2; }
  // Bare texels take the colour of the leaves about them, so that the smaller pictures' edges do not darken.
  let sr = 0, sg = 0, sn = 0;
  for (let i = 0; i < N * N; i++) if (A[i] >= 0.5) { sr += R[i]; sg += G[i]; sn++; }
  for (let i = 0; i < N * N; i++) {
    const on = A[i] > 0;
    data[i * 4] = byte((on ? R[i] : sr / sn) / mean); data[i * 4 + 1] = byte(on ? G[i] : sg / sn); data[i * 4 + 2] = byte(on ? B[i] : 0.5); data[i * 4 + 3] = byte(A[i]);
  }
  return data;
}
