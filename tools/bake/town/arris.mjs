// A wall layer extruded with rounded arrises: the bevelled counterpart of
// shapes.mjs extrude(outline(...)), used where the wall is plastered
// (src/shared/params/town.js, wall.arris and door.entasis).
//
// The layer's outline is a polygon in (along, height), with holes, and
// every edge carries a tag: 'door' or 'gate' (jambs, lintel and the
// doorway's sides below the floor; 'gate' for double-jambed ones), 'end0', 'end1' (the wall's ends), 'hole' (vents,
// windows, niches) or 'plain' (head, foot, cuts between pieces). A face
// (front, at depth 0, or back, at `depth`) rounds the edges whose tags it
// is given: the arris becomes two flat facets (a quarter round of radius r
// in two steps, at 22.5° and 67.5°), and the face itself is the outline
// drawn in by r along those edges. Flat faces stay flat and keep their own
// vertices, so the sun atlas (../atlas.mjs) charts them as before; the
// facets are too narrow to chart and keep vertex light. The radius wanders
// along each edge from vertex to vertex, as a hand-pressed edge does.

import * as THREE from 'three';

const K = Math.SQRT1_2; // the middle step of the quarter round
const MID = 1 - K; // its offset and depth, as a share of r

const hash = (x, y, z) => {
  let h = Math.imul(Math.round(x * 1000) ^ 0x2c1b3c6d, 0x297a2d39) ^ Math.imul(Math.round(y * 1000) ^ 0x7feb352d, 0x846ca68b) ^ Math.imul(Math.round(z * 1000) + 0x165667b1, 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};

/**
 * The outline of the stretch x0..x1 of a wall as tagged rings: the contour
 * (counter-clockwise) and holes (clockwise), as shapes.mjs outline() draws
 * it, with each doorway's jambs bowed by `entasis` m into the opening at
 * mid-height (at thirds of its height, nothing at sill and lintel).
 */
export function taggedOutline(length, height, gable, foundation, doors, holes, x0, x1, entasis = 0, seed = 0) {
  const top = (x) => height + (gable > 0 ? gable * (1 - Math.abs(x - length / 2) / (length / 2)) : 0);
  const pts = [[x0, -foundation]], tags = [];
  const push = (p, tag) => { tags.push(tag); pts.push(p); }; // tag of the edge ending at p
  for (const d of [...doors].sort((p, q) => p.at - q.at)) {
    const tw = d.topWidth ?? d.width * 0.85;
    const l = d.at - d.width / 2, lt = d.at - tw / 2, r = d.at + d.width / 2, rt = d.at + tw / 2;
    // The jambs' bow, with a little of its own on each (± a fifth), at
    // thirds of the height, bottom-up on the left jamb, top-down on the right.
    const bow = (k) => entasis * (1 + 0.4 * (hash(d.at, k, seed) - 0.5));
    const bowed = (xa, xb, sign, k, us) => us.map((u) => [xa + (xb - xa) * u + sign * bow(k) * Math.sin(Math.PI * u), d.height * u]);
    const tag = d.doubleJamb ? 'gate' : 'door';
    push([l, -foundation], 'plain');
    push([l, 0], tag);
    for (const p of entasis ? bowed(l, lt, 1, 0, [1 / 3, 2 / 3]) : []) push(p, tag);
    push([lt, d.height], tag);
    push([rt, d.height], tag);
    for (const p of entasis ? bowed(r, rt, -1, 1, [2 / 3, 1 / 3]) : []) push(p, tag);
    push([r, 0], tag);
    push([r, -foundation], tag);
  }
  push([x1, -foundation], 'plain');
  push([x1, top(x1)], 'end1');
  if (gable > 0 && x0 < length / 2 && x1 > length / 2) push([length / 2, height + gable], 'plain');
  push([x0, top(x0)], 'plain');
  tags.push('end0'); // the closing edge, back to the first point
  const rings = [{ pts, tags }];
  for (const o of holes) {
    const tw = o.topWidth ?? o.width;
    const q = [[o.at - o.width / 2, o.bottom], [o.at - tw / 2, o.bottom + o.height], [o.at + tw / 2, o.bottom + o.height], [o.at + o.width / 2, o.bottom]];
    rings.push({ pts: q, tags: q.map(() => 'hole') });
  }
  return rings;
}

/**
 * Extrudes tagged rings by `depth` along `n` from `origin` (x along `s`, y
 * up), rounding on the front face the edges tagged in `front`, on the back
 * face those in `back` (Sets of tags), with radius `radius` ± `wander`.
 */
export function extrudeArris(rings, depth, origin, s, n, { front, back, radius, wander, seed = 0 }) {
  const P = (x, y, z) => new THREE.Vector3(origin.x + s.x * x + n.x * z, origin.y + y, origin.z + s.z * x + n.z * z);
  // Per vertex of each ring: its offset direction on each face (the vertex
  // moved by r·m lies r from every rounded edge it is on), and its radius.
  const prep = rings.map(({ pts, tags }) => {
    const N = pts.length;
    const dir = (i) => { const a = pts[i], b = pts[(i + 1) % N]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
    const edges = pts.map((_, i) => dir(i));
    const offsets = (set) => pts.map((_, i) => {
      const e1 = edges[(i - 1 + N) % N], e2 = edges[i];
      const n1 = [-e1[1], e1[0]], n2 = [-e2[1], e2[0]]; // into the material (left of the edge)
      let b1 = set.has(tags[(i - 1 + N) % N]), b2 = set.has(tags[i]);
      if (b1 && !b2 && Math.abs(e2[0] * n1[0] + e2[1] * n1[1]) < 0.35) b2 = true;
      if (b2 && !b1 && Math.abs(e1[0] * n2[0] + e1[1] * n2[1]) < 0.35) b1 = true;
      if (b1 && b2) {
        const c = Math.max(0.2, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
        return [(n1[0] + n2[0]) / c, (n1[1] + n2[1]) / c];
      }
      if (b1) { const k = e2[0] * n1[0] + e2[1] * n1[1]; return [e2[0] / k, e2[1] / k]; }
      if (b2) { const k = -(e1[0] * n2[0] + e1[1] * n2[1]); return [-e1[0] / k, -e1[1] / k]; }
      return null;
    });
    const mF = offsets(front), mB = offsets(back);
    // Radius: wandering, and never more than a third of a rounded edge or of the depth.
    // It follows the position (to 2 cm), so that walls meeting at a corner round it alike.
    const r = pts.map((p, i) => {
      const w = P(p[0], p[1], 0);
      let v = radius + wander * (2 * hash(Math.round(w.x * 50) / 50, Math.round(w.y * 50) / 50, Math.round(w.z * 50) / 50) - 1);
      for (const e of [edges[(i - 1 + N) % N], edges[i]]) v = Math.min(v, e[2] / 3);
      return Math.max(0, Math.min(v, depth / 3));
    });
    // Each vertex's points from front to back: [x, y, z].
    const levels = pts.map((p, i) => {
      const out = [];
      const at = (m, k, z) => [p[0] + (m ? m[0] * k : 0), p[1] + (m ? m[1] * k : 0), z];
      if (mF[i]) out.push(at(mF[i], r[i], 0), at(mF[i], r[i] * MID, r[i] * MID), at(null, 0, r[i]));
      else out.push(at(null, 0, 0));
      if (mB[i]) out.push(at(null, 0, depth - r[i]), at(mB[i], r[i] * MID, depth - r[i] * MID), at(mB[i], r[i], depth));
      else out.push(at(null, 0, depth));
      return { out, f: !!mF[i], b: !!mB[i] };
    });
    return { pts, tags, levels, N };
  });

  const tris = [];
  const tri = (a, b, c, want) => {
    const A = P(...a), B = P(...b), C = P(...c);
    const nrm = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A));
    if (nrm.lengthSq() < 1e-14) return;
    if (nrm.dot(want) < 0) tris.push(A, C, B); else tris.push(A, B, C);
  };
  const n3 = new THREE.Vector3(n.x, 0, n.z);
  const away = (e) => new THREE.Vector3(-(s.x * -e[1]), -e[0], -(s.z * -e[1])); // out of the material, across edge e
  // The faces: each ring's first and last points, triangulated as a shape with holes.
  const face = (pick, want) => {
    const ring2 = prep.map(({ levels }) => levels.map((l) => pick(l.out)));
    const v2 = ring2.map((r) => r.map(([x, y]) => new THREE.Vector2(x, y)));
    const faces = THREE.ShapeUtils.triangulateShape(v2[0], v2.slice(1));
    const all = ring2.flat();
    for (const [a, b, c] of faces) tri(all[a], all[b], all[c], want);
  };
  face((o) => o[0], n3.clone().negate());
  face((o) => o.at(-1), n3);
  // The sides, edge by edge: rounded steps where the edge is rounded, the rest one flat band.
  for (const { pts, tags, levels, N } of prep) {
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const A = levels[i].out, B = levels[j].out;
      const e = [pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]];
      const l = Math.hypot(e[0], e[1]);
      const out = away([e[0] / l, e[1] / l]);
      const fr = front.has(tags[i]) && levels[i].f && levels[j].f;
      const bk = back.has(tags[i]) && levels[i].b && levels[j].b;
      let a0 = 0, b0 = 0, a1 = A.length - 1, b1 = B.length - 1;
      if (fr) {
        for (let k = 0; k < 2; k++) {
          const want = out.clone().addScaledVector(n3, -(k ? 0.4 : 2.4));
          tri(A[k], B[k], B[k + 1], want); tri(A[k], B[k + 1], A[k + 1], want);
        }
        a0 = 2; b0 = 2;
      }
      if (bk) {
        for (let k = 0; k < 2; k++) {
          const want = out.clone().addScaledVector(n3, k ? 2.4 : 0.4);
          const ia = A.length - 3 + k, ib = B.length - 3 + k;
          tri(A[ia], B[ib], B[ib + 1], want); tri(A[ia], B[ib + 1], A[ia + 1], want);
        }
        a1 = A.length - 3; b1 = B.length - 3;
      }
      // The flat band: A's points a0..a1, then B's b1..b0; convex, so a fan.
      const poly = [...A.slice(a0, a1 + 1), ...B.slice(b0, b1 + 1).reverse()];
      for (let k = 1; k + 1 < poly.length; k++) tri(poly[0], poly[k], poly[k + 1], out);
    }
  }
  const arr = new Float32Array(tris.length * 3);
  tris.forEach((v, i) => v.toArray(arr, i * 3));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  return g;
}
