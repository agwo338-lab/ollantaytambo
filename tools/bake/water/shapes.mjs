// Shapes for the water works (../parts/water.mjs): a local frame for each
// complex, boxes and relief plates of dressed stone in it, walls with
// recessed openings, open and covered channels, and water: falling sheets,
// standing water and splashes.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { place, plate, roundedBox } from '../temple/stone.mjs';
import { sliceY, subdivide } from '../town/shapes.mjs';

const RAD = Math.PI / 180;

/**
 * A complex's frame: u metres along `bearing` (clockwise from north), v
 * metres out to its right (bearing + 90°), heights y in metres above sea
 * level. S(u, y, v) gives a scene point, uv(x, z) the reverse.
 */
export function localFrame(origin, bearing) {
  const a = { x: Math.sin(bearing * RAD), z: -Math.cos(bearing * RAD) };
  const f = { x: -a.z, z: a.x };
  const xz = (u, v) => ({ x: origin.x + a.x * u + f.x * v, z: origin.z + a.z * u + f.z * v });
  return {
    a, f, xz,
    S: (u, y, v) => { const q = xz(u, v); return [q.x, y, q.z]; },
    uv: (x, z) => ({ u: (x - origin.x) * a.x + (z - origin.z) * a.z, v: (x - origin.x) * f.x + (z - origin.z) * f.z }),
  };
}

/**
 * A box [u0, u1] × [y0, y1] × [v0, v1] in a frame, edges rounded by r; its
 * +v face is the box's front (z = 0). `warp(x, y, z)` may move box
 * coordinates first (rough stone).
 */
export function boxIn(F, [u0, u1], [y0, y1], [v0, v1], r = 0.01, { step = 0.25, xs = [], ys = [], warp = null } = {}) {
  const g = roundedBox(u1 - u0, y1 - y0, v1 - v0, r, { step, xs, ys });
  return place(g, (x, y, z) => {
    const [X, Y, Z] = warp ? warp(x, y, z) : [x, y, z];
    return F.S(u0 + X, y0 + Y, v1 - Z);
  });
}

/** A relief plate on a frame's face v = n0: polygon [[u, y], ...] raised by `depth` towards +v. */
export function plateIn(F, pts, n0, depth) {
  return plate(pts, depth, (s, t, n) => F.S(s, t, n0 + n));
}

/** Indexed geometry with flat normals per triangle (shared where position and normal agree). */
export function flatIndexed(g) {
  const ng = g.index ? g.toNonIndexed() : g;
  ng.deleteAttribute('normal');
  ng.computeVertexNormals();
  const out = mergeVertices(ng, 1e-4);
  return out;
}

/**
 * A slab of wall in a frame: the polygon `outline` [[u, y], ...] with
 * polygonal `holes` cut through it, between v0 (back) and v1 (front).
 * Faces are subdivided to `maxEdge` for the vertex bake.
 */
export function slab(F, outline, holes, [v0, v1], maxEdge = 0.6) {
  const V = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(V(outline));
  for (const h of holes) shape.holes.push(new THREE.Path(V(h)));
  let g = new THREE.ExtrudeGeometry(shape, { depth: v1 - v0, bevelEnabled: false, curveSegments: 1 });
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = subdivide(g.index ? g.toNonIndexed() : g, maxEdge);
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) {
    const [X, Y, Z] = F.S(p[i], p[i + 1], v0 + p[i + 2]);
    p[i] = X; p[i + 1] = Y; p[i + 2] = Z;
  }
  return orient(flatIndexed(g));
}

/** A trapezoid [[u, y], ...] centred on u = at: bottom width, top width, from y0 to y1. */
export const trapezoid = (at, w0, w1, y0, y1) => [[at - w0 / 2, y0], [at + w0 / 2, y0], [at + w1 / 2, y1], [at - w1 / 2, y1]];

/** Splits a geometry at height y into the parts below and above (by triangle centroid). */
export function splitAt(g, y) {
  const s = sliceY(g.index ? g.toNonIndexed() : g, [y]);
  const p = s.attributes.position.array;
  const lo = [], hi = [];
  for (let i = 0; i < p.length; i += 9) ((p[i + 1] + p[i + 4] + p[i + 7]) / 3 < y ? lo : hi).push(...p.slice(i, i + 9));
  const mk = (arr) => {
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3));
    return flatIndexed(gg);
  };
  return [lo.length ? mk(lo) : null, hi.length ? mk(hi) : null];
}

/**
 * A falling sheet of water from a spout lip: `lip` [x, y, z] at the middle
 * of the sheet's top on the lip, `out` the horizontal unit vector it leaves
 * along, width and thickness at the lip, speed v0 (m/s), until it has
 * fallen `drop` metres. The sheet thins as it speeds up and narrows a
 * little; its cross-section turns with the flow. Closed, outward-facing.
 */
export function sheet({ lip, out, width, thick, v0, drop, rows = 10, narrow = 0.25 }) {
  const g = 9.81, T = Math.sqrt((2 * drop) / g);
  const across = { x: -out.z, z: out.x };
  const pos = [], idx = [];
  const ring = 6;
  for (let r = 0; r <= rows; r++) {
    // Rows closer together near the lip, where the sheet bends most.
    const tau = T * (r / rows) ** 1.4;
    const V = Math.hypot(v0, g * tau);
    const h = Math.max(0.004, (thick * v0) / V), w = width * (1 - narrow * (tau / T));
    const c = [lip[0] + out.x * v0 * tau, lip[1] - 0.5 * g * tau * tau, lip[2] + out.z * v0 * tau];
    // Thickness direction: perpendicular to the velocity in the vertical plane of the flow.
    const n = [out.x * g * tau, v0, out.z * g * tau];
    const nl = Math.hypot(...n);
    const N = n.map((k) => k / nl);
    // A flattened hexagon: rounded edges of the sheet.
    const profile = [[-0.5, 0], [-0.4, 0.5], [0.4, 0.5], [0.5, 0], [0.4, -0.5], [-0.4, -0.5]];
    for (const [sa, sn] of profile) pos.push(c[0] + across.x * w * sa + N[0] * h * sn, c[1] + N[1] * h * sn, c[2] + across.z * w * sa + N[2] * h * sn);
  }
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < ring; k++) {
      const a = r * ring + k, b = r * ring + ((k + 1) % ring), c = a + ring, d = b + ring;
      idx.push(a, c, b, b, c, d);
    }
  }
  // End caps (fans).
  const cap = (r, flip) => {
    const base = r * ring;
    for (let k = 1; k < ring - 1; k++) idx.push(...(flip ? [base, base + k + 1, base + k] : [base, base + k, base + k + 1]));
  };
  cap(0, false); cap(rows, true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return orient(geo);
}

/** Where a sheet from `lip` lands after falling `drop`: [x, y, z]. */
export function landing(lip, out, v0, drop) {
  const T = Math.sqrt((2 * drop) / 9.81);
  return [lip[0] + out.x * v0 * T, lip[1] - drop, lip[2] + out.z * v0 * T];
}

/** A low dome of white water where a jet lands: radius r, height h, at p [x, y, z]. */
export function splash(p, r, h, seed = 1) {
  const g = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  g.deleteAttribute('uv');
  const q = g.attributes.position.array;
  for (let i = 0; i < q.length; i += 3) {
    const ang = Math.atan2(q[i + 2], q[i]);
    const k = 1 + 0.25 * Math.sin(ang * 3 + seed) + 0.12 * Math.sin(ang * 5 + seed * 2);
    q[i] = p[0] + q[i] * r * k; q[i + 2] = p[2] + q[i + 2] * r * k; q[i + 1] = p[1] - 0.01 + q[i + 1] * h;
  }
  const m = mergeVertices(g, 1e-6);
  m.computeVertexNormals();
  return m;
}

/** Flips a geometry whose signed volume is negative (closed meshes). */
export function orient(g) {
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
 * A polyline [{ x, z }] with mitred offsets: at(i, s, o) is the point s
 * metres along segment i (from vertex i) and o metres to its right (seen
 * from above, x east, z south: right of the direction of flow).
 */
export function polyline(pts) {
  const seg = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const dx = pts[i + 1].x - pts[i].x, dz = pts[i + 1].z - pts[i].z, l = Math.hypot(dx, dz);
    seg.push({ l, d: { x: dx / l, z: dz / l }, n: { x: -dz / l, z: dx / l } });
  }
  const miter = pts.map((_, i) => {
    const a = seg[Math.max(0, i - 1)].n, b = seg[Math.min(seg.length - 1, i)].n;
    const m = { x: a.x + b.x, z: a.z + b.z }, l = Math.hypot(m.x, m.z);
    const u = { x: m.x / l, z: m.z / l }, c = u.x * b.x + u.z * b.z;
    return { x: u.x / Math.max(0.5, c), z: u.z / Math.max(0.5, c) };
  });
  const cum = [0];
  for (const s of seg) cum.push(cum.at(-1) + s.l);
  return {
    pts, seg, cum, length: cum.at(-1),
    at(i, s, o) {
      const t = s / seg[i].l;
      const A = { x: pts[i].x + miter[i].x * o, z: pts[i].z + miter[i].z * o };
      const B = { x: pts[i + 1].x + miter[i + 1].x * o, z: pts[i + 1].z + miter[i + 1].z * o };
      return { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t };
    },
    /** Distance from (x, z) to the line, its signed offset and the distance along it. */
    nearest(x, z) {
      let best = { d: Infinity };
      seg.forEach((sg, i) => {
        const px = x - pts[i].x, pz = z - pts[i].z;
        const s = Math.min(sg.l, Math.max(0, px * sg.d.x + pz * sg.d.z));
        const o = px * sg.n.x + pz * sg.n.z;
        const d = Math.hypot(px - sg.d.x * s, pz - sg.d.z * s);
        if (d < best.d) best = { d, o, along: cum[i] + s, i, s };
      });
      return best;
    },
  };
}
