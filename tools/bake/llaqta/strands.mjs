// Stalks, leaves and heaps: many small forms gathered into one geometry.
import * as THREE from 'three';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

export function strands() {
  const pos = [], nor = [], idx = [];
  const vert = (p, n) => { pos.push(...p); nor.push(...n); return pos.length / 3 - 1; };
  return {
    get count() { return idx.length / 3; },
    /** A stalk through the points, three-sided, `r` its radius at each. */
    stalk(pts, r) {
      let prev = null;
      pts.forEach((p, i) => {
        const d = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), u = unit(cross(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d)), w = cross(d, u);
        const ring = [0, 1, 2].map((k) => { const a = (k * 2 * Math.PI) / 3, n = [0, 1, 2].map((c) => u[c] * Math.cos(a) + w[c] * Math.sin(a)); return vert(p.map((v, c) => v + n[c] * r[i]), n); });
        if (prev) for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; idx.push(prev[k], prev[m], ring[m], prev[k], ring[m], ring[k]); }
        prev = ring;
      });
    },
    /** A leaf along the points, `half` its half width at each, `side` the direction across it; seen from both faces, lit as lying `up`. */
    leaf(pts, half, side, up = [0, 1, 0]) {
      for (const s of [1, -1]) {
        let prev = null;
        pts.forEach((p, i) => {
          const n = unit([up[0] * s, up[1], up[2] * s]), pair = [-1, 1].map((k) => vert(p.map((v, c) => v + side[c] * k * half[i]), n));
          if (prev) { const q = [prev[0], prev[1], pair[1], pair[0]]; if (s > 0) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
          prev = pair;
        });
      }
    },
    geometry() {
      if (!idx.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
      return g;
    },
  };
}

/**
 * Something heaped on the ground: the surface y = groundAt + h(u, v), with
 * u, v in metres along and across `dir` (radians, x towards z) about `at`,
 * over |u| ≤ a, |v| ≤ b. Where h ≤ 0 it dips under the ground, so its edge
 * is where it meets it.
 */
export function heap({ at: [x0, z0], a, b, dir = 0, step = 0.15, groundAt, h }) {
  const nu = Math.ceil((2 * a) / step), nv = Math.ceil((2 * b) / step), c = Math.cos(dir), s = Math.sin(dir), H = [], pos = [], idx = [], to = new Map();
  const P = (i, j) => { const u = -a + (2 * a * i) / nu, v = -b + (2 * b * j) / nv; return [x0 + u * c - v * s, z0 + u * s + v * c, u, v]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = P(i, j); H.push(h(q[2], q[3], q[0], q[1])); }
  const id = (i, j) => { const k = j * (nu + 1) + i; if (!to.has(k)) { const q = P(i, j); to.set(k, to.size); pos.push(q[0], groundAt(q[0], q[1]) + Math.max(-0.08, H[k]), q[1]); } return to.get(k); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * (nu + 1) + i;
    if (Math.max(H[k], H[k + 1], H[k + nu + 1], H[k + nu + 2]) <= 0) continue;
    const [p, q, r, t] = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
    idx.push(p, r, q, p, t, r);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
