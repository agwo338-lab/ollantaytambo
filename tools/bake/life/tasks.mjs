// The things of household tasks in progress (../life/scenes.mjs places them):
// the meal's dishes, the spinner's dish and thread, the cloth of shelled and
// sorted maize, the brewing jar and its fire, the cradle and the toddler's
// pit, the broom and the swept ground, fodder, tools, cord work, the
// official's khipu. Forms and sizes from src/shared/params/households.js and
// the activity-traces research (2026-12-08); colours are reflectances.
//
// Same conventions as ./objects.mjs: each builder returns geometries in the
// object's own frame, origin on the ground at its centre, y up, +z its front.
// Builders named `...Decal` are flat grids meant to be draped on the ground.

import * as THREE from 'three';
import { HOUSEHOLDS, LIFE, TOWN, values } from '../../../src/shared/params/index.js';
import { box, cob, ellipsoid, kero, lathe, olla, paint, paintedPlate, paintedUrpu, plate, rod, urpu } from './objects.mjs';

const V = values(LIFE);
const H = values(HOUSEHOLDS);
const EARTH = values(TOWN).albedo.earth;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const scale = (c, k) => c.map((v) => v * k);
const [CREAM, FAWN, BROWN, RED, YELLOW] = V.loom.colours;
const WOOD = [0.13, 0.08, 0.045];
const STRAW = V.maize.straw;
const CLAY = [0.24, 0.13, 0.075];
const SOOT = V.hearth.soot;
const ASH = [0.2, 0.19, 0.18];
const GOURD = [0.3, 0.2, 0.09];
const GRASS = [0.09, 0.13, 0.035];
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

/** A maize colour drawn by the shares in the registry. */
export function maizeColour(rng) {
  let u = rng();
  for (const c of V.maize.colours) { if ((u -= c[3]) < 0) return c.slice(0, 3); }
  return V.maize.colours[0].slice(0, 3);
}

/**
 * The colour of a heap of mixed kernels: the shares' mean. Mixed grain is
 * finer than the mesh, so per-vertex picks would smear into rainbow
 * gradients across the triangles; heaps vary in brightness only.
 */
export const MAIZE_MIX = V.maize.colours.reduce((a, c) => a.map((v, i) => v + c[i] * c[3]), [0, 0, 0]);

/** A low mound (a heap of grain, husks, sweepings): a flattened dome, mottled. */
export function mound(r, h, color, seg = 7, rng = Math.random) {
  const g = new THREE.SphereGeometry(1, seg, Math.max(3, Math.round(seg / 2)), 0, TAU, 0, Math.PI / 2).scale(r, h, r * (0.8 + 0.3 * rng()));
  const p = g.attributes.position.array;
  // Lumpy: the rim wanders in and out and the surface rises and dips, so
  // that no heap shows the sphere's regular facets.
  for (let i = 0; i < p.length; i += 3) {
    const k = 1 + (hash(p[i] * 9, p[i + 2] * 9) - 0.5) * 0.25; p[i] *= k; p[i + 2] *= k;
    if (p[i + 1] > 1e-4) p[i + 1] *= 1 + (hash(p[i] * 23 + 5, p[i + 2] * 23) - 0.5) * 0.35;
  }
  g.computeVertexNormals();
  return paint(g, typeof color === 'function' ? color : (x, y, z) => scale(color, 0.85 + 0.3 * hash(x * 31, z * 31)));
}

/**
 * A patch on the ground with a ragged outline (ash, a dug hole): a polar grid
 * of radius `r`, squashed by `sz` along z, coloured by fn(x, z, q) with q the
 * fraction of the way out. Its rim is the trodden earth's albedo, so that the
 * patch fades into the ground rather than ending in an edge.
 */
export function patch(r, sz, fn, rng, rings = 5, seg = 18) {
  const ph = [rng() * TAU, rng() * TAU];
  const pos = [0, 0, 0], col = [...fn(0, 0, 0)], idx = [];
  for (let i = 1; i <= rings; i++) {
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU, q = i / rings;
      const rr = r * q * (1 + 0.16 * Math.sin(3 * a + ph[0]) + 0.09 * Math.sin(5 * a + ph[1]) + (q > 0.5 ? 0.12 * (hash(i, j) - 0.5) : 0));
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr * sz;
      pos.push(x, 0, z);
      col.push(...(i === rings ? EARTH : mix(fn(x, z, q), EARTH, Math.max(0, (q - 0.6) / 0.4) ** 1.5)));
    }
  }
  const v = (i, j) => (i === 0 ? 0 : 1 + (i - 1) * seg + (j % seg));
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    if (i === 0) idx.push(0, v(1, j + 1), v(1, j));
    else idx.push(v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i, j), v(i + 1, j + 1), v(i + 1, j));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/**
 * A cloth spread on the ground, w × d: a grid with a little slack (folds of
 * a centimetre or so) and a hem that lifts, so it reads as cloth lying on
 * earth, not a painted rectangle. Coloured by fn(x, z).
 */
export function spreadCloth(w, d, fn, rng) {
  const g = new THREE.PlaneGeometry(w, d, 8, 8).rotateX(-Math.PI / 2);
  const p = g.attributes.position.array, ph = rng() * TAU;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], z = p[i + 2];
    const e = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2));
    p[i + 1] = 0.012 * (1 + Math.sin(x * 6 + ph) * Math.sin(z * 5 - ph)) + 0.006 * hash(x * 11, z * 11) + (e > 0.99 ? 0.015 * hash(x * 13, z * 17) : 0);
    // Corners drawn in a little: cloth does not lie square.
    if (e > 0.99) { p[i] *= 0.97 + 0.03 * hash(z * 5, x); p[i + 2] *= 0.97 + 0.03 * hash(x * 5, z); }
  }
  g.computeVertexNormals();
  return paint(g, (x, y, z) => fn(x, z));
}

/** A flat grid of w × d, `n` cells along each side, coloured by fn(x, z) (for draping). */
export function decal(w, d, n, fn) {
  const g = new THREE.PlaneGeometry(w, d, n, n).rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return paint(g, (x, y, z) => fn(x, z));
}

// --- The meal ------------------------------------------------------------------

/** Food in a dish: mote (boiled maize), locro (stew) or cancha (toasted maize). */
const FOOD = { mote: [0.5, 0.42, 0.24], locro: [0.36, 0.16, 0.05], cancha: [0.4, 0.22, 0.07], potato: [0.42, 0.33, 0.18] };
export function servedPlate(rng, food = 'mote', eaten = 0, painted = false) {
  const [h, w] = V.plate;
  const out = painted ? paintedPlate(rng) : plate(rng);
  if (eaten < 1) out.push(mound(w * 0.32 * (1 - eaten * 0.6), 0.025 * (1 - eaten), FOOD[food], 6, rng).translate(0, h * 0.7, 0));
  return out;
}

/** The toasting pot, wide and shallow, blackened outside, a layer of toasted kernels in it. */
export function toaster(rng, full = true) {
  const [d, dep] = H.objects.toaster;
  const r = d / 2;
  const prof = [[0, 0], [r * 0.6, 0.004], [r * 0.95, dep * 0.6], [r, dep], [r * 0.93, dep], [r * 0.88, dep * 0.55], [r * 0.55, 0.012], [0, 0.01]];
  const out = [lathe(prof, 10, (x, y, z, nx, ny) => (ny < 0.2 && y < dep * 0.8 ? mix(SOOT, CLAY, 0.25) : CLAY))];
  if (full) out.push(mound(r * 0.8, dep * 0.35, (x, y, z) => scale(FOOD.cancha, 0.7 + 0.6 * hash(x * 90, z * 90)), 8, rng).translate(0, 0.012, 0));
  return out;
}

/** Half a gourd, used as a ladle or a bowl. */
export function halfGourd(rng, r = 0.075) {
  return [lathe([[0, 0], [r * 0.55, 0.004], [r * 0.9, r * 0.35], [r, r * 0.75], [r * 0.93, r * 0.75], [r * 0.84, r * 0.4], [0, r * 0.1]], 7, scale(GOURD, 0.85 + 0.3 * rng()))];
}

/** A cooking pot taken off the stove, with a gourd ladle in it. */
export function servingPot(rng) {
  const h = 0.2 + 0.05 * rng();
  const out = olla(h, rng, false);
  const g = halfGourd(rng, 0.06)[0].rotateX(0.5).translate(0.02, h * 0.82, 0.02);
  out.push(g, rod(0.006, 0.16, WOOD, 3).rotateZ(-0.9).translate(0.06, h * 0.9, 0.02));
  return out;
}

// --- Fibre ---------------------------------------------------------------------

/** A spindle resting in a small dish, a cop of thread on the shaft (Cobo Bk. 14 ch. 11). */
export function spindleInDish(rng) {
  const [L, wd] = H.objects.spindle;
  const out = [lathe([[0, 0], [0.04, 0.002], [0.06, 0.018], [0.055, 0.02], [0, 0.006]], 7, scale(CLAY, 0.9 + 0.2 * rng()))];
  const wool = scale([CREAM, FAWN, BROWN][Math.floor(rng() * 3)], 0.95);
  // Lying across the dish, the whorl end in it.
  out.push(rod(0.004, L, WOOD, 3).rotateY(0.4).translate(0.06, 0.03, 0.02));
  out.push(paint(new THREE.CylinderGeometry(wd / 2, wd / 2, 0.008, 7).rotateZ(Math.PI / 2).rotateY(0.4).translate(-0.02, 0.03, -0.015), [0.18, 0.11, 0.07]));
  out.push(ellipsoid(0.04, 0.016, 0.016, wool, 5).rotateY(0.4).translate(0.03, 0.032, 0.008));
  return out;
}

/** Balls of spun thread, some dyed. */
export function threadBalls(rng, n = 3) {
  const d = H.objects.threadBall;
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = rng() < 0.3 ? [RED, mix(RED, YELLOW, 0.6), [0.03, 0.05, 0.12]][Math.floor(rng() * 3)] : [CREAM, FAWN, BROWN][Math.floor(rng() * 3)];
    const a = (i / n) * TAU + rng(), rr = i ? d * 0.6 : 0;
    out.push(ellipsoid(d / 2, d * 0.45, d / 2, (x, y, z) => scale(c, 0.85 + 0.25 * hash(x * 200 + y * 50, z * 200)), 6).translate(Math.cos(a) * rr, d * 0.42, Math.sin(a) * rr));
  }
  return out;
}

/** A tuft of teased fleece. */
export const fleece = (rng) => [mound(0.16, 0.07, scale([CREAM, FAWN, BROWN][Math.floor(rng() * 3)], 1.1), 6, rng)];

/** A round coiled-ichu basket, with something in it. */
export function basket(rng, contents = null) {
  const [d, h] = H.objects.basket;
  const r = d / 2;
  const out = [lathe([[0, 0], [r * 0.8, 0.005], [r * 0.95, h * 0.5], [r, h], [r * 0.95, h], [r * 0.9, h * 0.5], [r * 0.75, 0.02], [0, 0.02]], 10,
    (x, y) => scale(STRAW, 0.8 + 0.25 * (Math.floor(y / 0.018) % 2)))];
  if (contents === 'balls') out.push(...threadBalls(rng, 3).map((g) => g.translate(0, h * 0.35, 0)));
  if (contents === 'cobs') for (let i = 0; i < 6; i++) out.push(cob(V.maize.cob[0] * 0.9, V.maize.cob[1], maizeColour(rng)).rotateY(rng() * TAU).translate((rng() - 0.5) * r, h * 0.7 + (i % 3) * 0.03, (rng() - 0.5) * r));
  if (contents === 'kernels') out.push(mound(r * 0.92, 0.05, (x, y, z) => scale(MAIZE_MIX, 0.8 + 0.25 * hash(x * 70, z * 70)), 8, rng).translate(0, h * 0.75, 0));
  if (contents === 'potatoes') out.push(mound(r * 0.9, 0.07, (x, y, z) => scale([0.31, 0.17, 0.08], 0.8 + 0.4 * hash(x * 40, z * 40)), 8, rng).translate(0, h * 0.7, 0));
  return out;
}

/** Mending a cloth stretched over a pot's mouth (Garcilaso Bk. IV ch. 14). */
export function mending(rng) {
  const out = olla(0.2, rng, false);
  const c = [CREAM, FAWN, BROWN][Math.floor(rng() * 3)];
  out.push(mound(0.13, 0.03, (x, y, z) => (Math.abs(z) > 0.08 ? mix(c, RED, 0.4) : c), 8, rng).translate(0, 0.19, 0));
  out.push(paint(new THREE.CylinderGeometry(0.11, 0.16, 0.08, 8, 1, true).translate(0, 0.16, 0), c));
  return out;
}

// --- Maize and potatoes ----------------------------------------------------------

/**
 * The cloth on which a household shells and sorts its maize: whole cobs in a
 * heap at one end, kernels in two or three piles sorted by colour, a few
 * cobs on the cloth. Kernels and cobs in the registry's colours.
 */
export function shellingCloth(rng) {
  const [s0, s1] = H.objects.cloth;
  const w = s0 + rng() * (s1 - s0), d = w * (0.85 + 0.2 * rng());
  // Worn everyday cloth, dulled with dust: fawn and brown more often than cream.
  const c = scale([FAWN, BROWN, FAWN, CREAM][Math.floor(rng() * 4)], 0.8);
  const out = [spreadCloth(w, d, (x, z) => (Math.abs(x) > w * 0.42 || Math.abs(z) > d * 0.42 ? mix(c, RED, 0.3) : scale(c, 0.92 + 0.12 * hash(x * 9, z * 9))), rng)];
  // Sorted piles of kernels: each pile one colour.
  const colours = [...V.maize.colours].sort(() => rng() - 0.5).slice(0, 2 + Math.floor(rng() * 2));
  colours.forEach((col, i) => {
    const x = -w * 0.25 + i * (w * 0.25), z = -d * 0.15 + (rng() - 0.5) * 0.1;
    out.push(mound(0.1 + 0.05 * rng(), 0.04 + 0.02 * rng(), (px, py, pz) => scale(col.slice(0, 3), 0.8 + 0.4 * hash(px * 120, pz * 120)), 7, rng).translate(x, 0.004, z));
  });
  // Whole cobs at the near edge, a few lying loose.
  for (let i = 0; i < 7; i++) {
    out.push(cob(V.maize.cob[0], V.maize.cob[1], maizeColour(rng)).rotateY(rng() * TAU).translate((rng() - 0.5) * w * 0.6, 0.025 + (i > 4 ? 0.035 : 0), d * 0.28 + (rng() - 0.5) * 0.12));
  }
  return out;
}

/** Bare cob cores, kept for fuel (Cobo Bk. 4), in a loose heap. */
export function coreHeap(rng, n = 14) {
  const out = [];
  const pink = [0.36, 0.22, 0.15], red = [0.22, 0.07, 0.05];
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, rr = 0.16 * Math.sqrt(rng());
    out.push(cob(V.maize.cob[0] * (0.6 + 0.3 * rng()), V.maize.cob[1] * 0.6, scale(rng() < 0.75 ? pink : red, 0.85 + 0.3 * rng()))
      .rotateY(rng() * TAU).translate(Math.cos(a) * rr, 0.02 + (rr < 0.08 ? 0.03 : 0), Math.sin(a) * rr));
  }
  return out;
}

/** A heap of stripped husks, straw-gold. */
/**
 * Stripped husks: a low heap, darker in its gaps, with loose husks lying on
 * it and round its foot (flattened spindles), so that it does not shade as
 * one smooth dome.
 */
export function huskHeap(rng) {
  const R = 0.32 + 0.12 * rng(), Hh = 0.12 + 0.05 * rng();
  const husk = mix(STRAW, CREAM, 0.15);
  const out = [mound(R, Hh, (x, y, z) => scale(husk, 0.45 + 0.55 * hash(x * 40, z * 40)), 12, rng)];
  for (let i = 0; i < 26; i++) {
    const a = rng() * TAU, d = R * Math.sqrt(rng()) * 1.15;
    const y = d < R ? Hh * Math.sqrt(Math.max(0, 1 - (d / R) ** 2)) : 0.005;
    out.push(ellipsoid(0.03 + 0.015 * rng(), 0.005, 0.08 + 0.04 * rng(), scale(husk, 0.7 + 0.45 * rng()), 4)
      .rotateX((rng() - 0.5) * 0.8).rotateY(rng() * TAU).translate(Math.cos(a) * d, y, Math.sin(a) * d));
  }
  return out;
}

/** Potatoes sorted into three piles: to eat, for seed (small), bitter ones (Cobo Bk. 4). */
export function potatoPiles(rng) {
  const skins = [[0.31, 0.17, 0.08], [0.36, 0.26, 0.12], [0.14, 0.05, 0.07], [0.26, 0.09, 0.07]];
  const out = [];
  // Sorted by kind: each pile one colour of skin.
  const kinds = [...skins].sort(() => rng() - 0.5);
  [[-0.35, 0.16, 0.08], [0.05, 0.11, 0.05], [0.38, 0.1, 0.045]].forEach(([x, r, h], i) => {
    out.push(mound(r, h, (px, py, pz) => scale(kinds[i], 0.8 + 0.3 * hash(px * 90, pz * 90)), 7, rng).translate(x, 0, (rng() - 0.5) * 0.1));
  });
  return out;
}

// --- Chicha ----------------------------------------------------------------------

/** The fermenting jar half sunk in the ground, ringed with stones, a cloth and a plate over its mouth. */
export function brewJar(rng) {
  const [hh, bd] = H.objects.brewJar;
  const h = hh * (0.85 + 0.25 * rng()), r = bd / 2 * (h / hh);
  const sunk = h * 0.4;
  const prof = [[0, 0], [r * 0.5, h * 0.05], [r * 0.9, h * 0.25], [r, h * 0.45], [r * 0.92, h * 0.68], [r * 0.62, h * 0.86], [r * 0.4, h * 0.93], [r * 0.43, h], [r * 0.36, h], [0, h * 0.97]];
  const out = [lathe(prof, 12, (x, y) => (y < sunk + 0.04 ? scale(CLAY, 0.7) : y > h * 0.9 ? scale(CLAY, 0.85) : CLAY)).translate(0, -sunk, 0)];
  // Stones round the foot.
  const rr = r * Math.sin(Math.acos(Math.min(1, Math.max(-1, (sunk / h - 0.45) / 0.45)))) + 0.06;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rng() * 0.3;
    out.push(ellipsoid(0.07 + 0.03 * rng(), 0.045, 0.06, scale([0.2, 0.18, 0.16], 0.8 + 0.4 * rng()), 5).rotateY(a).translate(Math.cos(a) * (r * 0.95 + 0.05), 0.02, Math.sin(a) * (r * 0.95 + 0.05)));
  }
  // Cloth over the mouth, weighted with a plate.
  const top = h - sunk;
  const c = [CREAM, FAWN][Math.floor(rng() * 2)];
  out.push(paint(new THREE.CylinderGeometry(r * 0.5, r * 0.62, 0.07, 9, 1, false).translate(0, top - 0.02, 0), (x, y, z, nx, ny) => (ny > 0.5 ? c : scale(c, 0.85))));
  out.push(...plate(rng).map((g) => g.translate(0, top + 0.015, 0)));
  return out;
}

/** The stirring paddle, leant against a wall (origin at its foot). */
export function paddle(rng) {
  const L = H.objects.paddle * (0.9 + 0.2 * rng());
  return [rod(0.014, L, WOOD, 4).rotateZ(Math.PI / 2).translate(0, L / 2, 0), box(0.07, 0.16, 0.012, WOOD).translate(0, 0.02, 0)];
}

/**
 * A fire in a court corner: a ring of stones, ash, a few dung cakes, a big
 * pot on three stones over it (the brewing or an outdoor cooking fire).
 */
export function outdoorFire(rng, big = true) {
  const out = [mound(0.38, 0.03, (x, y, z) => mix(ASH, SOOT, 0.4 + 0.4 * hash(x * 30, z * 30)), 8, rng)];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rng() * 0.3;
    out.push(ellipsoid(0.09, 0.06, 0.07, scale([0.18, 0.16, 0.14], 0.7 + 0.4 * rng()), 5).rotateY(a).translate(Math.cos(a) * 0.42, 0.03, Math.sin(a) * 0.42));
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    out.push(ellipsoid(0.07, 0.09, 0.07, [0.17, 0.15, 0.13], 5).translate(Math.cos(a) * 0.17, 0.07, Math.sin(a) * 0.17));
  }
  // Embers and half-burnt dung cakes.
  for (let i = 0; i < 4; i++) out.push(ellipsoid(0.06, 0.018, 0.055, i < 2 ? [0.55, 0.12, 0.02] : [0.09, 0.07, 0.05], 5).rotateY(rng() * TAU).translate((rng() - 0.5) * 0.14, 0.04, (rng() - 0.5) * 0.14));
  if (big) {
    const h = 0.42 + 0.08 * rng();
    out.push(...olla(h, rng, false).map((g) => g.translate(0, 0.14, 0)));
  }
  return out;
}

// --- Children ----------------------------------------------------------------------

/**
 * The cradle (quirau), after Cobo Bk. 14 ch. 6: a boat-shaped bed of rods on
 * four short feet, the head pair higher; a folded blanket; two crossed hoops
 * over the head and a small one over the feet, a mantle thrown over them.
 */
export function cradle(rng) {
  const [L, W, legH] = H.objects.cradle;
  const out = [];
  const bed = legH * 0.85;
  // The bed: rods side by side along its length, narrowing to the ends and
  // the outer ones rising there, so that it is shaped like a boat.
  for (let i = 0; i < 7; i++) {
    const x = -W / 2 + (i + 0.5) * (W / 7), side = i === 0 || i === 6;
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const t = (k / 6 - 0.5) * 2;
      pts.push(new THREE.Vector3(x * (1 - 0.3 * t * t), bed + (side ? 0.04 + 0.05 * t * t : 0.015 * t * t), (t * L) / 2));
    }
    out.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, side ? 0.013 : 0.01, 4, false), scale(WOOD, 1.25)));
  }
  for (const [z, h] of [[L * 0.38, legH], [-L * 0.38, legH * 0.8]]) for (const x of [-W * 0.36, W * 0.36]) out.push(rod(0.014, h, WOOD, 4).rotateZ(Math.PI / 2).translate(x, h / 2, z));
  // The everyday mantle over the hoops at the head and the folded blanket
  // under the child: worn browns, a stripe or two.
  const c = scale([BROWN, mix(RED, BROWN, 0.65), FAWN, mix(BROWN, [0.05, 0.04, 0.035], 0.4)][Math.floor(rng() * 4)], 0.85);
  const band = mix(c, YELLOW, 0.25);
  out.push(box(W * 0.72, 0.035, L * 0.8, scale(c, 1.1)).translate(0, bed + 0.005, 0));
  // The mantle: a tunnel tapering from the head (z = zh) to its open mouth
  // (zm), its edges hanging over the sides below the bed's rim.
  const zh = L * 0.46, zm = L * 0.02, nu = 6, nv = 12;
  const pos = [], idx = [];
  for (let iu = 0; iu <= nu; iu++) {
    const u = iu / nu, z = zh + (zm - zh) * u, R = W * (0.55 - 0.12 * u);
    for (let iv = 0; iv <= nv; iv++) {
      const a = (iv / nv - 0.5) * (Math.PI + 0.9);
      const droop = Math.max(0, Math.abs(a) - Math.PI / 2);
      pos.push(Math.sin(a) * R * (1 + 0.15 * droop), bed + 0.03 + Math.max(0, Math.cos(a)) * R * 0.85 - droop * 0.12 + 0.01 * Math.sin(iu * 2.3 + iv), z);
    }
  }
  for (let iu = 0; iu < nu; iu++) for (let iv = 0; iv < nv; iv++) {
    const a = iu * (nv + 1) + iv, b = a + nv + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  // The head end closed by the mantle's fall.
  const cap = pos.length / 3;
  pos.push(0, bed + 0.02, zh + 0.01);
  for (let iv = 0; iv < nv; iv++) idx.push(cap, iv + 1, iv);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  out.push(paint(g, (x, y, z) => (Math.abs(z - (zh + zm) / 2) < 0.025 || Math.abs(z - zm - 0.03) < 0.015 ? band : c)));
  // The swaddled child under the blanket, its face in the mouth of the hood.
  out.push(ellipsoid(0.075, 0.055, 0.19, mix(CREAM, FAWN, 0.5), 6).translate(0, bed + 0.06, -L * 0.12));
  out.push(ellipsoid(0.045, 0.04, 0.04, [0.2, 0.09, 0.045], 5).translate(0, bed + 0.08, zm + 0.06));
  // The small hoop over the feet.
  out.push(paint(new THREE.TorusGeometry(W * 0.36, 0.007, 3, 8, Math.PI).translate(0, bed + 0.04, -L * 0.33), WOOD));
  return out;
}

/** The toddler's pit (Garcilaso Bk. IV ch. 12): a dark hole ringed with rags, a few toys before it. */
export function pitDecal(rng) {
  const [d] = H.objects.pit;
  const r = d / 2, R = r + 0.3;
  // The hole dark, a ring of dug earth thrown up round it, then the court's earth.
  return [patch(R, 1, (x, z, q) => {
    const t = q * R;
    if (t < r * 0.85) return [0.02, 0.016, 0.013];
    return mix([0.1, 0.075, 0.05], [0.15, 0.115, 0.08], hash(x * 20, z * 20));
  }, rng, 6, 20)];
}
export function pitRim(rng) {
  const [d] = H.objects.pit;
  const out = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rng() * 0.3;
    out.push(ellipsoid(0.08, 0.03, 0.05, scale([CREAM, FAWN, BROWN, RED][Math.floor(rng() * 4)], 0.7), 4).rotateY(a + Math.PI / 2).translate(Math.cos(a) * d * 0.52, 0.01, Math.sin(a) * d * 0.52));
  }
  // Toys: a few knucklebones and a small stone, a rag doll.
  for (let i = 0; i < 3; i++) out.push(ellipsoid(0.02, 0.012, 0.015, [0.45, 0.42, 0.36], 4).translate(d * 0.65 + rng() * 0.1, 0.008, (rng() - 0.5) * 0.2));
  out.push(ellipsoid(0.03, 0.06, 0.025, mix(FAWN, RED, 0.3), 5).rotateZ(1.4).translate(d * 0.7, 0.02, 0.12));
  return out;
}

// --- Cleaning, fodder, tools -------------------------------------------------------

/** An ichu broom, a bundle tied at the top (origin at its foot, leaning set by the caller). */
export function broom(rng) {
  const [L, t] = H.traces.broom;
  const g = new THREE.CylinderGeometry(t * 0.35, t * 0.7, L, 6, 2).translate(0, L / 2, 0);
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) if (p[i + 1] < 0.02) { p[i] *= 1.4; p[i + 2] *= 0.8; }
  g.computeVertexNormals();
  return [paint(g, (x, y) => scale(STRAW, y > L * 0.75 && y < L * 0.8 ? 0.5 : 0.95 + 0.1 * Math.sin(x * 300)))];
}


/** A small heap of sweepings: dust, husk, straw, a sherd or two. */
export function sweepings(rng) {
  const out = [mound(0.22, 0.05, (x, y, z) => mix([0.27, 0.21, 0.15], STRAW, 0.4 * hash(x * 60, z * 60)), 7, rng)];
  for (let i = 0; i < 2; i++) out.push(box(0.05, 0.008, 0.04, CLAY).rotateY(rng() * TAU).rotateX(0.3).translate((rng() - 0.5) * 0.25, 0.03, (rng() - 0.5) * 0.2));
  return out;
}

/** Ash and refuse against a wall: a grey patch with sherds, cob cores and a bone or two, draped. */
export function middenDecal(rng, w) {
  // Grey ash, darker where wet, fading into the earth: no edge.
  return [patch(w / 2, 0.6, (x, z, q) => mix(mix(ASH, SOOT, 0.25 * hash(x * 25, z * 25)), EARTH, Math.min(1, q * q * 1.2)), rng, 5, 18)];
}
export function middenBits(rng, w) {
  const out = [mound(w * 0.25, 0.06, (x, y, z) => mix(ASH, SOOT, 0.3 * hash(x * 30, z * 30)), 7, rng)];
  for (let i = 0; i < 6; i++) out.push(box(0.05 + 0.04 * rng(), 0.008, 0.04, scale(CLAY, 0.8 + 0.3 * rng())).rotateY(rng() * TAU).rotateX(rng() * 0.6).translate((rng() - 0.5) * w * 0.7, 0.012, (rng() - 0.5) * w * 0.35));
  out.push(...coreHeap(rng, 4).map((g) => g.translate(w * 0.2, 0, 0)));
  if (rng() < 0.5) out.push(rod(0.008, 0.12, [0.45, 0.42, 0.36], 4).rotateY(rng() * TAU).translate(-w * 0.15, 0.01, 0.05));
  return out;
}

/** A bundle of cut grass or green maize leaves tied with a twist, for the guinea pigs. */
export function fodder(rng) {
  const out = [];
  const L = 0.4 + 0.15 * rng();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const c = rng() < 0.5 ? GRASS : mix(GRASS, STRAW, 0.4);
    out.push(paint(new THREE.CylinderGeometry(0.012, 0.004, L, 3).rotateZ(Math.PI / 2 + (rng() - 0.5) * 0.2).rotateY((rng() - 0.5) * 0.3).translate(0, 0.04 + Math.sin(a) * 0.035, Math.cos(a) * 0.035), scale(c, 0.8 + 0.4 * rng())));
  }
  out.push(paint(new THREE.TorusGeometry(0.05, 0.008, 3, 7).rotateY(Math.PI / 2).translate(0.05, 0.045, 0), scale(STRAW, 0.7)));
  return out;
}

/** The foot plough (taclla) after Cobo: staff, hooked handle, footrest, hardwood point (origin at the point). */
export function taclla(rng) {
  const L = H.traces.taclla;
  return [
    rod(0.018, L, WOOD, 5).rotateZ(Math.PI / 2).translate(0, L / 2, 0),
    rod(0.014, 0.18, WOOD, 4).rotateZ(0.5).translate(0.06, L - 0.02, 0),
    rod(0.014, 0.16, WOOD, 4).translate(0.07, 0.22, 0),
    box(0.05, 0.14, 0.018, scale(WOOD, 0.8)).translate(0, -0.03, 0),
  ];
}

/** Twigs and dung cakes set down at a cooking door: what one meal burns (Cobo: two sticks at a time). */
export function fuelAtHand(rng) {
  const out = [];
  const [a, b] = H.traces.fuelAtHand;
  const n = a + Math.floor(rng() * (b - a + 1));
  for (let i = 0; i < n; i++) {
    if (i % 2) out.push(ellipsoid(0.07, 0.016, 0.06, scale([0.11, 0.08, 0.05], 0.8 + 0.4 * rng()), 5).rotateY(rng() * TAU).translate(0.12 + (rng() - 0.5) * 0.1, 0.016 + 0.025 * Math.floor(i / 2), (rng() - 0.5) * 0.1));
    else out.push(rod(0.008, 0.45 + 0.2 * rng(), [0.12, 0.09, 0.06], 3).rotateY((rng() - 0.5) * 0.3).translate(-0.15, 0.01 + 0.012 * i, (rng() - 0.5) * 0.12));
  }
  return out;
}

// --- Cord, thatch, the khipu -------------------------------------------------------

/** A cord being twisted, stretched between two stakes, and a coil of finished rope. */
export function ropeWork(rng, L = 3) {
  const out = [];
  for (const x of [-L / 2, L / 2]) out.push(rod(0.018, 0.32, WOOD, 4).rotateZ(Math.PI / 2).translate(x, 0.12, 0));
  out.push(rod(0.006, L, scale(STRAW, 0.75), 4).translate(0, 0.25, 0));
  out.push(paint(new THREE.TorusGeometry(0.11, 0.018, 4, 10).rotateX(Math.PI / 2).translate(L / 2 + 0.35, 0.02, 0.2), scale(STRAW, 0.7)));
  out.push(paint(new THREE.TorusGeometry(0.08, 0.016, 4, 10).rotateX(Math.PI / 2).translate(L / 2 + 0.35, 0.05, 0.2), scale(STRAW, 0.66)));
  out.push(...huskHeap(rng).map((g) => g.scale(0.8, 0.8, 0.8).translate(-L / 2 - 0.4, 0, 0.2)));
  return out;
}

/** Bundles of cut ichu for re-thatching, stacked in a row. */
export function thatchBundles(rng) {
  const out = [];
  const n = 5 + Math.floor(rng() * 5);
  for (let i = 0; i < n; i++) {
    const L = 1.1 + 0.4 * rng(), r = 0.08 + 0.04 * rng();
    const g = new THREE.CylinderGeometry(r * 0.9, r * 1.2, L, 6).rotateZ(Math.PI / 2);
    out.push(paint(g, (x) => scale(mix(STRAW, [0.32, 0.29, 0.2], 0.4), Math.abs(x) < 0.03 ? 0.5 : 0.85 + 0.3 * hash(x * 30, i))).translate((rng() - 0.5) * 0.2, r + Math.floor(i / 4) * r * 1.6, (i % 4) * r * 2.1 - 0.3));
  }
  return out;
}

/** A small khipu held in the hand: the main cord across, pendants hanging, knots on them. */
export function khipuInHand(l, r, rng) {
  const [mc, pl] = H.objects.khipu;
  const a = l.clone(), b = r.clone();
  const len = a.distanceTo(b) || mc;
  const out = [];
  const colours = [CREAM, BROWN, RED, mix(RED, YELLOW, 0.6), FAWN];
  const dir = b.clone().sub(a).normalize();
  out.push(paint(new THREE.CylinderGeometry(0.004, 0.004, len, 3).rotateZ(Math.PI / 2).rotateY(-Math.atan2(dir.z, dir.x)).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), CREAM));
  for (let i = 1; i < 14; i++) {
    const t = i / 14, p = a.clone().lerp(b, t);
    const h = pl * (0.6 + 0.4 * rng());
    const c = colours[Math.floor(rng() * colours.length)];
    out.push(paint(new THREE.CylinderGeometry(0.002, 0.002, h, 3).translate(p.x, p.y - h / 2, p.z), c));
    for (let k = 0; k < 2; k++) out.push(ellipsoid(0.005, 0.006, 0.005, scale(c, 0.8), 4).translate(p.x, p.y - h * (0.3 + 0.35 * k), p.z));
  }
  return out;
}

// --- Things held in the hand (person({ hold })) ---------------------------------------

/** A dish of food in the left hand, at the lap; nothing in the right. */
export const holdDish = (rng, food = 'mote') => (l) => servedPlate(rng, food, rng() * 0.6).map((g) => g.translate(l.x, l.y - 0.01, l.z));
/** A dish held out in the right hand (serving). */
export const holdServe = (rng, food = 'mote') => (l, r) => servedPlate(rng, food, 0).map((g) => g.translate(r.x, r.y - 0.01, r.z));
/** A cob in each hand, for shelling by rubbing. */
export const holdCobs = (rng) => (l, r) => [cob(V.maize.cob[0], V.maize.cob[1], maizeColour(rng)).rotateY(0.6).translate(l.x, l.y, l.z), cob(V.maize.cob[0], V.maize.cob[1], maizeColour(rng)).rotateY(-0.6).translate(r.x, r.y, r.z)];
/** A cup (kero) in the right hand. */
export const holdCup = (rng) => (l, r) => kero(V.kero * 0.85, rng, 6).map((g) => g.translate(r.x, r.y - 0.04, r.z));
/** A potato in the hand (sorting). */
export const holdPotato = (rng) => (l, r) => [ellipsoid(0.03, 0.025, 0.025, [0.31, 0.17, 0.08], 5).translate(r.x, r.y, r.z)];
/** A quartzite hammerstone in the right hand (Protzen ch. 8: rounded cobbles of 1–8 kg). */
export const holdHammerstone = (rng) => (l, r) => { const k = 0.07 + 0.03 * rng(); return [ellipsoid(k, k * 0.85, k * 0.9, scale([0.62, 0.58, 0.52], 0.9 + 0.2 * rng()), 6).translate(r.x, r.y, r.z)]; };
/** A handful of cut maize stalks in the left hand, held upright (the reaper). */
export const holdStalks = (rng) => (l) => {
  const out = [];
  for (let k = 0; k < 3 + Math.floor(rng() * 3); k++) {
    const len = 1.1 + 0.6 * rng(), a = rng() * TAU, lean = 0.15 * rng();
    const g = new THREE.CylinderGeometry(0.008, 0.012, len, 3).translate(0, len * 0.35, 0).rotateZ(lean * Math.cos(a)).rotateX(lean * Math.sin(a));
    out.push(paint(g.translate(l.x, l.y, l.z), scale([0.6, 0.52, 0.34], 0.9 + 0.2 * rng())));
  }
  return out;
};
/** A jar of water carried on the back, the strap through its handles (the khipu note: carried by a strap). */
export const waterJar = (rng) => urpu(0.42, rng, 9);

// --- Stores in the house -----------------------------------------------------------

const S = H.stores;
const UP = new THREE.Vector3(0, 1, 0);
/** A cord or strap as a thin cylinder from a to b ([x, y, z]). */
function strand(a, b, r, color, seg = 4) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return paint(g, color);
}

/** Bingham's wide-mouthed jar (pithos, type 8A), unpainted; `clothes` ties a cloth over its mouth. */
export function pithos(rng, clothes = false) {
  const [h0, w0] = S.pithos;
  const h = h0 * (0.85 + 0.35 * rng()), w = (w0 / h0) * h / 2;
  const tone = 0.85 + 0.3 * rng();
  const prof = [[0, 0], [w * 0.55, 0], [w * 0.85, 0.15 * h], [w, 0.48 * h], [w * 0.88, 0.76 * h], [w * 0.64, 0.9 * h], [w * 0.66, h], [w * 0.58, h], [w * 0.55, 0.94 * h], [0, 0.9 * h]];
  const out = [lathe(prof, 9, (x, y) => scale(mix([0.2, 0.11, 0.065], CLAY, Math.min(1, y / h + 0.3)), tone))];
  if (clothes) {
    const c = [CREAM, FAWN, BROWN, RED][Math.floor(rng() * 4)];
    out.push(lathe([[0, h + 0.05], [w * 0.4, h + 0.04], [w * 0.68, h + 0.005], [w * 0.72, h - 0.05], [w * 0.62, h - 0.06]], 9,
      (x, y) => scale(c, y < h - 0.035 ? 0.8 : 1)));
    out.push(paint(new THREE.TorusGeometry(w * 0.64, 0.008, 3, 12).rotateX(Math.PI / 2).translate(0, h - 0.03, 0), scale(STRAW, 0.6)));
  }
  return out;
}

/** One stored vessel, drawn by the registry's shares: a cooking pot (upright, covered, or upside down), an aryballos or a wide jar. */
/** `painted`: the chance that an aryballos is a painted one (HOUSEHOLDS.rank.painted by tier). */
export function storedVessel(rng, clothes = false, painted = 0) {
  if (clothes) return { parts: pithos(rng, true), tilt: 0 };
  const [pot, ary] = S.mix, u = rng();
  if (u < pot) {
    const h = V.olla.height[0] + rng() * (V.olla.height[1] - V.olla.height[0]);
    const v = rng();
    if (v < 0.3) return { parts: olla(h, rng, false, 7).map((g) => g.rotateX(Math.PI).translate(0, h * 1.0, 0)), tilt: 0 };
    return { parts: olla(h, rng, v < 0.65, 7), tilt: 0.04 };
  }
  if (u < pot + ary) {
    const h = V.urpu.medium[0] + rng() * (V.urpu.large - V.urpu.medium[0]);
    const p = rng() < painted;
    return { parts: p ? paintedUrpu(h, rng) : urpu(h, rng, 9), tilt: 0.12, painted: p };
  }
  return { parts: pithos(rng), tilt: 0 };
}

/**
 * The maize corner (apartadijo): a low wall of fieldstone and mud `L` long
 * along x, its back at z = 0 (the room's far wall), reaching `D` into the
 * room (+z), and the cobs heaped behind it. Origin at the corner's middle.
 */
export function maizeCorner(rng) {
  const [L, D, Hw] = S.partitionSize;
  const T = 0.2;
  const mud = [0.17, 0.125, 0.085], stoneC = [0.24, 0.21, 0.18];
  const stone = (x, y, z) => scale(hash(Math.floor(x * 7 + z * 7), Math.floor(y * 9)) > 0.6 ? mix(mud, stoneC, 0.7) : mud, 0.8 + 0.3 * hash(x * 13 + z * 7, y * 17));
  const out = [];
  // The front wall across the room and its two returns to the far wall, each
  // with a ragged top of fieldstones set in mud.
  const course = (w, d, x, z) => {
    out.push(box(w, Hw - 0.06, d, stone).translate(x, 0, z));
    const n = Math.max(2, Math.round(Math.max(w, d) / 0.17));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      const sx = w > d ? w / n : d * 0.9, sz = w > d ? d * 0.9 : d / n;
      out.push(box(sx * (0.8 + 0.25 * rng()), 0.05 + 0.04 * rng(), sz * (0.8 + 0.2 * rng()), stone)
        .rotateY((rng() - 0.5) * 0.3).translate(x + (w > d ? t * w : 0), Hw - 0.07, z + (w > d ? 0 : t * d)));
    }
  };
  course(L, T, 0, D - T / 2);
  for (const s of [-1, 1]) course(T, D - T, s * (L / 2 - T / 2), (D - T) / 2);
  // The cobs heaped inside, above the wall's top, a few spilt on the heap.
  const ix = L / 2 - T, iz = (D - T) / 2;
  out.push(mound(ix * 0.95, Hw * 1.3, (x, y, z) => scale(MAIZE_MIX, 0.7 + 0.35 * hash(x * 9, z * 9)), 10, rng)
    .scale(1, 1, (iz * 0.8) / (ix * 0.95)).translate(0, 0, iz));
  for (let i = 0; i < 12; i++) {
    const x = (rng() - 0.5) * ix * 1.4, z = iz + (rng() - 0.5) * iz * 1.2;
    const q = (x / (ix * 0.95)) ** 2 + ((z - iz) / (iz * 0.85)) ** 2;
    if (q > 0.9) continue;
    out.push(cob(V.maize.cob[0], V.maize.cob[1], maizeColour(rng)).rotateY(rng() * TAU).rotateZ((rng() - 0.5) * 0.5).translate(x, Hw * 1.3 * Math.sqrt(1 - q) - 0.02, z));
  }
  return out;
}

/**
 * Something hung on a stone peg: origin on the wall face at the peg's
 * height, +z out of the wall (the peg runs out to z = 0.2 and droops a little).
 */
export function pegGoods(rng) {
  const u = rng();
  const hook = [0, 0.005, 0.14];
  if (u < 0.4) {
    // A coca bag (chuspa): a square woven pouch on a strap, in stripes.
    const [w, h] = [0.17 + 0.05 * rng(), 0.18 + 0.05 * rng()];
    const cs = [[CREAM, RED, BROWN], [FAWN, RED, YELLOW], [BROWN, CREAM, RED]][Math.floor(rng() * 3)];
    const top = -0.2 - 0.06 * rng();
    const body = box(w, h, 0.03, (x, y) => cs[Math.floor((y / h) * 7 + 7) % 3]).translate(0, top - h, 0.02);
    // A fringe of tassels along the bottom.
    const fringe = box(w * 0.9, 0.04, 0.015, scale(cs[1], 0.9)).translate(0, top - h - 0.04, 0.02);
    return [body, fringe, strand([-w / 2 + 0.01, top, 0.03], hook, 0.006, cs[1]), strand([w / 2 - 0.01, top, 0.03], hook, 0.006, cs[1])];
  }
  if (u < 0.75) {
    // A coil of cord: two or three hanks of ichu or wool cord over the peg.
    const c = rng() < 0.6 ? scale(STRAW, 0.65) : FAWN;
    const out = [];
    const n = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < n; i++) {
      const R = 0.12 + 0.025 * rng();
      out.push(paint(new THREE.TorusGeometry(R, 0.014, 3, 12), scale(c, 0.85 + 0.25 * rng()))
        .rotateX(-0.25 + 0.1 * rng()).rotateZ((rng() - 0.5) * 0.3).translate((i - 1) * 0.012, 0.01 - R, 0.09 + i * 0.012));
    }
    return out;
  }
  // A bottle gourd on a cord tied round its neck.
  const r = 0.07 + 0.025 * rng();
  const drop = 0.1 + 0.08 * rng();
  const g = lathe([[0, 0], [r * 0.7, 0.02], [r, r * 0.8], [r * 0.85, r * 1.5], [r * 0.4, r * 1.9], [r * 0.32, r * 2.4], [r * 0.38, r * 2.6], [0, r * 2.6]], 8,
    scale(GOURD, 0.85 + 0.3 * rng()));
  g.translate(0, -drop - r * 2.6, r + 0.01);
  return [g, strand([0, -drop, r + 0.01], hook, 0.005, scale(STRAW, 0.6))];
}

// --- Households of rank and kanchas given over to one work --------------------

/**
 * A khipu laid out flat: the main cord straight, the pendants fanned out
 * below it on the cloth (the accountants' work, Guaman Poma p. 337).
 */
export function laidKhipu(rng, n = 16) {
  const [mc, pl] = H.objects.khipu;
  const colours = [CREAM, BROWN, RED, mix(RED, YELLOW, 0.6), FAWN];
  const out = [box(mc, 0.006, 0.006, CREAM).translate(0, 0.003, 0)];
  for (let i = 0; i < n; i++) {
    const x = -mc / 2 + (i + 0.5) * (mc / n), h = pl * (0.55 + 0.45 * rng()), a = (rng() - 0.5) * 0.25;
    const c = colours[Math.floor(rng() * colours.length)];
    const g = box(0.004, 0.004, h, c).translate(0, 0.002, h / 2).rotateY(a).translate(x, 0, 0.003);
    out.push(g);
    for (let k = 0; k < 2; k++) out.push(ellipsoid(0.006, 0.005, 0.007, scale(c, 0.8), 4).translate(x + Math.sin(a) * h * (0.3 + 0.35 * k), 0.004, 0.003 + Math.cos(a) * h * (0.3 + 0.35 * k)));
  }
  return out;
}

/**
 * The counting cloth: a plain cloth with rows of pebbles in groups (the
 * counting the khipukamayuq did before knotting, Acosta Bk. 6 ch. 18 via the
 * khipu note), and one or two khipu laid out beside them.
 */
export function countingCloth(rng) {
  const out = [spreadCloth(1.1, 0.8, (x, z) => scale(CREAM, 0.88 + 0.08 * hash(x * 9, z * 9)), rng)];
  const stone = [0.22, 0.2, 0.18];
  for (let row = 0; row < 4; row++) {
    const k = 1 + Math.floor(rng() * 9);
    for (let i = 0; i < k; i++) out.push(ellipsoid(0.012, 0.009, 0.011, scale(stone, 0.7 + 0.6 * rng()), 4).translate(-0.42 + i * 0.045 + (i >= 5 ? 0.04 : 0), 0.024, -0.3 + row * 0.08));
  }
  out.push(...laidKhipu(rng).map((g) => g.translate(0.1, 0.022, 0.02)));
  if (rng() < 0.6) out.push(...laidKhipu(rng, 10).map((g) => g.rotateY(0.15).translate(-0.15, 0.024, 0.12)));
  return out;
}

/** A mantle laid on the ground as the lord's cloth for the meal, a painted plate and a kero on it. */
export function lordsCloth(rng, food = 'locro') {
  const band = mix(RED, YELLOW, 0.3);
  const out = [spreadCloth(0.9, 0.7, (x, z) => (Math.abs(Math.abs(z) - 0.27) < 0.04 ? band : Math.abs(z) > 0.31 ? RED : scale(CREAM, 0.95)), rng)];
  out.push(...servedPlate(rng, food, 0.2, true).map((g) => g.translate(-0.15, 0.02, 0.05)));
  out.push(...kero(V.kero, rng, 8).map((g) => g.translate(0.2, 0.02, -0.05)));
  return out;
}
