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
// cell, so an edit elsewhere does not move them.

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
    parts.push(prismBlock(corners, tops, foot));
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
    const tops = corners.map((c, n) => ys.reduce((m, y) => m + y, 0) / 4 + Hb * 0.55 + tilt * ((c.x - cx) * dir.x + (c.z - cz) * dir.z));
    parts.push(prismBlock(corners, tops, Math.min(...ys) - 0.3));
    fallen++;
  }
  return { geometry: parts.length ? mergeGeometries(parts) : null, blocks, fallen };
}

/** A block: a planar top over four corners, vertical sides down to `foot`; flat-shaded (each face its own vertices). */
function prismBlock(c, tops, foot) {
  const pos = [], idx = [];
  const quad = (a, b, d, e) => { const o = pos.length / 3; pos.push(...a, ...b, ...d, ...e); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  // Corners in order; the top's winding upward (counter-clockwise from above is clockwise in x, z).
  let area = 0;
  for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; area += p.x * q.z - q.x * p.z; }
  const order = area > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
  const T = order.map((i) => [c[i].x, tops[i], c[i].z]), B = order.map((i) => [c[i].x, foot, c[i].z]);
  // Top: with area > 0 in (x, z) the ring is counter-clockwise in x-z, which is clockwise from above (z south): reverse for an upward face.
  quad(T[0], T[3], T[2], T[1]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(T[i], T[j], B[j], B[i]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Faces outward: the top's normal up; flip all if not.
  const n = g.attributes.normal.array;
  if (n[1] < 0) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const s = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = s; } g.computeVertexNormals(); }
  return g;
}
