// Small forms of the things that closed, tied and marked the llaqta: pierced
// slabs, logs, cords, stones as they lie. Triangles with their winding known
// (no normals: the collectors compute or take them as given by `flat`).

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (p) => (p.isVector3 ? p : new THREE.Vector3(...p));

/** Triangles, each with its own corners and the normal of its face; `smooth` joins equal corners first. */
export function solid(tris) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => t.forEach((q, k) => q.toArray(pos, i * 9 + k * 3)));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(Array.from({ length: tris.length * 3 }, (_, i) => i));
  g.computeVertexNormals();
  return g;
}

/**
 * A slab with an eye bored through it. `at(a, b, c)` gives the point a, b in
 * its plane and c across it (a, b, c right-handed), `outline` its edge [a, b]
 * counter-clockwise, `hole` { a, b, r }, `c` [back, front]; `back: false`
 * leaves out the face at the back, in the wall.
 */
export function piercedSlab({ at, outline, hole, c: [c0, c1], back = true }) {
  const N = 8, ring = Array.from({ length: N }, (_, i) => { const t = ((i + 0.5) / N) * 2 * Math.PI; return [hole.a + hole.r * Math.cos(t), hole.b + hole.r * Math.sin(t)]; });
  const pts = [...outline, ...[...ring].reverse()], two = (l) => l.map((p) => new THREE.Vector2(...p)), n = outline.length;
  const faces = THREE.ShapeUtils.triangulateShape(two(outline), [two([...ring].reverse())]), P = (p, c) => V(at(p[0], p[1], c)), out = [];
  for (const f of faces) {
    const [p, q, r] = f.map((i) => pts[i]), turn = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0, [a, b, c] = turn ? [p, q, r] : [p, r, q];
    out.push([P(a, c1), P(b, c1), P(c, c1)]);
    if (back) out.push([P(a, c0), P(c, c0), P(b, c0)]);
  }
  const band = (l, inward) => l.forEach((p, i) => {
    const q = l[(i + 1) % l.length], [a, b] = inward ? [q, p] : [p, q];
    out.push([P(a, c0), P(b, c0), P(b, c1)], [P(a, c0), P(b, c1), P(a, c1)]);
  });
  band(outline.slice(0, n)); band(ring, true);
  return solid(out);
}

/**
 * A pole with the bark off: from a to b, its radius at each end, a little
 * crooked (`bend` metres) and out of round. Smooth along its length, cut
 * square. Its two cuts come apart, as `ends`, for their paler colour.
 */
export function log(a, b, [r0, r1], { bend = 0.012, sides = 7, seed = 1, step = 0.6 } = {}) {
  a = V(a); b = V(b);
  const d = b.clone().sub(a), L = d.length(); d.divideScalar(L);
  const u = (Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).cross(d).normalize(), w = d.clone().cross(u);
  const n = Math.max(1, Math.round(L / step)), rnd = (i) => { const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return s - Math.floor(s); };
  const rings = Array.from({ length: n + 1 }, (_, j) => {
    const t = j / n, r = (r0 + (r1 - r0) * t) * (0.95 + 0.1 * rnd(j + 40)), s = Math.sin(Math.PI * t) * bend * 2, ang = 6.28 * rnd(1);
    const c = a.clone().addScaledVector(d, L * t).addScaledVector(u, s * Math.cos(ang) + (j && j < n ? bend * (rnd(j + 5) - 0.5) : 0)).addScaledVector(w, s * Math.sin(ang));
    return Array.from({ length: sides }, (_, i) => { const q = (i / sides) * 2 * Math.PI, k = r * (1 + 0.08 * (rnd(i + 90) - 0.5)); return c.clone().addScaledVector(u, Math.cos(q) * k).addScaledVector(w, Math.sin(q) * k); });
  });
  const g = new THREE.BufferGeometry(), pos = [], idx = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let j = 0; j < n; j++) for (let i = 0; i < sides; i++) { const p = j * sides + i, q = j * sides + ((i + 1) % sides); idx.push(p, q, q + sides, p, q + sides, p + sides); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const cut = (r, k) => Array.from({ length: sides - 2 }, (_, i) => (k ? [r[0], r[i + 1], r[i + 2]] : [r[0], r[i + 2], r[i + 1]]));
  return { bark: g, ends: solid([...cut(rings[0], 0), ...cut(rings[n], 1)]) };
}

/** A cord through the points, `r` its radius. */
export function cord(points, r, sides = 4) {
  const P = points.map(V), tris = [];
  let prev = null;
  P.forEach((p, i) => {
    const d = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize();
    const u = (Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).cross(d).normalize(), w = d.clone().cross(u);
    let ring = Array.from({ length: sides }, (_, k) => { const q = (k / sides) * 2 * Math.PI; return p.clone().addScaledVector(u, Math.cos(q) * r).addScaledVector(w, Math.sin(q) * r); });
    if (prev) { // (turned to the ring before, so that the cord does not twist where its frame changes)
      let best = 0, bd = Infinity;
      for (let k = 0; k < sides; k++) { const e = ring.reduce((s, _, j) => s + ring[(j + k) % sides].distanceToSquared(prev[j]), 0); if (e < bd) { bd = e; best = k; } }
      ring = ring.map((_, j) => ring[(j + best) % sides]);
      for (let k = 0; k < sides; k++) { const n = (k + 1) % sides; tris.push([prev[k], prev[n], ring[n]], [prev[k], ring[n], ring[k]]); }
    }
    prev = ring;
  });
  return solid(tris);
}

/** Turns of cord round a pole at p along d, its radius r there. */
export function turns(p, d, r, width, thick = 0.012, sides = 7) {
  const q = V(d).clone().normalize(), h = q.clone().multiplyScalar(width / 2), at = V(p);
  const u = (Math.abs(q.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).cross(q).normalize(), w = q.clone().cross(u);
  const ring = (s, k) => Array.from({ length: sides }, (_, i) => { const t = (i / sides) * 2 * Math.PI; return at.clone().addScaledVector(h, s).addScaledVector(u, Math.cos(t) * k).addScaledVector(w, Math.sin(t) * k); });
  const R = [ring(-1, r), ring(-0.7, r + thick), ring(0.7, r + thick), ring(1, r)], tris = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < sides; i++) { const n = (i + 1) % sides; tris.push([R[j][i], R[j][n], R[j + 1][n]], [R[j][i], R[j + 1][n], R[j + 1][i]]); }
  return solid(tris);
}

/** An upright stone cylinder, a little barrel-shaped. */
export function cylinder([x, y0, z], h, r, sides = 10) {
  const line = [[r * 0.92, 0], [r, h * 0.12], [r, h * 0.88], [r * 0.92, h]], tris = [];
  const R = line.map(([q, y]) => Array.from({ length: sides }, (_, i) => { const t = (-i / sides) * 2 * Math.PI; return new THREE.Vector3(x + q * Math.cos(t), y0 + y, z + q * Math.sin(t)); }));
  for (let j = 0; j < 3; j++) for (let i = 0; i < sides; i++) { const n = (i + 1) % sides; tris.push([R[j][i], R[j][n], R[j + 1][n]], [R[j][i], R[j + 1][n], R[j + 1][i]]); }
  for (let i = 1; i + 1 < sides; i++) tris.push([R[3][0], R[3][i], R[3][i + 1]]);
  return solid(tris);
}

/** A field stone, unworked: half sizes [along, up, across], its long side along `dir` (radians, x towards z), its middle at p; broken flat on a few sides, its edges worn; `square`, how near a block its form is. */
export function fieldstone(p, [a, b, c], dir, rand, detail = 3, square = 3.2) {
  const cos = Math.cos(dir), sin = Math.sin(dir), g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'), 1e-4), q = g.attributes.position;
  const unit = () => { const h = 2 * rand() - 1, t = 6.283 * rand(), s = Math.sqrt(1 - h * h); return [s * Math.cos(t), h, s * Math.sin(t)]; };
  const cuts = Array.from({ length: 11 }, () => [unit(), 0.7 + 0.24 * rand()]), waves = Array.from({ length: 3 }, () => [unit(), 2 + 2.5 * rand(), 6.283 * rand()]);
  for (let i = 0; i < q.count; i++) {
    const d = [q.getX(i), q.getY(i), q.getZ(i)], m = (Math.abs(d[0]) ** square + Math.abs(d[1]) ** square + Math.abs(d[2]) ** square) ** (-1 / square);
    let r = m;
    for (const [n, o] of cuts) { const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (k > 0.1) r = -Math.log(Math.exp(-34 * r) + Math.exp((-34 * o) / k)) / 34; }
    for (const [n, f, t] of waves) r *= 1 + 0.018 * Math.sin(f * (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) * 2 + t);
    const x = d[0] * r * a, y = d[1] * r * b, z = d[2] * r * c;
    q.setXYZ(i, p[0] + x * cos - z * sin, p[1] + y, p[2] + x * sin + z * cos);
  }
  g.computeVertexNormals();
  return g;
}
