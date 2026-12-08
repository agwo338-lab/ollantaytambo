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
import { ellipsoid, paint } from './objects.mjs';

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
  squat: pose({ lean: 30, hip: [[100, 22], [100, 22]], knee: [150, 150], shoulder: [[52, 12], [40, 12]], elbow: [20, 30], head: 14 }),
  guard: pose({ shoulder: [[4, 7], [16, 10]], elbow: [12, 78] }),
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
    head: [0.058 * hk, 0.07 * hk, 0.066 * hk], limb: 0.032, female,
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

/**
 * A person. `o`: { sex: 'man'|'woman', child, stature, pose, rng, role,
 * load: 'bundle'|'baby'|'sack'|null, shawl, cloak, spinning, armed }.
 * Returns geometries in the figure's frame.
 */
export function person(o) {
  const rng = o.rng;
  const female = o.sex === 'woman';
  const S = o.stature;
  const b = proportions(S, female, o.child);
  const ps = POSES[o.pose] ?? POSES.stand;
  const J = skeleton(ps, b);
  // Set down: lowest of soles, knees and the seat touches the ground.
  const lows = [...J.legs.flatMap((l) => [l.toe.y - 0.02, l.heel.y - 0.025, l.knee.y - b.limb, l.ankle.y - b.limb * 0.8]), J.pelvis.y - 0.07];
  const drop = Math.min(...lows);
  const s = (v) => v3(v.x * S, (v.y - drop) * S, v.z * S);
  const skin = scale(P.skin, 0.85 + 0.25 * rng()), hair = scale(o.old && rng() < 0.8 ? P.hairGrey : P.hair, 0.9 + 0.3 * rng());
  const sole = [0.12, 0.08, 0.05];
  const out = [];
  const lr = b.limb * S;

  // Clothes.
  const official = o.role === 'official', soldier = o.role === 'soldier';
  // Dye goes to bands, belts, head cloths and stripes; the ground stays undyed.
  const base = cloth(rng, female ? P.cloth.undyed.slice(1) : P.cloth.undyed);
  const accent = scale(pick(rng, P.cloth.dyed), 0.9 + 0.2 * rng());
  const T = J.T, pel = s(J.pelvis), nk = s(J.neck);
  const at = (t) => pel.clone().lerp(nk, t);
  const neckY = nk.y;
  // Officials in fine dyed cloth; soldiers in quilted cotton (Cobo Bk. 14 ch. 9).
  const tunicColour = official ? mute(pick(rng, [P.cloth.dyed[0], P.cloth.dyed[2], P.cloth.dyed[3]])) : soldier ? [0.6, 0.55, 0.45] : base;
  const dressColour = base;

  // Torso.
  const hipsR = female ? 0.135 : 0.12;
  out.push(tube([
    { c: at(-0.18), rx: hipsR * S, rz: 0.095 * S },
    { c: at(0.25), rx: 0.11 * S, rz: 0.085 * S },
    { c: at(0.72), rx: (female ? 0.125 : 0.135) * S, rz: 0.1 * S },
    { c: at(0.93), rx: 0.12 * S, rz: 0.075 * S },
    { c: at(1.03), rx: 0.045 * S, rz: 0.042 * S },
  ], 8, female ? dressColour : tunicColour));
  // The woman's belt (chumpi), wound round the waist.
  if (female) {
    const w = P.belt * (S / 1.5) / 2, c = at(0.33);
    out.push(tube([{ c: c.clone().addScaledVector(T, -w), rx: 0.118 * S, rz: 0.091 * S }, { c: c.clone().addScaledVector(T, w), rx: 0.12 * S, rz: 0.093 * S }], 8, accent));
  }
  // The skirt of the dress or tunic, round the legs it covers.
  const cover = female ? J.legs.flatMap((l) => [l.hip, l.knee, l.ankle]) : J.legs.flatMap((l) => [l.hip, l.hip.clone().lerp(l.knee, 0.8)]);
  const pts = cover.map(s);
  const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cz = pts.reduce((a, p) => a + p.z, 0) / pts.length;
  const hemY = Math.max(female ? 0.02 * S : 0, Math.min(...pts.map((p) => p.y)) - (female ? 0.02 : 0) * S);
  const rx = Math.max(...pts.map((p) => Math.abs(p.x - cx))) + 0.075 * S, rz = Math.max(...pts.map((p) => Math.abs(p.z - cz))) + 0.075 * S;
  const top = at(-0.05);
  const hem = v3(cx, hemY, cz);
  const mid = top.clone().lerp(hem, 0.5);
  out.push(tube([
    { c: hem, rx, rz },
    { c: mid, rx: Math.max(rx * 0.95, hipsR * S * 1.1), rz: Math.max(rz * 0.9, 0.11 * S) },
    { c: top, rx: hipsR * S * 1.02, rz: 0.1 * S },
  ], 10, female ? dressColour : tunicColour));

  // Legs: the man's bare from mid-thigh, the woman's from the ankle.
  for (const l of J.legs) {
    const [hip, knee, ankle, toe, heel] = [l.hip, l.knee, l.ankle, l.toe, l.heel].map(s);
    if (!female) out.push(limb(hip.clone().lerp(knee, 0.5), knee, lr * 1.15, lr, skin));
    if (!female || o.pose === 'walk' || o.pose === 'stride' || o.pose === 'carry' || o.pose === 'spinWalk') out.push(limb(female ? knee.clone().lerp(ankle, 0.6) : knee, ankle, lr, lr * 0.65, skin));
    // Sandals: rawhide sole, the foot over it.
    const mid = toe.clone().lerp(heel, 0.5);
    out.push(blob(mid, [0.03 * S, 0.02 * S, 0.075 * S], null, (x, y) => (y < 0.006 * S ? sole : skin), 5)
      .applyMatrix4(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z))
      .applyMatrix4(new THREE.Matrix4().lookAt(v3(0, 0, 0), toe.clone().sub(heel).normalize().negate(), UP))
      .applyMatrix4(new THREE.Matrix4().makeTranslation(mid.x, mid.y + 0.004 * S, mid.z)));
  }
  // Arms, bare from the shoulder (the tunic is sleeveless; the dress leaves the arms bare).
  for (const a of J.arms) {
    const [sh, el, wr, hd] = [a.sh, a.elbow, a.wrist, a.hand].map(s);
    out.push(limb(sh, el, lr * 1.05, lr * 0.85, skin, 4), limb(el, wr, lr * 0.85, lr * 0.65, skin, 4));
    out.push(blob(hd, [0.022 * S, 0.045 * S, 0.016 * S], a.dir, skin, 4));
  }
  // Head: face, hair cut to a bob over the ears (men) or long (women), the
  // headband; a share of adults with the long bound head shape.
  const hc = s(J.head);
  const hr = b.head.map((v) => v * S);
  const bound = !o.child && rng() < P.annularHead;
  const band = rng() < 0.5 ? accent : scale(pick(rng, P.cloth.undyed), 0.9);
  const headCloth = female && !o.child && rng() < 0.5;
  const headColour = (x, y, z) => (z / hr[2] > 0.3 && y / hr[1] < (female ? 0.4 : 0.28) ? skin : hair);
  const hk = [1, bound ? 1.12 : 1, bound ? 1.08 : 1];
  const headParts = [ellipsoid(hr[0], hr[1] * hk[1], hr[2] * hk[2], headColour, 8)];
  if (soldier) headParts.push(ellipsoid(hr[0] * 1.12, hr[1] * 0.75, hr[2] * 1.12, [0.32, 0.24, 0.12], 7).translate(0, hr[1] * 0.35, 0)); // cane helmet
  else if (headCloth) headParts.push(ellipsoid(hr[0] * 1.08, hr[1] * 0.3, hr[2] * 1.15, accent, 6).translate(0, hr[1] * 0.82, -hr[2] * 0.1)); // folded head cloth
  else if (!o.child) { // the headband (llautu, vincha) round the head
    const y = hr[1] * 0.45, w = (female ? 0.012 : P.llautu[0] / 2) * S / 1.57, e = Math.sqrt(1 - 0.45 * 0.45) * 1.06;
    headParts.push(tube([{ c: v3(0, y - w, 0), rx: hr[0] * e, rz: hr[2] * hk[2] * e }, { c: v3(0, y + w, 0), rx: hr[0] * e * 0.96, rz: hr[2] * hk[2] * e * 0.96 }], 8, band));
  }
  const hq = new THREE.Quaternion().setFromUnitVectors(UP, J.headDir);
  for (const g of headParts) {
    if (bound) g.rotateX(-0.35);
    out.push(g.applyQuaternion(hq).translate(hc.x, hc.y, hc.z));
  }
  out.push(limb(nk.clone().addScaledVector(T, -0.03 * S), hc, 0.03 * S, 0.028 * S, skin, 5));
  if (female && !o.child) { // hair down the back, or a braid
    const nape = hc.clone().addScaledVector(s(J.back).sub(s(v3(0, 0, 0))).normalize(), hr[2] * 0.8);
    out.push(limb(nape, nape.clone().addScaledVector(T, -0.22 * S).addScaledVector(J.back, 0.03 * S), 0.03 * S, 0.018 * S, hair, 4));
  }

  // Shawl (woman) or cloak (man) over the back, for those not at work.
  const upright = !['kneel', 'weave', 'grind', 'squat'].includes(o.pose);
  if (upright && (o.shawl || o.cloak)) {
    const len = (female ? 0.62 : 0.55) * S;
    const shY = s(J.arms[0].sh).y + 0.02 * S;
    const c0 = s(J.neck).addScaledVector(T, -0.06 * S);
    // A few shawls are dyed in the ground, muted; the rest undyed with dyed stripes.
    const ground = female && rng() < P.cloth.dyedShare ? mute(pick(rng, P.cloth.dyed)) : base.map((v) => v * 0.9 + 0.03);
    const shawlColour = female ? (x) => (Math.floor(x / (0.05 * S) + 50) % 4 === 0 ? accent : ground) : () => scale(base, 0.8);
    const rows = [];
    for (let i = 0; i < 4; i++) {
      const t = i / 3, row = [];
      for (let j = 0; j < 7; j++) {
        const u = (j / 6) * 2 - 1, th = u * 1.35;
        const k = 1 + 0.35 * t + (o.load === 'bundle' || o.load === 'baby' ? 0.3 * Math.sin(t * Math.PI) : 0);
        row.push(v3(c0.x + Math.sin(th) * (0.15 * S) * k, shY - t * len, c0.z - Math.cos(th) * (0.1 * S) * k - 0.02 * S - 0.08 * S * Math.sin(t * Math.PI * 0.8) * (J.T.z > 0.1 ? 1 : 0)));
      }
      rows.push(row);
    }
    out.push(...sheet(rows, shawlColour));
  }
  // Loads.
  if (o.load === 'bundle' || o.load === 'baby' || o.load === 'sack') {
    const c = s(J.neck).addScaledVector(T, -0.18 * S).addScaledVector(J.back, 0.13 * S);
    const r = o.load === 'baby' ? [0.11, 0.14, 0.09] : o.load === 'sack' ? [0.15, 0.22, 0.12] : [0.17, 0.19, 0.12];
    const col = o.load === 'sack' ? [0.3, 0.24, 0.16] : (x, y) => (Math.floor(y / (0.04 * S) + 50) % 3 === 0 ? accent : scale(base, 0.95));
    out.push(blob(c, r.map((v) => v * S), T, col, 7));
    // The cloth tied across the chest.
    const knot = s(J.neck).addScaledVector(T, -0.1 * S).addScaledVector(J.back, -0.1 * S);
    out.push(blob(knot, [0.03 * S, 0.025 * S, 0.025 * S], null, accent, 4));
    if (o.load === 'baby') out.push(blob(c.clone().addScaledVector(T, 0.15 * S).addScaledVector(J.back, 0.02 * S), [0.045 * S, 0.05 * S, 0.045 * S], null, (x, y, z) => (z > 0 ? skin : hair), 5));
  }
  // Spinning: distaff in the left hand, the spindle hanging from the right (Cobo Bk. 14 ch. 11).
  if (o.spinning) {
    const l = s(J.arms[0].hand), r = s(J.arms[1].hand);
    const wool = scale(pick(rng, P.cloth.undyed.slice(0, 2)), 1.05);
    out.push(limb(l.clone().add(v3(0, -0.04, 0)), l.clone().add(v3(0.02, 0.22, 0.02)), 0.006, 0.006, [0.15, 0.09, 0.05], 3));
    out.push(blob(l.clone().add(v3(0.02, 0.2, 0.02)), [0.04, 0.06, 0.04], null, wool, 5));
    const sp = r.clone().add(v3(0, -0.28, 0.02));
    out.push(limb(sp, sp.clone().add(v3(0, 0.24, 0)), 0.004, 0.004, [0.15, 0.09, 0.05], 3));
    out.push(blob(sp.clone().add(v3(0, 0.03, 0)), [0.022, 0.008, 0.022], null, [0.2, 0.12, 0.08], 6));
    out.push(blob(sp.clone().add(v3(0, 0.1, 0)), [0.016, 0.04, 0.016], null, wool, 4)); // the cop of spun thread
  }
  // Soldier: mace in the right hand, round shield on the back (Cobo Bk. 14 ch. 9; Guaman Poma p. 196).
  if (soldier) {
    const h = s(J.arms[1].hand);
    const L = P.weapons.champi;
    out.push(limb(h.clone().add(v3(0, -0.35, 0)), h.clone().add(v3(0, L - 0.35, 0)), 0.014, 0.012, [0.09, 0.05, 0.03], 4));
    out.push(blob(h.clone().add(v3(0, L - 0.33, 0)), [0.05, 0.035, 0.05], null, [0.16, 0.06, 0.03], 5));
    const sc = s(J.neck).addScaledVector(T, -0.17 * S).addScaledVector(J.back, 0.11 * S);
    const disc = new THREE.CylinderGeometry(P.weapons.shield / 2, P.weapons.shield / 2, 0.025, 10).rotateX(Math.PI / 2).translate(sc.x, sc.y, sc.z);
    out.push(paint(disc, (x, y) => (Math.abs(y - sc.y) < 0.04 ? P.cloth.dyed[2] : [0.2, 0.14, 0.08])));
  }
  if (official) { // ear spools of rank, and a small bag (chuspa)
    for (const sd of [-1, 1]) out.push(blob(hc.clone().add(v3(sd * hr[0] * 1.02, -hr[1] * 0.1, 0)), [0.006, 0.028, 0.028], null, [0.45, 0.33, 0.12], 6));
    const hip = s(J.legs[1].hip);
    out.push(blob(hip.clone().add(v3(-0.13 * S, 0.02, 0.02)), [0.02, 0.1, 0.1], null, accent, 4));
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
 * A llama or alpaca. o: { rng, alpaca, rest (lying with legs folded),
 * load (paired sacks), head ('up'|'down') }.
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
  const out = [];
  const fat = o.alpaca ? 1.25 : 1;
  const trunkY = o.rest ? 0.36 * W : 0.79 * W;
  const tr = [0.19 * W * fat, 0.22 * W * (o.alpaca ? 1.15 : 1), 0.55 * B];
  out.push(ellipsoid(tr[0], tr[1], tr[2], colour, 8).translate(0, trunkY, 0));
  // Neck nearly upright, head forward.
  const down = o.head === 'down';
  const base = v3(0, trunkY + 0.1 * W, 0.42 * B);
  const nd = down ? v3(0, -0.2, 1).normalize() : v3(0, Math.cos(16 * D), Math.sin(16 * D));
  const nl = A.llama.neck * k * (o.alpaca ? 0.8 : 1);
  const top = base.clone().addScaledVector(nd, nl);
  out.push(limb(base, top, 0.12 * W * fat, 0.075 * W * fat, colour, 7));
  const [face, ear, tail] = A.llama.face.map((v) => v * k);
  const hd = down ? v3(0, -0.8, 0.6).normalize() : v3(0, -0.15, 1).normalize();
  const hcen = top.clone().addScaledVector(hd, face * 0.3).add(v3(0, 0.02, 0));
  out.push(blob(hcen, [0.065 * k * fat, face * 0.42, 0.075 * k], hd, colour, 6));
  out.push(blob(hcen.clone().addScaledVector(hd, face * 0.42).add(v3(0, -0.02 * k, 0)), [0.04 * k, 0.05 * k, 0.045 * k], hd, scale(colour(0, 0, 0), 0.8), 5));
  // Ears, a little curved forward; tassels of red wool (Rowe 1946, p. 239).
  const tassel = !o.alpaca && rng() < A.llama.tassels;
  const tc = pick(rng, [P.cloth.dyed[0], P.cloth.dyed[1], P.cloth.dyed[2]]);
  for (const sd of [-1, 1]) {
    const eb = top.clone().addScaledVector(hd, -0.02).add(v3(sd * 0.04 * k, 0.04 * k, 0));
    const tip = eb.clone().add(v3(sd * 0.035 * k, ear * (o.alpaca ? 0.45 : 0.6), 0.05 * k));
    out.push(limb(eb, tip, 0.022 * k, 0.006 * k, colour, 4));
    if (tassel) out.push(blob(eb.clone().add(v3(sd * 0.035 * k, 0.02, 0)), [0.025, 0.035, 0.025], null, tc, 4));
  }
  if (o.alpaca) out.push(blob(top.clone().add(v3(0, 0.07 * k, -0.02)), [0.07 * k, 0.05 * k, 0.07 * k], null, colour, 5)); // the woolly topknot
  // Tail carried up (Cobo: a palmo long).
  const tb = v3(0, trunkY + 0.12 * W, -0.53 * B);
  out.push(limb(tb, tb.clone().add(v3(0, tail * 0.45, -tail * 0.75)), 0.045 * k, 0.03 * k, colour, 4));
  // Legs.
  const elbow = A.llama.elbow * k;
  for (const [z, front] of [[0.36 * B, true], [-0.38 * B, false]]) for (const sd of [-1, 1]) {
    const x = sd * 0.1 * W * fat;
    if (o.rest) {
      out.push(blob(v3(x * 1.2, 0.06 * W, z * 0.7), [0.045 * W, 0.04 * W, 0.12 * W], null, colour, 5));
      continue;
    }
    const hip = v3(x, trunkY - 0.05 * W, z);
    const joint = v3(x, front ? 0.33 * W : 0.34 * W, z + (front ? 0.02 : -0.06) * W);
    const foot = v3(x, 0.03, z + (front ? 0.04 : -0.01) * W);
    out.push(limb(hip, v3(x, front ? elbow - 0.05 : elbow, z + (front ? 0 : -0.03) * W), 0.07 * W * fat, 0.05 * W, colour, 5));
    out.push(limb(v3(x, front ? elbow - 0.05 : elbow, z + (front ? 0 : -0.03) * W), joint, 0.045 * W, 0.035 * W, colour, 5));
    out.push(limb(joint, foot, 0.035 * W, 0.03 * W, colour, 5));
    out.push(blob(foot.clone().add(v3(0, -0.01, 0.03)), [0.035, 0.02, 0.06], null, [0.05, 0.04, 0.035], 4));
  }
  // Load: two sacks sewn together, one on each side, clear of the spine (Garcilaso Bk. VIII ch. XVI).
  if (o.load && !o.alpaca) {
    const sack = pick(rng, [[0.32, 0.25, 0.16], [0.22, 0.15, 0.09], [0.45, 0.38, 0.28]]);
    const stripe = pick(rng, P.cloth.dyed);
    const sc = (x, y, z) => (Math.floor(z / 0.06 + 50) % 4 === 0 ? stripe : sack);
    for (const sd of [-1, 1]) out.push(blob(v3(sd * (tr[0] + 0.07), trunkY + 0.04, 0), [0.08, 0.17, 0.22], null, sc, 6));
    out.push(blob(v3(0, trunkY + tr[1] - 0.02, 0), [tr[0] * 0.9, 0.03, 0.2], null, sc, 5));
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
  const ty = lying ? 0.13 * W / 0.43 : 0.66 * W;
  out.push(ellipsoid(0.12 * W / 0.43, 0.13 * W / 0.43, 0.27 * W / 0.43, colour, 7).translate(0, ty, 0));
  const k = W / 0.43;
  const neck = v3(0, ty + 0.08 * k, 0.2 * k), head = v3(0, ty + (lying ? 0.1 : 0.17) * k, 0.3 * k);
  out.push(limb(neck, head, 0.07 * k, 0.06 * k, colour, 5));
  out.push(blob(head, [0.065 * k, 0.065 * k, 0.08 * k], null, colour, 6));
  out.push(blob(head.clone().add(v3(0, -0.02 * k, 0.09 * k)), [0.032 * k, 0.03 * k, 0.075 * k], v3(0, 0.2, 1), colour, 4)); // pointed muzzle
  for (const sd of [-1, 1]) out.push(limb(head.clone().add(v3(sd * 0.035 * k, 0.04 * k, -0.01)), head.clone().add(v3(sd * 0.05 * k, 0.09 * k, 0.01)), 0.02 * k, 0.004, colour, 4));
  // Tail curled over the back.
  const tail = new THREE.TorusGeometry(0.055 * k, 0.026 * k, 4, 7, Math.PI * 1.2).rotateY(Math.PI / 2).rotateX(-0.6).translate(0, ty + 0.12 * k, -0.2 * k);
  out.push(paint(tail, colour));
  if (!lying) {
    for (const z of [0.15 * k, -0.16 * k]) for (const sd of [-1, 1]) out.push(limb(v3(sd * 0.06 * k, ty - 0.02, z), v3(sd * 0.06 * k, 0.02, z + 0.01), 0.032 * k, 0.022 * k, colour, 4));
  } else {
    for (const sd of [-1, 1]) out.push(limb(v3(sd * 0.05 * k, 0.04, 0.16 * k), v3(sd * 0.04 * k, 0.03, 0.34 * k), 0.025 * k, 0.02 * k, colour, 4));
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
