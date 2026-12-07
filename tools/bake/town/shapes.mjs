// Geometry builders for Inca buildings. Every builder returns a non-indexed
// BufferGeometry with positions only, in a right-handed frame with y up
// (absolute metres). Builders work in a building's own frame; callers place
// the result with place().

import * as THREE from 'three';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Rotates about y by theta, then translates by (x, z). */
export function place(geometry, { x = 0, z = 0, theta = 0 }) {
  geometry.rotateY(theta);
  geometry.translate(x, 0, z);
  return geometry;
}

/**
 * Extrudes a 2D shape (x along `s`, y up) by `depth` along `n`, starting at
 * `origin`. Fixes triangle winding if (s, up, n) is left-handed.
 */
function extrude(shape, depth, origin, s, n) {
  let g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1, steps: 1 });
  if (g.index) g = g.toNonIndexed();
  const src = g.attributes.position.array;
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    const a = src[i], b = src[i + 1], c = src[i + 2];
    out[i] = origin.x + s.x * a + n.x * c;
    out[i + 1] = origin.y + b;
    out[i + 2] = origin.z + s.z * a + n.z * c;
  }
  // det[s, up, n] = s × up · n; up = (0,1,0) so s × up = (-s.z, 0, s.x).
  if (-s.z * n.x + s.x * n.z < 0) {
    for (let i = 0; i < out.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        const t = out[i + 3 + k]; out[i + 3 + k] = out[i + 6 + k]; out[i + 6 + k] = t;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
  return geo;
}

function outline(length, height, gable, foundation, doors) {
  // Counter-clockwise outline in (s, h); doors cut notches up from the base.
  const pts = [[0, -foundation]];
  for (const d of [...doors].sort((p, q) => p.at - q.at)) {
    const top = d.topWidth ?? d.width * 0.85;
    pts.push([d.at - d.width / 2, -foundation], [d.at - d.width / 2, 0],
      [d.at - top / 2, d.height], [d.at + top / 2, d.height],
      [d.at + d.width / 2, 0], [d.at + d.width / 2, -foundation]);
  }
  pts.push([length, -foundation], [length, height]);
  if (gable > 0) pts.push([length / 2, height + gable]);
  pts.push([0, height]);
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
}

/**
 * A straight wall. `a`→`b` is its outer face at floor level; the body extends
 * `thickness` along the unit vector `inward`. Heights are relative to `floor`.
 *
 * doors: [{ at (m from a), width, topWidth?, height, doubleJamb? }]
 *   Doorways are trapezoidal. A double-jambed doorway gets a wider, taller
 *   recess in the outer 0.3 m of the wall.
 */
export function wall({ a, b, inward, thickness, floor, height, gable = 0, foundation = 1.5, doors = [] }) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  const s = { x: dx / length, z: dz / length };
  const origin = V3(a.x, floor, a.z);
  const recess = doors.some((d) => d.doubleJamb) ? Math.min(0.3, thickness / 3) : 0;
  const parts = [];
  if (recess > 0) {
    const outer = doors.map((d) => (d.doubleJamb
      ? { ...d, width: d.width + 0.5, topWidth: (d.topWidth ?? d.width * 0.85) + 0.5, height: d.height + 0.3 }
      : d));
    parts.push(extrude(outline(length, height, gable, foundation, outer), recess, origin, s, inward));
  }
  const inner = V3(a.x + inward.x * recess, floor, a.z + inward.z * recess);
  parts.push(extrude(outline(length, height, gable, foundation, doors), thickness - recess, inner, s, inward));
  return parts;
}

/**
 * A thatched gable roof as one solid slab. Frame: ridge along +x from x=0 to
 * x=length at z=span/2; the building's outer wall faces are at z=0 and z=span.
 */
export function gableRoof({ length, span, eave, pitch, overhang = 0.5, gableOverhang = 0.3, thickness = 0.35 }) {
  const tan = Math.tan(pitch), dy = thickness / Math.cos(pitch);
  const half = span / 2 + overhang;
  const tip = -overhang * tan;
  const ridge = (span / 2) * tan;
  const shape = new THREE.Shape([
    [-half, tip], [-half, tip + dy], [0, ridge + dy], [half, tip + dy], [half, tip], [0, ridge],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  // Shape x runs across the span (+z); extrude along +x (the ridge).
  return extrude(shape, length + 2 * gableOverhang, V3(-gableOverhang, eave, span / 2), { x: 0, z: 1 }, { x: 1, z: 0 });
}

/**
 * A thatched hipped roof. Frame: building outer walls span x 0..length and
 * z 0..span; all four slopes share one pitch.
 */
export function hipRoof({ length, span, eave, pitch, overhang = 0.5, thickness = 0.35 }) {
  const tan = Math.tan(pitch), dy = thickness / Math.cos(pitch);
  const cx = length / 2, cz = span / 2;
  const a = length / 2 + overhang, b = span / 2 + overhang;
  const ye = eave - overhang * tan;
  const yr = eave + (span / 2) * tan;
  const r = Math.max(0, a - b);
  const E = [V3(cx - a, ye, cz - b), V3(cx + a, ye, cz - b), V3(cx + a, ye, cz + b), V3(cx - a, ye, cz + b)];
  const R = [V3(cx - r, yr, cz), V3(cx + r, yr, cz)];
  const up = (p) => p.clone().setY(p.y + dy);
  const tris = [];
  const face = (pts, expect) => {
    // Fan-triangulate, oriented so the normal points along `expect`.
    const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0]));
    const ordered = n.dot(expect) >= 0 ? pts : [...pts].reverse();
    for (let i = 1; i < ordered.length - 1; i++) tris.push(ordered[0], ordered[i], ordered[i + 1]);
  };
  const slopes = [
    [[E[0], E[1], R[1], R[0]], V3(0, 1, -1)],
    [[E[2], E[3], R[0], R[1]], V3(0, 1, 1)],
    [[E[1], E[2], R[1]], V3(1, 1, 0)],
    [[E[3], E[0], R[0]], V3(-1, 1, 0)],
  ];
  for (const [pts, n] of slopes) {
    const top = pts.filter((p, i, arr) => arr.findIndex((q) => q.equals(p)) === i); // drop duplicate ridge points
    face(top.map(up), n);
    face(top, n.clone().negate());
  }
  for (let i = 0; i < 4; i++) {
    const p = E[i], q = E[(i + 1) % 4];
    const out = V3((p.x + q.x) / 2 - cx, 0, (p.z + q.z) / 2 - cz);
    face([p, q, up(q), up(p)], out);
  }
  const arr = new Float32Array(tris.length * 3);
  tris.forEach((p, i) => p.toArray(arr, i * 3));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/**
 * Splits triangles at their longest edge until no edge exceeds maxEdge, so
 * that per-vertex baked lighting has enough samples. Non-indexed in and out.
 */
export function subdivide(geometry, maxEdge) {
  const src = geometry.attributes.position.array;
  const out = [];
  const max2 = maxEdge * maxEdge;
  const stack = [];
  for (let i = 0; i < src.length; i += 9) stack.push(Array.from(src.slice(i, i + 9)));
  while (stack.length) {
    const t = stack.pop();
    const d = (i, j) => (t[i] - t[j]) ** 2 + (t[i + 1] - t[j + 1]) ** 2 + (t[i + 2] - t[j + 2]) ** 2;
    const e = [d(0, 3), d(3, 6), d(6, 0)];
    const k = e.indexOf(Math.max(...e));
    if (e[k] <= max2) { out.push(...t); continue; }
    const i0 = [0, 3, 6][k], i1 = [3, 6, 0][k], i2 = [6, 0, 3][k];
    const m = [0, 1, 2].map((c) => (t[i0 + c] + t[i1 + c]) / 2);
    const P = (i) => t.slice(i, i + 3);
    stack.push([...P(i0), ...m, ...P(i2)], [...m, ...P(i1), ...P(i2)]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
  return geo;
}
