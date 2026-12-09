// The few decorative and ritual things of an Inca household, after the
// research of 2026-12-08 (decor of houses and streets): Cobo and Garcilaso
// agree that houses held no ornament (no hangings, pictures or furniture), so
// what shows is at the doors and in the courts: the emblem of a household's
// trade hung at its door (Betanzos), the cloth and cobs of the maize cult on
// a grain bin (Cobo, Arriaga), the household stone in a niche (Arriaga), a
// lord's duho (Cobo, Pizarro), fuel, a cloth line between the court rings, a
// cantuta bush. Sizes and colours from src/shared/params/life.js (`decor`).
//
// Same conventions as ./objects.mjs: each builder returns geometries in the
// object's own frame, y up, +z its front. Hanging things have their origin at
// the hook and hang down from it.

import * as THREE from 'three';
import { LIFE, values, VEGETATION } from '../../../src/shared/params/index.js';
import { box, cob, ellipsoid, kero, lathe, paint } from './objects.mjs';
import { buildPlants } from '../parts/vegetation.mjs';

const V = values(LIFE);
const VEG = values(VEGETATION);
const D = V.decor;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const scale = (c, k) => c.map((v) => v * k);
const [CREAM, FAWN, BROWN, RED, YELLOW] = V.loom.colours;
const CORD = scale(FAWN, 0.8);

/** A cord hanging from the hook down to y = -l. */
const cord = (l, r = 0.005) => paint(new THREE.CylinderGeometry(r, r, l, 4).translate(0, -l / 2, 0), CORD);

/** A maize colour drawn by the shares in the registry. */
function maizeColour(rng) {
  let u = rng();
  for (const c of V.maize.colours) { if ((u -= c[3]) < 0) return c.slice(0, 3); }
  return V.maize.colours[0].slice(0, 3);
}

/**
 * The emblem of the household's trade, hung on a cord by the door (Betanzos
 * Pt. 1 ch. 22): a llama's jaw for herders, feathers and an egg for keepers
 * of birds, a bunch of cobs for farmers, a coiled sling for hunters.
 */
export function insignia(rng, kind) {
  const bone = scale(D.bone, 0.9 + 0.2 * rng());
  const drop = 0.25 + 0.15 * rng();
  const out = [cord(drop)];
  const z = 0.03; // clear of the wall face
  if (kind === 'jaw') {
    // A mandible hung by its hinge end: the tooth row slanting down, the
    // ascending branch up beside the cord.
    const [l, d] = D.jaw;
    const body = box(l, d * 0.55, 0.018, (x) => (x > l * 0.2 ? mix(bone, [0.36, 0.3, 0.2], 0.4) : bone));
    body.translate(l / 2 - 0.02, -d * 0.3, 0).rotateZ(-1.25);
    const ramus = box(0.03, d * 0.9, 0.016, bone).translate(0.01, -d * 0.45, 0);
    for (const g of [body, ramus]) out.push(g.translate(0, -drop, z));
  } else if (kind === 'feathers') {
    // A fan of feathers bound at the quill end, points down; one red.
    const L = D.feathers, n = 7;
    for (let i = 0; i < n; i++) {
      const c = i === 3 ? RED : scale(CREAM, 0.85 + 0.25 * rng());
      const f = paint(new THREE.ConeGeometry(0.018, L * (0.8 + 0.3 * rng()), 3).scale(1, 1, 0.25), c);
      f.rotateX(Math.PI).translate(0, -L * 0.45, 0).rotateZ((i - (n - 1) / 2) * 0.12 + (rng() - 0.5) * 0.05);
      out.push(f.translate(0, -drop, z + i * 0.002));
    }
    out.push(ellipsoid(0.021, 0.028, 0.021, [0.6, 0.57, 0.48], 6).translate(0.05, -drop - 0.03, z + 0.02));
  } else if (kind === 'cobs') {
    // Ears tied by their husks, hanging point down.
    const [l, d] = V.maize.cob;
    const husk = scale(V.maize.straw, 1.1);
    out.push(ellipsoid(0.03, 0.05, 0.02, husk, 5).translate(0, -drop, z));
    const n = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const a = ((i - (n - 1) / 2) / n) * 0.9;
      const g = cob(l * (0.85 + 0.25 * rng()), d, maizeColour(rng)).rotateZ(Math.PI / 2).translate(0, -l / 2 - 0.03, 0).rotateZ(a);
      out.push(g.translate(0, -drop, z + (i % 2) * 0.03));
    }
  } else {
    // A sling (warak'a) coiled and hung by its loop.
    const fibre = rng() < 0.5 ? BROWN : mix(BROWN, RED, 0.3);
    out.push(paint(new THREE.TorusGeometry(0.065, 0.009, 4, 10), fibre).translate(0, -drop - 0.065, z));
    out.push(paint(new THREE.TorusGeometry(0.06, 0.008, 4, 10), fibre).rotateY(0.3).translate(0.004, -drop - 0.07, z + 0.01));
    out.push(cord(0.3, 0.006).translate(0.05, -drop - 0.1, z));
  }
  return out;
}

/**
 * The cloth over a grain bin's lid with a bundle of cobs tied at its peak
 * (Cobo Bk. 13 ch. 27; Arriaga ch. 3). Origin on the floor at the bin's
 * centre, matching ./objects.mjs pirua().
 */
export function binCloth(rng) {
  const H = V.bin.size[0];
  const ground = [CREAM, FAWN][Math.floor(rng() * 2)];
  const band = rng() < 0.6 ? RED : YELLOW;
  const cloth = lathe([[0.33, H + 0.02], [0.315, H + 0.06], [0.13, H + 0.172], [0, H + 0.218]], 10,
    (x, y) => (y < H + 0.07 && y > H + 0.035 ? band : ground));
  const tie = paint(new THREE.TorusGeometry(0.12, 0.008, 3, 10).rotateX(Math.PI / 2).translate(0, H + 0.165, 0), CORD);
  const out = [cloth, tie];
  const [l, d] = V.maize.cob;
  const n = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.5;
    // Lying down the slope of the lid, butts at the peak.
    const g = cob(l, d, maizeColour(rng)).translate(l / 2, 0, 0).rotateZ(-0.55).rotateY(a).translate(0, H + 0.23, 0);
    out.push(g);
  }
  return out;
}

/** A household stone carved as a llama (after Met 314823), on a niche floor. */
export function conopa(rng) {
  const [l, h, w] = D.conopaSize;
  const stone = scale(D.conopaStone, 0.85 + 0.3 * rng());
  const body = ellipsoid(l * 0.36, h * 0.3, w * 0.5, stone, 7).translate(0, h * 0.35, -l * 0.08);
  const neck = box(w * 0.42, h * 0.45, w * 0.45, stone).translate(0, h * 0.42, l * 0.26);
  const head = ellipsoid(w * 0.26, h * 0.12, l * 0.12, stone, 5).translate(0, h * 0.88, l * 0.34);
  const base = box(l * 0.7, h * 0.18, w * 0.8, scale(stone, 0.9));
  // A hollow in the back for offerings of fat (Arriaga's "cochas"); shown as a darker dish.
  const dish = lathe([[0, h * 0.64], [w * 0.22, h * 0.64], [w * 0.24, h * 0.66], [0, h * 0.66]], 6, scale(stone, 0.4)).translate(0, 0, -l * 0.1);
  return [body, neck, head, base, dish];
}

/**
 * A lord's stool, carved from one piece (Cobo Bk. 14 ch. 4): a beast on four
 * short legs with its head low and tail raised, the seat hollowed, a fine
 * mantle over it (Pizarro ch. 12); a rush mat before it and two cups.
 */
export function duho(rng) {
  const [L, H, W] = D.duho;
  const wood = D.duhoWood;
  // Seat: a slab bent so its ends rise (the hollow top).
  const seat = new THREE.BoxGeometry(L, 0.05, W, 8, 1, 2);
  const p = seat.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) p[i + 1] += H - 0.025 + 0.06 * (2 * p[i] / L) ** 2;
  seat.computeVertexNormals();
  const out = [paint(seat, wood)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(box(0.045, H - 0.04, 0.045, scale(wood, 0.85)).translate(sx * (L / 2 - 0.06), 0, sz * (W / 2 - 0.04)));
  // Head low at the front end (+x), tail raised at the back.
  out.push(box(0.07, 0.06, 0.07, wood).translate(L / 2 + 0.03, H - 0.11, 0));
  out.push(box(0.03, 0.03, 0.06, scale(wood, 0.7)).translate(L / 2 + 0.075, H - 0.1, 0));
  out.push(box(0.025, 0.12, 0.035, wood).rotateZ(0.5).translate(-L / 2 - 0.02, H, 0));
  // The fine mantle folded over the seat.
  const mantle = new THREE.BoxGeometry(L * 0.55, 0.008, W + 0.08, 6, 1, 4);
  const q = mantle.attributes.position.array;
  for (let i = 0; i < q.length; i += 3) {
    const over = Math.max(0, Math.abs(q[i + 2]) - W / 2);
    q[i + 1] += H + 0.006 + 0.06 * (2 * q[i] / L) ** 2 - over * 1.6;
  }
  mantle.computeVertexNormals();
  out.push(paint(mantle, (x, y, z) => (Math.abs(z) > W / 2 - 0.02 ? mix(CREAM, RED, 0.6) : CREAM)));
  for (const g of out) g.rotateY(Math.PI / 2); // the beast faces +z, the court
  // The mat before it, and two cups set on it.
  const [ml, mw] = D.rushMat;
  const rush = mix(V.maize.stalk, [0.12, 0.14, 0.05], 0.4);
  out.push(box(mw, 0.012, ml, (x, y, z) => scale(rush, 0.9 + 0.2 * ((Math.floor((x + 1) * 40) % 2)))).translate(0, 0, ml / 2 + W / 2 + 0.1));
  for (const s of [-1, 1]) out.push(...kero(V.kero, rng).map((g) => g.translate(s * 0.09, 0.012, 0.55)));
  return out;
}

/**
 * A stack of dung cakes (Sillar 2000): courses of flat cakes laid in a
 * block, each course shifted and its edge broken into the cakes' curves.
 */
export function dungStack(rng) {
  const [L, W, H] = D.dungStack;
  const n = Math.round(H / 0.045);
  const out = [];
  for (let i = 0; i < n; i++) {
    const top = i === n - 1;
    const l = L * (1 - 0.15 * (i / n)) - (top ? 0.3 * rng() : 0), w = W * (1 - 0.12 * (i / n));
    const g = new THREE.BoxGeometry(l, 0.045, w, Math.round(l / 0.15) * 2, 1, Math.round(w / 0.15) * 2);
    const p = g.attributes.position.array;
    for (let k = 0; k < p.length; k += 3) {
      // Scallops of 0.15 m cakes along the sides.
      const sx = Math.abs(p[k]) > l / 2 - 1e-4, sz = Math.abs(p[k + 2]) > w / 2 - 1e-4;
      const scal = (u) => 0.03 * Math.abs(Math.sin((u / 0.15) * Math.PI));
      if (sz) p[k + 2] -= Math.sign(p[k + 2]) * scal(p[k]);
      if (sx) p[k] -= Math.sign(p[k]) * scal(p[k + 2]);
    }
    g.translate((rng() - 0.5) * 0.06, 0.0225 + i * 0.045, (rng() - 0.5) * 0.05).rotateY((rng() - 0.5) * 0.06);
    g.computeVertexNormals();
    const tone = 0.8 + 0.4 * rng();
    out.push(paint(g, (x, y) => scale(D.dungAlbedo, tone * (y - Math.floor(y / 0.045) * 0.045 < 0.006 ? 0.75 : 1))));
  }
  return out;
}

/** A bundle of firewood, tied at two places, for leaning on a wall. */
export function firewood(rng) {
  const out = [];
  const len = 1.1 + 0.2 * rng();
  const bark = [0.13, 0.1, 0.07];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2, r = 0.05 + 0.03 * rng();
    const l = len * (0.85 + 0.2 * rng());
    out.push(paint(new THREE.CylinderGeometry(0.012, 0.016, l, 4).translate(Math.cos(a) * r, l / 2, Math.sin(a) * r * 0.6), scale(bark, 0.75 + 0.5 * rng())));
  }
  for (const y of [0.3, 0.8]) out.push(paint(new THREE.TorusGeometry(0.085, 0.008, 3, 8).rotateX(Math.PI / 2).scale(1, 1, 0.7).translate(0, y * len, 0), CORD));
  return out;
}

/**
 * A cord from ring to ring with cloth folded over it. Built along +z from
 * z = 0 (height y0) to z = span (height y1), sagging `sag` at the middle.
 */
export function clothLine(rng, span, y0, y1, sag) {
  const out = [];
  const at = (t) => y0 + (y1 - y0) * t - 4 * sag * t * (1 - t);
  const m = 10;
  for (let i = 0; i < m; i++) {
    const t0 = i / m, t1 = (i + 1) / m;
    const a = new THREE.Vector3(0, at(t0), span * t0), b = new THREE.Vector3(0, at(t1), span * t1);
    const g = new THREE.CylinderGeometry(0.006, 0.006, a.distanceTo(b), 3);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    out.push(paint(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), CORD));
  }
  // One or two blankets (chusi) folded over the cord: undyed, a narrow band at the hem.
  const k = 1 + (rng() < 0.5 ? 1 : 0);
  for (let j = 0; j < k; j++) {
    const t = k === 1 ? 0.4 + 0.2 * rng() : 0.25 + 0.5 * j + (rng() - 0.5) * 0.1;
    const w = 0.85 + 0.15 * rng(), hang = 0.5 + 0.15 * rng();
    const ground = [CREAM, FAWN, BROWN][Math.floor(rng() * 3)];
    const band = rng() < 0.5 ? RED : YELLOW;
    const y = at(t);
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.006, hang, w, 1, 4, 4);
      const p = g.attributes.position.array;
      // A soft fold: the cloth swings out a little towards the hem.
      for (let i = 0; i < p.length; i += 3) p[i] += s * (0.02 + 0.06 * Math.max(0, (hang / 2 - p[i + 1]) / hang) ** 1.5); // max: a float a hair below 0 gives NaN
      g.computeVertexNormals();
      out.push(paint(g.translate(0, y - hang / 2, span * t), (x, yy) => (yy < y - hang + 0.07 && yy > y - hang + 0.03 ? band : ground)));
    }
  }
  return out;
}

/**
 * A cantuta bush (Cobo Bk. 5 ch. 37): grown like the valley's kiswar
 * (../parts/vegetation.mjs), several ascending stems and a lumpy crown of
 * small leaves, at the cantuta's size and in its colours, with a scatter of
 * drooping crimson or yellow trumpets on the outside of the crown.
 */
export function cantuta(rng) {
  const [H] = D.cantutaSize;
  const [leaf, crimson, yellow] = D.cantutaColours;
  const b = buildPlants([{ x: 0, y: 0, z: 0, species: 'kiswar', plain: true, scale: H / VEG.form.kiswar.height,
    seed: Math.floor(rng() * 1e9), foliage: leaf, bark: [0.07, 0.06, 0.04] }], () => 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.col), 3));
  g.setIndex(b.idx);
  const out = [g];
  // Flowers at leaf vertices on the outside and upper part of the crown.
  const flower = rng() < 0.7 ? crimson : yellow;
  const p = b.pos, c = b.col;
  let reach = 0;
  for (let i = 0; i < p.length; i += 3) reach = Math.max(reach, Math.hypot(p[i], p[i + 2]));
  for (let k = 0, tries = 0; k < 30 && tries < 2000; tries++) {
    const i = 3 * Math.floor(rng() * (p.length / 3));
    if (c[i + 1] <= c[i] || p[i + 1] < H * 0.35 || Math.hypot(p[i], p[i + 2]) < reach * 0.6) continue;
    const f = paint(new THREE.ConeGeometry(0.018, 0.07, 5, 1, true).translate(0, -0.035, 0), mix(flower, CREAM, 0.1 * rng()));
    out.push(f.rotateZ((rng() - 0.5) * 0.6).rotateY(rng() * 6.3).translate(p[i], p[i + 1], p[i + 2]));
    k++;
  }
  return out;
}

/**
 * A tuft of grass at the foot of a wall, where feet and brooms do not reach:
 * a few dozen blades from a small crown, arching outward, dry and straw-pale
 * in June with a little green left at the base. Blades are thin two-sided
 * strips of two segments.
 */
export function tuft(rng) {
  const [h0, h1] = D.tuftSize;
  const [dry, green] = D.tuftColours;
  const H = h0 + (h1 - h0) * rng();
  const n = 5 + Math.floor(rng() * 8);
  const pos = [], nor = [], col = [], idx = [];
  const crown = 0.02 + 0.03 * rng();
  for (let b = 0; b < n; b++) {
    const a = rng() * Math.PI * 2, r0 = crown * Math.sqrt(rng());
    const lean = 0.25 + 0.9 * rng() ** 1.5; // radians from vertical at the tip
    const len = H * (0.55 + 0.45 * rng()), w = 0.004 + 0.003 * rng();
    const ca = Math.cos(a), sa = Math.sin(a);
    const tone = mix(dry, green, Math.max(0, 0.5 - rng()) * 1.2).map((c) => c * (0.8 + 0.35 * rng()));
    const base = pos.length / 3;
    const segs = 2;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, th = lean * t * t;
      const rr = r0 + len * Math.sin(th) * 0.6, y = len * (Math.cos(th) * t + 0.02);
      const half = w * (1 - 0.85 * t);
      // the blade's width runs across its lean, its face outward
      for (const side of [-1, 1]) {
        pos.push(ca * rr - sa * half * side, y, sa * rr + ca * half * side);
        nor.push(ca * Math.cos(th) * 0.7, 0.7, sa * Math.cos(th) * 0.7);
        col.push(...mix(tone, green, (1 - t) * 0.25).map((c) => c * (0.85 + 0.15 * t)));
      }
    }
    for (let s = 0; s < segs; s++) {
      const i = base + s * 2;
      idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); // one face
      idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); // and the other
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return [g];
}
