// Household objects for the life layer (../parts/life.mjs), each built in its
// own frame: origin on the floor at the object's centre, y up, +z its front.
// Forms follow the figures and measurements cited in
// src/shared/params/life.js; colours are per-vertex reflectances.
//
// Every builder returns a list of non-indexed-free BufferGeometries carrying
// position, normal and color; ../parts/life.mjs places and merges them.

import * as THREE from 'three';
import { LIFE, values } from '../../../src/shared/params/index.js';

const V = values(LIFE);
const TAU = Math.PI * 2;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const scale = (c, k) => c.map((v) => v * k);

/** Sets a colour attribute from a constant or a function of (x, y, z, nx, ny, nz). */
export function paint(g, color) {
  g.deleteAttribute('uv');
  const p = g.attributes.position.array, n = g.attributes.normal.array;
  const col = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    col.set(typeof color === 'function' ? color(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]) : color, i);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!g.index) g.setIndex([...Array(p.length / 3).keys()]);
  return g;
}

/** A turned form from [radius, height] pairs, bottom to top. */
export function lathe(profile, segments, color) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), segments);
  return paint(g, color);
}

export const box = (w, h, d, color) => paint(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color);
export const ellipsoid = (rx, ry, rz, color, seg = 6) => paint(new THREE.SphereGeometry(1, seg, Math.max(3, seg - 2)).scale(rx, ry, rz), color);
/** An ear of maize: a four-sided spindle, six shared vertices, smooth-shaded. */
export function cob(l, d, color) {
  const r = d / 2, h = l / 2;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-h, 0, 0, h, 0, 0, 0, r, 0, 0, 0, r, 0, -r, 0, 0, 0, -r].map((v, i) => (i % 3 === 0 ? v * 0.85 : v)), 3));
  g.setIndex([0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 2, 5, 1, 2, 3, 1, 3, 4, 1, 4, 5, 1, 5, 2]);
  g.computeVertexNormals();
  return paint(g, color);
}
export const rod = (r, length, color, seg = 5) => paint(new THREE.CylinderGeometry(r, r, length, seg).rotateZ(Math.PI / 2), color);

// --- Painted wares ------------------------------------------------------------
// Cuzco-Inca polychrome after research/empire/2026-12-09-painted-wares-and-kancha-details.md
// §1.4: four layouts read off measured Met vessels (fern panel 1978.412.68,
// rhomb band 1979.206.1094, zigzag in a frame 1970.246.7, roundels 66.30.6),
// the design on the front (the nubbin side) only. Heights here run from the
// base (v = 0) to the rim (v = 1); the research's fractions run from the rim.
const PW = () => V.wares.colours; // cream, orange, red, black, white, brown-black

/** Profile points resampled to about `n` rows, so that vertex colours can carry a design. */
function densify(prof, n) {
  const out = [prof[0]];
  const seg = (i) => Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]);
  let total = 0;
  for (let i = 1; i < prof.length; i++) total += seg(i);
  for (let i = 1; i < prof.length; i++) {
    const [r0, y0] = prof[i - 1], [r1, y1] = prof[i];
    const k = Math.max(1, Math.round((seg(i) / total) * n));
    for (let j = 1; j <= k; j++) out.push([r0 + ((r1 - r0) * j) / k, y0 + ((y1 - y0) * j) / k]);
  }
  return out;
}

/**
 * A turned form whose columns stand at the given angles (radians, from +z,
 * ascending over one turn): dense where a design is painted, sparse behind.
 */
function latheAt(profile, angles, color) {
  const pos = [], idx = [], n = angles.length;
  for (const [r, y] of profile) for (const a of angles) pos.push(r * Math.sin(a), y, r * Math.cos(a));
  for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return paint(g, color);
}
/** Column angles: `step` apart within `reach` of the front, `back` apart behind. */
function frontAngles(reach, step, back) {
  const out = [];
  for (let a = -Math.PI; a < Math.PI - 1e-6;) { out.push(a); a += Math.abs(a) < reach || Math.abs(a + back) < reach ? step : back; }
  return out;
}

/** The painted aryballos' colour at (v, a): v height fraction, a angle from the front (radians). */
function urpuDesign(style, v, a) {
  const [cream, orange, red, black, white, brownBlack] = PW();
  const aa = Math.abs(a);
  if (style === 'fern') {
    if (v > 0.76) return Math.abs(((v - 0.76) * 60) % 1 - 0.5) < 0.12 && v < 0.94 ? white : orange;
    if (v > 0.12 && v < 0.66 && aa < 0.6) {
      if (aa < 0.12) return ((v * 45) % 1) < 0.28 ? black : red; // the ladder
      if (aa < 0.18) return ((v * 70 + aa * 40) % 1) < 0.5 ? black : orange; // hatched band
      const u = (aa - 0.18) / 0.42; // herringbone (ferns), chevrons pointing up
      return ((v * 30 + Math.abs(u - 0.5) * 3) % 1) < 0.35 ? black : orange;
    }
    return orange;
  }
  if (style === 'rhomb') {
    if (v > 0.76) return red;
    if (v > 0.18 && v < 0.4 && aa < 1.1) {
      if (Math.abs(v - 0.245) < 0.006 || Math.abs(v - 0.335) < 0.006) return white;
      const cell = 0.22, x = ((a / cell) % 1 + 1.5) % 1 - 0.5;
      if (v > 0.25 && v < 0.33) { const d = Math.abs(x) / 0.5 + Math.abs(v - 0.29) / 0.04; return d < 0.75 ? red : d < 1 ? white : brownBlack; }
      const vv = v < 0.29 ? (v - 0.18) / 0.06 : (0.4 - v) / 0.06; // small triangles pointing in
      return Math.abs(x) < 0.5 * vv ? red : brownBlack;
    }
    return brownBlack;
  }
  if (style === 'zigzag') {
    if (v > 0.75 && v < 0.8) return ((v - 0.75) * 80) % 1 < 0.4 ? black : cream;
    if (v > 0.07 && v < 0.45 && aa < 0.9) {
      for (const e of [0.07, 0.45]) for (const k of [0, 1, 2]) if (Math.abs(v - (e + (e < 0.2 ? 1 : -1) * k * 0.014)) < 0.004) return black;
      const t = (a / 0.9 + 1) / 2, zig = 0.12 + 0.24 * Math.abs(((t * 2) % 1) * 2 - 1);
      if (Math.abs(v - zig) < 0.03) return black;
      const gap = Math.abs(((t * 2 + 0.5) % 1) * 2 - 1); // a nested square in each gap
      const sq = Math.max(Math.abs(gap - 0.5) * 0.7, Math.abs(v - (v > zig ? 0.37 : 0.15)) / 0.06);
      return sq < 0.25 && sq > 0.15 ? black : cream;
    }
    return cream;
  }
  // Roundels: red discs, staggered, all over the body, a dot between.
  if (v > 0.78) return ((v * 40) % 1 < 0.2 && ((a * 6) % 1 + 1) % 1 < 0.2) ? red : cream;
  if (v < 0.08) return cream;
  const row = Math.floor(v / 0.18), off = row % 2 ? 0.5 : 0;
  const x = ((a / 0.7 + off) % 1 + 1) % 1 - 0.5, y = (v / 0.18) % 1 - 0.5;
  const d = Math.hypot(x * 0.3, y * 0.18) / 0.09; // in units of the height (the body's radius about 0.43 of it)
  return d < 1 ? red : Math.hypot(x, y) > 0.62 && Math.hypot(x, y) < 0.68 ? black : cream;
}

/** A painted aryballos (Cuzco-Inca polychrome) in one of the four layouts, or a random one. */
export function paintedUrpu(h, rng, style = null) {
  const shares = V.wares.styles;
  if (!style) { let u = rng(); style = Object.keys(shares).find((k) => (u -= shares[k]) <= 0) ?? 'fern'; }
  const w = V.urpu.widthRatio / 2;
  const prof = densify([[0, 0], [0.07, 0.025], [0.22, 0.12], [0.34, 0.26], [0.4, 0.38], [w, 0.47], [0.4, 0.58], [0.31, 0.68], [0.17, 0.76],
    [0.115, 0.8], [0.11, 0.88], [0.14, 0.95], [0.2, 1.0], [0.17, 1.0], [0.1, 0.97], [0, 0.95]], 56).map(([r, y]) => [r * h, y * h]);
  const tone = 0.92 + 0.14 * rng();
  const angles = style === 'roundel' ? frontAngles(4, 0.08, 0.08) : frontAngles(style === 'rhomb' ? 1.2 : 0.95, 0.06, 0.4);
  const out = [latheAt(prof, angles, (x, y, z) => scale(urpuDesign(style, y / h, Math.atan2(x, z)), tone))];
  const body = urpuDesign(style, 0.47, Math.PI);
  for (const s of [-1, 1]) out.push(ellipsoid(0.035 * h, 0.06 * h, 0.05 * h, scale(body, tone * 0.9), 5).translate(s * (w + 0.02) * h, 0.42 * h, 0));
  out.push(ellipsoid(0.03 * h, 0.03 * h, 0.04 * h, scale(urpuDesign(style, 0.72, Math.PI), tone), 4).translate(0, 0.7 * h, 0.3 * h));
  return out;
}

/**
 * Aryballos (urpu), after Met 310520 and Penn 31016: pointed base, ovoid
 * body, flaring neck, two strap handles low on the body. The everyday jar:
 * slipped red at the neck, a dark line at its foot, the body plain (Morris
 * 2013 pp. 40–42: little paint in ordinary houses); the painted ones are
 * `paintedUrpu`.
 */
export function urpu(h, rng, seg = 12) {
  const [buff, cream, maroon, black] = V.urpu.colours;
  const w = V.urpu.widthRatio / 2;
  const prof = [[0, 0], [0.07, 0.025], [0.22, 0.12], [0.34, 0.26], [0.4, 0.38], [w, 0.47], [0.4, 0.58], [0.31, 0.68], [0.17, 0.76],
    [0.115, 0.8], [0.11, 0.88], [0.14, 0.95], [0.2, 1.0], [0.17, 1.0], [0.1, 0.97], [0, 0.95]].map(([r, y]) => [r * h, y * h]);
  // Maroon neck and shoulder, a black line at the neck's foot, buff body.
  const color = (x, y, z) => {
    const v = y / h;
    if (v > 0.94) return maroon;
    if (v > 0.78) return mix(maroon, buff, 0.25);
    if (v > 0.74) return black;
    if (v > 0.68) return maroon;
    return buff;
  };
  const tone = 0.9 + 0.2 * rng();
  const out = [lathe(prof, seg, (x, y, z) => scale(color(x, y, z), tone))];
  // Strap handles at the widest point, and the animal-head nubbin on the shoulder.
  for (const s of [-1, 1]) out.push(ellipsoid(0.035 * h, 0.06 * h, 0.05 * h, scale(buff, tone * 0.9), 5).translate(s * (w + 0.02) * h, 0.42 * h, 0));
  out.push(ellipsoid(0.03 * h, 0.03 * h, 0.04 * h, scale(maroon, tone), 4).translate(0, 0.7 * h, 0.3 * h));
  return out;
}

/** Beaker-shaped cooking pot (Bingham 1915, type 2) with a low foot, blackened below. */
export function olla(h, rng, cover = false, seg = 8) {
  const base = V.olla.colour, soot = V.hearth.soot;
  const prof = [[0, 0], [0.2, 0], [0.22, 0.05], [0.27, 0.1], [0.36, 0.3], [0.38, 0.55], [0.35, 0.8], [0.31, 0.9], [0.34, 1.0], [0.3, 1.0], [0, 0.92]]
    .map(([r, y]) => [r * h, y * h]);
  const tone = 0.85 + 0.3 * rng();
  const out = [lathe(prof, seg, (x, y) => scale(mix(soot, base, Math.min(1, Math.max(0, (y / h - 0.15) / 0.6))), tone))];
  for (const s of [-1, 1]) out.push(ellipsoid(0.04 * h, 0.03 * h, 0.06 * h, scale(base, tone), 4).translate(s * 0.37 * h, 0.75 * h, 0));
  if (cover) out.push(lathe([[0, 0.98 * h], [0.33 * h, 0.98 * h], [0.3 * h, 1.04 * h], [0.06 * h, 1.08 * h], [0.04 * h, 1.14 * h], [0, 1.14 * h]], 8, scale(base, tone * 1.05)));
  return out;
}

/** Wooden kero, after Met 319487: flaring sides, banded. */
export function kero(h, rng, seg = 8) {
  const wood = [0.12, 0.065, 0.035], band = [0.05, 0.03, 0.02];
  const prof = [[0, 0], [0.36, 0], [0.37, 0.03], [0.48, 1.0], [0.44, 1.0], [0.33, 0.1], [0, 0.1]].map(([r, y]) => [r * h, y * h]);
  const tone = 0.85 + 0.3 * rng();
  return [lathe(prof, seg, (x, y) => scale(Math.abs(y / h - 0.55) < 0.06 || Math.abs(y / h - 0.8) < 0.04 ? band : wood, tone))];
}

/**
 * Painted plate (Bingham type 11, Meyers 13): cream slip inside, a red rim
 * line, a cross-hatched ring and a small rhomb at the centre (the banded
 * layout is a choice: no plate was read), the bird-head handle on the rim
 * and a pair of nubbins opposite.
 */
export function paintedPlate(rng) {
  const [h, w] = V.plate;
  const r = w / 2;
  const [cream, , red, black] = PW();
  const slip = [0.3, 0.1, 0.06];
  const prof = densify([[0, 0], [r * 0.55, 0], [r * 0.9, h * 0.6], [r, h], [r * 0.9, h], [0, h * 0.35]], 12);
  const tone = 0.9 + 0.15 * rng();
  const inside = (x, z) => {
    const d = Math.hypot(x, z) / r, a = Math.atan2(x, z);
    if (d > 0.84) return red;
    if (d > 0.6 && d < 0.78) return ((a * 8 + d * 10) % 1 + 1) % 1 < 0.3 || ((a * 8 - d * 10) % 1 + 1) % 1 < 0.3 ? black : cream;
    if (Math.abs(x) / 0.25 + Math.abs(z) / 0.35 < r) return red;
    return cream;
  };
  const out = [lathe(prof, 24, (x, y, z, nx, ny) => scale(ny > 0.3 && y > h * 0.3 ? inside(x, z) : slip, tone))];
  out.push(ellipsoid(0.018, 0.014, 0.026, scale(slip, tone), 4).translate(0, h + 0.004, r + 0.014)); // the bird's head
  for (const s of [-1, 1]) out.push(ellipsoid(0.008, 0.008, 0.01, scale(slip, tone), 4).translate(s * 0.012, h, -r - 0.006));
  return out;
}

/** Handled plate (Bingham 1915, type 11), red slip. */
export function plate(rng) {
  const [h, w] = V.plate;
  const r = w / 2;
  const slip = [0.3, 0.1, 0.06], line = [0.04, 0.03, 0.025];
  const prof = [[0, 0], [r * 0.55, 0], [r * 0.9, h * 0.6], [r, h], [r * 0.9, h], [0, h * 0.35]];
  const tone = 0.85 + 0.3 * rng();
  return [lathe(prof, 8, (x, y, z, nx, ny) => scale(ny > 0.5 && Math.hypot(x, z) > r * 0.6 ? line : slip, tone)),
    ellipsoid(0.02, 0.012, 0.022, scale(slip, tone), 4).translate(0, h, r + 0.012)];
}

/** Closed clay stove with two or three pot holes, after Cobo (Bk. 14 ch. 4). Returns parts and the hole positions. */
export function hearth(rng) {
  const [L, W, H] = V.hearth.size;
  const clay = V.hearth.clay, soot = V.hearth.soot;
  const holes = rng() < 0.5 ? [-0.13, 0.13] : [-0.16, 0, 0.16];
  const r = holes.length === 2 ? 0.075 : 0.06;
  // Body blackened toward the mouth and the top.
  const body = box(L, H, W, (x, y, z) => mix(clay, soot, Math.min(0.85, Math.max(0, (y / H) * 0.4 + (z / W) * 0.6))));
  const out = [body];
  for (const x of holes) out.push(paint(new THREE.CircleGeometry(r, 10).rotateX(-Math.PI / 2).translate(x, H + 0.002, -0.01), soot));
  // The stoking mouth in the front face, and ash spilled before it.
  out.push(paint(new THREE.PlaneGeometry(0.11, 0.09).translate(0, 0.05, W / 2 + 0.002), soot));
  out.push(ellipsoid(0.16, 0.012, 0.1, [0.09, 0.085, 0.08], 6).translate(0, 0, W / 2 + 0.08));
  return { parts: out, holes: holes.map((x) => ({ x, z: -0.01, r })), H };
}

/** Fuel by the stove: dung cakes (q'unchu) and maize cob cores, after Sillar (2000) and Cobo. */
export function fuel(rng) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const a = rng() * TAU, d = rng() * 0.12;
    out.push(ellipsoid(0.06, 0.018, 0.05, scale([0.07, 0.055, 0.04], 0.8 + 0.4 * rng()), 5).rotateY(rng() * TAU)
      .translate(Math.cos(a) * d, 0.015 + i * 0.012, Math.sin(a) * d));
  }
  return out;
}

/** Grinding pair (maray): a flat slab and Cobo's half-moon rocker on it, with meal at the lower end. */
export function batan(rng) {
  const [L, W, T] = V.batan.size;
  const [rl, rh, rt] = V.batan.rocker;
  const stone = V.batan.albedo;
  const tone = 0.85 + 0.3 * rng();
  const slab = paint(new THREE.CylinderGeometry(0.5, 0.52, T, 9).translate(0, T / 2, 0).scale(L, 1, W), (x, y) => scale(y > T * 0.9 ? mix(stone, [0.17, 0.16, 0.15], 0.5) : stone, tone));
  // Half disc, flat side up: CylinderGeometry's half with z <= 0 turned to face down.
  const r = rl / 2;
  const rocker = paint(new THREE.CylinderGeometry(r, r, rt, 12, 1, false, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, r * (rh / r), 0), scale(stone, tone * 1.1));
  const top = paint(new THREE.PlaneGeometry(rl, rt).rotateX(-Math.PI / 2).translate(0, rh, 0), scale(stone, tone * 1.1));
  const tilt = (rng() - 0.5) * 0.3;
  const out = [slab, ...[rocker, top].map((g) => g.rotateZ(tilt).rotateY(Math.PI / 2 + (rng() - 0.5) * 0.3).translate((rng() - 0.5) * 0.1, T, 0))];
  out.push(ellipsoid(0.09, 0.02, 0.08, [0.55, 0.45, 0.25], 5).translate(L * 0.36, T, 0));
  return out;
}

/** Reed mat (choice) with maize cobs drying on it in the colours of LIFE.maize. */
export function maizeMat(rng) {
  const [mw, ml] = V.maize.mat;
  const [cl, cd] = V.maize.cob;
  const straw = V.maize.straw;
  const out = [box(mw, 0.012, ml, (x, y, z) => scale(straw, 0.75 + 0.1 * Math.sin(z * 40)))];
  const colours = V.maize.colours;
  const pick = () => { let u = rng(); for (const c of colours) { if ((u -= c[3]) <= 0) return c.slice(0, 3); } return colours[0].slice(0, 3); };
  const rows = Math.floor(ml / (cd * 1.9)), cols = Math.floor(mw / (cl * 1.15));
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      if (rng() < 0.18) continue;
      const x = -mw / 2 + (j + 0.5) * (mw / cols) + (rng() - 0.5) * 0.04;
      const z = -ml / 2 + (i + 0.5) * (ml / rows) + (rng() - 0.5) * 0.02;
      const c = scale(pick(), 0.8 + 0.35 * rng());
      out.push(cob(cl, cd, c).rotateY((rng() - 0.5) * 0.5).translate(x, 0.012 + cd / 2, z));
    }
  }
  return out;
}

/** Household grain bin (pirua) of clay and straw with a thatched lid, after Garcilaso and Rowe. */
export function pirua(rng) {
  const [H, d0, d1] = V.bin.size;
  const clay = V.bin.albedo, lid = V.maize.straw;
  const tone = 0.9 + 0.2 * rng();
  const body = lathe([[0, 0], [d0 / 2, 0], [d0 / 2 + 0.03, 0.12 * H], [(d0 + d1) / 4 + 0.03, 0.6 * H], [d1 / 2, 0.95 * H], [d1 / 2 - 0.04, H], [0, H]], 12,
    (x, y) => scale(mix([0.13, 0.1, 0.075], clay, Math.min(1, y / 0.25)), tone));
  const cap = lathe([[0, H], [d1 / 2 + 0.06, H - 0.02], [d1 / 2 + 0.05, H + 0.03], [0.12, H + 0.16], [0, H + 0.2]], 10, scale(lid, tone * 0.8));
  return [body, cap];
}

/** A bundle of maize stalks (chala), tied at two thirds of its height, for leaning on a wall. */
export function stalks(rng) {
  // A sheaf of dry maize stalks stood on end and tied below the tassels:
  // the stalks fan from a wide foot, pinch at the tie and splay above.
  const h = 1.8 + 0.4 * rng();
  const stalk = V.maize.stalk;
  const out = [];
  const n = 9 + Math.floor(rng() * 4), tie = 0.62 * h;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.5;
    const foot = new THREE.Vector3(Math.cos(a) * (0.12 + 0.06 * rng()), 0, Math.sin(a) * (0.12 + 0.06 * rng()));
    const mid = new THREE.Vector3(Math.cos(a + 0.4) * 0.05, tie, Math.sin(a + 0.4) * 0.05);
    const top = new THREE.Vector3(Math.cos(a + 0.9) * (0.18 + 0.12 * rng()), h * (0.92 + 0.08 * rng()), Math.sin(a + 0.9) * (0.18 + 0.12 * rng()));
    const c = scale(stalk, 0.8 + 0.35 * rng());
    for (const [p, q, r] of [[foot, mid, 0.014], [mid, top, 0.009]]) {
      const d = new THREE.Vector3().subVectors(q, p);
      const g = new THREE.CylinderGeometry(r * 0.8, r, d.length(), 4).translate(0, d.length() / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(p.x, p.y, p.z);
      out.push(paint(g, c));
    }
  }
  out.push(paint(new THREE.TorusGeometry(0.065, 0.012, 3, 8).rotateX(Math.PI / 2).translate(0, tie, 0), scale(stalk, 0.6)));
  return out;
}

/** Staked ground loom (Cobo, Bk. 14 ch. 11): four stakes, two beams, a warp-faced web half woven, sword and spindle beside it. */
export function loom(rng) {
  const beam = V.loom.beam, H = V.loom.stake, warp = V.loom.warp, W = V.loom.width;
  const [cream, fawn, brown, red, yellow] = V.loom.colours;
  const wood = [0.1, 0.07, 0.045];
  const out = [];
  // Beams lie across the warp (along x) on stakes driven at their ends.
  for (const z of [-warp / 2, warp / 2]) {
    out.push(rod(0.035, beam, wood, 6).translate(0, H, z));
    for (const x of [-beam / 2 + 0.08, beam / 2 - 0.08]) out.push(paint(new THREE.CylinderGeometry(0.022, 0.025, H + 0.05, 5).translate(x, (H + 0.05) / 2, z + (z > 0 ? 0.05 : -0.05)), wood));
  }
  // The web: warp stripes run along z. Woven from the near end (z > 0) up to `done`.
  const stripes = [cream, cream, brown, cream, red, yellow, red, cream, fawn, fawn, cream, brown, cream, cream];
  const done = 0.3 + 0.4 * rng();
  const web = new THREE.PlaneGeometry(W, warp, stripes.length, 8).rotateX(-Math.PI / 2).translate(0, H + 0.01, 0);
  const col = (x, y, z) => {
    const s = stripes[Math.max(0, Math.min(stripes.length - 1, Math.floor(((x + W / 2) / W) * stripes.length)))];
    const woven = (warp / 2 - z) / warp < done;
    return woven ? s : mix(s, cream, 0.6);
  };
  out.push(paint(web.clone(), col), paint(web.clone().rotateZ(Math.PI).translate(0, 2 * (H + 0.01) - 0.004, 0), col));
  // Weaving sword lying across the shed at the fell, a heddle rod, a spindle beside.
  const fell = warp / 2 - done * warp;
  out.push(rod(0.012, W + 0.25, wood, 4).scale(1, 0.4, 3).translate(0, H + 0.025, fell - 0.05));
  out.push(rod(0.01, W + 0.15, wood, 4).translate(0, H + 0.035, fell - 0.25));
  out.push(rod(0.006, 0.3, wood, 4).rotateY(0.6).translate(W / 2 + 0.3, 0.01, warp / 2 - 0.2),
    ellipsoid(0.03, 0.03, 0.03, cream, 5).translate(W / 2 + 0.3 + 0.03, 0.03, warp / 2 - 0.22));
  // The weaver's mat at the near beam.
  out.push(box(0.7, 0.01, 0.6, scale(V.maize.straw, 0.8)).translate(0, 0, warp / 2 + 0.45));
  return out;
}

/** Sleeping mat with the household's chusi folded on it by day (Cobo, Rowe). */
export function bedding(rng) {
  const [bl] = V.house.bedding;
  const reed = scale(V.maize.straw, 0.7);
  const [cream, fawn, brown, red] = V.loom.colours;
  const ground = [brown, fawn, [0.08, 0.06, 0.05]][Math.floor(rng() * 3)];
  const out = [box(bl * 0.9, 0.012, 0.9, reed)];
  // Folded in four: four layers, the stripes showing at the folds.
  for (let i = 0; i < 4; i++) out.push(box(0.72, 0.035, 0.48, i % 2 ? mix(ground, red, 0.25) : ground).translate(-bl * 0.2, 0.012 + i * 0.035, 0));
  if (rng() < 0.5) out.push(box(0.5, 0.03, 0.35, cream).rotateY(0.3).translate(bl * 0.2, 0.012, 0.1));
  return out;
}

/** Sack of camelid cloth, tied at the neck. */
export function sack(rng) {
  const [, fawn, brown] = V.loom.colours;
  const c = scale(rng() < 0.5 ? fawn : brown, 0.85 + 0.3 * rng());
  const r = 0.16 + 0.06 * rng();
  return [ellipsoid(r, r * 1.3, r * 0.85, c, 6).translate(0, r * 1.2, 0), paint(new THREE.ConeGeometry(0.05, 0.14, 5).translate(0, r * 2.5 + 0.05, 0), c)];
}

/** Cane hurdle that closes the doorway at night (Cobo), leaning by it by day. */
export function hurdle(rng) {
  // Upright canes side by side, twined with cord across at three heights.
  const cane = V.house.hurdleCane;
  const out = [];
  const n = 15, w = 0.95, h = 1.9;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n), hh = h - 0.06 * rng();
    out.push(paint(new THREE.CylinderGeometry(0.014, 0.017, hh, 4).translate(x, hh / 2, 0), scale(cane, 0.8 + 0.35 * rng())));
  }
  for (const y of [0.3, 0.95, 1.6]) out.push(rod(0.012, w + 0.04, scale(cane, 0.55), 4).translate(0, y, 0.016), rod(0.012, w + 0.04, scale(cane, 0.55), 4).translate(0, y, -0.016));
  return out;
}

/** Folded cloth, a stack of two or three garments, banded at the folds. */
export function foldedCloth(rng, w = 0.32, d = 0.24) {
  const [cream, fawn, brown, red, yellow] = V.loom.colours;
  const out = [];
  const n = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) {
    const c = [cream, fawn, brown, red, mix(red, yellow, 0.5)][Math.floor(rng() * 5)];
    out.push(box(w - i * 0.02, 0.045, d - i * 0.015, (x, y, z) => (Math.abs(z) > d * 0.38 ? mix(c, red, 0.3) : c)).rotateY((rng() - 0.5) * 0.15).translate(0, i * 0.045, 0));
  }
  return out;
}

/** Gourd bowls (mate), a stack of one to three. */
export function gourds(rng) {
  const r = V.niche.gourd / 2;
  const skin = [0.3, 0.2, 0.09];
  const out = [];
  const n = 1 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    out.push(lathe([[0, 0], [r * 0.5, 0.005], [r * 0.9, r * 0.35], [r, r * 0.7], [r * 0.94, r * 0.7], [r * 0.85, r * 0.4], [0, r * 0.12]], 6,
      scale(skin, 0.85 + 0.3 * rng())).translate(0, i * r * 0.25, 0));
  }
  return out;
}

/** Things in a wall niche, chosen at random: cloth, a small jar, gourds, cups. */
export function nicheGoods(rng, width) {
  const u = rng();
  if (u < 0.35) return foldedCloth(rng, Math.min(0.32, width - 0.08), 0.22);
  // Fewer segments than the same vessels on the floor: niches are seen from further and in shade.
  if (u < 0.55) return urpu(0.14 + 0.06 * rng(), rng, 7).slice(0, 1);
  if (u < 0.75) return gourds(rng);
  if (u < 0.9) return [-0.07, 0.07].flatMap((x) => kero(V.kero * 0.9, rng, 6).map((g) => g.translate(x, 0, 0)));
  return olla(0.12, rng, true, 6);
}

/** A heap of fresh potatoes: a mounded core mottled in the tubers' colours, loose tubers around it. */
export function potatoHeap(rng) {
  const colours = V.potato.colours;
  const pick = () => { let u = rng(); for (const c of colours) { if ((u -= c[3]) <= 0) return c.slice(0, 3); } return colours[0].slice(0, 3); };
  const R = 0.35 + 0.2 * rng(), H = 0.18 + 0.08 * rng();
  // A lumpy earth-dark core (one colour: per-vertex picks smear into rainbow
  // gradients), the tubers over all of it so that it reads as a pile.
  const core = new THREE.SphereGeometry(1, 14, 6, 0, TAU, 0, Math.PI / 2).scale(R * 0.92, H * 0.9, R * 0.92 * (0.8 + 0.3 * rng()));
  const q = core.attributes.position.array;
  for (let i = 0; i < q.length; i += 3) {
    const k = Math.sin(q[i] * 31 + 1.7) * Math.sin(q[i + 2] * 27 - 0.4);
    q[i] *= 1 + 0.08 * k; q[i + 2] *= 1 + 0.08 * k;
    if (q[i + 1] > 1e-4) q[i + 1] *= 1 + 0.18 * Math.sin(q[i] * 41) * Math.sin(q[i + 2] * 37);
  }
  core.computeVertexNormals();
  const soil = [0.15, 0.11, 0.075];
  const mean = colours.reduce((a, c) => a.map((v, i) => v + c[i] * c[3]), [0, 0, 0]);
  const out = [paint(core, (x, y, z) => scale(mix(soil, mean, 0.3), 0.6 + 0.5 * (0.5 + 0.5 * Math.sin(x * 53) * Math.sin(z * 47))))];
  const [l0, l1] = V.potato.tuber;
  for (let i = 0; i < 46; i++) {
    const a = rng() * TAU, d = R * Math.sqrt(rng()) * 1.08, l = l0 + rng() * (l1 - l0);
    const top = H * 0.9 * Math.sqrt(Math.max(0, 1 - (d / (R * 0.92)) ** 2));
    out.push(cob(l, l * 0.75, scale(mix(soil, pick(), 0.7), 0.85 + 0.3 * rng())).rotateY(rng() * TAU).rotateX((rng() - 0.5) * 0.6)
      .translate(Math.cos(a) * d, Math.max(l * 0.3, top + l * 0.1), Math.sin(a) * d));
  }
  return out;
}

/** Cobo's small pirua holding the Mamasara: a lidded clay box with a fine cloth bundle on it. */
export function mamasara(rng) {
  const [w, d, h] = V.mamasara;
  const clay = V.bin.albedo;
  const [, , , red, yellow] = V.loom.colours;
  return [
    box(w, h, d, (x, y) => scale(clay, y < 0.06 ? 0.8 : 1)),
    box(w + 0.03, 0.03, d + 0.03, scale(clay, 1.1)).translate(0, h, 0),
    ellipsoid(w * 0.32, 0.09, d * 0.32, (x, y, z) => (Math.abs(x) < w * 0.06 ? yellow : red), 7).translate(0, h + 0.1, 0),
  ];
}
