// Shapes for dressed and rough stone (./parts/temple.mjs): blocks with
// rounded edges, deformed into their place, and straight runs of walling.
//
// A block starts as a box [0, W] × [0, H] × [0, D] (x along its face, y up,
// z back from the face) whose faces are tensor grids, dense in the margins
// where the edges round over and at most `step` apart between, so that the
// flat middle of each face stays one plane (it can take its sun from the
// part's atlas) and the rounding carries smooth normals. Edges round with
// radius r (the nearest point of the box shrunk by r, pushed out by r). A
// caller's map then takes box coordinates to the scene: leaning faces,
// uneven tops, batter.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Knots over [0, L]: three in each margin of width r, at most `step` apart between, and `extra` ones. */
export function knots(L, r, step, extra = []) {
  const out = [0, 0.4 * r, r];
  const n = Math.max(1, Math.ceil((L - 2 * r) / step - 1e-6));
  for (let i = 1; i < n; i++) out.push(r + ((L - 2 * r) * i) / n);
  out.push(L - r, L - 0.4 * r, L);
  for (const e of extra) if (e > r + 0.005 && e < L - r - 0.005) out.push(e);
  out.sort((a, b) => a - b);
  return out.filter((k, i) => i === 0 || k - out[i - 1] > 1e-4);
}

/**
 * A box with rounded edges, in box coordinates.
 * @param opts { step: knot spacing on the faces (m), xs, ys, zs: extra knots
 *   along each axis (where a relief or a step needs an edge) }
 * @returns indexed BufferGeometry (positions only), outward-facing
 */
export function roundedBox(W, H, D, r, { step = 0.25, xs = [], ys = [], zs = [] } = {}) {
  r = Math.max(0.002, Math.min(r, 0.45 * Math.min(W, H, D)));
  const kx = knots(W, r, step, xs), ky = knots(H, r, step, ys), kz = knots(D, r, Math.max(step, 0.4), zs);
  const pos = [], idx = [];
  const tri = (a, b, c, n) => {
    const P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const [A, B, C] = [P(a), P(b), P(c)];
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  const face = (A, B, make, n) => {
    const base = pos.length / 3;
    for (const b of B) for (const a of A) pos.push(...make(a, b));
    const m = A.length;
    for (let j = 0; j + 1 < B.length; j++) {
      for (let i = 0; i + 1 < m; i++) {
        const p = base + j * m + i;
        tri(p, p + 1, p + m + 1, n); tri(p, p + m + 1, p + m, n);
      }
    }
  };
  face(kx, ky, (x, y) => [x, y, 0], [0, 0, -1]);
  face(kx, ky, (x, y) => [x, y, D], [0, 0, 1]);
  face(kz, ky, (z, y) => [0, y, z], [-1, 0, 0]);
  face(kz, ky, (z, y) => [W, y, z], [1, 0, 0]);
  face(kx, kz, (x, z) => [x, 0, z], [0, -1, 0]);
  face(kx, kz, (x, z) => [x, H, z], [0, 1, 0]);
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g = mergeVertices(g, 1e-5);
  const p = g.attributes.position.array;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  for (let i = 0; i < p.length; i += 3) {
    const q = [clamp(p[i], r, W - r), clamp(p[i + 1], r, H - r), clamp(p[i + 2], r, D - r)];
    const d = [p[i] - q[0], p[i + 1] - q[1], p[i + 2] - q[2]];
    const l = Math.hypot(...d);
    if (l > 1e-9) for (let k = 0; k < 3; k++) p[i + k] = q[k] + (d[k] / l) * r;
  }
  return g;
}

/**
 * Applies map(x, y, z) => [X, Y, Z] to every vertex of a closed mesh, turns
 * it outward if the map mirrors it, and gives its flat faces their own
 * vertices (splitFlat).
 */
export function place(g, map) {
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) {
    const q = map(p[i], p[i + 1], p[i + 2]);
    p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2];
  }
  g.computeVertexNormals();
  return splitFlat(orientOutward(g));
}

/**
 * Gives every flat region of a smooth-shaded mesh (coplanar triangles
 * joined by edges) its own vertices with the plane's normal, so that it
 * shades flat up to its edges and the sun atlas (../atlas.mjs), which charts
 * only faces whose vertices are all flat, can take it. The vertices are
 * copied at the same positions, so no crack opens.
 * @param cos how close neighbouring triangles' normals must be
 */
export function splitFlat(g, cos = 0.99995, minTris = 4) {
  const pos = g.attributes.position.array, nor = g.attributes.normal.array, idx = g.index.array;
  const nt = idx.length / 3, nv = pos.length / 3;
  const fn = new Float64Array(nt * 3);
  for (let t = 0; t < nt; t++) {
    const [a, b, c] = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
    const u = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]), v = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    fn.set(n.map((x) => x / l), t * 3);
  }
  const edges = new Map();
  for (let t = 0; t < nt; t++) {
    for (let j = 0; j < 3; j++) {
      const a = idx[t * 3 + j], b = idx[t * 3 + (j + 1) % 3];
      const k = a < b ? a * nv + b : b * nv + a;
      if (!edges.has(k)) edges.set(k, []);
      edges.get(k).push(t);
    }
  }
  const region = new Int32Array(nt).fill(-1);
  const regions = [];
  for (let t0 = 0; t0 < nt; t0++) {
    if (region[t0] >= 0) continue;
    const r = regions.length, tris = [t0];
    region[t0] = r;
    const n0 = [fn[t0 * 3], fn[t0 * 3 + 1], fn[t0 * 3 + 2]];
    for (let q = 0; q < tris.length; q++) {
      const t = tris[q];
      for (let j = 0; j < 3; j++) {
        const a = idx[t * 3 + j], b = idx[t * 3 + (j + 1) % 3];
        for (const o of edges.get(a < b ? a * nv + b : b * nv + a)) {
          if (region[o] >= 0) continue;
          if (fn[o * 3] * n0[0] + fn[o * 3 + 1] * n0[1] + fn[o * 3 + 2] * n0[2] < cos) continue;
          region[o] = r; tris.push(o);
        }
      }
    }
    regions.push({ tris, n: n0 });
  }
  const P = Array.from(pos), N = Array.from(nor), I = Array.from(idx);
  for (const { tris, n } of regions) {
    if (tris.length < minTris) continue;
    const copy = new Map();
    for (const t of tris) {
      for (let j = 0; j < 3; j++) {
        const v = I[t * 3 + j];
        if (!copy.has(v)) { copy.set(v, P.length / 3); P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); N.push(...n); }
        I[t * 3 + j] = copy.get(v);
      }
    }
  }
  // Vertices left unused once their flat faces moved to copies are dropped.
  const used = new Int32Array(P.length / 3).fill(-1);
  const P2 = [], N2 = [];
  for (let k = 0; k < I.length; k++) {
    const v = I[k];
    if (used[v] < 0) { used[v] = P2.length / 3; P2.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); N2.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); }
    I[k] = used[v];
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P2), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N2), 3));
  out.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
  return out;
}

/**
 * A straight run of walling between s0 and s1 along a line, as a closed
 * prism: `frame(s, o, y)` maps along-run s, offset o (positive outwards) and
 * height y to the scene; foot(s) and top(s) bound it; the outer face lies
 * at `outer(s, y)`, the inner at `inner(s, y)` (offsets). Faces are grids
 * at most `step` along and `rise` up.
 * @returns indexed BufferGeometry with flat normals per face
 */
export function prism(s0, s1, { frame, foot, top, outer, inner, step = 0.4, rise = 0.5, breaks = [] }) {
  // `breaks`: values of s where the frame bends (a polyline's corners). The
  // long faces are split there, each span keeping its own vertices, so every
  // span stays flat and the sun atlas can chart it (bake/atlas.mjs).
  const cuts = [s0, ...breaks.filter((b) => b > s0 + 0.05 && b < s1 - 0.05).sort((a, b) => a - b), s1];
  if (cuts.length > 2) {
    const parts = [];
    for (let i = 0; i + 1 < cuts.length; i++) parts.push(prism(cuts[i], cuts[i + 1], { frame, foot, top, outer, inner, step, rise }));
    return mergeGeometries(parts);
  }
  const ns = Math.max(1, Math.ceil((s1 - s0) / step));
  const S = Array.from({ length: ns + 1 }, (_, i) => s0 + ((s1 - s0) * i) / ns);
  const pos = [], idx = [];
  const grid = (rows, cols, at) => {
    const base = pos.length / 3;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) pos.push(...at(i, j));
    for (let j = 0; j + 1 < rows; j++) for (let i = 0; i + 1 < cols; i++) {
      const p = base + j * cols + i;
      idx.push(p, p + 1, p + cols + 1, p, p + cols + 1, p + cols);
    }
  };
  const nyAt = (s) => Math.max(1, Math.ceil((top(s) - foot(s)) / rise));
  const ny = Math.max(...S.map(nyAt));
  const Y = (s, j) => foot(s) + ((top(s) - foot(s)) * j) / ny;
  // Outer face: s along, y up; inner face reversed so both face outwards.
  grid(ny + 1, S.length, (i, j) => frame(S[i], outer(S[i], Y(S[i], j)), Y(S[i], j)));
  grid(ny + 1, S.length, (i, j) => { const s = S[S.length - 1 - i]; return frame(s, inner(s, Y(s, j)), Y(s, j)); });
  // Top and bottom: outer to inner across, three columns.
  const across = (s, y, k) => { const o = outer(s, y), n = inner(s, y); return o + ((n - o) * k) / 2; };
  grid(3, S.length, (i, k) => frame(S[i], across(S[i], top(S[i]), k), top(S[i])));
  grid(3, S.length, (i, k) => { const s = S[S.length - 1 - i]; return frame(s, across(s, foot(s), k), foot(s)); });
  // Ends.
  for (const [s, flipEnd] of [[s0, true], [s1, false]]) {
    grid(ny + 1, 3, (k, j) => {
      const y = Y(s, j), kk = flipEnd ? 2 - k : k;
      return frame(s, across(s, y, kk), y);
    });
  }
  // Faces keep their own vertices (flat normals); they meet at identical
  // positions, so export snaps them together.
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return orientOutward(g);
}

/** Flips the winding of a closed mesh whose signed volume is negative. */
export function orientOutward(g) {
  const p = g.attributes.position.array, ix = g.index.array;
  let vol = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
    vol += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  if (vol < 0) {
    for (let t = 0; t < ix.length; t += 3) { const s = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = s; }
    g.computeVertexNormals();
  }
  return g;
}

/**
 * A plate: polygon pts [[s, t], ...] raised by `depth` along the face's
 * normal, open underneath; map(s, t, n) => [X, Y, Z] places it (n out of the
 * face). Its top and sides keep flat normals.
 */
export function plate(pts, depth, map) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length]; area += a * d - b * c; }
  if (area < 0) pts = [...pts].reverse(); // counter-clockwise in (s, t)
  const faces = THREE.ShapeUtils.triangulateShape(pts.map(([s, t]) => new THREE.Vector2(s, t)), []);
  const pos = [], idx = [];
  const n = pts.length;
  for (const [s, t] of pts) pos.push(...map(s, t, depth));
  for (const [a, b, c] of faces) {
    const cr = (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]);
    if (cr >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  }
  for (let i = 0; i < n; i++) {
    const [s0, t0] = pts[i], [s1, t1] = pts[(i + 1) % n];
    const base = pos.length / 3;
    pos.push(...map(s0, t0, depth), ...map(s1, t1, depth), ...map(s1, t1, 0), ...map(s0, t0, 0));
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  // A mirroring map turns everything inside out: flip if the top faces in.
  const P = (k) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  const [a, b, c] = idx.slice(0, 3).map(P);
  const nrm = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
  const out = new THREE.Vector3(...map(pts[0][0], pts[0][1], 1)).sub(new THREE.Vector3(...map(pts[0][0], pts[0][1], 0)));
  if (nrm.dot(out) < 0) for (let t = 0; t < idx.length; t += 3) { const k = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = k; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
