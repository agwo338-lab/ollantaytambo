// Bodies of granite as solids, not height fields: cliffs, overhangs, rooms
// and passages in the rock. A body is a field f(x, y, z), about the distance
// to its surface in metres, negative inside; `rockMesh` finds the surface
// f = 0 on a grid by surface nets (one vertex a cell the surface passes
// through, at the mean of its crossings of the cell's edges).
//
// Granite breaks along sets of joints: `jointed` divides space by three such
// sets into blocks a metre or three across, each a little proud of or behind
// its neighbours, the joints between them weathered open and the arrises
// rounded. Added to a smooth form it gives ledges, risers and corners in the
// shape itself, on faces of any slope.

import * as THREE from 'three';

const hash3 = (i, j, k, seed) => {
  let h = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647) ^ Math.imul(seed, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245); h = Math.imul(h ^ (h >>> 15), 1597334677);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const fade = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;

/** Smooth value noise in [0, 1] in space, a cell a metre. */
export function noise3(x, y, z, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = fade(x - i), v = fade(y - j), w = fade(z - k);
  const h = (a, b, c) => hash3(i + a, j + b, k + c, seed);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

/** The greater of a and b, their edge rounded over about r (the lesser: -smax(-a, -b, r)). */
export const smax = (a, b, r) => { const h = Math.max(0, r - Math.abs(a - b)); return Math.max(a, b) + (h * h) / (4 * r); };

/**
 * The jointing of a body of granite, metres to add to its field at (x, y, z).
 * @param o.dir the first joint set's direction in plan, radians (x towards z)
 * @param o.size the blocks, about: [across the first set, across the second, high]
 * @param o.tilt fall of the sheets per metre along each plan direction
 * @param o.step how far a block may stand behind or before the form, m
 * @param o.open depth of a weathered joint, m, and the share of joints open
 * @param o.arris width over which a step between two blocks is rounded, m
 */
export function jointed({ dir = 0, size = [2.4, 2, 1.5], tilt = [0.12, -0.08], step = 0.4, open = [0.22, 0.45], arris = 0.22, seed = 1 }) {
  const c = Math.cos(dir), s = Math.sin(dir);
  // Blocks of uneven width: the joints' places along a set moved by up to a third of a cell.
  const joint = (n, a, b, k) => n + 0.68 * (hash3(n, a, b, seed + k) - 0.5);
  const cellOf = (t, a, b, k) => { let n = Math.floor(t); if (t < joint(n, a, b, k)) n--; else if (t >= joint(n + 1, a, b, k)) n++; return n; };
  // Most blocks lie in the form, some have gone from it, a few stand proud.
  const own = (i, j, k) => { const h = hash3(i, j, k, seed + 5); return h < 0.3 ? (0.3 - h) / 0.3 : h > 0.8 ? (0.8 - h) * 2.2 : 0; };
  return (x, y, z) => {
    // The joints are not quite plane.
    const b = 1.1 * (noise3(x * 0.17, y * 0.17, z * 0.17, seed + 1) - 0.5), b2 = 1.1 * (noise3(x * 0.17, y * 0.17, z * 0.17, seed + 2) - 0.5);
    const p = x * c + z * s, q = -x * s + z * c;
    const h = (y - tilt[0] * p - tilt[1] * q + b) / size[2], k = cellOf(h, 0, 0, 7);
    // Each sheet has its own cross joints, slanting.
    const u = (p + 0.22 * y + b2) / size[0] + 7.3 * hash3(k, 3, 1, seed), i = cellOf(u, k, 0, 8);
    const v = (q - 0.15 * y + b) / size[1] + 5.1 * hash3(k, i, 2, seed), j = cellOf(v, k, i, 9);
    // The nearest joint, and the block beyond it.
    let e = Infinity, other = null;
    const side = (d, n) => { if (d < e) { e = d; other = n; } };
    side((u - joint(i, k, 0, 8)) * size[0], [i - 1, k, j]); side((joint(i + 1, k, 0, 8) - u) * size[0], [i + 1, k, j]);
    side((v - joint(j, k, i, 9)) * size[1], [i, k, j - 1]); side((joint(j + 1, k, i, 9) - v) * size[1], [i, k, j + 1]);
    side((h - joint(k, 0, 0, 7)) * size[2], [i, k - 1, j]); side((joint(k + 1, 0, 0, 7) - h) * size[2], [i, k + 1, j]);
    const mine = own(i, k, j), t = Math.min(1, e / arris);
    const at = t >= 1 ? mine : lerp((mine + own(...other)) / 2, mine, fade(t));
    // An open joint: known from both of its sides.
    const key = other[0] * 3 + i * 3 + (other[1] + k) * 71 + (other[2] + j) * 1009;
    const gap = hash3(key, 5, 1, seed + 6) < open[1] ? open[0] * Math.max(0, 1 - e / (arris * 1.1)) ** 1.5 : 0;
    return step * at + gap;
  };
}

/** The grain of a weathered face, metres to add to a field: hollows and bosses, then roughness. */
export const weathered = (amp = 0.16, seed = 11) => (x, y, z) => amp * 2 * (noise3(x * 0.9, y * 0.9, z * 0.9, seed) - 0.5) + amp * 0.7 * (noise3(x * 2.7, y * 2.7, z * 2.7, seed + 1) - 0.5);

/**
 * The surface of `field` in `box` ({ x0, x1, y0, y1, z0, z1 }), cells of
 * `cell` metres; faces whose three corners `keep(x, y, z)` refuses are left
 * out (what lies buried). Returns a BufferGeometry with smooth normals, or null.
 */
export function rockMesh({ box, cell = 0.25, field, keep = () => true }) {
  const nx = Math.ceil((box.x1 - box.x0) / cell) + 1, ny = Math.ceil((box.y1 - box.y0) / cell) + 1, nz = Math.ceil((box.z1 - box.z0) / cell) + 1;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = field(box.x0 + i * cell, box.y0 + j * cell, box.z0 + k * cell);
  const V = new Int32Array(nx * ny * nz).fill(-1), P = [];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const f = new Float64Array(8);
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { f[c] = F[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (f[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of EDGES) {
      if ((f[a] < 0) === (f[b] < 0)) continue;
      const t = f[a] / (f[a] - f[b]);
      x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp(a >> 2, b >> 2, t); n++;
    }
    V[id(i, j, k)] = P.length / 3;
    P.push(box.x0 + (i + x / n) * cell, box.y0 + (j + y / n) * cell, box.z0 + (k + z / n) * cell);
  }
  // A quad about each grid edge the surface crosses, turned to the outside.
  const idx = [], kept = new Int8Array(P.length / 3).fill(-1);
  const ok = (v) => { if (kept[v] < 0) kept[v] = keep(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]) ? 1 : 0; return kept[v]; };
  const tri = (a, b, c) => { if (ok(a) || ok(b) || ok(c)) idx.push(a, b, c); };
  const quad = (a, b, c, d, out) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // Split along the shorter diagonal.
    const l = (p, q) => (P[p * 3] - P[q * 3]) ** 2 + (P[p * 3 + 1] - P[q * 3 + 1]) ** 2 + (P[p * 3 + 2] - P[q * 3 + 2]) ** 2;
    if (!out) [b, d] = [d, b];
    if (l(a, c) <= l(b, d)) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); }
  };
  for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) {
    const a = F[id(i, j, k)] < 0;
    if (a !== F[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], a);
    if (a !== F[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], a);
    if (a !== F[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], a);
  }
  if (!idx.length) return null;
  // Only the vertices in use.
  const at = new Map(), pos = [];
  const index = idx.map((v) => { if (!at.has(v)) { at.set(v, pos.length / 3); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } return at.get(v); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
