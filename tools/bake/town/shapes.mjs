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
function fromTriangles(points) {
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
 */
export function wall({ a, b, inward, thickness, floor, height, gable = 0, foundation = 1.5, doors = [],
  niches = [], holes = [], batter = null, taper = [0, 0], pegs = [], rings = [] }) {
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
  const layer = (c0, depth, doorList, holeList) => {
    for (const [x0, x1] of pieces) {
      const g = extrude(outline(length, height, gable, foundation, within(doorList, x0, x1), within(holeList, x0, x1), x0, x1),
        depth, at(c0), s, inward);
      parts.push(dropInternal(g, a, s, inward, [x0, x1].filter((x) => x > 0 && x < length), hidden));
    }
  };
  if (recess > 0) layer(0, recess, outerDoors, holes);
  layer(recess, thickness - recess - nd, doors, holes);
  if (nd > 0) {
    layer(thickness - nd, nd, doors, [...holes, ...nicheHoles]);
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

/** A round pole (timber) from `a` to `b`, `sides`-sided, capped at both ends. */
export function pole(a, b, radius, sides = 6) {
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
    if (i > 0 && i < sides - 1) tris.push(r0[0], r0[i], r0[i + 1], r1[0], r1[i], r1[i + 1]);
  }
  return fromTriangles(tris);
}

/**
 * The butts of the ichu hanging below a cut eave ("like heavy fringe outside
 * the walls", Squier at Azángaro, via Protzen ch. 13): a sheet in the plane
 * of the eave's cut face, from the slab's lower edge a→b down to a ragged
 * edge. Tufts a few hand-breadths wide hang `drop` [least, most] m, with a
 * scatter of single stalks between. `out`: horizontal unit vector away from
 * the building; the sheet is `depth` thick, its back face inward. `sagAt(t)`
 * lowers the top edge at t (0 at a, 1 at b), as the slab's eave sags.
 */
export function fringe(a, b, out, { drop = [0.03, 0.15], seed = 0, depth = 0.04, step = 0.08, sagAt = () => 0 } = {}) {
  const len = a.distanceTo(b);
  const n = Math.max(2, Math.round(len / step));
  const h = (i) => { let x = Math.imul((i + seed * 7919) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
  // Tuft profile: smooth noise over about 0.35 m, plus per-stalk jitter.
  const tuft = (u) => { const i = Math.floor(u), f = u - i, s = f * f * (3 - 2 * f); return h(i * 3 + 1) * (1 - s) + h(i * 3 + 4) * s; };
  const tops = [], bots = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const top = a.clone().lerp(b, t); top.y -= sagAt(t);
    const end = Math.min(1, Math.min(i, n - i) / 2); // corners: shorter
    const k = Math.min(1, Math.max(0, 0.65 * tuft((t * len) / 0.35) + 0.45 * h(i * 3 + 2) - 0.05));
    const d = drop[0] + (drop[1] - drop[0]) * k * end;
    tops.push(top);
    bots.push(top.clone().setY(top.y - d));
  }
  const back = out.clone().multiplyScalar(-depth);
  const tris = [];
  const quad = (p, q, r, s2, expect) => {
    const nrm = new THREE.Vector3().subVectors(q, p).cross(new THREE.Vector3().subVectors(r, p));
    if (nrm.dot(expect) >= 0) tris.push(p, q, r, p, r, s2); else tris.push(p, r, q, p, s2, r);
  };
  const down = V3(0, -1, 0);
  for (let i = 0; i < n; i++) {
    const [t0, t1, b0, b1] = [tops[i], tops[i + 1], bots[i], bots[i + 1]];
    quad(t0, t1, b1, b0, out);
    quad(t0.clone().add(back), b0.clone().add(back), b1.clone().add(back), t1.clone().add(back), out.clone().negate());
    quad(b0, b1, b1.clone().add(back), b0.clone().add(back), down);
  }
  // Oriented above; fromTriangles would reorient a sheet this thin wrongly.
  const arr = new Float32Array(tris.length * 3);
  tris.forEach((q, i) => q.toArray(arr, i * 3));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/**
 * Thatch thickness at height y on a roof from eave level `ye` to ridge `yr`:
 * `thickness` [at the eave, at the ridge], measured square to the slope.
 */
const thatchAt = (thickness, ye, yr, y, cos) => {
  const t = yr > ye ? Math.min(1, Math.max(0, (y - ye) / (yr - ye))) : 0;
  return (thickness[0] + (thickness[1] - thickness[0]) * t) / cos;
};

/**
 * A thatched gable roof: the thatch as one slab, thicker at the eave than at
 * the ridge, and a roll of folded ichu along the ridge. Frame: ridge along +x
 * from x=0 to x=length at z=span/2; the building's outer wall faces are at
 * z=0 and z=span. The part beyond the walls sags by up to `sag` m at
 * mid-length (rows of cross-sections every metre or so keep the slab
 * whole). Returns { thatch, ridge, verge(z) }, verge giving the underside
 * and top of the slab at the gable ends for a z across the span.
 */
export function gableRoof({ length, span, eave, pitch, overhang = 0.5, gableOverhang = 0.3, thickness = [0.3, 0.2], roll = 0.16, sag = 0, drop = null, seed = 0 }) {
  const tan = Math.tan(pitch), cos = Math.cos(pitch);
  const half = span / 2 + overhang;
  const tip = eave - overhang * tan;
  const ridge = eave + (span / 2) * tan;
  const dyE = thatchAt(thickness, tip, ridge, tip, cos), dyR = thatchAt(thickness, tip, ridge, ridge, cos);
  const topAt = (a) => tip + dyE + (ridge + dyR - tip - dyE) * (1 - a / half); // a = |z - span/2|
  const w = span / 2;
  const shape = new THREE.Shape([
    [-half, tip], [-half, tip + dyE], [-w, topAt(w)], [0, ridge + dyR], [w, topAt(w)], [half, tip + dyE], [half, tip], [w, eave], [0, ridge], [-w, eave],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  // Shape x runs across the span (+z); extrude along +x (the ridge).
  const total = length + 2 * gableOverhang;
  const steps = sag > 0 ? Math.max(1, Math.round(total / 1.1)) : 1;
  const thatch = extrude(shape, total, V3(-gableOverhang, 0, span / 2), { x: 0, z: 1 }, { x: 1, z: 0 }, steps);
  if (sag > 0) {
    const q = thatch.attributes.position.array;
    for (let i = 0; i < q.length; i += 3) {
      const out = Math.min(1, Math.max(0, (Math.abs(q[i + 2] - span / 2) - w) / overhang));
      q[i + 1] -= sag * out * Math.sin((Math.PI * (q[i] + gableOverhang)) / total);
    }
  }
  const top = ridge + dyR - roll * 0.45;
  const ridgeRoll = roll > 0 ? [pole(V3(-gableOverhang - 0.05, top, span / 2), V3(length + gableOverhang + 0.05, top, span / 2), roll, 8)] : [];
  const verge = (z) => {
    const a = Math.min(half, Math.abs(z - span / 2));
    return { under: ridge - a * tan, top: topAt(a) };
  };
  const fringes = drop ? [-1, 1].map((side, k) => fringe(V3(-gableOverhang, tip, span / 2 + side * half), V3(length + gableOverhang, tip, span / 2 + side * half),
    V3(0, 0, side), { drop, seed: seed * 2 + k, sagAt: (t) => sag * Math.sin(Math.PI * t) })) : [];
  return { thatch, ridge: ridgeRoll, verge, fringes };
}

/**
 * The frame under a gable roof (Lee's reconstruction as relayed by Protzen,
 * ch. 13): rafter pairs from the eave to the ridge, crossing over a ridge
 * pole that rests in the gables. Rafters lie against the underside of the
 * thatch (the mat between is part of the slab) and on the wall heads. `x0`..`x1`: the clear length between the gables.
 */
export function gableFrame({ span, eave, pitch, overhang = 0.5, x0, x1, length, spacing = 0.65, rafter = 0.1, ridgePole = 0.15 }) {
  const tan = Math.tan(pitch), cos = Math.cos(pitch);
  const r = rafter / 2, rr = ridgePole / 2;
  const under = (z) => eave + Math.min(z, span - z) * tan; // underside of the thatch
  const axis = (z) => under(z) - r / cos;
  const out = [];
  const n = Math.max(1, Math.round((x1 - x0) / spacing));
  const cross = 0.12; // rafter ends cross past the apex
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const zt = -overhang + 0.08;
    out.push(pole(V3(x, axis(zt), zt), V3(x, axis(span / 2) + cross * tan, span / 2 + cross), r));
    out.push(pole(V3(x, axis(span - zt), span - zt), V3(x, axis(span / 2) + cross * tan, span / 2 - cross), r));
  }
  const yRidge = axis(span / 2) - r / cos - rr;
  out.push(pole(V3(0.2, yRidge, span / 2), V3(length - 0.2, yRidge, span / 2), rr, 8));
  return out;
}

/**
 * A thatched hipped roof. Frame: building outer walls span x 0..length and
 * z 0..span; all four slopes share one pitch. Returns { thatch, ridge }, the
 * ridge being rolls of folded ichu along the ridge and the hips.
 */
export function hipRoof({ length, span, eave, pitch, overhang = 0.5, thickness = [0.3, 0.2], roll = 0.16, drop = null, seed = 0 }) {
  const tan = Math.tan(pitch), cos = Math.cos(pitch);
  const cx = length / 2, cz = span / 2;
  const a = length / 2 + overhang, b = span / 2 + overhang;
  const ye = eave - overhang * tan;
  const yr = eave + (span / 2) * tan;
  const r = Math.max(0, a - b);
  const E = [V3(cx - a, ye, cz - b), V3(cx + a, ye, cz - b), V3(cx + a, ye, cz + b), V3(cx - a, ye, cz + b)];
  const R = [V3(cx - r, yr, cz), V3(cx + r, yr, cz)];
  const up = (p) => p.clone().setY(p.y + thatchAt(thickness, ye, yr, p.y, cos));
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
  const thatch = new THREE.BufferGeometry();
  thatch.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const ridge = [];
  if (roll > 0) {
    const sink = (p) => up(p).setY(up(p).y - roll * 0.45);
    if (r > 0.1) ridge.push(pole(sink(R[0]), sink(R[1]), roll, 8));
    // Hip rolls stop short of the eave corner, where the slab is thinnest.
    for (const [k, i] of [[0, 0], [1, 1], [1, 2], [0, 3]]) {
      const a = sink(R[k]), b = sink(E[i]);
      ridge.push(pole(a, b.clone().lerp(a, Math.min(0.5, 0.35 / a.distanceTo(b))), roll * 0.8, 8));
    }
  }
  const fringes = [];
  if (drop) {
    for (let i = 0; i < 4; i++) {
      const p = E[i], q = E[(i + 1) % 4];
      const out = V3((p.x + q.x) / 2 - cx, 0, (p.z + q.z) / 2 - cz).normalize();
      fringes.push(fringe(p, q, out, { drop, seed: seed * 4 + i }));
    }
  }
  return { thatch, ridge, fringes };
}

/**
 * The frame under a hipped roof: hip rafters from the corners to the ends
 * of a short ridge pole, common rafters square to each eave, cut where they
 * meet a hip.
 */
export function hipFrame({ length, span, eave, pitch, overhang = 0.5, spacing = 0.65, rafter = 0.1, ridgePole = 0.15 }) {
  const tan = Math.tan(pitch), cos = Math.cos(pitch);
  const cx = length / 2, cz = span / 2;
  const a = length / 2 + overhang, b = span / 2 + overhang;
  const r = Math.max(0, a - b);
  const rr = rafter / 2;
  // Height of the underside above a point at horizontal distance d inside the eave line.
  const under = (d) => eave + (d - overhang) * tan;
  const off = rr / cos;
  const out = [];
  const d0 = 0.08; // rafter feet just inside the thatch edge
  // Long slopes: rafters along z, at x positions.
  const nx = Math.max(1, Math.round((2 * a - 2 * d0) / spacing));
  for (let i = 1; i < nx; i++) {
    const x = cx - a + d0 + ((2 * a - 2 * d0) * i) / nx;
    const reach = Math.min(b, a - Math.abs(x - cx)); // horizontal run to the hip or ridge
    if (reach < 0.3) continue;
    for (const sz of [-1, 1]) {
      const p = (d) => V3(x, under(d) - off, cz + sz * (b - d));
      out.push(pole(p(d0), p(reach - (reach < b ? rr * 1.5 : -0.05)), rr));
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
      out.push(pole(p(d0), p(reach - rr * 1.5), rr));
    }
  }
  // Hips, a little stouter, and the ridge pole between them.
  const top = under(b) - off;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const foot = V3(cx + sx * (a - d0), under(d0) - off * 1.3, cz + sz * (b - d0));
    out.push(pole(foot, V3(cx + sx * r, top - off * 0.3, cz), rr * 1.3));
  }
  const rp = ridgePole / 2;
  if (r > 0.2) out.push(pole(V3(cx - r, top - off - rp, cz), V3(cx + r, top - off - rp, cz), rp, 8));
  return out;
}

/**
 * Infill on a flat wall head under a roof slope: a wedge along the wall from
 * `x0` to `x1` (along +x), rising from the outer top edge (z = `zo`) to the
 * rafters' underside over the inner face (`zo + dz * width`), so the rafters
 * bear on it. Building frame.
 */
export function wallHead({ x0, x1, zo, dz, width, eave, pitch, rafter = 0.1 }) {
  const rise = width * Math.tan(pitch) - rafter / Math.cos(pitch);
  const P = (x, z, y) => V3(x, y, z);
  const zi = zo + dz * width;
  const tri = (x) => [P(x, zo, eave - 0.02), P(x, zi, eave - 0.02), P(x, zi, eave + rise)];
  const [a0, a1, a2] = tri(x0), [b0, b1, b2] = tri(x1);
  return fromTriangles([a0, a1, a2, b0, b2, b1, a0, b0, b1, a0, b1, a1, a1, b1, b2, a1, b2, a2, a0, a2, b2, a0, b2, b0]);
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
