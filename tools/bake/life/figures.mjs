// People and animals for the life layer, each built in its own frame like
// the objects in ./objects.mjs: origin on the ground under the figure, y up,
// +z the way it faces, +x its left.
//
// A person is a posed skeleton in units of stature (joint angles per pose,
// forward kinematics, then set down so the lowest point touches the ground)
// dressed after Cobo's measurements: the man's sleeveless tunic to just above
// the knee and his cloak, the woman's wrapped dress to the ankles, belt and
// shawl, both in sandals. Postures follow Guaman Poma's drawings: the
// spinner walking with distaff and spindle (p. 227), the kneeling weaver
// (p. 217), the bundle carried on the back tied across the chest (p. 1157),
// the soldier with mace and shield (p. 196). Animals are built from measured
// proportions (src/shared/params/animals.js).

import * as THREE from 'three';
import { ANIMALS, PEOPLE, values } from '../../../src/shared/params/index.js';
import { ellipsoid, paint, urpu } from './objects.mjs';
import { surface, cloth as clothSheets, rowsWith, hull2, rayHull, folds, gauss, smooth } from './cloth.mjs';

const P = values(PEOPLE);
const A = values(ANIMALS);
const TAU = Math.PI * 2;
const D = Math.PI / 180;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const scale = (c, k) => c.map((v) => v * k);
const UP = v3(0, 1, 0);

/** A tapered cylinder from a to b, overlapping its neighbours by its radii. */
function limb(a, b, r0, r1, color, seg = 5) {
  const d = b.clone().sub(a);
  const L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L + r0 + r1, seg, 1, true).translate(0, (L + r1 - r0) / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(a.x, a.y, a.z);
  return paint(g, color);
}

/** An ellipsoid with its y axis along `dir`. */
function blob(c, r, dir, color, seg = 6) {
  const g = ellipsoid(r[0], r[1], r[2], color, seg);
  if (dir) g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
  return g.translate(c.x, c.y, c.z);
}

/** A tube through horizontal elliptical rings, bottom to top; angle 0 faces +z. */
function tube(rings, seg, color, { capTop = false } = {}) {
  const pos = [];
  for (const r of rings) for (let k = 0; k < seg; k++) {
    const a = (k / seg) * TAU;
    pos.push(r.c.x + r.rx * Math.sin(a), r.c.y, r.c.z + r.rz * Math.cos(a));
  }
  const index = [];
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) {
    const a = i * seg + k, b = i * seg + ((k + 1) % seg), c = a + seg, d = b + seg;
    index.push(a, b, c, b, d, c);
  }
  if (capTop) {
    const top = rings.at(-1).c, base = (rings.length - 1) * seg, ci = pos.length / 3;
    pos.push(top.x, top.y + 0.01, top.z);
    for (let k = 0; k < seg; k++) index.push(base + k, base + ((k + 1) % seg), ci);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return paint(g, color);
}

/** A two-sided sheet from a grid of points (rows of columns). */
function sheet(grid, color, offset = 0.004) {
  const rows = grid.length, cols = grid[0].length;
  const make = (flip) => {
    const pos = grid.flat().flatMap((p) => [p.x, p.y, p.z]);
    const index = [];
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      if (flip) index.push(a, b, c, b, d, c); else index.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    if (flip) { // pull the inner face in along its normals
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i++) p[i] += n[i] * offset;
    }
    return paint(g, color);
  };
  return [make(false), make(true)];
}

// --- Poses --------------------------------------------------------------------
// Angles in degrees: lean (torso forward), per side [left, right]: hip
// [flex, abduction], knee flex, shoulder [flex, abduction], elbow flex;
// head pitch. `point`: feet pointed back (kneeling).
const pose = (o) => ({ lean: 2, hip: [[0, 3], [0, 3]], knee: [2, 2], shoulder: [[4, 7], [4, 7]], elbow: [12, 12], head: 0, point: false, ...o });
export const POSES = {
  stand: pose({}),
  talk: pose({ shoulder: [[4, 7], [38, 10]], elbow: [12, 55], head: -4 }),
  walk: pose({ lean: 4, hip: [[22, 2], [-14, 2]], knee: [8, 28], shoulder: [[-16, 6], [18, 6]], elbow: [12, 28] }),
  stride: pose({ lean: 6, hip: [[28, 2], [-20, 2]], knee: [6, 36], shoulder: [[-20, 6], [24, 6]], elbow: [20, 40] }),
  carry: pose({ lean: 16, hip: [[18, 3], [-12, 3]], knee: [12, 26], shoulder: [[30, 14], [30, 14]], elbow: [105, 105], head: -10 }),
  spin: pose({ shoulder: [[28, 14], [22, 8]], elbow: [100, 50], head: 6 }),
  spinWalk: pose({ lean: 4, hip: [[18, 2], [-12, 2]], knee: [8, 24], shoulder: [[28, 14], [22, 8]], elbow: [100, 50], head: 6 }),
  // Kneeling only to work (sorting, tending a fire): leaning in, hands down.
  kneel: pose({ lean: 32, hip: [[64, 8], [64, 8]], knee: [150, 150], point: true, shoulder: [[58, 10], [50, 10]], elbow: [12, 20], head: 16 }),
  weave: pose({ lean: 18, hip: [[55, 10], [55, 10]], knee: [145, 145], point: true, shoulder: [[48, 10], [48, 10]], elbow: [35, 35], head: 18 }),
  grind: pose({ lean: 42, hip: [[38, 10], [38, 10]], knee: [128, 128], point: true, shoulder: [[72, 6], [72, 6]], elbow: [8, 8], head: 10 }),
  // Women sit low on their heels, knees together, hands in the lap; men at
  // rest squat (Guaman Poma's seated figures; the people note).
  sit: pose({ lean: 8, hip: [[86, 4], [86, 4]], knee: [168, 168], point: true, shoulder: [[14, 10], [10, 10]], elbow: [62, 70], head: 10 }),
  // Seated on a low stool (the duho), knees up, hands on the knees.
  perch: pose({ lean: 10, hip: [[96, 12], [96, 12]], knee: [118, 118], shoulder: [[34, 12], [30, 12]], elbow: [40, 46], head: 6 }),
  squat: pose({ lean: 30, hip: [[100, 22], [100, 22]], knee: [150, 150], shoulder: [[52, 12], [40, 12]], elbow: [20, 30], head: 14 }),
  guard: pose({ shoulder: [[4, 7], [16, 10]], elbow: [12, 78] }),
  // At the meal, sitting low: a dish in the left hand at the lap, the right
  // hand raised to the mouth (Cobo Bk. 14 ch. 5: knees drawn up, on the ground).
  eat: pose({ lean: 12, hip: [[86, 4], [86, 4]], knee: [168, 168], point: true, shoulder: [[30, 12], [40, 18]], elbow: [70, 128], head: 14 }),
  // Kneeling up to hand a dish across, the right arm out.
  serve: pose({ lean: 14, hip: [[40, 8], [40, 8]], knee: [130, 130], point: true, shoulder: [[24, 10], [62, 10]], elbow: [40, 18], head: 10 }),
  // Sitting low with both hands working in front, at the ground or a cloth:
  // shelling, sorting, rocking a cradle.
  work: pose({ lean: 34, hip: [[88, 10], [88, 10]], knee: [165, 165], point: true, shoulder: [[54, 10], [60, 12]], elbow: [24, 30], head: 22 }),
  // Standing bent at the hips to the ground: spreading grain, sweeping.
  stoop: pose({ lean: 58, hip: [[20, 6], [8, 6]], knee: [18, 8], shoulder: [[70, 8], [60, 8]], elbow: [10, 20], head: -18 }),
};

/** Joint positions of a pose for proportions `b` (units of stature), before grounding. */
function skeleton(ps, b) {
  const r = (x) => x * D;
  const lean = r(ps.lean);
  const T = v3(0, Math.cos(lean), Math.sin(lean));
  const back = v3(0, Math.sin(lean), -Math.cos(lean));
  const pelvis = v3(0, b.leg, 0);
  const neck = pelvis.clone().addScaledVector(T, b.torso);
  const J = { T, back, pelvis, neck, legs: [], arms: [] };
  for (const [i, side] of [[0, 1], [1, -1]]) {
    const [f, ab] = ps.hip[i].map(r);
    const hip = pelvis.clone().add(v3(side * b.hipW, 0, 0));
    const td = v3(side * Math.sin(ab), -Math.cos(f) * Math.cos(ab), Math.sin(f) * Math.cos(ab)).normalize();
    const knee = hip.clone().addScaledVector(td, b.thigh);
    const a = f - r(ps.knee[i]);
    const sd = v3(side * Math.sin(ab) * 0.5, -Math.cos(a), Math.sin(a)).normalize();
    const ankle = knee.clone().addScaledVector(sd, b.shin);
    const fd = ps.point ? sd.clone().setY(Math.min(sd.y, 0) * 0.3).normalize() : v3(side * 0.12, Math.min(0, Math.sin(a)) * 0.5, 1).normalize();
    J.legs.push({ hip, knee, ankle, toe: ankle.clone().addScaledVector(fd, b.foot * 0.75), heel: ankle.clone().addScaledVector(fd, -b.foot * 0.25), fd });
    const [s, sa] = ps.shoulder[i].map(r);
    const sh = neck.clone().addScaledVector(T, -b.shDrop).add(v3(side * b.shW, 0, 0));
    const ud = v3(side * Math.sin(sa), -Math.cos(s) * Math.cos(sa), Math.sin(s) * Math.cos(sa)).normalize();
    const elbow = sh.clone().addScaledVector(ud, b.upper);
    const c = s + r(ps.elbow[i]);
    const fdA = v3(side * Math.sin(sa) * 0.6, -Math.cos(c), Math.sin(c)).normalize();
    const wrist = elbow.clone().addScaledVector(fdA, b.fore);
    J.arms.push({ sh, elbow, wrist, hand: wrist.clone().addScaledVector(fdA, b.hand * 0.5), dir: fdA });
  }
  const hp = lean + r(ps.head);
  J.headDir = v3(0, Math.cos(hp), Math.sin(hp));
  J.head = neck.clone().addScaledVector(T, 0.012).addScaledVector(J.headDir, b.head[1] * 1.05);
  return J;
}

function proportions(stature, female, child) {
  // Children (t up to 1) have larger heads and shorter legs.
  const t = child ? Math.min(1, Math.max(0, (1.55 - stature) / 0.75)) : 0;
  const hk = 1 + 0.6 * t, lk = 1 - 0.12 * t;
  return {
    leg: 0.53 * lk, thigh: 0.245 * lk, shin: 0.245 * lk, foot: 0.15, torso: 0.33 * (1 - 0.1 * t), shDrop: 0.045,
    shW: (female ? 0.1 : 0.115) * (1 - 0.1 * t), hipW: female ? 0.06 : 0.055, upper: 0.18 * lk, fore: 0.15 * lk, hand: 0.06,
    head: [0.052 * hk, 0.07 * hk, 0.064 * hk], limb: 0.032, female,
  };
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
/** A commoner's garment: undyed wool in its natural colours (Rowe 1946). */
const cloth = (rng, list = P.cloth.undyed) => scale(pick(rng, list), 0.85 + 0.25 * rng());
/** A whole garment in a dyed ground, its chroma muted towards grey. */
function mute(c, k = P.cloth.groundChroma) {
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return c.map((v) => l + (v - l) * k);
}
const tri = (rng) => rng() + rng() - 1; // triangular, -1..1

/** A pose varied for one person: joints a few degrees off, the head turned, the old stooped. */
function vary(ps, rng, old) {
  const [j, turn] = P.poseJitter;
  const d = (x, k = 1) => x + tri(rng) * j * k;
  const q = {
    ...ps,
    lean: d(ps.lean) + (old ? 8 : 0),
    hip: ps.hip.map(([f, a]) => [d(f), d(a, 0.5)]),
    knee: ps.knee.map((k) => Math.max(0, d(k) + (old ? 6 : 0))),
    shoulder: ps.shoulder.map(([f, a]) => [d(f, 2), Math.max(3, d(a))]),
    elbow: ps.elbow.map((e) => Math.max(4, d(e, 2.5))),
    head: d(ps.head, 1.5) - (old ? 6 : 0),
    turn: tri(rng) * turn,
  };
  return q;
}

/** A tube along a path, rings perpendicular to it; `aspect` [a, b] flattens the rings, `side` orients their first axis. */
function along(pts, rad, seg, colour, { side = null, aspect = [1, 1], cap = false, capBottom = false, phase = 0 } = {}) {
  const rows = pts.map((p, i) => {
    const t = (i === 0 ? pts[1].clone().sub(pts[0]) : i === pts.length - 1 ? p.clone().sub(pts[i - 1]) : pts[i + 1].clone().sub(pts[i - 1])).normalize();
    const a = (side ?? (Math.abs(t.y) < 0.9 ? UP : v3(1, 0, 0))).clone();
    a.addScaledVector(t, -a.dot(t));
    if (a.lengthSq() < 1e-8) a.set(0, 0, 1).addScaledVector(t, -t.z);
    a.normalize();
    const bv = t.clone().cross(a);
    return Array.from({ length: seg }, (_, k) => {
      const f = (k / seg) * TAU + phase;
      return p.clone().addScaledVector(a, Math.cos(f) * rad[i] * aspect[0]).addScaledVector(bv, Math.sin(f) * rad[i] * aspect[1]);
    });
  });
  return surface(rows, typeof colour === 'function' ? colour : () => colour, { closed: true, cap, capBottom });
}

// The head is a surface in its own frame (origin at its centre, y up, +z the
// face), rows and columns densest over the face. Polar angle θ from the
// crown; the face is laid out by the usual canons: the eyes at half the
// head's height, the base of the nose halfway from the eyes to the chin, the
// mouth a third of the way from the nose to the chin. Its radius carries
// the forehead, brow ridge, eye sockets, the nose (bridge, tip, wings), the
// broad cheekbones, lips, chin, jaw angle and the full back of the skull;
// hair is the same surface pushed out and coloured.
const HALF_PHI = [0.1, 0.2, 0.31, 0.43, 0.56, 0.7, 0.86, 1.05, 1.28, 1.55, 1.9, 2.4];
const PHI = [0, ...HALF_PHI, Math.PI, ...HALF_PHI.slice().reverse().map((a) => TAU - a)];
const [CHIN, MOUTH, NOSE, EYE, BROW] = [147, 125, 107, 88, 75];
const NOSE_BASE = 114;
const THETA = [170, 158, 151, 146, 140, 134, 129, 125, 121, 117, 113, 109, 104, 98, 92, 88, 83, 77, 69, 56, 38, 16].map((d) => d * D);
const [EYE_A, CHEEK_A] = [0.43, 0.9];

function headSurface(hr, o) {
  const { skin, hair, hairLine, hairDepth, ears, fullFace } = o;
  const [hx, hy, hz] = hr;
  const pt = (th, ph, lift = 0) => {
    const a = ph > Math.PI ? ph - TAU : ph; // signed, 0 = front
    const sa = Math.abs(a);
    const front = Math.max(0, Math.cos(a)), back = Math.max(0, -Math.cos(a)), side = Math.sin(sa);
    const td = th / D;
    let x = hx * Math.sin(th) * Math.sin(ph), y = hy * Math.cos(th), z = hz * Math.sin(th) * Math.cos(ph);
    // The lower face: the jaw narrower than the cranium, the chin narrower
    // still; the jaw angle kept out at the sides until it turns in under the
    // ear; the underside of the jaw drawn up towards the neck.
    const jaw = smooth(100, 150, td);
    x *= (1 - 0.1 * jaw - 0.2 * jaw * front * front) * (1 - 0.06 * gauss(sa - 1.15, 0.3) * gauss(td - 78, 12)); // temples
    x *= 1 - 0.28 * smooth(138, 162, td) * side;
    // Cheekbones broaden the face below the eyes.
    x *= 1 + 0.05 * gauss(td - 98, 10) * gauss(sa - 1.0, 0.45);
    if (z < 0) z *= (1 + 0.1 * smooth(30, 95, td) * (1 - jaw)) * (1 - 0.5 * smooth(108, 165, td) * back); // full occiput, the nape tucked in
    else {
      z *= 1 - 0.12 * smooth(0.3, 1.2, sa) * smooth(55, 120, td); // the face flatter than the skull
      // The mouth and chin come forward under the nose, as the jaw and teeth
      // carry them; the polar layout alone would set them far back.
      z *= 1 + 0.36 * smooth(100, 146, td) * (1 - smooth(150, 170, td)) * front * front;
    }
    if (td > 132) y *= 1 - 0.26 * smooth(132, 172, td) * (1 - 0.55 * front);
    if (td < 80) y *= 1 - 0.07 * smooth(80, 0, td); // the vault lower than an ellipsoid's
    if (td > 105) y *= 1 + 0.07 * smooth(105, 150, td) * front; // the face long below the nose
    let dz = 0;
    if (fullFace) {
      const g = gauss;
      dz += 0.05 * g(td - BROW, 7) * g(a, 0.8); // brow ridge
      dz -= 0.03 * g(td - 84, 4) * g(a, 0.12); // the root of the nose
      dz -= 0.075 * g(td - EYE, 7) * g(sa - EYE_A, 0.2); // eye sockets
      dz += 0.035 * g(td - EYE - 1, 3.5) * g(sa - EYE_A, 0.11); // the eyeball and lids
      // The nose: a bridge rising from between the eyes to the tip, narrow
      // above and widening to the wings, then turning back under the tip.
      const ridge = (0.03 + 0.2 * smooth(84, 105, td)) * (1 - smooth(104, NOSE_BASE + 1, td));
      dz += ridge * g(a, 0.06 + 0.08 * smooth(92, 108, td));
      dz += 0.11 * g(td - (NOSE_BASE - 3), 4) * g(sa - 0.16, 0.09); // the wings
      dz += 0.06 * g(td - 98, 9) * g(sa - CHEEK_A, 0.3); // cheekbones
      dz -= 0.025 * g(td - 118, 7) * g(sa - 0.32, 0.09); // the folds from the nose to the mouth
      dz += 0.05 * g(td - 120, 4) * g(a, 0.3); // upper lip
      dz -= 0.03 * g(td - MOUTH, 2.2) * g(a, 0.28); // the line of the mouth
      dz += 0.045 * g(td - 129, 3.5) * g(a, 0.26); // lower lip
      dz -= 0.035 * g(td - 135, 4) * g(a, 0.4); // the hollow above the chin
      dz += 0.085 * g(td - 143, 7) * g(a, 0.38); // chin
    }
    const p = v3(x, y, z + hz * dz * front);
    if (ears) { const e = gauss(td - 101, 9) * gauss(sa - Math.PI / 2 - 0.08, 0.2); p.x += Math.sign(x) * hx * 0.16 * e; }
    const n = v3(x / (hx * hx), y / (hy * hy), z / (hz * hz)).normalize();
    return p.addScaledVector(n, lift);
  };
  // Hair line by angle from the front: fringe at the forehead, lower at the sides and back.
  const line = (ph) => { const a = Math.abs(ph > Math.PI ? ph - TAU : ph); return hairLine[0] + (hairLine[1] - hairLine[0]) * smooth(0.35, 1.5, a) + (hairLine[2] - hairLine[1]) * smooth(1.6, 2.8, a); };
  const isHair = (th, ph) => th / D < line(ph);
  // Hair stands off the scalp, most at its cut edge (a bob hangs).
  const depth = (th, ph) => (isHair(th, ph) ? hairDepth[0] + (hairDepth[1] - hairDepth[0]) * smooth(30, line(ph), th / D) : 0);
  const rows = THETA.map((th) => PHI.map((ph) => pt(th, ph, depth(th, ph))));
  const lips = mul(skin, [0.82, 0.66, 0.64]), warm = mul(skin, [1.05, 0.95, 0.92]);
  const colour = (i, j) => {
    const th = THETA[i], ph = PHI[j], td = th / D;
    const a = ph > Math.PI ? ph - TAU : ph, sa = Math.abs(a);
    if (isHair(th, ph)) return o.part && a === 0 && td > 25 && td < 55 ? mix(hair, skin, 0.3) : hair;
    if (fullFace && td > 118 && td < 131 && sa < 0.25) return lips;
    if (fullFace && Math.abs(td - 100) < 6 && Math.abs(sa - CHEEK_A) < 0.2) return warm;
    return skin;
  };
  return { geometry: surface(rows, colour, { closed: true, cap: true }), pt, depth }; // open below, inside the neck
}

const mul = (a, b) => a.map((v, i) => v * b[i]);

/**
 * A garment hanging from a top ring to a hem: each row the convex hull of
 * what it covers above that height (the hips, the legs, a load), eased and
 * folded, flaring towards an uneven hem. Rows are given as v in [0, 1] from
 * the top; the top rows tilt with the torso. Columns `seg`, from the front.
 */
function hang({ top, axis, rx, rzf, rzb, hemY, discs, seg, vs, ease, flare, fold, amp, sideways = 0, uneven, colour, faceted = false, arc = null }) {
  const tilt = new THREE.Quaternion().setFromUnitVectors(UP, axis);
  const I = new THREE.Quaternion();
  const topPts = [];
  for (let k = 0; k < 12; k++) { const f = (k / 12) * TAU; topPts.push([top.x + Math.sin(f) * rx, top.z + Math.cos(f) * (Math.cos(f) > 0 ? rzf : rzb)]); }
  const rows = [];
  for (let i = vs.length - 1; i >= 0; i--) { // bottom row first
    const v = vs[i];
    const y = top.y + (hemY - top.y) * v;
    const pts = [...topPts];
    for (const d of discs) if (d.p.y + d.r > y + 0.005) for (let k = 0; k < 8; k++) { const f = (k / 8) * TAU; pts.push([d.p.x + Math.sin(f) * d.r, d.p.z + Math.cos(f) * d.r]); }
    const H = hull2(pts);
    const cx = H.reduce((s, p) => s + p[0], 0) / H.length, cz = H.reduce((s, p) => s + p[1], 0) / H.length;
    const w = smooth(0, 0.35, v);
    const ox = top.x + (cx - top.x) * w, oz = top.z + (cz - top.z) * w;
    const q = I.clone().slerp(tilt, 1 - smooth(0, 0.3, v));
    const cols = arc ? arc(v) : null;
    rows.push(Array.from({ length: arc ? cols.length : seg }, (_, j) => {
      const f = arc ? cols[j] : (j / seg) * TAU;
      const dx = Math.sin(f), dz = Math.cos(f);
      let r = rayHull(H, ox, oz, dx, dz) + ease;
      r *= 1 + flare * v;
      r += amp * Math.pow(v, 0.8) * fold(f) * (1 - sideways + sideways * Math.abs(dx));
      const hy = v === 1 ? uneven(f) : uneven(f) * Math.pow(v, 6);
      const off = v3(dx * r, 0, dz * r).applyQuaternion(q);
      return v3(ox + off.x, y + off.y + hy, oz + off.z);
    }));
  }
  return surface(rows, (i, j) => colour(vs[vs.length - 1 - i], arc ? arc(vs[vs.length - 1 - i])[j] : (j / seg) * TAU), { closed: !arc, faceted });
}

/**
 * A person. `o`: { sex: 'man'|'woman', child, old, stature, pose, rng, role,
 * load: 'bundle'|'baby'|'sack'|null, shawl, cloak, spinning, hold }.
 * `hold(left, right)`: geometries for what the hands carry, given the hand
 * positions in the figure's frame (a dish, a cob, a cup).
 * Returns geometries in the figure's frame.
 */
export function person(o) {
  const rng = o.rng;
  const female = o.sex === 'woman';
  const S = o.stature;
  const b = proportions(S, female, o.child);
  const ps = vary(POSES[o.pose] ?? POSES.stand, rng, o.old);
  const J = skeleton(ps, b);
  // Set down: lowest of soles, knees and the seat touches the ground.
  const lows = [...J.legs.flatMap((l) => [l.toe.y - 0.02, l.heel.y - 0.025, l.knee.y - b.limb, l.ankle.y - b.limb * 0.8]), J.pelvis.y - 0.07];
  // On a seat (`o.seat`, its height in metres) the seat bears the pelvis.
  const drop = o.seat != null ? J.pelvis.y - 0.07 - o.seat / S : Math.min(...lows);
  const s = (v) => v3(v.x * S, (v.y - drop) * S, v.z * S);
  const out = [];
  const official = o.role === 'official', soldier = o.role === 'soldier';
  const working = ['kneel', 'weave', 'grind', 'squat'].includes(o.pose);

  // Body and colour of this person.
  const girth = 1 + tri(rng) * P.build * (o.child ? 0.5 : 1);
  const [t0, t1] = P.skinTone;
  const tone = t0 + (t1 - t0) * rng(), warm = 1 + tri(rng) * 0.06;
  const skin = mul(P.skin, [tone * warm, tone, tone / warm]);
  const grey = o.old && rng() < 0.8;
  const hair = scale(grey ? P.hairGrey : P.hair, 0.85 + 0.3 * rng());
  const k = (S / (female ? 1.48 : 1.57)) * girth; // garment and body radii, metres for a mean adult
  const kc = o.child ? 1.12 : 1; // children are stockier for their height
  const lr = b.limb * S * girth;

  // Cloth. The ground stays undyed; dye goes to bands, belts, head cloths and stripes.
  const [creamW, fawnW, brownW, darkW, greyW] = P.cloth.undyed;
  // Women's dresses are not cream; men's tunics are rarely fawn, which reads as bare skin at a distance.
  const base = cloth(rng, female ? [fawnW, brownW, darkW, greyW] : [creamW, brownW, darkW, greyW, rng() < 0.3 ? fawnW : brownW]);
  const accent = scale(pick(rng, P.cloth.dyed), 0.9 + 0.2 * rng());
  const accent2 = scale(pick(rng, P.cloth.dyed.filter((c) => c !== accent)), 0.9 + 0.2 * rng());
  const cream = scale(P.cloth.undyed[0], 0.95);
  const [checkShare, square] = P.eliteTunic;
  const elite = official || soldier;
  const checker = soldier || (official && rng() < checkShare);
  const dark = [0.02, 0.016, 0.014];
  const ground = official && !checker ? mute(pick(rng, [P.cloth.dyed[0], P.cloth.dyed[2], P.cloth.dyed[3]])) : checker ? cream : base;

  const T = J.T, F = v3(1, 0, 0).cross(T), X = v3(1, 0, 0);
  const pel = s(J.pelvis), nk = s(J.neck);
  const at = (t) => pel.clone().lerp(nk, t);
  const L = nk.distanceTo(pel);
  const shL = s(J.arms[0].sh), shR = s(J.arms[1].sh);

  // --- Torso: the dress above the belt, or the tunic over the shoulders. ---
  // Rings across the torso [t, rx, rz front, rz back] (metres for a mean adult).
  const torsoRings = female
    ? [[-0.08, 0.165, 0.105, 0.115], [0.25, 0.13, 0.09, 0.088], [0.55, 0.136, 0.105, 0.085], [0.76, 0.15, 0.09, 0.082], [0.89, 0.138, 0.068, 0.068], [0.98, 0.07, 0.055, 0.055], [1.04, 0.046, 0.044, 0.044]]
    : [[-0.08, 0.17, 0.12, 0.125], [0.36, 0.166, 0.114, 0.112], [0.62, 0.172, 0.115, 0.106], [0.76, 0.17, 0.104, 0.098], [0.87, 0.15, 0.09, 0.088], [0.95, 0.115, 0.072, 0.072], [1.03, 0.056, 0.05, 0.05]];
  const tseg = elite ? 20 : o.child ? 10 : 12;
  // The tunic is woven wider than the shoulders and falls over the upper
  // arms: rows of the tunic take in the arm wherever they cross it (the arm as
  // spheres along its upper third), and end a little below.
  // The woman's dress, pinned on the shoulders, covers the shoulder joint.
  const armBalls = J.arms.flatMap((a) => {
    const [sh, el] = [a.sh, a.elbow].map(s);
    return (female ? [0, 0.1] : [0, 0.15, 0.3, 0.42]).map((u) => ({ p: sh.clone().lerp(el, u), r: lr * 1.12 + 0.012 * k }));
  });
  // Elite tunics: the yoke (inverted triangle, or the checkerboard's solid
  // yoke) at the neck and, on the tocapu design, a band of squares at the waist.
  const yokeC = checker ? P.cloth.dyed[0] : P.cloth.dyed[2];
  const tocapu = [P.cloth.dyed[0], dark, cream, P.cloth.dyed[2], P.cloth.dyed[3]];
  const tunicAt = (t, f, y) => { // colour of an elite tunic at torso height t, angle f, world height y
    if (t > 0.6 && Math.abs(Math.sin(f)) < (t - 0.6) * 1.6) return yokeC; // front and back
    if (checker) return (Math.floor((f / TAU) * tseg) + Math.floor(y / (square * k))) % 2 ? dark : cream;
    if (t > 0.06 && t < 0.24) return tocapu[(Math.floor((f / TAU) * tseg) * 3 + (t > 0.15 ? 1 : 0)) % tocapu.length];
    return ground;
  };
  {
    let rings = torsoRings;
    if (elite) { // denser rows for the pattern
      const ts = []; for (let t = -0.08; t < 0.9; t += checker ? (square * k) / L : 0.09) ts.push(t);
      if (!checker) ts.push(0.06, 0.15, 0.24);
      ts.push(0.9, 0.97, 1.03); ts.sort((a, c) => a - c);
      const lerpRing = (t) => { const i = Math.max(1, rings.findIndex((r) => r[0] >= t)); const [a, c] = [rings[i - 1], rings[i] ?? rings[i - 1]]; const u = c[0] === a[0] ? 0 : (t - a[0]) / (c[0] - a[0]); return a.map((x, m) => x + (c[m] - x) * u); };
      rings = ts.map(lerpRing);
    }
    const rows = rings.map(([t, rx, rzf, rzb]) => {
      const c = at(t);
      const pts = [];
      for (let m = 0; m < 16; m++) {
        const f = (m / 16) * TAU, sn = Math.sin(f), cs = Math.cos(f);
        const bx = Math.sign(sn) * Math.pow(Math.abs(sn), 0.85); // a little square in plan
        pts.push([bx * rx * k * kc, cs * (cs > 0 ? rzf : rzb) * k * kc]);
      }
      for (const d of armBalls) {
        const q = d.p.clone().sub(c), h = q.dot(T); // height of the ball's centre above the row
        const r = h > 0 ? (h < 0.03 * S ? d.r : 0) : Math.sqrt(Math.max(0, d.r * d.r - h * h));
        if (r > 0.005) for (let m = 0; m < 8; m++) { const f = (m / 8) * TAU; pts.push([q.dot(X) + Math.sin(f) * r, q.dot(F) + Math.cos(f) * r]); }
      }
      const H = hull2(pts);
      return Array.from({ length: tseg }, (_, j) => {
        const f = (j / tseg) * TAU, r = rayHull(H, 0, 0, Math.sin(f), Math.cos(f));
        return c.clone().addScaledVector(X, Math.sin(f) * r).addScaledVector(F, Math.cos(f) * r);
      });
    });
    const colour = elite
      ? (i, j) => tunicAt((rings[i][0] + rings[i + 1][0]) / 2, ((j + 0.5) / tseg) * TAU, (rows[i][j].y + rows[i + 1][j].y) / 2)
      : () => ground;
    out.push(surface(rows, colour, { closed: true, faceted: elite }));
  }
  // The woman's belt (chumpi): broad, thick, patterned, wound many times round the waist.
  if (female) {
    const w = (P.belt * k) / L / 2, tc = 0.3;
    const ts = [tc - w, tc - w * 0.35, tc + w * 0.35, tc + w];
    const motif = rng() < 0.5 ? cream : accent2;
    const rows = ts.map((t) => {
      const c = at(t);
      return Array.from({ length: 10 }, (_, j) => { const f = (j / 10) * TAU; return c.clone().addScaledVector(X, Math.sin(f) * 0.142 * k * kc).addScaledVector(F, Math.cos(f) * 0.1 * k * kc); });
    });
    out.push(surface(rows, (i, j) => (i === 1 || i === 2 ? ((j + i) % 2 ? motif : accent) : scale(accent, 0.75)), { closed: true }));
  }

  // --- The skirt of the dress or tunic. ---
  const legDiscs = [];
  for (const l of J.legs) {
    const [hip, knee, ankle] = [l.hip, l.knee, l.ankle].map(s);
    const n = female ? 10 : 5;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      if (female) { const p = u < 0.5 ? hip.clone().lerp(knee, u * 2) : knee.clone().lerp(ankle, u * 2 - 1); legDiscs.push({ p, r: (u < 0.5 ? 0.075 - 0.08 * u : 0.04 - 0.03 * (u - 0.5)) * k }); }
      else legDiscs.push({ p: hip.clone().lerp(knee, u), r: (0.075 - 0.022 * u) * k }); // to the knee: kneeling, the tunic covers it
    }
    // Kneeling or sitting on the heels, the man's tunic settles over the
    // folded legs: the shins under it join what it covers.
    if (!female && ps.knee[J.legs.indexOf(l)] > 100) for (let i = 1; i <= 4; i++) legDiscs.push({ p: knee.clone().lerp(ankle, i / 4), r: (0.05 - 0.012 * (i / 4)) * k });
  }
  const shoulderY = Math.max(shL.y, shR.y);
  const fall = female ? 0.785 * S : (P.tunic[1] - 0.02) * (S / 1.57) * (o.child ? 1.1 : 1);
  // The hem falls the garment's length below the shoulders: to the ground when seated or squatting.
  const hemY = Math.max(0.012 * S, shoulderY - fall);
  {
    const t0 = female ? 0.22 : 0.05;
    const top = at(t0);
    const r0 = torsoRings.find((r) => r[0] >= t0) ?? torsoRings[1];
    const hemBand = female ? rng() < 0.3 : elite ? !checker : rng() < P.tunicEdge;
    const bandC = female ? scale(base, 0.6) : elite ? yokeC : accent;
    const bw = 0.025 * S / Math.max(0.2, top.y - hemY);
    const fold = folds(rng, female ? 7 : 6, female ? 10 : 8);
    const unevenF = folds(rng, 2, 4);
    let vs = rowsWith(female ? [0, 0.35, 1] : [0, 0.45, 1], hemBand ? [1 - bw] : []);
    if (checker) { vs = []; const n = Math.max(3, Math.round((top.y - hemY) / (square * k))); for (let i = 0; i <= n; i++) vs.push(i / n); }
    const g = hang({
      top, axis: T, rx: r0[1] * k * kc, rzf: r0[2] * k * kc, rzb: r0[3] * k * kc, hemY, discs: legDiscs,
      seg: checker ? 24 : o.child ? 12 : 14, vs, ease: (female ? 0.018 : 0.014) * k, flare: female ? 0.08 : 0.06,
      fold, amp: (female ? 0.02 : 0.014) * k, sideways: female ? 0.2 : 0.6,
      uneven: (f) => unevenF(f) * 0.008 * S, faceted: checker,
      colour: (v) => (hemBand && v > 1 - bw ? bandC : ground),
    });
    if (checker) { // faceted: colour each quad by its centre
      const P2 = g.attributes.position.array, C2 = g.attributes.color.array;
      for (let q = 0; q < P2.length / 12; q++) {
        let x = 0, y = 0, z = 0; for (let m = 0; m < 4; m++) { x += P2[q * 12 + m * 3]; y += P2[q * 12 + m * 3 + 1]; z += P2[q * 12 + m * 3 + 2]; }
        const f = (Math.atan2(x / 4, z / 4) + TAU) % TAU, c = (Math.floor((f / TAU) * 24) + Math.floor(y / 4 / (square * k))) % 2 ? dark : cream;
        for (let m = 0; m < 4; m++) C2.set(c, q * 12 + m * 3);
      }
    }
    out.push(g);
  }
  // --- Limbs. ---
  for (const a of J.arms) {
    const [sh, el, wr] = [a.sh, a.elbow, a.wrist].map(s);
    // The arm starts inside the garment: under the man's tunic, which falls
    // over the upper arm, and under the dress at the woman's shoulder.
    out.push(along([sh.clone().lerp(el, female ? 0.04 : 0.2), sh.clone().lerp(el, 0.45), el, wr], [lr * 1.06, lr * 0.98, lr * 0.8, lr * 0.62], 6, skin));
    // A mitten hand, palm towards the body.
    const dir = a.dir.clone();
    const side = Math.sign(a.sh.x) || 1;
    const palmN = v3(-side, 0, 0).addScaledVector(dir, side * dir.x);
    if (palmN.lengthSq() < 0.05) palmN.set(0, 1, 0);
    palmN.normalize();
    const hs = S / 1.5;
    const h0 = wr, h1 = wr.clone().addScaledVector(dir, 0.04 * hs), h3 = wr.clone().addScaledVector(dir, 0.095 * hs);
    out.push(along([h0, h1, h3], [0.019 * hs, 0.024 * hs, 0.016 * hs], 5, skin, { side: palmN, aspect: [0.55, 1], cap: true }));
  }
  const [soleShare, rawhide] = P.usuta;
  const cord = rng() < 0.6 ? scale(pick(rng, P.cloth.undyed.slice(1)), 0.9) : accent;
  for (const l of J.legs) {
    const [hip, knee, ankle, toe, heel] = [l.hip, l.knee, l.ankle, l.toe, l.heel].map(s);
    // Legs: the man's bare from mid-thigh, the woman's from the ankle (seen as she walks).
    // Kneeling or squatting, the tunic covers the thigh to the knee.
    if (!female) out.push(along([hip.clone().lerp(knee, ps.knee[J.legs.indexOf(l)] > 100 ? 0.78 : 0.45), knee, knee.clone().lerp(ankle, 0.3), ankle.clone().lerp(knee, 0.08)], [lr * 1.3, lr * 1.0, lr * 1.12, lr * 0.66], 6, skin));
    else if (['walk', 'stride', 'carry', 'spinWalk'].includes(o.pose)) out.push(along([knee.clone().lerp(ankle, 0.55), ankle.clone().lerp(knee, 0.08)], [lr * 0.95, lr * 0.66], 6, skin));
    // The foot over the rawhide sole, the toes past its end; the cord across the instep.
    const fd = toe.clone().sub(heel);
    const len = fd.length(); fd.normalize();
    let up = UP.clone().addScaledVector(fd, -fd.y);
    if (ps.point) up = fd.clone().cross(X).normalize(); // sole up, foot pointed back
    up.normalize();
    const fs = S / 1.5;
    const sole = heel.clone().addScaledVector(up, -0.004 * fs);
    const fp = [0.02, 0.4, 0.96].map((u) => sole.clone().addScaledVector(fd, len * u));
    const fh = [0.028, 0.03, 0.01].map((h) => h * fs);
    const fw = [0.024, 0.034, 0.026].map((w) => w * fs);
    out.push(surface(fp.map((p, i) => Array.from({ length: 5 }, (_, j) => {
      const f = (j / 5) * TAU, c = Math.cos(f), sn = Math.sin(f);
      const lift = fh[i] * (0.5 + 0.5 * c) + 0.006 * fs; // flat below, domed above
      const side = fd.clone().cross(up).normalize();
      return p.clone().addScaledVector(up, lift).addScaledVector(side, sn * fw[i] * (c < 0 ? 1 : 0.85));
    })), (i, j) => (i === 1 && Math.cos((j / 5) * TAU) > 0 ? cord : skin), { closed: true, cap: true, capBottom: true }));
    // Sole: a thin slab, shorter than the foot.
    const side = fd.clone().cross(up).normalize();
    const s0 = sole.clone().addScaledVector(fd, -0.005 * fs), s1 = sole.clone().addScaledVector(fd, len * soleShare);
    const slab = [];
    for (const [p, w] of [[s0, 0.03 * fs], [s1, 0.038 * fs]]) slab.push([1, -1, -1, 1].map((sx, m) => p.clone().addScaledVector(side, sx * w).addScaledVector(up, m >= 2 ? 0.008 * fs : 0)));
    out.push(surface(slab, () => rawhide, { closed: true, cap: true, capBottom: true }));
  }

  // --- Head. ---
  const hc = s(J.head);
  const hr = b.head.map((v) => v * S);
  const bound = !o.child && rng() < P.annularHead;
  const shortHair = official || soldier || o.child;
  const [fringe, cut] = P.hairCut;
  const hairLine = female && !o.child ? [52, 118, 150] : official ? [60, 96, 112] : [fringe, cut, cut + 6];
  const hairDepth = female && !o.child ? [0.004 * S, 0.007 * S] : shortHair ? [0.004 * S, 0.006 * S] : [0.006 * S, 0.012 * S];
  const head = headSurface([hr[0], hr[1] * (bound ? 1.1 : 1), hr[2] * (bound ? 1.06 : 1)], { skin, hair, hairLine, hairDepth, ears: official, fullFace: true, part: female && !o.child });
  const hq = new THREE.Quaternion().setFromUnitVectors(UP, J.headDir);
  hq.premultiply(new THREE.Quaternion().setFromAxisAngle(J.headDir, ps.turn * D));
  if (bound) hq.multiply(new THREE.Quaternion().setFromAxisAngle(X, -0.3));
  const toWorld = (g) => g.applyQuaternion(hq).translate(hc.x, hc.y, hc.z);
  const headPt = (th, ph, lift) => head.pt(th, ph, lift).applyQuaternion(hq).add(hc);
  out.push(toWorld(head.geometry));
  // Eyes, brows and the line of the mouth: thin patches on the face, so that
  // their colour does not spread over the face's vertices. The eye is an
  // almond, the lids closing to points at its corners.
  const lens = (th, h0, h1, a0, a1, cols, lift, colour) => {
    const top = [], bot = [];
    for (let c = 0; c <= cols; c++) {
      const u = c / cols, w = Math.pow(Math.sin(Math.PI * u), 0.7), a = a0 + (a1 - a0) * u;
      const ph = a < 0 ? a + TAU : a;
      top.push(headPt((th - h0 * w) * D, ph, lift)); bot.push(headPt((th + h1 * w) * D, ph, lift));
    }
    return surface([bot, top], () => colour);
  };
  const eyeC = [0.03, 0.022, 0.018];
  for (const sd of [-1, 1]) {
    const [e0, e1] = sd > 0 ? [EYE_A - 0.12, EYE_A + 0.11] : [-EYE_A - 0.11, -EYE_A + 0.12];
    out.push(lens(EYE + 0.5, 1.8, 1.4, e0, e1, 4, 0.0025 * S, eyeC));
    const [b0, b1] = sd > 0 ? [0.14, 0.62] : [-0.62, -0.14];
    out.push(lens(BROW + 4, 1.2, 0.6, b0, b1, 4, 0.003 * S, mix(skin, hair, 0.6)));
  }
  out.push(lens(MOUTH, 0.5, 0.5, -0.2, 0.2, 4, 0.0025 * S, mul(skin, [0.45, 0.3, 0.3])));
  // Neck.
  out.push(along([nk.clone().addScaledVector(T, -0.04 * S), headPt(150 * D, Math.PI, -0.01 * S)], [0.034 * S * girth, 0.03 * S * girth], 6, skin));

  // Headdress: the man's band (llautu) over the hair, the woman's band or folded head cloth, the soldier's cane helmet.
  const band = (th0, th1, lift, colour, n = 10) => {
    const ths = [th1, (th0 + th1) / 2, th0];
    const rows = ths.map((th, i) => Array.from({ length: n }, (_, j) => { const ph = (j / n) * TAU; return headPt(th * D, ph, head.depth(th * D, ph) + lift[i]); }));
    return surface(rows, colour, { closed: true });
  };
  if (soldier) {
    const rows = [64, 48, 30, 10].map((th) => Array.from({ length: 12 }, (_, j) => headPt(th * D, (j / 12) * TAU, 0.022 * S + (th < 40 ? 0.01 * S : 0))));
    out.push(surface(rows, (i, j) => (i === 0 ? accent : [0.32, 0.24, 0.12]), { closed: true, cap: true }));
  } else if (female && !o.child && rng() < P.headCloth) {
    // The folded cloth: over the crown from the forehead, one end down the back.
    const cc = rng() < 0.5 ? accent : mix(base, cream, 0.5);
    const pathTh = [40, 0, -40, -80, -110, -140], cols = [-0.75, -0.25, 0.25, 0.75];
    const rows = pathTh.map((t, i) => cols.map((u) => {
      const back = t < 0, th = Math.abs(t) * D, ph = back ? Math.PI - u : u;
      const p = headPt(Math.max(th, 1e-3), ph, 0.014 * S + head.depth(th, ph));
      if (i >= 4) p.addScaledVector(J.headDir, -0.06 * S * (i - 3)).addScaledVector(J.back, 0.012 * S * (i - 3));
      return p;
    }));
    out.push(...clothSheets(rows.reverse(), (i, j) => (j === 0 || j === 3 ? scale(cc, 0.7) : cc), undefined, { offset: 0.004 }));
  } else if (!o.child) {
    const [w0, w1] = female ? [57, 61] : [58 - P.llautu[0] * 100 * 0.3, 58 + P.llautu[0] * 100 * 0.3];
    const lc = rng() < 0.5 ? accent : scale(pick(rng, P.cloth.undyed), 0.9);
    const lc2 = rng() < 0.5 ? lc : accent2;
    out.push(band(w0, w1, [0.003 * S, 0.008 * S, 0.003 * S], (i, j) => (j % 2 ? lc : lc2)));
  }
  // Women's hair down the back, loose or in two braids.
  if (female && !o.child) {
    const backDir = J.back.clone();
    const over = o.shawl && !working ? 0.035 * S : 0.012 * S;
    const nape = headPt(120 * D, Math.PI, 0.004 * S);
    const lenH = (0.28 + 0.12 * rng()) * S;
    const path = (dx, n) => Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1);
      const p = nape.clone().addScaledVector(X, dx).addScaledVector(T, -lenH * u);
      p.addScaledVector(backDir, 0.02 * S * smooth(0, 0.4, u) + over * smooth(0.1, 0.4, u));
      return p;
    });
    if (rng() < P.braids) {
      const tie = accent;
      for (const sd of [-1, 1]) {
        const pts = path(sd * 0.03 * S, 4);
        out.push(along(pts, [0.014, 0.012, 0.01, 0.006].map((r) => r * S), 4, (i) => (i === 2 ? tie : hair), { cap: true }));
      }
    } else {
      const pts = path(0, 4);
      out.push(along(pts, [0.06, 0.055, 0.045, 0.03].map((r) => r * S), 6, hair, { side: backDir, aspect: [0.25, 1], cap: true }));
    }
  }

  // --- Shawl (woman) or cloak (man), for those not at work. ---
  if (!working && !o.child && ((female && o.shawl) || (!female && o.cloak))) {
    const [mid, bandW, edgeW] = P.cloth.bands;
    const groundC = female && rng() < P.cloth.dyedShare ? mute(pick(rng, P.cloth.dyed)) : female ? base.map((v) => v * 0.9 + 0.03) : scale(cloth(rng), 0.85);
    const stripe = (v) => {
      if (!female) return v > 1 - edgeW * 0.6 ? scale(groundC, 0.6) : groundC;
      if (Math.abs(v - mid) < bandW / 2) return accent;
      if (v > 1 - edgeW) return accent2;
      return groundC;
    };
    const top = nk.y + 0.005 * S;
    const len = (female ? 0.56 + 0.08 * rng() : 0.58 + 0.06 * rng()) * S;
    const seated = ['sit', 'squat'].includes(o.pose);
    const hem = Math.max(0.03 * S, top - len, seated ? pel.y + 0.02 * S : 0); // seated, it ends at the seat
    const edges = female ? [mid - bandW / 2, mid + bandW / 2, 1 - edgeW] : [1 - edgeW * 0.6];
    const vSh = Math.min(0.3, Math.max(0.03, (top - shoulderY - lr) / (top - hem)));
    const rowsBase = [0, vSh, vSh + 0.07, 0.45, 1];
    // What the cloth falls over: torso, upper arms, the skirt below.
    const discs = legDiscs.filter((d) => !seated || d.p.y > pel.y - 0.05 * S).map((d) => ({ p: d.p, r: d.r + 0.03 * k }));
    for (const t of [0.2, 0.45, 0.7]) { const c = at(t); for (let m = 0; m < 6; m++) { const f = (m / 6) * TAU; discs.push({ p: c.clone().addScaledVector(X, Math.sin(f) * 0.14 * k).addScaledVector(F, Math.cos(f) * 0.09 * k), r: 0.02 * k }); } }
    // The cloth rests on the upper arms and falls from them; a forearm
    // hanging at the side stays under it, one raised to work or hold comes
    // out from under it rather than holding the cloth out like a tent.
    for (const a of J.arms) {
      const [sh, el, wr] = [a.sh, a.elbow, a.wrist].map(s);
      for (let u = 0; u <= 1; u += 0.25) discs.push({ p: sh.clone().lerp(el, u), r: lr * 1.2 + (female ? 0 : 0.012 * k) });
      if (a.dir.y < -0.75) {
        for (let u = 0.25; u <= 1; u += 0.25) discs.push({ p: el.clone().lerp(wr, u), r: lr * 1.05 });
        discs.push({ p: s(a.hand), r: 0.028 * S });
      }
    }
    const centre = nk.clone().addScaledVector(F, -0.01 * S);
    const openAt = (v) => (v < vSh + 0.1 ? 0.7 - 0.5 * smooth(0, vSh + 0.1, v) : 0.2 + 0.5 * smooth(vSh + 0.1, 1, v)) * (female ? 1 : 1.15);
    const n = 13;
    const arc = (v) => { const a0 = openAt(v); return Array.from({ length: n }, (_, j) => a0 + ((TAU - 2 * a0) * j) / (n - 1)); };
    const fold = folds(rng, 5, 8);
    const wrap = (vs, ease, colour) => {
      const g = hang({
        top: v3(centre.x, top, centre.z), axis: UP, rx: 0.06 * k, rzf: 0.05 * k, rzb: 0.06 * k, hemY: hem, discs,
        seg: n, vs, ease, flare: 0.03, fold, amp: 0.022 * k, sideways: 0.3, uneven: (f) => fold(f * 1.7 + 1) * 0.012 * S, colour, arc,
      });
      return g;
    };
    const inner = wrap([0, vSh, 0.45, 1], 0.008 * k, () => scale(groundC, 0.9)); // coarser: seen only at the opening
    const idx = inner.index.array; for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    inner.computeVertexNormals();
    out.push(wrap(rowsWith(rowsBase, edges, 0.008), 0.016 * k, (v) => stripe(v)), inner);
    // The pin (tupu) at the chest, or the cloak's knot.
    const front = at(0.78).addScaledVector(F, 0.12 * k * kc);
    if (female) {
      const [pl, pd] = P.tupu;
      const head0 = front.clone().add(v3(0, 0.02 * S, 0));
      out.push(along([head0.clone().addScaledVector(F, -0.002), head0.clone().addScaledVector(F, 0.004)], [pd / 2, pd / 2], 6, P.copper, { cap: true, capBottom: true }));
      out.push(along([head0, head0.clone().add(v3(0.25 * pl, -pl, 0.01))], [0.003, 0.002], 3, P.copper));
    } else out.push(blob(front.clone().add(v3(0, 0.03 * S, 0)), [0.035 * k, 0.03 * k, 0.025 * k], null, scale(groundC, 0.9), 5));
  } else if (female && !o.child) {
    // The dress pinned on both shoulders.
    for (const sh of [shL, shR]) {
      const p = sh.clone().lerp(nk, 0.35).addScaledVector(F, 0.05 * k).add(v3(0, 0.02 * S, 0));
      out.push(along([p.clone().addScaledVector(F, -0.002), p.clone().addScaledVector(F, 0.004)], [0.012, 0.012], 6, P.copper, { cap: true, capBottom: true }));
    }
  }

  // --- Loads. ---
  if (o.load === 'bundle' || o.load === 'baby' || o.load === 'sack') {
    const c = nk.clone().addScaledVector(T, -0.2 * S).addScaledVector(J.back, 0.16 * S);
    const [w, h, d] = o.load === 'baby' ? [0.11, 0.14, 0.09] : o.load === 'sack' ? [0.14, 0.22, 0.11] : [0.17, 0.18, 0.11];
    const bc = o.load === 'sack' ? [0.3, 0.24, 0.16] : scale(cloth(rng, P.cloth.undyed.slice(1)), 0.95);
    // A cloth bundle (or a sack) on the back: rounded, tied at the top; the cloth striped.
    const prof = [0.55, 0.95, 1, 0.92, 0.5];
    const pts = prof.map((_, i) => c.clone().addScaledVector(T, (i / (prof.length - 1) - 0.5) * 2 * h * S));
    out.push(along(pts, prof.map((r) => r * w * S), 8, (i) => (o.load !== 'sack' && (i === 1 || i === 3) ? accent : bc), { side: J.back, aspect: [d / w, 1], cap: true, capBottom: true }));
  }
  if (o.load === 'jar') {
    // A water jar on the back, its axis along the spine, held by a cloth through the handles.
    const c = nk.clone().addScaledVector(T, -0.26 * S).addScaledVector(J.back, 0.2 * S);
    const hj = 0.3 * S;
    const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), T.clone().normalize());
    for (const g of urpu(hj, rng, 9)) { g.translate(0, -hj * 0.47, 0).applyQuaternion(q).translate(c.x, c.y, c.z); out.push(g); }
  }
  if (o.load === 'bundle' || o.load === 'baby' || o.load === 'sack' || o.load === 'jar') {
    const c = nk.clone().addScaledVector(T, -0.2 * S).addScaledVector(J.back, 0.16 * S);
    const bc = o.load === 'sack' ? [0.3, 0.24, 0.16] : accent;
    // The carrying cloth tied across the chest: two ends from the shoulders to the knot.
    const knot = nk.clone().addScaledVector(T, -0.12 * S).addScaledVector(F, 0.11 * k * kc);
    for (const sh of [shL, shR]) out.push(along([sh.clone().addScaledVector(J.back, 0.03 * S).add(v3(0, 0.035 * S, 0)), sh.clone().lerp(knot, 0.5).addScaledVector(F, 0.04 * k), knot], [0.012 * S, 0.012 * S, 0.014 * S], 4, o.load === 'sack' ? bc : accent));
    out.push(blob(knot, [0.03 * S, 0.025 * S, 0.022 * S], null, o.load === 'sack' ? bc : accent, 5));
    if (o.load === 'baby') {
      const bh = c.clone().addScaledVector(T, 0.15 * S).addScaledVector(J.back, 0.02 * S);
      out.push(blob(bh, [0.045 * S, 0.05 * S, 0.045 * S], null, (x, y, z) => (z - bh.z < -0.01 * S || y - bh.y > 0.02 * S ? hair : skin), 6));
    }
  }
  // Spinning: distaff in the left hand, the spindle hanging from the right (Cobo Bk. 14 ch. 11).
  if (o.spinning) {
    const l = s(J.arms[0].hand), r = s(J.arms[1].hand);
    const wool = scale(pick(rng, P.cloth.undyed.slice(0, 2)), 1.05);
    out.push(limb(l.clone().add(v3(0, -0.04, 0)), l.clone().add(v3(0.02, 0.22, 0.02)), 0.006, 0.006, [0.15, 0.09, 0.05], 3));
    out.push(blob(l.clone().add(v3(0.02, 0.2, 0.02)), [0.04, 0.06, 0.04], null, wool, 6));
    const sp = r.clone().add(v3(0, -0.28, 0.02));
    out.push(limb(sp, sp.clone().add(v3(0, 0.24, 0)), 0.004, 0.004, [0.15, 0.09, 0.05], 3));
    out.push(blob(sp.clone().add(v3(0, 0.03, 0)), [0.022, 0.008, 0.022], null, [0.2, 0.12, 0.08], 6));
    out.push(blob(sp.clone().add(v3(0, 0.1, 0)), [0.016, 0.04, 0.016], null, wool, 4)); // the cop of spun thread
    out.push(limb(sp.clone().add(v3(0, 0.24, 0)), r.clone().add(v3(0.01, 0.02, 0.01)), 0.0015, 0.0015, wool, 3)); // the thread
  }
  if (o.hold) out.push(...o.hold(s(J.arms[0].hand), s(J.arms[1].hand)));
  // Soldier: mace in the right hand, round shield on the back (Cobo Bk. 14 ch. 9; Guaman Poma p. 196).
  if (soldier) {
    const h = s(J.arms[1].hand);
    const Lm = P.weapons.champi;
    out.push(limb(h.clone().add(v3(0, -0.35, 0)), h.clone().add(v3(0, Lm - 0.35, 0)), 0.014, 0.012, [0.09, 0.05, 0.03], 5));
    const mh = h.clone().add(v3(0, Lm - 0.33, 0));
    out.push(blob(mh, [0.045, 0.035, 0.045], null, P.copper, 6));
    for (let m = 0; m < 6; m++) { const f = (m / 6) * TAU; out.push(limb(mh, mh.clone().add(v3(Math.sin(f) * 0.07, 0, Math.cos(f) * 0.07)), 0.014, 0.004, P.copper, 3)); }
    const sc = nk.clone().addScaledVector(T, -0.17 * S).addScaledVector(J.back, 0.12 * S);
    const disc = new THREE.CylinderGeometry(P.weapons.shield / 2, P.weapons.shield / 2, 0.025, 14).rotateX(Math.PI / 2).translate(sc.x, sc.y, sc.z);
    out.push(paint(disc, (x, y) => (Math.abs(y - sc.y) < 0.04 ? P.cloth.dyed[2] : [0.2, 0.14, 0.08])));
  }
  if (official) { // ear spools of rank, and a small bag (chuspa) under the right arm on its strap
    for (const sd of [-1, 1]) {
      const e = headPt(100 * D, sd > 0 ? Math.PI / 2 : 3 * Math.PI / 2, 0.012 * S);
      const outw = e.clone().sub(hc).setY(0).normalize();
      out.push(along([e.clone().addScaledVector(outw, -0.004), e.clone().addScaledVector(outw, 0.006)], [0.026, 0.026], 8, [0.45, 0.33, 0.12], { cap: true, capBottom: true }));
    }
    const hip = s(J.legs[1].hip);
    const bag = hip.clone().add(v3(-0.16 * k, 0.06 * S, 0.02));
    out.push(blob(bag, [0.025, 0.1, 0.1], null, (x, y) => (Math.floor((y - bag.y) / 0.03 + 10) % 2 ? accent : accent2), 6));
    out.push(along([bag.clone().add(v3(0, 0.08, 0)), shL.clone().add(v3(0, 0.035 * S, 0.0)).addScaledVector(F, 0.02)], [0.008, 0.008], 4, accent));
  }
  return out;
}

// --- Animals --------------------------------------------------------------------

const llamaCoat = (rng, shares = A.llama.colourShares) => {
  const [white, fawn, dark, black] = A.llama.albedo;
  let u = rng();
  const kinds = [white, fawn, dark, black, 'piebald'];
  for (let i = 0; i < shares.length; i++) if ((u -= shares[i]) <= 0) return kinds[i];
  return white;
};

/**
 * A loft along a spine, tail to head: rings { c, rx, ry, up }, each across
 * the spine with its first axis (half-size ry) towards `up` and its second
 * (rx) sideways. `shag(i, f)` scales the radius round the ring (fleece).
 * Coloured afterwards by position.
 */
function spine(rings, seg, colour, shag = () => 0) {
  const rows = rings.map((r, i) => {
    const prev = rings[Math.max(0, i - 1)].c, next = rings[Math.min(rings.length - 1, i + 1)].c;
    const t = next.clone().sub(prev).normalize();
    const up = r.up ?? UP;
    const a = up.clone().addScaledVector(t, -up.dot(t)).normalize();
    const b = t.clone().cross(a);
    return Array.from({ length: seg }, (_, j) => {
      const f = (j / seg) * TAU, g = 1 + shag(i, f);
      return r.c.clone().addScaledVector(a, Math.cos(f) * r.ry * g).addScaledVector(b, Math.sin(f) * r.rx * g);
    });
  });
  return paint(surface(rows, () => [0, 0, 0], { closed: true, cap: true, capBottom: true }), colour);
}

/** A leg through its joints, the hoof or paw dark at the ground. */
const leg = (pts, rad, colour, hoof) => paint(along(pts, rad, 6, [0, 0, 0], { capBottom: true }), (x, y, z) => (y < 0.035 ? hoof : colour(x, y, z)));

/**
 * A llama or alpaca. o: { rng, alpaca, rest (lying with legs folded),
 * load (paired sacks), head ('up'|'down') }. The trunk and neck are one
 * surface along the spine, the fleece shaggy and longest under the belly;
 * legs thick with fleece to the elbow and hock, bare below.
 */
export function camelid(o) {
  const rng = o.rng;
  const W = o.alpaca ? A.alpaca.withers * (0.95 + 0.1 * rng()) : A.llama.withers[0] + rng() * (A.llama.withers[1] - A.llama.withers[0]);
  const k = W / 1.1;
  const B = (A.llama.body[0] + A.llama.body[1]) / 2 * k * (o.alpaca ? 0.95 : 1);
  const coat = llamaCoat(rng);
  const [white, fawn, dark, black] = A.llama.albedo;
  const patch = coat === 'piebald' ? pick(rng, [fawn, dark, black]) : null;
  const tone = 0.88 + 0.24 * rng();
  const ph = rng() * 10;
  const colour = (x, y, z) => scale(patch ? (Math.sin(x * 9 + ph) + Math.sin(z * 7 - ph) + Math.sin(y * 8) > 0.6 ? patch : white) : coat, tone);
  const hoof = [0.035, 0.03, 0.028];
  const out = [];
  const fat = o.alpaca ? 1.25 : 1;
  const trunkY = o.rest ? 0.36 * W : 0.79 * W;
  const down = o.head === 'down';
  const nl = A.llama.neck * k * (o.alpaca ? 0.8 : 1);
  const [face, ear, tail] = A.llama.face.map((v) => v * k);
  // Neck nearly upright from the chest, head forward; grazing, the neck reaches down and forward.
  const nb = v3(0, trunkY + 0.1 * W, 0.44 * B);
  const nd = down ? v3(0, -0.25, 1).normalize() : v3(0, Math.cos(16 * D), Math.sin(16 * D));
  const back = (d) => v3(0, d.z, -d.y).normalize(); // perpendicular to d in the median plane, towards the back
  const nr = [0.12, 0.1, 0.085, 0.075].map((r) => r * W * fat);
  const neck = [0.12, 0.42, 0.72, 1].map((u, i) => ({ c: nb.clone().addScaledVector(nd, nl * u), rx: nr[i] * 0.85, ry: nr[i], up: back(nd) }));
  const shagK = o.alpaca ? 0.12 : 0.07;
  const shag = (i, f) => shagK * (0.6 * Math.sin(f * 7 + i * 1.7 + ph) + 0.4 * Math.sin(f * 13 - i * 2.3)) + (i >= 1 && i <= 4 && Math.cos(f) < -0.3 ? shagK * 1.4 : 0);
  out.push(spine([
    { c: v3(0, trunkY + 0.12 * W, -0.56 * B), rx: 0.06 * W, ry: 0.06 * W },
    { c: v3(0, trunkY + 0.03 * W, -0.44 * B), rx: 0.16 * W * fat, ry: 0.19 * W * fat },
    { c: v3(0, trunkY, -0.12 * B), rx: 0.185 * W * fat, ry: 0.21 * W * fat },
    { c: v3(0, trunkY + 0.01 * W, 0.2 * B), rx: 0.17 * W * fat, ry: 0.215 * W * fat },
    { c: v3(0, trunkY + 0.03 * W, 0.4 * B), rx: 0.13 * W * fat, ry: 0.17 * W * fat },
    ...neck,
  ], 12, colour, shag));
  // Head: from the poll along the face to the muzzle; ears curved forward; eyes.
  const hd = down ? v3(0, -0.85, 0.5).normalize() : v3(0, -0.2, 1).normalize();
  const poll = nb.clone().addScaledVector(nd, nl * 1.02);
  const hu = back(hd).negate(); // up out of the face
  const hp = [-0.12, 0.25, 0.62, 0.95].map((u) => poll.clone().addScaledVector(hd, face * u).addScaledVector(hu, -0.02 * k * u));
  const muzzle = scale(colour(0, 0, 0), 0.75);
  out.push(paint(along(hp, [0.06, 0.062, 0.046, 0.034].map((r) => r * k * fat ** 0.5), 8, [0, 0, 0], { side: hu, aspect: [1.1, 0.95], cap: true }), (x, y, z) => (v3(x, y, z).sub(poll).dot(hd) > face * 0.8 ? muzzle : colour(x, y, z))));
  for (const sd of [-1, 1]) {
    const side = v3(sd, 0, 0);
    const eye = poll.clone().addScaledVector(hd, face * 0.22).addScaledVector(hu, 0.022 * k).addScaledVector(side, 0.058 * k * fat ** 0.5);
    out.push(blob(eye, [0.012 * k, 0.012 * k, 0.012 * k], null, [0.01, 0.008, 0.007], 4));
  }
  // Ears, a little curved forward; tassels of red wool (Rowe 1946, p. 239).
  const tassel = !o.alpaca && rng() < A.llama.tassels;
  const tc = pick(rng, [P.cloth.dyed[0], P.cloth.dyed[1], P.cloth.dyed[2]]);
  for (const sd of [-1, 1]) {
    const eb = poll.clone().addScaledVector(hd, -0.03 * k).addScaledVector(hu, 0.04 * k).add(v3(sd * 0.04 * k, 0, 0));
    const el = ear * (o.alpaca ? 0.55 : 0.85);
    const mid = eb.clone().addScaledVector(hu, el * 0.55).add(v3(sd * 0.025 * k, 0, 0)).addScaledVector(hd, -0.01 * k);
    const tip = eb.clone().addScaledVector(hu, el).add(v3(sd * 0.01 * k, 0, 0)).addScaledVector(hd, 0.035 * k);
    out.push(paint(along([eb, mid, tip], [0.024 * k, 0.02 * k, 0.004 * k], 4, [0, 0, 0], { side: hd, aspect: [0.5, 1] }), colour));
    if (tassel) out.push(blob(eb.clone().add(v3(sd * 0.03 * k, 0.02, 0)), [0.025, 0.035, 0.025], null, tc, 4));
  }
  if (o.alpaca) out.push(blob(poll.clone().addScaledVector(hu, 0.05 * k).addScaledVector(hd, 0.03 * k), [0.07 * k, 0.05 * k, 0.07 * k], null, colour, 6)); // the woolly topknot
  // Tail carried up (Cobo: a palmo long).
  const tb = v3(0, trunkY + 0.12 * W, -0.56 * B);
  out.push(paint(along([tb, tb.clone().add(v3(0, tail * 0.3, -tail * 0.45)), tb.clone().add(v3(0, tail * 0.35, -tail * 0.85))], [0.05 * k, 0.045 * k, 0.03 * k], 5, [0, 0, 0], { cap: true }), colour));
  // Legs: the foreleg from the chest, elbow, knee, fetlock; the hind leg from the rump, stifle, hock, fetlock.
  const elbow = A.llama.elbow * k;
  for (const sd of [-1, 1]) {
    const x = sd * 0.1 * W * fat;
    if (o.rest) {
      // Lying with the legs folded under (kushed): knees forward under the chest, hocks behind.
      out.push(blob(v3(x * 1.25, 0.07 * W, 0.3 * B), [0.05 * W, 0.05 * W, 0.13 * W], null, colour, 6));
      out.push(blob(v3(x * 1.3, 0.07 * W, -0.35 * B), [0.055 * W, 0.055 * W, 0.12 * W], null, colour, 6));
      continue;
    }
    const zf = 0.3 * B, zh = -0.4 * B;
    out.push(leg([v3(x, trunkY - 0.02 * W, zf), v3(x, elbow - 0.02, zf - 0.01), v3(x * 0.95, 0.34 * W, zf + 0.02 * W), v3(x * 0.95, 0.08 * W, zf + 0.03 * W), v3(x * 0.95, 0.01, zf + 0.07 * W)],
      [0.07 * W * fat, 0.05 * W, 0.034 * W, 0.024 * W, 0.028 * W], colour, hoof));
    out.push(leg([v3(x, trunkY, zh), v3(x * 1.05, 0.56 * W, zh + 0.05 * W), v3(x, 0.3 * W, zh - 0.07 * W), v3(x, 0.08 * W, zh - 0.04 * W), v3(x, 0.01, zh - 0.0 * W)],
      [0.085 * W * fat, 0.06 * W, 0.032 * W, 0.024 * W, 0.028 * W], colour, hoof));
  }
  // Load: two sacks sewn together, one on each side, clear of the spine (Garcilaso Bk. VIII ch. XVI).
  if (o.load && !o.alpaca) {
    const sack = pick(rng, [[0.32, 0.25, 0.16], [0.22, 0.15, 0.09], [0.45, 0.38, 0.28]]);
    const stripe = pick(rng, P.cloth.dyed);
    const sc = (x, y, z) => (Math.floor(z / 0.06 + 50) % 4 === 0 ? stripe : sack);
    const rx = 0.185 * W * fat;
    for (const sd of [-1, 1]) out.push(blob(v3(sd * (rx + 0.08), trunkY + 0.02, -0.05 * B), [0.08, 0.17, 0.22], null, sc, 7));
    out.push(blob(v3(0, trunkY + 0.21 * W * fat, -0.05 * B), [rx * 1.05, 0.035, 0.21], null, sc, 6));
  }
  return out;
}

/** A dog after Rowe's description of Guaman Poma's: medium, pointed face, short legs, thick body, tail curled over the back. */
export function dog(rng, { lying = false } = {}) {
  const W = A.dog.withers[0] + rng() * (A.dog.withers[1] - A.dog.withers[0]);
  const coat = scale(pick(rng, A.dog.albedo), 0.85 + 0.3 * rng());
  const spots = rng() < 0.3 ? pick(rng, A.dog.albedo) : null;
  const colour = (x, y, z) => (spots && Math.sin(x * 30) + Math.sin(z * 25) > 0.9 ? spots : coat);
  const out = [];
  const k = W / 0.43;
  const ty = lying ? 0.13 * k : 0.66 * W;
  const nose = [0.02, 0.016, 0.014];
  // Body and neck along the spine; the neck rises at about 45°.
  const nd = lying ? v3(0, 0.35, 1).normalize() : v3(0, 1, 1).normalize();
  const nb = v3(0, ty + 0.05 * k, 0.2 * k);
  out.push(spine([
    { c: v3(0, ty + 0.03 * k, -0.27 * k), rx: 0.06 * k, ry: 0.07 * k },
    { c: v3(0, ty + 0.01 * k, -0.18 * k), rx: 0.11 * k, ry: 0.12 * k },
    { c: v3(0, ty - 0.01 * k, 0.0), rx: 0.115 * k, ry: 0.12 * k },
    { c: v3(0, ty, 0.15 * k), rx: 0.11 * k, ry: 0.14 * k },
    { c: nb.clone().addScaledVector(nd, 0.06 * k), rx: 0.075 * k, ry: 0.08 * k, up: v3(0, nd.z, -nd.y) },
    { c: nb.clone().addScaledVector(nd, 0.13 * k), rx: 0.06 * k, ry: 0.065 * k, up: v3(0, nd.z, -nd.y) },
  ], 10, colour, (i, f) => 0.03 * Math.sin(f * 5 + i)));
  // Head: skull and the pointed muzzle; pricked ears.
  const hc = nb.clone().addScaledVector(nd, 0.16 * k);
  const hd = v3(0, -0.15, 1).normalize();
  const hp = [-0.06, 0.02, 0.09, 0.15].map((u) => hc.clone().addScaledVector(hd, u * k).add(v3(0, -0.02 * k * Math.max(0, u) / 0.15, 0)));
  out.push(paint(along(hp, [0.06, 0.058, 0.032, 0.02].map((r) => r * k), 8, [0, 0, 0], { side: UP, aspect: [0.95, 1], cap: true }), (x, y, z) => (z > hp[3].z - 0.012 * k ? nose : colour(x, y, z))));
  for (const sd of [-1, 1]) {
    const e = hc.clone().add(v3(sd * 0.035 * k, 0.045 * k, -0.015 * k));
    out.push(paint(along([e, e.clone().add(v3(sd * 0.015 * k, 0.06 * k, 0.005 * k))], [0.022 * k, 0.003], 4, [0, 0, 0], { side: v3(0, 0, 1), aspect: [0.45, 1] }), colour));
    out.push(blob(hc.clone().add(v3(sd * 0.038 * k, 0.012 * k, 0.04 * k)), [0.008 * k, 0.008 * k, 0.008 * k], null, nose, 4));
  }
  // Tail curled over the back.
  const tail = new THREE.TorusGeometry(0.055 * k, 0.026 * k, 4, 7, Math.PI * 1.2).rotateY(Math.PI / 2).rotateX(-0.6).translate(0, ty + 0.12 * k, -0.24 * k);
  out.push(paint(tail, colour));
  if (!lying) {
    for (const [z, front] of [[0.13 * k, true], [-0.19 * k, false]]) for (const sd of [-1, 1]) {
      const x = sd * 0.065 * k;
      const pts = front
        ? [v3(x, ty - 0.02 * k, z), v3(x, 0.35 * W, z - 0.01 * k), v3(x, 0.08 * W, z), v3(x, 0.012, z + 0.03 * k)]
        : [v3(x, ty, z), v3(x, 0.45 * W, z + 0.04 * k), v3(x, 0.2 * W, z - 0.05 * k), v3(x, 0.012, z - 0.02 * k)];
      out.push(leg(pts, [front ? 0.04 * k : 0.05 * k, 0.026 * k, 0.02 * k, 0.022 * k], colour, scale(coat, 0.8)));
    }
  } else {
    for (const sd of [-1, 1]) out.push(limb(v3(sd * 0.05 * k, 0.04, 0.16 * k), v3(sd * 0.04 * k, 0.03, 0.34 * k), 0.025 * k, 0.02 * k, colour, 5));
    for (const sd of [-1, 1]) out.push(blob(v3(sd * 0.1 * k, 0.06 * k, -0.17 * k), [0.04 * k, 0.06 * k, 0.1 * k], null, colour, 5)); // haunches
  }
  return out;
}

/** A guinea pig (cuy): Cobo's "a little larger than a rat". */
export function cuy(rng) {
  const L = A.cuy.length[0] + rng() * (A.cuy.length[1] - A.cuy.length[0]);
  const c1 = pick(rng, A.cuy.albedo), c2 = rng() < 0.5 ? pick(rng, A.cuy.albedo) : c1;
  const ph = rng() * 10;
  const colour = (x, y, z) => (Math.sin(x * 60 + ph) + Math.sin(z * 50) > 0.4 ? c2 : c1);
  return [ellipsoid(L * 0.26, L * 0.24, L * 0.42, colour, 5).translate(0, L * 0.22, 0),
    ellipsoid(L * 0.17, L * 0.16, L * 0.2, colour, 4).translate(0, L * 0.3, L * 0.38)];
}

/** A Muscovy duck (ñuñuma): dark with white patches, red bare face. */
export function duck(rng) {
  const L = (A.duck.length[0] + rng() * (A.duck.length[1] - A.duck.length[0])) * 0.85;
  const dark = scale([0.025, 0.028, 0.022], 0.9 + 0.3 * rng()), white = [0.6, 0.58, 0.54];
  const pied = rng() < 0.6;
  const body = (x, y, z) => (pied && (y > 0.2 * L || Math.abs(x) > 0.15 * L) && Math.sin(z * 40) > 0 ? white : dark);
  const out = [ellipsoid(0.15 * L, 0.13 * L, 0.32 * L, body, 7).translate(0, 0.2 * L, -0.02 * L)];
  const n0 = v3(0, 0.28 * L, 0.22 * L), hc = v3(0, 0.45 * L, 0.27 * L);
  out.push(limb(n0, hc, 0.06 * L, 0.045 * L, pied ? white : dark, 5));
  out.push(blob(hc, [0.055 * L, 0.06 * L, 0.08 * L], null, (x, y, z) => (z > hc.z && y < hc.y + 0.01 * L ? [0.3, 0.03, 0.025] : pied ? white : dark), 5));
  out.push(blob(hc.clone().add(v3(0, -0.01 * L, 0.1 * L)), [0.02 * L, 0.015 * L, 0.05 * L], null, [0.25, 0.15, 0.12], 4));
  out.push(blob(v3(0, 0.24 * L, -0.38 * L), [0.08 * L, 0.03 * L, 0.1 * L], null, dark, 4)); // tail
  return out;
}
