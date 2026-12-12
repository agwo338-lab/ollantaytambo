// Geometry builders for Inca buildings. Every builder returns a non-indexed
// BufferGeometry with positions only, in a right-handed frame with y up
// (absolute metres). Builders work in a building's own frame; callers place
// the result with place().

import * as THREE from 'three';
import { extrudeArris, taggedOutline } from './arris.mjs';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Rotates about y by theta, then translates by (x, z). */
export function place(geometry, { x = 0, z = 0, theta = 0 }) {
  geometry.rotateY(theta);
  geometry.translate(x, 0, z);
  // The thatch's pattern frame (./thatch.mjs) turns with the building.
  const f = geometry.attributes.slope?.array;
  if (f && theta) {
    const c = Math.cos(theta), s = Math.sin(theta);
    for (let i = 0; i < f.length; i += 4) {
      const fx = f[i], fz = f[i + 1];
      f[i] = c * fx + s * fz; f[i + 1] = -s * fx + c * fz;
    }
  }
  return geometry;
}

/**
 * Extrudes a 2D shape (x along `s`, y up) by `depth` along `n`, starting at
 * `origin`. Fixes triangle winding if (s, up, n) is left-handed.
 */
function extrude(shape, depth, origin, s, n, steps = 1) {
  let g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1, steps });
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

function outline(length, height, gable, foundation, doors, holes = [], x0 = 0, x1 = length) {
  // Counter-clockwise outline in (s, h) of the stretch x0..x1 of the wall;
  // doors cut notches up from the base, `holes`
  // ([{ at, bottom, width, topWidth?, height }]) are openings inside it.
  const top = (x) => height + (gable > 0 ? gable * (1 - Math.abs(x - length / 2) / (length / 2)) : 0);
  const pts = [[x0, -foundation]];
  for (const d of [...doors].sort((p, q) => p.at - q.at)) {
    const top = d.topWidth ?? d.width * 0.85;
    pts.push([d.at - d.width / 2, -foundation], [d.at - d.width / 2, 0],
      [d.at - top / 2, d.height], [d.at + top / 2, d.height],
      [d.at + d.width / 2, 0], [d.at + d.width / 2, -foundation]);
  }
  pts.push([x1, -foundation], [x1, top(x1)]);
  if (gable > 0 && x0 < length / 2 && x1 > length / 2) pts.push([length / 2, height + gable]);
  pts.push([x0, top(x0)]);
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const o of holes) {
    const top = o.topWidth ?? o.width;
    // Clockwise, as THREE expects holes.
    shape.holes.push(new THREE.Path([
      [o.at - o.width / 2, o.bottom], [o.at - top / 2, o.bottom + o.height],
      [o.at + top / 2, o.bottom + o.height], [o.at + o.width / 2, o.bottom],
    ].map(([x, y]) => new THREE.Vector2(x, y))));
  }
  return shape;
}

/** A short octagonal prism from `p` along unit `dir` (pegs). */
function prism(p, dir, length, radius, sides = 5) {
  const d = new THREE.Vector3(dir.x, dir.y ?? 0, dir.z).normalize();
  const u = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(d).normalize() : new THREE.Vector3(1, 0, 0);
  const v = d.clone().cross(u);
  const ring = (t) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return p.clone().addScaledVector(d, t).addScaledVector(u, Math.cos(a) * radius).addScaledVector(v, Math.sin(a) * radius);
  });
  const r0 = ring(-0.05), r1 = ring(length);
  const tris = [];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    tris.push(r0[i], r0[j], r1[j], r0[i], r1[j], r1[i]);
    if (i > 0 && i < sides - 1) tris.push(r1[0], r1[i], r1[i + 1]);
  }
  return fromTriangles(tris);
}

/**
 * A stone ring (argolla): a rounded boss standing out of the wall, flat at
 * the bottom, with a hole drilled through it parallel to the wall (too small
 * to model). `p` is the centre of its base on the face, `out` the face normal.
 */
function boss(p, out, along, radius = 0.15, depth = 0.12) {
  const o = new THREE.Vector3(out.x, 0, out.z).normalize();
  const a = new THREE.Vector3(along.x, 0, along.z).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const n = 6;
  // Half-disc profile in (along, up), extruded along `out` and rounded.
  const rim = (t, scale) => Array.from({ length: n + 1 }, (_, i) => {
    const ang = (i / n) * Math.PI;
    return p.clone().addScaledVector(o, t).addScaledVector(a, Math.cos(ang) * radius * scale).addScaledVector(up, Math.sin(ang) * radius * scale);
  });
  const back = rim(-0.04, 1), front = rim(depth, 0.75), cap = p.clone().addScaledVector(o, depth);
  const tris = [];
  for (let i = 0; i < n; i++) {
    tris.push(back[i], back[i + 1], front[i + 1], back[i], front[i + 1], front[i]);
    tris.push(front[i], front[i + 1], cap);
  }
  tris.push(back[0], front[0], front[n], back[0], front[n], back[n]); // flat underside
  return fromTriangles(tris);
}

/**
 * Removes internal faces: triangles lying in the planes along = x for x in
 * `cuts`, or across = c for c in `planes` (offsets from a along `inward`).
 */
function dropInternal(geo, a, s, inward, cuts, planes = []) {
  if (!cuts.length && !planes.length) return geo;
  const p = geo.attributes.position.array;
  const keep = [];
  const along = (i) => (p[i] - a.x) * s.x + (p[i + 2] - a.z) * s.z;
  const across = (i) => (p[i] - a.x) * inward.x + (p[i + 2] - a.z) * inward.z;
  const flat = (f, list) => { const t = [f(i0), f(i0 + 3), f(i0 + 6)]; return list.some((x) => t.every((v) => Math.abs(v - x) < 1e-4)); };
  let i0 = 0;
  for (; i0 < p.length; i0 += 9) {
    if (flat(along, cuts) || flat(across, planes)) continue;
    for (let k = 0; k < 9; k++) keep.push(p[i0 + k]);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(keep), 3));
  return out;
}

/** Non-indexed geometry from triangles of a convex solid, wound outwards. */
export function fromTriangles(points) {
  const centre = points.reduce((acc, q) => acc.add(q), V3(0, 0, 0)).divideScalar(points.length);
  const e1 = V3(0, 0, 0), e2 = V3(0, 0, 0), m = V3(0, 0, 0);
  for (let i = 0; i < points.length; i += 3) {
    const [p0, p1, p2] = [points[i], points[i + 1], points[i + 2]];
    e1.subVectors(p1, p0); e2.subVectors(p2, p0);
    m.addVectors(p0, p1).add(p2).divideScalar(3).sub(centre);
    if (e1.cross(e2).dot(m) < 0) { points[i + 1] = p2; points[i + 2] = p1; }
  }
  const arr = new Float32Array(points.length * 3);
  points.forEach((q, i) => q.toArray(arr, i * 3));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/**
 * A straight wall. `a`→`b` is its outer face at floor level; the body extends
 * `thickness` along the unit vector `inward`. Heights are relative to `floor`.
 *
 * doors: [{ at (m from a), width, topWidth?, height, doubleJamb? }]
 *   Doorways are trapezoidal. A double-jambed doorway gets a wider, taller
 *   recess in the outer 0.3 m of the wall.
 * niches: [{ at, width, topWidth, height, sill, depth }] recesses in the
 *   inner face.
 * holes: [{ at, bottom, width, topWidth?, height }] openings through the
 *   wall: vents and windows.
 * batter: { outer, inner } tangents of the faces' lean towards `inward` per
 *   metre of height (the inner face leaning by less makes the wall thinner
 *   at the top). taper: [start, end] tangents by which the ends draw in with
 *   height, where the wall meets the battered outer face of a wall across
 *   its end.
 * pegs: [{ at, y, face: 'inner' | 'outer', length, radius }] cylindrical
 *   stone pegs; rings: [{ at, y, face }] stone rings (argollas).
 * arris: { radius, wander, entasis, ends: [start, end] } rounds the arrises
 *   of doorways, holes and niches on the faces where they show, and of the
 *   wall's ends on its outer face where `ends` says they stand free, and
 *   bows the jambs (./arris.mjs); null keeps them sharp.
 */
export function wall({ a, b, inward, thickness, floor, height, gable = 0, foundation = 1.5, doors = [],
  niches = [], holes = [], batter = null, taper = [0, 0], pegs = [], rings = [], arris = null }) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  const s = { x: dx / length, z: dz / length };
  const recess = doors.some((d) => d.doubleJamb) ? Math.min(0.3, thickness / 3) : 0;
  const nd = niches.length ? Math.min(Math.max(...niches.map((n) => n.depth)), thickness - recess - 0.15) : 0;
  const nicheHoles = niches.map((n) => ({ at: n.at, bottom: n.sill, width: n.width, topWidth: n.topWidth, height: n.height }));
  const at = (c) => V3(a.x + inward.x * c, floor, a.z + inward.z * c);
  const outerDoors = doors.map((d) => (d.doubleJamb
    ? { ...d, width: d.width + 0.5, topWidth: (d.topWidth ?? d.width * 0.85) + 0.5, height: d.height + 0.3 }
    : d));
  // A wall with holes is built in vertical pieces cut between them, each
  // holding at most one hole: the triangulation of a long face around many
  // holes gives slivers, which the bake's subdivision would shred. Cuts
  // avoid doorways; the faces where pieces meet are dropped.
  const centres = [...holes, ...nicheHoles].map((o) => o.at).sort((p, q) => p - q);
  const inDoor = (x) => outerDoors.some((d) => Math.abs(x - d.at) < d.width / 2 + 0.05);
  const cuts = [0];
  for (let i = 1; i < centres.length; i++) {
    const x = (centres[i - 1] + centres[i]) / 2;
    if (x - cuts.at(-1) > 0.3 && !inDoor(x)) cuts.push(x);
  }
  cuts.push(length);
  const pieces = cuts.slice(1).map((x1, i) => [cuts[i], x1]);
  const within = (list, x0, x1) => list.filter((o) => o.at > x0 && o.at < x1);
  const parts = [];
  // The niche layer and the solid layer behind it meet in a hidden plane;
  // both faces there are dropped and only the niche backs are built.
  const hidden = nd > 0 ? [thickness - nd] : [];
  // `front`, `back`: what the layer rounds on its faces, if arris is set:
  // 'door', 'gate' (double-jambed), 'hole', 'ends' (the wall's free ends).
  const seed = Math.round(a.x * 31 + a.z * 17 + b.x * 7 + b.z * 3);
  const layer = (c0, depth, doorList, holeList, front = [], back = []) => {
    for (const [x0, x1] of pieces) {
      let g;
      if (arris) {
        const tags = (list) => new Set(list.flatMap((t) => (t === 'ends'
          ? [x0 === 0 && arris.ends?.[0] ? 'end0' : null, x1 === length && arris.ends?.[1] ? 'end1' : null] : [t])).filter(Boolean));
        g = extrudeArris(taggedOutline(length, height, gable, foundation, within(doorList, x0, x1), within(holeList, x0, x1), x0, x1, arris.entasis, seed),
          depth, at(c0), s, inward, { front: tags(front), back: tags(back), radius: arris.radius, wander: arris.wander, seed });
      } else {
        g = extrude(outline(length, height, gable, foundation, within(doorList, x0, x1), within(holeList, x0, x1), x0, x1),
          depth, at(c0), s, inward);
      }
      parts.push(dropInternal(g, a, s, inward, [x0, x1].filter((x) => x > 0 && x < length), hidden));
    }
  };
  // Faces that show: the outer face of the first layer, the step of the
  // main layer round a recessed doorway, and the inner face of the last.
  const outer = ['door', 'gate', 'hole', 'ends'], inner = ['door', 'gate', 'hole'];
  if (recess > 0) layer(0, recess, outerDoors, holes, outer, []);
  layer(recess, thickness - recess - nd, doors, holes, recess > 0 ? ['gate'] : outer, nd > 0 ? [] : inner);
  if (nd > 0) {
    layer(thickness - nd, nd, doors, [...holes, ...nicheHoles], [], inner);
    const back = (x, y) => V3(a.x + s.x * x + inward.x * (thickness - nd), floor + y, a.z + s.z * x + inward.z * (thickness - nd));
    const tris = [];
    for (const n of nicheHoles) {
      const tw = n.topWidth ?? n.width;
      const q = [back(n.at - n.width / 2, n.bottom), back(n.at + n.width / 2, n.bottom), back(n.at + tw / 2, n.bottom + n.height), back(n.at - tw / 2, n.bottom + n.height)];
      // Facing into the niche (+inward).
      const nrm = new THREE.Vector3().subVectors(q[1], q[0]).cross(new THREE.Vector3().subVectors(q[2], q[0]));
      const ordered = nrm.x * inward.x + nrm.z * inward.z > 0 ? q : [q[0], q[3], q[2], q[1]];
      tris.push(ordered[0], ordered[1], ordered[2], ordered[0], ordered[2], ordered[3]);
    }
    if (tris.length) {
      const arr = new Float32Array(tris.length * 3);
      tris.forEach((v, i) => v.toArray(arr, i * 3));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      parts.push(g);
    }
  }

  // Batter and tapered ends: per-vertex, in (along, across, height). Planes
  // of constant along-position or height stay planar, and so do the faces.
  const tO = batter?.outer ?? 0, tI = batter?.inner ?? 0;
  const lean = (c, h) => h * (tO + (tI - tO) * (c / thickness));
  const squeeze = (sv, h) => { const e0 = h * taper[0], e1 = h * taper[1]; return e0 + (sv * (length - e0 - e1)) / length; };
  if (tO || tI || taper[0] || taper[1]) {
    for (const g of parts) {
      const p = g.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const rx = p[i] - a.x, rz = p[i + 2] - a.z, h = p[i + 1] - floor;
        const sv = rx * s.x + rz * s.z, c = rx * inward.x + rz * inward.z;
        const s2 = squeeze(sv, h), c2 = c + lean(c, h);
        p[i] = a.x + s.x * s2 + inward.x * c2;
        p[i + 2] = a.z + s.z * s2 + inward.z * c2;
      }
    }
  }
  // A point on a face at (along, height), after batter.
  const onFace = (sv, h, face) => {
    const c = face === 'outer' ? 0 : thickness;
    const s2 = squeeze(sv, h), c2 = c + lean(c, h);
    return V3(a.x + s.x * s2 + inward.x * c2, floor + h, a.z + s.z * s2 + inward.z * c2);
  };
  for (const pg of pegs) {
    const sign = pg.face === 'outer' ? -1 : 1;
    parts.push(prism(onFace(pg.at, pg.y, pg.face), { x: inward.x * sign, y: -0.08, z: inward.z * sign }, pg.length ?? 0.2, pg.radius ?? 0.075));
  }
  for (const r of rings) {
    const sign = r.face === 'outer' ? -1 : 1;
    parts.push(boss(onFace(r.at, r.y, r.face), { x: inward.x * sign, z: inward.z * sign }, s));
  }
  return parts;
}

/**
 * A round pole (timber) from `a` to `b`, `sides`-sided, cut square at both
 * ends; `open`: no end faces (a band of cord round a pole).
 */
export function pole(a, b, radius, sides = 6, open = false) {
  const d = new THREE.Vector3().subVectors(b, a);
  const length = d.length();
  d.divideScalar(length);
  const u = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(d).normalize() : new THREE.Vector3(1, 0, 0);
  const v = d.clone().cross(u);
  const ring = (t) => Array.from({ length: sides }, (_, i) => {
    const ang = (i / sides) * Math.PI * 2 + Math.PI / sides;
    return a.clone().addScaledVector(d, t).addScaledVector(u, Math.cos(ang) * radius).addScaledVector(v, Math.sin(ang) * radius);
  });
  const r0 = ring(0), r1 = ring(length);
  const tris = [];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    tris.push(r0[i], r0[j], r1[j], r0[i], r1[j], r1[i]);
    if (!open && i > 0 && i < sides - 1) tris.push(r0[0], r0[i], r0[i + 1], r1[0], r1[i], r1[i + 1]);
  }
  return fromTriangles(tris);
}

/**
 * A straight bar along x from `x0` to `x1` whose cross-section is the
 * convex polygon `section` of (z, y) points. Building frame.
 */
export function bar(x0, x1, section) {
  const P = (x, [z, y]) => V3(x, y, z);
  const A = section.map((q) => P(x0, q)), B = section.map((q) => P(x1, q));
  const n = section.length, tris = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tris.push(A[i], A[j], B[j], A[i], B[j], B[i]);
    if (i > 0 && i < n - 1) tris.push(A[0], A[i], A[i + 1], B[0], B[i], B[i + 1]);
  }
  return fromTriangles(tris);
}

/**
 * Where the roof meets a long-wall head (Lee's reconstruction as Protzen
 * relays it, ch. 13; src/shared/params/town.js, roof.ledge to roof.packing).
 * The head is rebated: its outer half stands `ledge` above the inner half,
 * which is the ledge the leg frames stand on. A round plate lies along the
 * outer half, flush with the outer face; the rafters are notched over it,
 * so that their undersides just clear the outer arris, and the mat on the
 * rafters lies `raise` above the wall's eave over the outer face. Packing
 * fills the outer head between the rafter feet up to the mat, outside the
 * plate's axis. Offsets `in` are measured in from the outer face.
 */
export function eaveSection({ eave, pitch, ledge, plate, rafter, notch = 0.03 }) {
  const tan = Math.tan(pitch), cos = Math.cos(pitch);
  const r = plate / 2;
  const kerb = eave + ledge;
  // The rafters' underside line through the plate's top, less the notch.
  const raise = ledge + plate - notch + rafter / cos - r * tan;
  return { kerb, raise, plate: { in: r, y: kerb + r, r }, mat: (c) => eave + raise + c * tan };
}

/**
 * The masonry of one eave along x from `x0` to `x1`: the raised outer half
 * of the head (`width` its full width) and the packing over it up to the
 * mat (`packing`: its own x range). `zo` is the outer face at the head,
 * `dz` (±1) points inwards.
 */
export function eaveHead({ x0, x1, zo, dz, width, eave, section: S, packing = [x0, x1] }) {
  const Z = (c) => zo + dz * c;
  const out = [bar(x0, x1, [[Z(0), eave - 0.02], [Z(width / 2), eave - 0.02], [Z(width / 2), S.kerb], [Z(0), S.kerb]])];
  const c = S.plate.in;
  out.push(bar(...packing, [[Z(0), S.kerb], [Z(c), S.kerb], [Z(c), S.mat(c) + 0.01], [Z(0), S.mat(0) + 0.01]]));
  out[0].userData = { part: 'kerb', maxEdge: 3 };
  out[1].userData = { part: 'packing', maxEdge: 3 };
  return out;
}

/** A few turns of cord round a pole at `p`: a band `length` long along `dir`. */
export function lashing(p, dir, radius, length) {
  const d = dir.clone().normalize().multiplyScalar(length / 2);
  return pole(p.clone().sub(d), p.clone().add(d), radius, 4, true);
}

/**
 * The frame under a gable roof (Lee's reconstruction as relayed by Protzen,
 * ch. 13; src/shared/params/town.js, roof): rafter pairs from the eave to the
 * ridge, crossing over a ridge pole that rests in the gables. The rafters
 * lie against the underside of the mat and are notched over the wall plates
 * (`plates`: { y, r, in: [back, front] } in from each outer face; `ends`:
 * the gable thickness, where plates, purlins and ridge pole are cut), to which
 * each is lashed; their tails run on beyond the wall to the cut eave.
 * `legs` ({ y, risers: [back, front], spacing, radius, purlin }): pairs of legs
 * standing on the inner ledges against the rebate, crossing under the ridge
 * pole between the rafters, with a purlin each side resting on them under
 * the rafters. `x0`..`x1`: the clear length between the gables; the plates,
 * purlins and ridge pole run on into them. Returns { timber (rafters and
 * ridge pole), plates, legs (with the purlins), cords (lashings) }.
 */
export function gableFrame({ span, eave, pitch, overhang = 0.5, x0, x1, length, spacing = 0.65, rafter = 0.1, ridgePole = 0.15, foot = 0.08,
  plates = null, legs = null, lash = 0.1 }) {
  const tan = Math.tan(pitch), cos = Math.cos(pitch);
  const r = rafter / 2, rr = ridgePole / 2;
  const under = (z) => eave + Math.min(z, span - z) * tan; // underside of the mat
  const axis = (z) => under(z) - r / cos;
  const timber = [], plated = [], legged = [], cords = [];
  const n = Math.max(1, Math.round((x1 - x0) / spacing));
  const xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
  const cross = 0.12; // rafter ends cross past the apex
  const zt = -overhang + foot; // rafter feet where the mat begins behind the cut eave
  const top = V3(0, axis(span / 2) + cross * tan, 0);
  for (const x of xs) {
    timber.push(pole(V3(x, axis(zt), zt), V3(x, top.y, span / 2 + cross), r));
    timber.push(pole(V3(x, axis(span - zt), span - zt), V3(x, top.y, span / 2 - cross), r));
  }
  const yRidge = axis(span / 2) - r / cos - rr;
  // Poles that run into the gables are cut at the gable faces (`plates.ends`),
  // so the ends inside the masonry, whose vertices see through it, do not
  // smear their light along the room.
  const cut = plates?.ends;
  const beam = (y, z, rad, e) => {
    const at = (x) => V3(x, y, z);
    if (!cut) return [pole(at(e), at(length - e), rad, 8)];
    return [pole(at(e), at(cut), rad, 8), pole(at(cut), at(length - cut), rad, 8, true), pole(at(length - cut), at(length - e), rad, 8)];
  };
  timber.push(...beam(yRidge, span / 2, rr, 0.2));
  // Wall plates, and a lashing where each rafter crosses one.
  if (plates) {
    plates.in.forEach((c, k) => {
      if (c == null) return;
      const z = k ? span - c : c;
      plated.push(...beam(plates.y, z, plates.r, 0.15));
      const dir = V3(0, (k ? -1 : 1) * tan, k ? -1 : 1);
      for (const x of xs) {
        cords.push(lashing(V3(x, axis(z), z), dir, r + 0.012, lash));
      }
    });
  }
  if (legs) {
    const rl = legs.radius;
    const nl = Math.max(1, Math.round((x1 - x0) / legs.spacing));
    // Midway between the two rafters nearest each evenly spaced frame.
    const at = [...new Set(Array.from({ length: nl }, (_, i) => {
      const want = x0 + ((x1 - x0) * (i + 0.5)) / nl;
      const k = Math.min(n - 1, Math.max(0, Math.floor((want - x0) / ((x1 - x0) / n))));
      return (xs[k] + xs[k + 1]) / 2;
    }))];
    const yCross = yRidge - (rr + rl) * 1.4; // the legs' axes cross under the ridge pole, which rests in the crotch
    legs.risers.forEach((c, k) => {
      // The foot, cut square, rests on the ledge against the rebate.
      const zs = (z) => (k ? span - z : z); // z measured from this side's outer face
      let F = V3(0, legs.y + rl, zs(c + rl + 0.01)), d = V3(), len = 0, cosL = 1;
      for (let it = 0; it < 3; it++) {
        d = V3(0, yCross - F.y, span / 2 - F.z); len = d.length(); d.normalize();
        cosL = Math.abs(d.z); const sinL = Math.abs(d.y);
        F = V3(0, legs.y + rl * cosL, zs(c + rl * sinL + 0.005));
      }
      // A purlin each side, under the rafters, where a round pole of the
      // purlin radius fills the gap between them and the legs.
      const fit = (u, rp) => { const z = F.z + d.z * u; return axis(z) - r / cos - rp / cos - (F.y + d.y * u) - (rl + rp) / cosL; };
      const rp = legs.purlin / 2;
      let u = 0.5 * len;
      for (let q = 0.15; q <= 0.9; q += 0.01) if (fit(q * len, rp) <= 0) { u = q * len; break; }
      const zp = F.z + d.z * u, yp = axis(zp) - r / cos - rp / cos;
      legged.push(...beam(yp, zp, rp, 0.2));
      for (const x of at) {
        const f = F.clone().setX(x);
        legged.push(pole(f, f.clone().addScaledVector(d, len + 0.15), rl, 6));
        cords.push(lashing(f.clone().addScaledVector(d, u), d, rl + 0.012, lash));
      }
    });
  }
  return { timber, plates: plated, legs: legged, cords };
}

/**
 * The frame under a hipped roof: hip rafters from the corners to the ends
 * of a short ridge pole, common rafters square to each eave, cut where they
 * meet a hip. `plates` ({ y, r, in }): a wall plate along each wall head,
 * `in` from its outer face, the four crossing at the corners, with a
 * lashing at each common rafter. Returns { timber, plates, legs, cords }
 * as gableFrame.
 */
export function hipFrame({ length, span, eave, pitch, overhang = 0.5, spacing = 0.65, rafter = 0.1, ridgePole = 0.15, foot = 0.08,
  plates = null, lash = 0.1 }) {
  const tan = Math.tan(pitch), cos = Math.cos(pitch);
  const cx = length / 2, cz = span / 2;
  const a = length / 2 + overhang, b = span / 2 + overhang;
  const r = Math.max(0, a - b);
  const rr = rafter / 2;
  // Height of the underside above a point at horizontal distance d inside the eave line.
  const under = (d) => eave + (d - overhang) * tan;
  const off = rr / cos;
  const timber = [], plated = [], legged = [], cords = [];
  const d0 = foot; // rafter feet where the mat begins behind the cut eave
  const dp = plates ? overhang + plates.in : 0; // the plates, in from the eave line
  const tie = (p, dir) => {
    cords.push(lashing(p, dir, rr + 0.012, lash));
  };
  // Long slopes: rafters along z, at x positions.
  const nx = Math.max(1, Math.round((2 * a - 2 * d0) / spacing));
  for (let i = 1; i < nx; i++) {
    const x = cx - a + d0 + ((2 * a - 2 * d0) * i) / nx;
    const reach = Math.min(b, a - Math.abs(x - cx)); // horizontal run to the hip or ridge
    if (reach < 0.3) continue;
    for (const sz of [-1, 1]) {
      const p = (d) => V3(x, under(d) - off, cz + sz * (b - d));
      timber.push(pole(p(d0), p(reach - (reach < b ? rr * 1.5 : -0.05)), rr));
      if (plates && reach > dp + 0.1) tie(p(dp), V3(0, tan, -sz));
    }
  }
  // End slopes: rafters along x, at z positions.
  const nz = Math.max(1, Math.round((2 * b - 2 * d0) / spacing));
  for (let i = 1; i < nz; i++) {
    const z = cz - b + d0 + ((2 * b - 2 * d0) * i) / nz;
    const reach = b - Math.abs(z - cz);
    if (reach < 0.3) continue;
    for (const sx of [-1, 1]) {
      const p = (d) => V3(cx + sx * (a - d), under(d) - off, z);
      timber.push(pole(p(d0), p(reach - rr * 1.5), rr));
      if (plates && reach > dp + 0.1) tie(p(dp), V3(-sx, tan, 0));
    }
  }
  // Hips, a little stouter, and the ridge pole between them.
  const top = under(b) - off;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const foot = V3(cx + sx * (a - d0), under(d0) - off * 1.3, cz + sz * (b - d0));
    timber.push(pole(foot, V3(cx + sx * r, top - off * 0.3, cz), rr * 1.3));
  }
  const rp = ridgePole / 2;
  if (r > 0.2) timber.push(pole(V3(cx - r, top - off - rp, cz), V3(cx + r, top - off - rp, cz), rp, 8));
  // Plates: along the long walls end to end, along the end walls between them.
  if (plates) {
    const c = plates.in, y = plates.y, e = plates.r;
    for (const z of [c, span - c]) plated.push(pole(V3(c - e, y, z), V3(length - c + e, y, z), e, 8));
    for (const x of [c, length - c]) plated.push(pole(V3(x, y, c + e), V3(x, y, span - c - e), e, 8));
  }
  return { timber, plates: plated, legs: legged, cords };
}

/**
 * Cuts triangles along the horizontal planes y = each of `levels`, so that
 * vertex colours can change at those heights. Non-indexed in and out.
 */
export function sliceY(geometry, levels) {
  let tris = [];
  const src = geometry.attributes.position.array;
  for (let i = 0; i < src.length; i += 9) tris.push([0, 1, 2].map((k) => src.slice(i + k * 3, i + k * 3 + 3)));
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (const y of levels) {
    const out = [];
    for (const t of tris) {
      const side = t.map((v) => (v[1] > y + 1e-6 ? 1 : v[1] < y - 1e-6 ? -1 : 0));
      if (!(side.includes(1) && side.includes(-1))) { out.push(t); continue; }
      // Rotate so that vertex 0 is alone on its side (or on the plane).
      const k = [0, 1, 2].find((i) => side[i] === 0)
        ?? [0, 1, 2].find((i) => side[(i + 1) % 3] !== side[i] && side[(i + 2) % 3] !== side[i]);
      const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
      const cut = (p, q) => lerp(p, q, (y - p[1]) / (q[1] - p[1]));
      if (side[k] === 0) { // the plane passes through a and splits bc
        const m = cut(b, c);
        out.push([a, b, m], [a, m, c]);
      } else {
        const mb = cut(a, b), mc = cut(a, c);
        out.push([a, mb, mc], [mb, b, c], [mb, c, mc]);
      }
    }
    tris = out;
  }
  const arr = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => t.forEach((v, k) => arr.set(v, i * 9 + k * 3)));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/**
 * Splits triangles at their longest edge until no edge exceeds maxEdge, so
 * that per-vertex baked lighting has enough samples. Non-indexed in and out;
 * other attributes are interpolated along.
 */
export function subdivide(geometry, maxEdge) {
  const names = Object.keys(geometry.attributes).filter((k) => k !== 'position');
  const src = geometry.attributes.position.array;
  const extra = names.map((k) => geometry.attributes[k]);
  const width = 3 + extra.reduce((w, a) => w + a.itemSize, 0);
  const vert = (v) => {
    const out = Array.from(src.slice(v * 3, v * 3 + 3));
    for (const a of extra) for (let c = 0; c < a.itemSize; c++) out.push(a.array[v * a.itemSize + c]);
    return out;
  };
  const max2 = maxEdge * maxEdge;
  const stack = [];
  const out = [];
  for (let v = 0; v < src.length / 3; v += 3) stack.push([vert(v), vert(v + 1), vert(v + 2)]);
  const d = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  while (stack.length) {
    const t = stack.pop();
    const e = [d(t[0], t[1]), d(t[1], t[2]), d(t[2], t[0])];
    const k = e.indexOf(Math.max(...e));
    if (e[k] <= max2) { out.push(t); continue; }
    const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
    const m = a.map((x, i) => (x + b[i]) / 2);
    stack.push([a, m, c], [m, b, c]);
  }
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(out.length * 9);
  out.forEach((t, i) => t.forEach((v, j) => pos.set(v.slice(0, 3), (i * 3 + j) * 3)));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  let o = 3;
  for (const [n, a] of extra.map((a, i) => [names[i], a])) {
    const arr = new a.array.constructor(out.length * 3 * a.itemSize);
    out.forEach((t, i) => t.forEach((v, j) => { for (let c = 0; c < a.itemSize; c++) arr[(i * 3 + j) * a.itemSize + c] = v[o + c]; }));
    geo.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize));
    o += a.itemSize;
  }
  return geo;
}
