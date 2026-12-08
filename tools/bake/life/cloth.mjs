// Surfaces for the people of the life layer (./figures.mjs): lofted garments
// that hang round what they cover, bands kept crisp under per-vertex colour,
// and the head. Lighting and colour are per vertex, so a pattern lives in the
// rows and columns of the surface that carries it: a colour edge is two rows
// a few millimetres apart, and garments woven in squares (checkerboard,
// tocapu) give each quad its own vertices.

import * as THREE from 'three';
import { paint } from './objects.mjs';

const TAU = Math.PI * 2;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const gauss = (x, w) => Math.exp(-(x * x) / (w * w));

/** Quads of a smooth surface `g` (rows × cols, as surface() builds it), each with its own vertices coloured `colour(i, j)`. */
function facet(g, R, C, J, colour, flip) {
  const P = g.attributes.position.array, N = g.attributes.normal.array;
  const fp = [], fn = [], fc = [], fi = [];
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < J; j++) {
    const a = i * C + j, b = i * C + ((j + 1) % C);
    const o = fp.length / 3, c = colour(i, j);
    for (const v of [a, b, a + C, b + C]) { fp.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); fn.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); fc.push(...c); }
    if (flip) fi.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); else fi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  f.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3));
  f.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
  f.setIndex(fi);
  return f;
}

/**
 * A surface through a grid of points, rows bottom to top, columns in the
 * direction that makes the face point outwards (for a ring: from +z towards
 * +x). `colour(i, j)` per vertex; with `faceted`, per quad, and each quad gets
 * its own vertices (normals stay smooth). `closed` joins the last column to
 * the first; `cap` and `capBottom` close the top and bottom rows with a fan.
 */
export function surface(rows, colour, opts = {}) {
  const R = rows.length, C = rows[0].length;
  const pos = [];
  for (const row of rows) for (const p of row) pos.push(p.x, p.y, p.z);
  const index = [];
  const J = opts.closed ? C : C - 1;
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < J; j++) {
    const a = i * C + j, b = i * C + ((j + 1) % C), c = a + C, d = b + C;
    if (opts.flip) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c);
  }
  const col = [];
  if (!opts.faceted) for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) col.push(...colour(i, j));
  if (opts.cap) {
    const top = rows.at(-1), ci = pos.length / 3, base = (R - 1) * C;
    const m = top.reduce((s, p) => s.add(p), v3(0, 0, 0)).multiplyScalar(1 / C);
    pos.push(m.x, m.y + 0.002, m.z);
    if (!opts.faceted) col.push(...colour(R - 1, 0));
    for (let j = 0; j < J; j++) opts.flip ? index.push(base + j, ci, base + ((j + 1) % C)) : index.push(base + j, base + ((j + 1) % C), ci);
  }
  if (opts.capBottom) {
    const bot = rows[0], ci = pos.length / 3;
    const m = bot.reduce((s, p) => s.add(p), v3(0, 0, 0)).multiplyScalar(1 / C);
    pos.push(m.x, m.y - 0.002, m.z);
    if (!opts.faceted) col.push(...colour(0, 0));
    for (let j = 0; j < J; j++) opts.flip ? index.push(j, (j + 1) % C, ci) : index.push(j, ci, (j + 1) % C);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (opts.faceted) return facet(g, R, C, J, colour, opts.flip);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** The two faces of a cloth sheet: the outer as given, the inner pulled in along its normals and wound the other way. */
export function cloth(rows, colour, inner = colour, { offset = 0.005, closed = false } = {}) {
  const out = surface(rows, colour, { closed });
  const n = out.attributes.normal.array;
  const p = Float32Array.from(out.attributes.position.array, (v, i) => v - n[i] * offset);
  const back = surface(rows, inner, { closed, flip: true });
  back.attributes.position.array.set(p);
  back.computeVertexNormals();
  return [out, back];
}

/**
 * Row parameters in [0, 1]: the `base` rows plus, for each colour edge, two
 * rows `eps` apart round it, so that a band stays crisp under per-vertex colour.
 */
export function rowsWith(base, edges, eps = 0.004) {
  const vs = [...base];
  for (const e of edges) vs.push(e - eps / 2, e + eps / 2);
  vs.sort((a, b) => a - b);
  return vs.filter((v, i) => i === 0 || v - vs[i - 1] > eps / 4);
}

/** Convex hull of 2D points [[u, w]] (monotone chain), counter-clockwise. */
export function hull2(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (hi.length >= 2 && cross(hi.at(-2), hi.at(-1), q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}

/** Distance from (ou, ow), inside convex polygon H, along (du, dw) to its boundary. */
export function rayHull(H, ou, ow, du, dw) {
  let best = Infinity;
  for (let i = 0; i < H.length; i++) {
    const [au, aw] = H[i], [bu, bw] = H[(i + 1) % H.length];
    const eu = bu - au, ew = bw - aw;
    const den = du * ew - dw * eu;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((au - ou) * ew - (aw - ow) * eu) / den;
    const s = ((au - ou) * dw - (aw - ow) * du) / den;
    if (t > 0 && s >= -1e-9 && s <= 1 + 1e-9) best = Math.min(best, t);
  }
  return Number.isFinite(best) ? best : 0;
}

/** A sum of a few sines round the ring: folds of cloth, mean 0, peak about 1. */
export function folds(rng, n0, n1) {
  const terms = [[n0 + Math.floor(rng() * (n1 - n0 + 1)), 1], [n0 * 2 + 1, 0.35], [3, 0.4]].map(([k, a]) => [k, a, rng() * TAU]);
  return (phi) => terms.reduce((s, [k, a, ph]) => s + a * Math.sin(k * phi + ph), 0) / 1.4;
}

/** Spherical-ish direction helpers for rings: point at angle phi (0 = F, towards X) and radius r. */
export const ringPoint = (c, X, F, phi, r) => c.clone().addScaledVector(X, Math.sin(phi) * r).addScaledVector(F, Math.cos(phi) * r);
