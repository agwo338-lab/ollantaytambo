// Things of a city's courts and streets, beyond a household's own
// (./objects.mjs, ./tasks.mjs, ./decor.mjs): the weavers' upright looms and
// drying yarn, the brewers' row of jars, maize spread to dry, loads and sacks
// set down, cut wood and thatching grass in stacks, goods laid out on cloths.
// Placed by ../parts/cusco-life.mjs. Same conventions as ./objects.mjs: each
// builder returns coloured geometries in the object's own frame, origin on
// the ground at its centre (or at the wall it stands against), +z its front.

import * as THREE from 'three';
import { LIFE, values } from '../../../src/shared/params/index.js';
import { box, cob, ellipsoid, foldedCloth, lathe, olla, paint, paintedUrpu, urpu } from './objects.mjs';
import { basket, brewJar, maizeColour, MAIZE_MIX, mound, outdoorFire, paddle, spreadCloth } from './tasks.mjs';

const V = values(LIFE), TAU = Math.PI * 2;
const [CREAM, FAWN, BROWN, RED, YELLOW] = V.loom.colours, BLUE = [0.035, 0.06, 0.12], WOOD = [0.1, 0.07, 0.045], STRAW = V.maize.straw, CORD = [0.2, 0.15, 0.08];
const scale = (c, k) => c.map((v) => v * k), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), pick = (rng, a) => a[Math.floor(rng() * a.length)];
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const between = (rng, a, b) => a + (b - a) * rng();
const V3 = (p) => new THREE.Vector3(...p);
/** A pole from a to b. */
export function stick(a, b, r, colour, seg = 5, r2 = r) {
  const A = V3(a), d = V3(b).sub(A), l = d.length(), g = new THREE.CylinderGeometry(r2, r, l, seg).translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return paint(g.translate(...a), colour);
}
const moved = (list, x, y, z, turn = 0) => list.map((g) => (turn ? g.rotateY(turn) : g).translate(x, y, z));

/** A full, soft body: a box rounded at its edges, slumped a little on the ground. */
function pillow(w, h, d, colour, rng, soft = 0.55, along = false, nu = 12, nv = 8) {
  const g = new THREE.SphereGeometry(1, nu, nv); if (along) g.rotateX(Math.PI / 2);
  const p = g.attributes.position, a = rng() * 9, f = (v) => Math.sign(v) * Math.abs(v) ** soft;
  for (let i = 0; i < p.count; i++) {
    const x = f(p.getX(i)), y = f(p.getY(i)), z = f(p.getZ(i)), k = 1 + 0.05 * Math.sin(x * 4 + a) * Math.cos(z * 5 - a), low = y < 0 ? 1.04 : 1;
    p.setXYZ(i, (x * w * k * low) / 2, ((y + 1) * h) / 2 - 0.012 * h * Math.cos(x * 3), (z * d * k * low) / 2);
  }
  g.computeVertexNormals();
  // The seam's two rows of vertices share a normal.
  const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const q = j * (nu + 1), r = q + nu, m = new THREE.Vector3(n.getX(q) + n.getX(r), n.getY(q) + n.getY(r), n.getZ(q) + n.getZ(r)).normalize(); n.setXYZ(q, m.x, m.y, m.z); n.setXYZ(r, m.x, m.y, m.z); }
  return paint(g, colour);
}

/** A load for a back: goods in a carrying cloth, its corners knotted on top, a rope twice about it. */
export function load(rng) {
  const c = pick(rng, [CREAM, FAWN, BROWN, FAWN, mix(BROWN, RED, 0.4), mix(RED, BROWN, 0.35)]), k = between(rng, 0.7, 1.0), w = between(rng, 0.52, 0.66), h = between(rng, 0.36, 0.46), d = between(rng, 0.38, 0.46), turn = between(rng, -0.3, 0.3);
  const out = [pillow(w, h, d, (x, y) => scale(c, k * (0.8 + 0.25 * (y / h))), rng, 0.8)];
  for (const x of [-0.17, 0.17]) out.push(paint(new THREE.TorusGeometry(1, 0.03, 4, 16).rotateY(Math.PI / 2).scale(0.45, h * 0.49, d * 0.5).translate(x * w, h * 0.49, 0), CORD));
  out.push(ellipsoid(0.055, 0.04, 0.05, scale(c, k * 0.8), 6).translate(0, h + 0.005, 0));
  for (let i = 0; i < 3; i++) { const a = i * 2.2 + 0.4; out.push(ellipsoid(0.075, 0.014, 0.035, scale(c, k * 0.95), 5).rotateZ(0.45).rotateY(a).translate(Math.cos(a) * 0.085, h + 0.02, -Math.sin(a) * 0.085)); }
  return out.map((g) => g.rotateY(turn));
}
/** Filled sacks for llamas' backs, laid in a stack `n` along, `rows` high. */
export function sackStack(rng, n = 4, rows = 2) {
  const out = [], l = 0.62, d = 0.34, h = 0.25;
  for (let r = 0; r < rows; r++) for (let q = 0; q < (r ? 1 : 2); q++) for (let i = 0; i < n - r; i++) {
    const a = pick(rng, [BROWN, FAWN, CREAM, BROWN]), b = a === CREAM ? BROWN : CREAM, k = between(rng, 0.75, 1.05);
    out.push(pillow(d * 1.02, h, l, (x, y, z) => scale(Math.abs(Math.sin(Math.atan2(y - h / 2, x) * 3 + 0.6)) > 0.87 ? b : a, k * (Math.abs(z) > l * 0.44 ? 0.7 : 1)), rng, 0.6, true, 10, 6).rotateY(between(rng, -0.07, 0.07)).translate((i - (n - 1 - r) / 2) * d * 1.04, r * h * 0.86, (r ? 0 : q ? 0.33 : -0.33) + between(rng, -0.03, 0.03)));
  }
  return out;
}

/** Ears of maize spread on a cloth to dry, in no order, thinner at the edges. */
export function dryingMaize(rng, w = 2.2, d = 1.6) {
  const c = scale(pick(rng, [FAWN, CREAM, BROWN, FAWN]), 0.8), out = [spreadCloth(w, d, (x, z) => (Math.abs(Math.abs(x) - w * 0.44) < 0.05 ? mix(c, RED, 0.45) : scale(c, 0.9 + 0.15 * hash(x * 9, z * 9))), rng)];
  const main = maizeColour(rng), n = Math.round(w * d * 46);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, q = rng() ** 0.62, x = Math.cos(a) * q * w * 0.43, z = Math.sin(a) * q * d * 0.42, y = 0.03 + 0.1 * (1 - q) * rng();
    out.push(cob(V.maize.cob[0] * between(rng, 0.75, 1.05), V.maize.cob[1] * 1.15, scale(rng() < 0.14 ? maizeColour(rng) : main, between(rng, 0.7, 1.05))).rotateZ(between(rng, -0.15, 0.15)).rotateY(rng() * TAU).translate(x, y, z));
  }
  return out;
}
/** The harvest heaped in the court: ears husked and unhusked, a few rolled off, husks to one side. */
export function maizeHeap(rng, r = 0.85) {
  const main = maizeColour(rng), h = r * 0.5, at = (q) => h * Math.max(0, 1 - q * q) ** 0.8, out = [lathe([1.04, 0.97, 0.88, 0.75, 0.58, 0.38, 0.18, 0].map((q) => [q * r, at(Math.min(q, 1)) - 0.012 - 0.01 * (q > 1)]), 14, (x, y, z) => scale(mix(main, STRAW, 0.3), 0.24 + 0.24 * hash(x * 31, z * 29)))], n = Math.round(320 * r * r);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, q = Math.sqrt((i + 0.5) / n) * 1.12, x = Math.cos(a) * q * r, z = Math.sin(a) * q * r, slope = q < 1 ? 0.9 * q : 0, husk = rng() < 0.22;
    const g = cob(V.maize.cob[0] * between(rng, 1.1, 1.4), V.maize.cob[1] * (husk ? 2.1 : 1.7), scale(husk ? STRAW : rng() < 0.16 ? maizeColour(rng) : main, between(rng, 0.65, 1.1))).rotateY(rng() * TAU);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * slope, 1, Math.sin(a) * slope).normalize())).translate(x, at(Math.min(q, 1)) + 0.015, z);
    out.push(g);
  }
  return out;
}
/** Kernels spread thin on a mat, raked into furrows: dried grain, or maize sprouting for beer (`green`). */
export function kernels(rng, w = 1.7, d = 1.1, green = false) {
  const col = green ? [0.36, 0.33, 0.12] : pick(rng, [MAIZE_MIX, [0.5, 0.36, 0.1], [0.47, 0.4, 0.27]]), mat = green ? [0.12, 0.13, 0.05] : scale(STRAW, 0.8);
  const g = new THREE.PlaneGeometry(w * 0.88, d * 0.84, 22, 10).rotateX(-Math.PI / 2), p = g.attributes.position, a = rng() * 9;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x) / (w * 0.44), Math.abs(z) / (d * 0.42)); p.setXYZ(i, x * (1 - 0.05 * hash(z * 7, a)), 0.012 + 0.03 * (1 - e ** 6) * (0.75 + 0.25 * Math.sin(x * 32 + a)), z * (1 - 0.06 * hash(x * 9, a))); }
  g.computeVertexNormals();
  return [box(w, 0.012, d, (x, y, z) => scale(mat, 0.75 + 0.2 * Math.sin(z * 40) + 0.1 * hash(x * 30, z * 30))), paint(g, (x, y, z) => scale(col, 0.7 + 0.45 * hash(x * 61, z * 57)))];
}

/**
 * The upright loom for fine cloth: four poles, leant against a wall, the web
 * hanging in the frame, woven from below in rows of squares (Cobo Bk. 14
 * ch. 11). Origin at the wall's foot.
 */
export function uprightLoom(rng) {
  const W = between(rng, 1.5, 1.9), H = 1.95, lean = 0.42, at = (x, h) => [x, h, 0.08 + lean * (1 - h / H)], out = [];
  for (const s of [-1, 1]) out.push(stick(at(s * W / 2, -0.03), at(s * W / 2, H + 0.1), 0.04, WOOD, 6, 0.034));
  for (const h of [0.32, H - 0.12]) out.push(stick([-W / 2 - 0.12, h, at(0, h)[2] + 0.045], [W / 2 + 0.12, h, at(0, h)[2] + 0.045], 0.036, WOOD, 6));
  // The web: warp of undyed yarn, the cloth's squares below in two rows of four colours, borders striped.
  const w = W - 0.34, h0 = 0.36, h1 = H - 0.16, done = between(rng, 0.35, 0.75), NX = 24, NY = 18, sets = [[RED, YELLOW, BLUE, CREAM], [BROWN, CREAM, RED, YELLOW], [RED, CREAM, BLUE, RED]], S = pick(rng, sets), odd = Math.floor(rng() * 7);
  for (const side of [0, 1]) {
    const pos = [], nor = [], col = [], idx = [], n = [0, lean / H, 1], l = Math.hypot(...n);
    const ny = side ? 1 : NY, nx = side ? 1 : NX;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const t = (j + 0.5) / ny, u = (i + 0.5) / nx, woven = t < done, qx = Math.floor(u * 6), qy = Math.floor(t * 6), inner = ((u * 6) % 1 > 0.3 && (u * 6) % 1 < 0.72 && (t * 6) % 1 > 0.28 && (t * 6) % 1 < 0.75);
      const base = S[(qx + 2 * qy + odd) % 4], c = side ? scale(CREAM, 0.7) : woven ? (inner ? S[(qx * 3 + qy + odd + 1) % 4] : base) : scale(CREAM, i % 2 ? 0.95 : 0.6), b = pos.length / 3;
      for (const [a, k] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) { const h = h0 + ((h1 - h0) * k) / ny, p = at(-w / 2 + (w * a) / nx, h); pos.push(p[0], p[1], p[2] + 0.05 - side * 0.006); nor.push(0, ((side ? -1 : 1) * n[1]) / l, ((side ? -1 : 1) * n[2]) / l); col.push(...c); }
      idx.push(...(side ? [b, b + 2, b + 1, b, b + 3, b + 2] : [b, b + 1, b + 2, b, b + 2, b + 3]));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); out.push(g);
  }
  const f = h0 + (h1 - h0) * done; out.push(stick([-w / 2 - 0.1, f + 0.05, at(0, f)[2] + 0.075], [w / 2 + 0.1, f + 0.05, at(0, f)[2] + 0.075], 0.013, WOOD, 4));
  // Balls of yarn in a basket at its foot, the weaver's mat.
  out.push(box(1.1, 0.012, 0.6, scale(STRAW, 0.8)).translate(0, 0, 0.95), ...moved(basket(rng), W / 2 + 0.3, 0, 0.62));
  for (let i = 0; i < 5; i++) out.push(ellipsoid(0.05, 0.05, 0.05, S[i % 4], 6).translate(W / 2 + 0.3 + between(rng, -0.09, 0.09), 0.15 + 0.03 * (i % 2), 0.62 + between(rng, -0.09, 0.09)));
  return out;
}
/** Hanks of dyed and undyed yarn on a rope between two poles. Along x. */
export function dryingLine(rng, span = 3.4) {
  const H = 1.75, sag = 0.14, y = (t) => H - 4 * sag * t * (1 - t), out = [], n = 8;
  for (const s of [-1, 1]) out.push(stick([(s * span) / 2, -0.05, 0], [(s * span) / 2 + s * 0.05, H + 0.12, 0], 0.035, WOOD, 6, 0.028), stick([(s * span) / 2, H, 0], [(s * span) / 2 + s * 0.45, 0, 0], 0.006, CORD, 3));
  for (let i = 0; i < n; i++) out.push(stick([span * (i / n - 0.5), y(i / n), 0], [span * ((i + 1) / n - 0.5), y((i + 1) / n), 0], 0.008, CORD, 4));
  for (let x = -span / 2 + 0.25; x < span / 2 - 0.2; x += between(rng, 0.17, 0.3)) {
    const c = scale(pick(rng, [RED, RED, YELLOW, YELLOW, BLUE, CREAM, BROWN, [0.12, 0.13, 0.04]]), between(rng, 0.8, 1.15)), l = between(rng, 0.45, 0.62), yt = y(x / span + 0.5);
    // A hank: a skein folded over the rope, thickest near its foot.
    const g = lathe([[0.005, 0], [0.05, 0.03], [0.062, 0.14 * l + 0.05], [0.045, 0.6 * l], [0.026, l], [0, l + 0.012]], 7, (X, Y, Z) => scale(c, 0.75 + 0.4 * hash(Math.round(Math.atan2(X, Z) * 4), 3))); out.push(g.scale(1, 1, 0.75).rotateY(rng() * 3).translate(x, yt - l + 0.005, 0));
  }
  return out;
}

/** Brewing: a pot on the fire, jars of beer standing to ferment with their mouths covered, the paddle, a basket of meal. Against a wall behind it. */
export function brewery(rng, jars = 3) {
  const out = [...moved(outdoorFire(rng, true), -0.5 * jars - 0.35, 0, 0.75)];
  for (let i = 0; i < jars; i++) out.push(...moved(brewJar(rng), (i - (jars - 1) / 2) * 0.86 + 0.25, 0, 0.42 + between(rng, -0.05, 0.05)));
  out.push(...moved(paddle(rng).map((g) => g.rotateX(-0.2)), -0.5 * jars + 0.1, 0, 0.3), ...moved(basket(rng, 'kernels'), 0.3, 0, 1.15), ...moved(olla(0.26, rng, false, 10), 0.8, 0, 1.1));
  return out;
}
/** Jars set in a row against a wall, their pointed feet in the ground; `painted` the share of painted ones. */
export function jarRow(rng, n = 5, painted = 0.3, rows = 1) {
  const out = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const h = between(rng, 0.55, 0.85); out.push(...moved((rng() < painted ? paintedUrpu(h, rng) : urpu(h, rng, 12)).map((g) => g.rotateX(-0.12)), (i - (n - 1) / 2) * 0.62 + between(rng, -0.04, 0.04), -0.05, 0.3 + r * 0.66 + between(rng, -0.03, 0.03), between(rng, -0.3, 0.3))); }
  return out;
}

/** Cut branches in a stack against a wall, ends forward. */
export function woodPile(rng, w = 1.7, h = 0.75) {
  const out = [], bark = [0.13, 0.1, 0.07];
  for (let y = 0.04, r = 0; y < h; r++) {
    for (let x = -w / 2 + 0.04 + (r % 2) * 0.03; x < w / 2 - y * 0.12;) { const q = between(rng, 0.03, 0.062), l = between(rng, 0.6, 0.85), k = between(rng, 0.7, 1.25); out.push(paint(new THREE.CylinderGeometry(q * 0.85, q, l, 5).rotateX(Math.PI / 2), (X, Y, Z) => scale(Z > l * 0.45 ? [0.3, 0.22, 0.13] : bark, k)).rotateY(between(rng, -0.09, 0.09)).translate(x + q, y + between(rng, 0, 0.02), 0.42 + between(rng, -0.05, 0.05))); x += 2 * q + 0.012; }
    y += 0.095;
  }
  return out;
}
/** Cakes of dried dung, the fuel of the high country, stacked against a wall. */
export function dung(rng) {
  const out = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - r; i++) out.push(ellipsoid(0.12 * between(rng, 0.85, 1.1), 0.035, 0.12, scale([0.11, 0.085, 0.05], between(rng, 0.7, 1.2)), 6).rotateX(-0.9 + 0.2 * rng()).rotateY(0.5 * (rng() - 0.5)).translate((i - (4 - r) / 2) * 0.2, 0.08 + r * 0.105, 0.14 + 0.03 * rng()));
  return out;
}
/** Thatching grass in tied sheaves, stacked: a dark core and the straws that show round it. */
export function ichu(rng, n = 4, rows = 3) {
  const out = [], tone = mix(STRAW, [0.32, 0.29, 0.2], 0.4);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n - r; i++) {
    const q = between(rng, 0.12, 0.15), L = between(rng, 1.15, 1.4), k = between(rng, 0.8, 1.1), x0 = (i - (n - 1 - r) / 2) * 0.32, y0 = q + r * 0.26, z0 = 0.1 + L / 2, flip = rng() < 0.5 ? 1 : -1, P = (a, f, t) => [x0 + Math.cos(a) * q * f, y0 + Math.sin(a) * q * f, z0 + flip * L * t], m = 9;
    out.push(stick([x0, y0, z0 - L * 0.42], [x0, y0, z0 + L * 0.42], q * 0.9, scale(tone, 0.5), 7));
    for (let j = 0; j < m; j++) { const a = ((j + 0.7 * rng()) / m) * TAU, c = scale(tone, k * between(rng, 0.7, 1.25)), w = between(rng, 0.034, 0.05); out.push(stick(P(a, 1.08, -0.5 + 0.05 * rng()), P(a + 0.1, 0.84, 0), w, c, 3), stick(P(a + 0.1, 0.84, 0), P(a + 0.25 * (rng() - 0.3), between(rng, 1.0, 1.5), 0.5 + 0.12 * rng()), w, c, 3, 0.006)); }
    out.push(paint(new THREE.TorusGeometry(q * 0.93, 0.014, 4, 10).translate(x0, y0, z0), scale(tone, 0.5)));
  }
  return out;
}

/** Where a dead king was given food and drink in the plaza each day: a mat, ash of the fire, wood cut to one length, jars (P. Pizarro ch. 15). */
export function kingsPlace(rng) {
  const ash = [0.125, 0.112, 0.095], out = [box(1.5, 0.016, 1.1, (x, y, z) => scale(STRAW, 0.75 + 0.18 * Math.sin(z * 42))), box(1.0, 0.03, 0.7, pick(rng, [RED, YELLOW, CREAM])).translate(0, 0.016, 0)];
  out.push(mound(0.42, 0.035, (x, y, z) => mix(ash, [0.03, 0.03, 0.03], 0.75 * hash(x * 23, z * 23)), 11, rng).translate(0, 0, 1.35));
  for (let i = 0; i < 5; i++) out.push(stick([between(rng, -0.25, 0.25), 0.045, 1.35 + between(rng, -0.2, 0.2)], [between(rng, -0.25, 0.25), 0.07, 1.35 + between(rng, -0.2, 0.2)], 0.018, [0.03, 0.026, 0.022], 5));
  for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.15, y = 0.03 + r * 0.055, k = between(rng, 0.85, 1.15), g = paint(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 6).rotateX(Math.PI / 2), (x, Y, z) => scale(Math.abs(z) > 0.3 ? [0.36, 0.27, 0.16] : [0.17, 0.12, 0.075], k)); out.push((r % 2 ? g.rotateY(Math.PI / 2).translate(1.15, y, 1.3 + u) : g.translate(1.15 + u, y, 1.3))); }
  out.push(...moved(paintedUrpu(between(rng, 0.8, 0.95), rng).map((g) => g.rotateX(-0.06)), -1.15, -0.05, 0.25), ...moved(urpu(between(rng, 0.7, 0.9), rng, 14), -1.2, -0.05, 1.15));
  return out;
}

const HEAPS = {
  potato: [[0.31, 0.17, 0.08], 0.17, 0.11], chuno: [[0.05, 0.042, 0.035], 0.15, 0.08], chili: [[0.38, 0.035, 0.012], 0.13, 0.06], salt: [[0.55, 0.52, 0.48], 0.13, 0.09], maize: [MAIZE_MIX, 0.16, 0.08], white: [[0.56, 0.5, 0.36], 0.16, 0.08],
  beans: [[0.24, 0.05, 0.035], 0.14, 0.07], quinoa: [[0.46, 0.36, 0.2], 0.16, 0.07], greens: [[0.06, 0.1, 0.025], 0.17, 0.1], coca: [[0.09, 0.13, 0.035], 0.15, 0.1], wool: [CREAM, 0.17, 0.12], clay: [[0.33, 0.13, 0.06], 0.12, 0.05],
};
/** Goods of one kind or a few set out on a cloth on the ground. `kind`: food, cloth, pots, baskets. */
export function goods(rng, kind = 'food') {
  const w = between(rng, 1.15, 1.6), d = between(rng, 0.85, 1.1), c = scale(pick(rng, [BROWN, FAWN, FAWN, CREAM, mix(BROWN, RED, 0.5)]), 0.85), b = pick(rng, [RED, YELLOW, CREAM]), out = [spreadCloth(w, d, (x) => (Math.abs(Math.abs(x) - w * 0.43) < 0.035 ? b : c), rng)];
  if (kind === 'pots') { for (let i = 0; i < 7; i++) out.push(...moved(rng() < 0.45 ? urpu(between(rng, 0.25, 0.5), rng, 10) : olla(between(rng, 0.16, 0.3), rng, rng() < 0.4, 9), -w * 0.36 + (i % 4) * w * 0.24, 0.012, -d * 0.22 + Math.floor(i / 4) * d * 0.45, rng() * TAU)); return out; }
  if (kind === 'cloth') { for (let i = 0; i < 3; i++) for (const z of [-0.2, 0.2]) out.push(...moved(foldedCloth(rng, 0.34, 0.27), (i - 1) * w * 0.29, 0.015, z, between(rng, -0.1, 0.1))); for (let i = 0; i < 5; i++) out.push(ellipsoid(0.05, 0.045, 0.1, pick(rng, [RED, YELLOW, BLUE, CREAM, BROWN]), 6).translate(-w * 0.35 + i * 0.13, 0.055, d * 0.42)); return out; }
  if (kind === 'baskets') { for (let i = 0; i < 5; i++) out.push(...moved(basket(rng, pick(rng, ['cobs', 'kernels', 'potatoes', null])), -w * 0.3 + (i % 3) * w * 0.3, 0.012, -d * 0.2 + Math.floor(i / 3) * d * 0.42)); return out; }
  const names = Object.keys(HEAPS).sort(() => rng() - 0.5).slice(0, 1 + Math.floor(rng() * 3)), nx = 3;
  for (let i = 0; i < 2 * nx; i++) { const [col, r, h] = HEAPS[names[i % names.length]], k = between(rng, 0.8, 1.15); out.push(mound(r * k, h * k, (x, y, z) => scale(col, 0.7 + 0.55 * hash(x * 63, z * 61)), 11, rng).translate((i % nx - 1) * w * 0.29 + between(rng, -0.03, 0.03), 0.013, (i < nx ? -1 : 1) * d * 0.21)); }
  return out;
}
