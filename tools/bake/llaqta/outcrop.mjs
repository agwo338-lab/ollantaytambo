// Granite outcrops of the llaqta's hillside (./hillside.mjs, class ROCK):
// the rock's surface is the ground's (the scan's lowest surface, fitted);
// on it stand jointed blocks, so the outcrop has ledges and joints in its
// form, not only in its colour. Granite weathers in sheets roughly parallel
// to its surface, cut by steep cross joints (at Machu Picchu a north-west to
// south-east set; the soil pattern's rock, src/render/bakedMaterial.js):
// - on steep rock each block is a sheet along the contour, its top a ledge
//   tilted back from the face, its front a riser;
// - on gentler rock a slab along the joint set, a little proud of the
//   surface;
// - below the outcrops a few blocks fallen from them lie half buried.
// Blocks are set on a jittered grid in the joint set's frame, seeded per
// cell, so an edit elsewhere does not move them. Each is a slab rounded as
// weathered granite is (Twidale 1982, Granite Landforms: sheets and
// corestones rounded at their edges and corners, recollection): its corners
// cut in arcs, its top domed a little and rolling over a shoulder into its
// sides, which lean in; smooth-shaded, so the sun falls off over the
// shoulder instead of breaking at an arris.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash, smooth } from '../terraces.mjs';

const JOINT = Math.PI / 4; // the joint set: north-west to south-east (x east, z south)

/**
 * @param o.grid { nx, nz, S, x0, z0 }; o.H heights per node; o.rock (k) → bool; o.ground (k) → bool (the hillside)
 * @param o.clear (x, z) → whether a block may stand here (off masonry, stairs and faces)
 * @param o.P { cell: [along, across] m, keep (share of cells), riser (greatest protrusion, m), fallen [spacing m, share, reach m] }
 * @returns {{ geometry: BufferGeometry | null, blocks, fallen }}
 */
export function outcropBlocks({ grid, H, rock, ground, clear, P }) {
  const { nx, nz, S, x0, z0 } = grid;
  const at = (x, z) => {
    const fx = Math.min(nx - 1.001, Math.max(0, (x - x0) / S)), fz = Math.min(nz - 1.001, Math.max(0, (z - z0) / S));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + nx] * (1 - u) + H[k + nx + 1] * u) * v;
  };
  const node = (x, z) => Math.round((z - z0) / S) * nx + Math.round((x - x0) / S);
  const isRock = (x, z) => { const k = node(x, z); return k >= 0 && k < nx * nz && rock(k); };
  const grad = (x, z) => ({ x: (at(x + 0.75, z) - at(x - 0.75, z)) / 1.5, z: (at(x, z + 0.75) - at(x, z - 0.75)) / 1.5 });
  const ju = { x: Math.cos(JOINT), z: Math.sin(JOINT) }, jv = { x: -ju.z, z: ju.x };
  // The rock's extent in the joint frame.
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let k = 0; k < nx * nz; k++) {
    if (!rock(k)) continue;
    const i = k % nx, x = x0 + i * S, z = z0 + ((k - i) / nx) * S, u = x * ju.x + z * ju.z, v = x * jv.x + z * jv.z;
    if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
  }
  const parts = [];
  let blocks = 0, fallen = 0;
  if (u0 === Infinity) return { geometry: null, blocks, fallen };
  const [cu, cv] = P.cell;
  for (let a = Math.floor(u0 / cu); a <= Math.ceil(u1 / cu); a++) for (let b = Math.floor(v0 / cv); b <= Math.ceil(v1 / cv); b++) {
    const r = (n) => hash(`outcrop:${a}:${b}:${n}`);
    if (r(0) > P.keep) continue;
    const u = (a + 0.5 + 0.7 * (r(1) - 0.5)) * cu, v = (b + 0.5 + 0.7 * (r(2) - 0.5)) * cv;
    const cx = u * ju.x + v * jv.x, cz = u * ju.z + v * jv.z;
    if (!isRock(cx, cz)) continue;
    const g = grad(cx, cz), s = Math.hypot(g.x, g.z);
    // Along the contour on steep rock, along the joint set on gentle rock.
    const steep = smooth((s - 0.4) / 0.6);
    let dir;
    if (s > 0.4) { const c = { x: -g.z / s, z: g.x / s }; const t = Math.atan2(c.z, c.x) * steep + (JOINT + (r(3) - 0.5) * 0.5) * (1 - steep); dir = { x: Math.cos(t), z: Math.sin(t) }; }
    else { const t = JOINT + (r(3) - 0.5) * 0.5; dir = { x: Math.cos(t), z: Math.sin(t) }; }
    const nrm = { x: -dir.z, z: dir.x };
    const L = cu * (0.55 + 0.45 * r(4)), W = cv * (0.55 + 0.4 * r(5));
    // Footprint corners (jittered), all on the rock and clear.
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q], n) => {
      const f = 0.88 + 0.24 * r(6 + n), e = 0.88 + 0.24 * r(10 + n);
      return { x: cx + dir.x * p * (L / 2) * f + nrm.x * q * (W / 2) * e, z: cz + dir.z * p * (L / 2) * f + nrm.z * q * (W / 2) * e };
    });
    if (corners.filter((c) => isRock(c.x, c.z)).length < 3 || !corners.every((c) => clear(c.x, c.z)) || !clear(cx, cz)) continue;
    // The top: a plane through the uphill side at the surface, tilted back
    // from the face (a ledge, its riser at most P.riser), or proud of
    // gentle rock by a decimetre or three.
    const ys = corners.map((c) => at(c.x, c.z));
    const k = Math.max(1 - P.riser / Math.max(0.01, s * W), 0.3 + 0.4 * r(14)) * steep + (1 - steep);
    const lift = (1 - steep) * (0.1 + 0.25 * r(15)) + steep * 0.05 * (r(16) - 0.5);
    const hi = corners.reduce((m, c, n) => (ys[n] > ys[m] ? n : m), 0);
    const top = (x, z) => ys[hi] + lift + k * (g.x * (x - corners[hi].x) + g.z * (z - corners[hi].z));
    const tops = corners.map((c) => top(c.x, c.z));
    // Not where the top would stand below the rock at a corner (a hollow).
    if (corners.some((c, n) => tops[n] < ys[n] - 0.05 && s < 0.4)) continue;
    const foot = Math.min(...ys, ...tops) - 0.6;
    parts.push(slab(corners, top, foot, Math.min(0.35, 0.22 * Math.min(L, W)) * (0.6 + 0.4 * r(17)), r(18)));
    blocks++;
  }
  // Fallen blocks: below the outcrops, on the hillside within reach of the rock.
  const [sp, share, reach] = P.fallen;
  const nearRock = (x, z) => { for (let d = 1; d <= reach; d += 1) for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) if (isRock(x + p * d, z + q * d)) return { x: x + p * d, z: z + q * d }; return null; };
  for (let a = Math.floor(u0 / sp) - 1; a <= Math.ceil(u1 / sp) + 1; a++) for (let b = Math.floor(v0 / sp) - 1; b <= Math.ceil(v1 / sp) + 1; b++) {
    const r = (n) => hash(`fallen:${a}:${b}:${n}`);
    if (r(0) > share) continue;
    const u = (a + r(1)) * sp, v = (b + r(2)) * sp, cx = u * ju.x + v * jv.x, cz = u * ju.z + v * jv.z;
    const k = node(cx, cz);
    if (k < 0 || k >= nx * nz || !ground(k) || rock(k) || !clear(cx, cz)) continue;
    const src = nearRock(cx, cz);
    // Below the rock only: it falls, it does not climb.
    if (!src || at(src.x, src.z) < at(cx, cz) + 0.3) continue;
    const t = r(3) * Math.PI, dir = { x: Math.cos(t), z: Math.sin(t) }, nrm = { x: -dir.z, z: dir.x };
    const L = 0.5 + 0.9 * r(4), W = L * (0.55 + 0.35 * r(5)), Hb = W * (0.5 + 0.4 * r(6));
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q], n) => ({ x: cx + dir.x * p * (L / 2) * (0.85 + 0.3 * r(7 + n)) + nrm.x * q * (W / 2), z: cz + dir.z * p * (L / 2) * (0.85 + 0.3 * r(7 + n)) + nrm.z * q * (W / 2) }));
    if (!corners.every((c) => clear(c.x, c.z))) continue;
    const ys = corners.map((c) => at(c.x, c.z)), tilt = (r(11) - 0.5) * 0.3;
    const mid = ys.reduce((m, y) => m + y, 0) / 4 + Hb * 0.55;
    const top = (x, z) => mid + tilt * ((x - cx) * dir.x + (z - cz) * dir.z);
    // Fallen blocks are corestones: rounded all round.
    parts.push(slab(corners, top, Math.min(...ys) - 0.3, Math.min(0.4, Hb * 0.45), r(12)));
    fallen++;
  }
  return { geometry: parts.length ? mergeGeometries(parts) : null, blocks, fallen };
}

/**
 * A rounded slab over four footprint corners: the corners cut in arcs, the
 * sides leaning in from the foot to a shoulder `round` m below the top
 * plane `top(x, z)`, the top inset by the rounding and domed by a few
 * centimetres to its middle. Shared vertices, so it is smooth-shaded.
 */
function slab(c, top, foot, round, seed) {
  // Footprint ring: each corner replaced by an arc of three points.
  let area = 0;
  for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; area += p.x * q.z - q.x * p.z; }
  const C = area > 0 ? c : [c[0], c[3], c[2], c[1]];
  const cx = (C[0].x + C[1].x + C[2].x + C[3].x) / 4, cz = (C[0].z + C[1].z + C[2].z + C[3].z) / 4;
  const ring = [];
  for (let i = 0; i < 4; i++) {
    const p = C[i], a = C[(i + 3) % 4], b = C[(i + 1) % 4];
    const la = Math.hypot(a.x - p.x, a.z - p.z), lb = Math.hypot(b.x - p.x, b.z - p.z);
    const k = Math.min(0.35, (0.25 + 0.2 * seed) * Math.min(la, lb) / Math.max(la, lb, 1e-6) + 0.1);
    const A = { x: p.x + (a.x - p.x) * k, z: p.z + (a.z - p.z) * k }, Bq = { x: p.x + (b.x - p.x) * k, z: p.z + (b.z - p.z) * k };
    // A quadratic arc from A through the corner's pull to B.
    for (const t of [0, 0.5, 1]) {
      const u = 1 - t;
      ring.push({ x: u * u * A.x + 2 * u * t * p.x + t * t * Bq.x, z: u * u * A.z + 2 * u * t * p.z + t * t * Bq.z });
    }
  }
  const n = ring.length;
  const size = Math.max(0.3, Math.min(...C.map((p) => Math.hypot(p.x - cx, p.z - cz))));
  const inset = (p, d) => { const dx = p.x - cx, dz = p.z - cz, l = Math.hypot(dx, dz) || 1; const s = Math.max(0.2, 1 - d / l); return { x: cx + dx * s, z: cz + dz * s }; };
  const dome = round * 0.5 * (0.6 + 0.8 * seed);
  const pos = [];
  const put = (p, y) => { pos.push(p.x, y, p.z); };
  // Rings: foot (the footprint pushed out a little: the sides lean in), shoulder, top edge; then the middle.
  for (const p of ring) { const q = inset(p, -0.08 * round / 0.3); put(q, foot); }
  for (const p of ring) put(p, top(p.x, p.z) - round);
  for (const p of ring) { const q = inset(p, round * 0.9); put(q, top(q.x, q.z) + dome * 0.35); }
  for (const p of ring) { const q = inset(p, Math.min(size * 0.55, round * 0.9 + size * 0.35)); put(q, top(q.x, q.z) + dome * 0.8); }
  put({ x: cx, z: cz }, top(cx, cz) + dome);
  const idx = [];
  // Ring r to ring r+1 (outer to inner, upward); the winding gives outward normals for a counter-clockwise (x, z) ring.
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = r * n + i, b = r * n + j, d = (r + 1) * n + j, e = (r + 1) * n + i;
    idx.push(a, d, b, a, e, d);
  }
  const mid = 4 * n;
  for (let i = 0; i < n; i++) idx.push(3 * n + i, mid, 3 * n + (i + 1) % n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Faces outward: the middle's normal up; flip all if not.
  if (g.attributes.normal.array[mid * 3 + 1] < 0) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const s2 = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = s2; } g.computeVertexNormals(); }
  return g;
}
