// Things that stood in the yards of Machu Picchu, each in its own frame
// (origin on the ground, y up, +z its front) as a list of coloured
// geometries, like ../life/objects.mjs, which has the rest of the household:
// the metalworkers' pierced furnace and braziers, the ornament makers' kit,
// an offering (measures and evidence MP_TRAPPINGS.yards).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIFE, values } from '../../../src/shared/params/index.js';
import { MP_TRAPPINGS } from '../../../src/shared/params/sites/machu-picchu/trappings.js';
import * as objects from '../life/objects.mjs';
import { basket } from '../life/tasks.mjs';
import { mix3, noise, scale3 } from '../terraces.mjs';

const T = values(MP_TRAPPINGS), Y = T.yards, L = values(LIFE);
const SOOT = [0.03, 0.028, 0.026], ASH = [0.17, 0.16, 0.145], GLOW = [0.24, 0.07, 0.03], GRANITE = [0.16, 0.142, 0.115];
const at = (list, x, y, z, turn = 0) => list.map((g) => g.rotateY(turn).translate(x, y, z));
const lerp = (a, b, t) => a + (b - a) * t;

/** A stone: an ellipsoid knocked out of round. */
export function cobble([a, h, b], colour, rand) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, a > 0.12 ? 3 : 1).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, s = 40 * rand();
  for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * noise(p.getX(i) * 1.4 + s, p.getZ(i) * 1.4 + p.getY(i) * 2, 111); p.setXYZ(i, p.getX(i) * a * k, p.getY(i) * h * k, p.getZ(i) * b * k); }
  g.computeVertexNormals();
  return objects.paint(g, colour);
}

/** The wind furnace: a clay tube pierced all round, charcoal in its mouth, on three stones. */
export function furnace(rand) {
  const [H, d0, d1, wall] = Y.furnace, N = 24, R = 16, foot = 0.07, pos = [], col = [], idx = [];
  const radius = (t) => lerp(d0, d1, t) / 2 * (1 + 0.05 * Math.sin(Math.PI * t)) + 0.012 * Math.max(0, (t - 0.94) / 0.06);
  const lump = (i, j) => 0.012 * (noise(Math.cos((i / N) * 6.283) * 2 + 9, Math.sin((i / N) * 6.283) * 2 + j * 0.35, 112) - 0.5);
  const P = (i, j, inner) => { const t = j / R, a = (i / N) * 6.283, r = radius(t) + lump(i % N, j) - (inner ? wall : 0); return [Math.cos(a) * r, foot + H * t, Math.sin(a) * r]; };
  const tone = (i, j, inner) => { const t = j / R, a = (i / N) * 6.283, n = 0.6 * noise(3 + 1.6 * Math.cos(a) + j * 0.22, 3 + 1.6 * Math.sin(a) - j * 0.17, 113) + 0.4 * noise(9 + 5 * Math.cos(a), 9 + 5 * Math.sin(a) + j * 0.7, 115); return scale3(mix3(Y.clay, SOOT, inner ? 0.85 : Math.min(0.9, Math.max(0, (t - 0.55) * 1.5 + 0.7 * (n - 0.4)))), 0.85 + 0.3 * n); };
  const quad = (q, c) => { const o = pos.length / 3; for (const p of q) pos.push(...p); for (const k of c) col.push(...k); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  // Round holes in rows, every fourth place, staggered from row to row.
  const hole = (i, j) => j >= 3 && j <= 13 && j % 2 === 1 && (i + ((j - 3) / 2) * 2) % 4 === 0;
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) {
    if (hole(i, j)) {
      // Eight points of the cell's edge, eight of the hole's within it.
      const within = (u, v, inner) => { const q = [P(i, j, inner), P(i + 1, j, inner), P(i, j + 1, inner), P(i + 1, j + 1, inner)]; return [0, 1, 2].map((k) => lerp(lerp(q[0][k], q[1][k], u), lerp(q[2][k], q[3][k], u), v)); };
      const edge = [[0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, 1], [0.5, 1], [0, 1], [0, 0.5]], d = tone(i, j, 1), dark = mix3(tone(i, j), SOOT, 0.7), four = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => tone(i + u, j + v)), at2 = ([u, v]) => mix3(mix3(four[0], four[1], u), mix3(four[2], four[3], u), v);
      edge.forEach((e, k) => {
        const f = edge[(k + 1) % 8], ring = ([u, v]) => { const l = Math.hypot(u - 0.5, v - 0.5); return [0.5 + (0.36 * (u - 0.5)) / l, 0.5 + (0.36 * (v - 0.5)) / l]; }, a = ring(e), b = ring(f);
        quad([within(...e, false), within(...a, false), within(...b, false), within(...f, false)], [at2(e), dark, dark, at2(f)]);
        quad([within(...a, false), within(...a, true), within(...b, true), within(...b, false)], [dark, SOOT, SOOT, dark]);
        quad([within(...e, true), within(...f, true), within(...b, true), within(...a, true)], [d, d, d, d]);
      });
      continue;
    }
    quad([P(i, j, false), P(i, j + 1, false), P(i + 1, j + 1, false), P(i + 1, j, false)], [tone(i, j), tone(i, j + 1), tone(i + 1, j + 1), tone(i + 1, j)]);
    quad([P(i, j, true), P(i + 1, j, true), P(i + 1, j + 1, true), P(i, j + 1, true)], [tone(i, j, 1), tone(i + 1, j, 1), tone(i + 1, j + 1, 1), tone(i, j + 1, 1)]);
  }
  for (let i = 0; i < N; i++) quad([P(i, R, false), P(i, R, true), P(i + 1, R, true), P(i + 1, R, false)], [1, 1, 1, 1].map(() => scale3(SOOT, 1.5)));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // The clay is smooth: where a face looks out of the tube or into it, its normals are the tube's.
  const q = g.attributes.position, m = g.attributes.normal;
  for (let i = 0; i < q.count; i++) { const l = Math.hypot(q.getX(i), q.getZ(i)), d = (m.getX(i) * q.getX(i) + m.getZ(i) * q.getZ(i)) / l; if (Math.abs(d) > 0.9) m.setXYZ(i, (Math.sign(d) * q.getX(i)) / l, 0, (Math.sign(d) * q.getZ(i)) / l); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const out = [mergeVertices(g, 2e-3)];
  for (let i = 0; i < 22; i++) { const a = 2.4 * i, r = 0.036 * Math.sqrt(i), k = 0.03 + 0.02 * rand(); out.push(at([cobble([k, k * 0.8, k], i % 6 === 2 ? GLOW : scale3(SOOT, 0.8 + 0.8 * rand()), rand)], Math.cos(a) * r, foot + H * 0.9 + 0.03 * rand(), Math.sin(a) * r)[0]); }
  out.push(...at([objects.paint(new THREE.CircleGeometry(d1 / 2 - wall, 14).rotateX(-Math.PI / 2), SOOT)], 0, foot + H * 0.88, 0));
  for (let i = 0; i < 4; i++) { const a = 1.571 * i + 0.4; out.push(...at([cobble([0.09, 0.075, 0.08], scale3(GRANITE, 0.6 + 0.3 * rand()), rand)], Math.cos(a) * 0.15, 0.03, Math.sin(a) * 0.15)); }
  return out;
}

/** A three-legged brazier, with or without its fire. */
export function brazier(rand, lit) {
  const [h, w] = Y.brazier, r = w / 2, leg = h * 0.42, clay = (x, y) => scale3(mix3(Y.clay, SOOT, y > h * 0.75 ? 0.85 : 0.45), 0.85 + 0.3 * noise(x * 30, y * 30, 114));
  const out = [objects.lathe([[0, leg], [r * 0.6, leg + 0.005], [r * 0.93, leg + 0.045], [r, h], [r * 0.86, h], [r * 0.78, leg + 0.05], [0, leg + 0.03]], 14, clay)];
  for (let i = 0; i < 3; i++) { const a = 2.094 * i + 0.3; out.push(objects.paint(new THREE.CylinderGeometry(0.02, 0.012, leg + 0.04, 6).rotateZ(-0.22).rotateY(-a).translate(Math.cos(a) * r * 0.66, leg / 2 + 0.01, Math.sin(a) * r * 0.66), clay)); }
  if (lit) for (let i = 0; i < 9; i++) { const a = 2.4 * i, q = 0.021 * Math.sqrt(i); out.push(...at([cobble([0.02, 0.016, 0.02], i % 3 === 1 ? GLOW : mix3(SOOT, ASH, 0.5 * rand()), rand)], Math.cos(a) * q, leg + 0.055, Math.sin(a) * q)); }
  return out;
}

/** Lengths of cane: x along them. */
const cane = (l, d, colour) => objects.rod(d / 2, l, (x) => scale3(colour, Math.abs(((x + 9) % 0.24) - 0.12) > 0.112 ? 0.6 : 1), 7);

/** The geometry with one colour a square: fn(x, z) at each pair of triangles' middle, or the colour of its leftmost corner. */
function crisp(g0, fn) {
  const g = g0.toNonIndexed(), p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i += 6) {
    const six = [0, 1, 2, 3, 4, 5].map((k) => i + k), left = six.reduce((a, k) => (p.getX(k) < p.getX(a) - 1e-6 ? k : a)), mean = (f) => six.reduce((a, k) => a + f(k), 0) / 6;
    const col = fn ? fn(mean((k) => p.getX(k)), mean((k) => p.getZ(k))) : [c.getX(left), c.getY(left), c.getZ(left)];
    for (const k of six) c.setXYZ(k, ...col);
  }
  return mergeVertices(g);
}

/** The household's loom with the stripes of its web sharp. */
export const loom = (rand) => objects.loom(rand).map((g) => (g.attributes.position.count === 15 * 9 ? crisp(g) : g));

/** Painted ware seen in the open sun: the glaze-bright colours of ../life/objects.mjs taken down to fired clay's. */
const fired = (list) => { for (const g of list) { const c = g.attributes.color; for (let i = 0; i < c.array.length; i++) c.array[i] *= 0.44; } return list; };

/**
 * Kantu (Cantua buxifolia): a shrub of many arching stems, small leaves along
 * them, clusters of long tubular flowers hanging from their ends. Each leaf
 * drawn stands for a spray of the small real ones.
 */
export function kantu(rand) {
  const out = [], pos = [], nor = [], col = [], idx = [], { cantutaSize: [H, W], cantutaColours: [LEAF, CRIMSON, GOLD] } = values(LIFE).decor;
  const flower = scale3(rand() < 0.75 ? CRIMSON : GOLD, 0.75), stems = 9 + Math.floor(4 * rand());
  const face = (q, n, c) => { const o = pos.length / 3; for (const p of q) { pos.push(...p); nor.push(...n); col.push(...c); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let k = 0; k < stems; k++) {
    const a = 6.283 * (k + 0.8 * rand()) / stems, reach = (W / 2) * (0.45 + 0.6 * rand()), h = H * (0.62 + 0.4 * rand()), bow = 0.25 + 0.3 * rand();
    const on = (t) => { const r = reach * t ** 1.5; return new THREE.Vector3(Math.cos(a) * r + 0.05 * Math.sin(9 * t + k), h * (t - bow * 0.45 * t ** 4), Math.sin(a) * r + 0.05 * Math.cos(8 * t + k)); };
    const curve = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(on)); out.push(objects.paint(new THREE.TubeGeometry(curve, 7, 0.011, 4), [0.075, 0.06, 0.042]));
    for (let i = 0; i < 96; i++) {
      const t = 0.24 + 0.78 * Math.sqrt(rand()), c = on(Math.min(1, t)), s = 0.24 * (0.35 + 0.65 * rand()) * (1.15 - 0.4 * t), u = 6.283 * rand(), v = 2 * rand() - 1, w = Math.sqrt(1 - v * v);
      c.add(new THREE.Vector3(w * Math.cos(u) * s, v * s * 0.8, w * Math.sin(u) * s));
      // A leaf of 13 cm by 7, lying out from its twig; lit as part of the crown.
      const along = new THREE.Vector3(Math.cos(u), 0.5 * (rand() - 0.3), Math.sin(u)).normalize(), side = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(along).normalize(), l = 0.1 + 0.06 * rand(), b = l * 0.27;
      const q = [c.clone(), c.clone().addScaledVector(along, l * 0.5).addScaledVector(side, b), c.clone().addScaledVector(along, l), c.clone().addScaledVector(along, l * 0.5).addScaledVector(side, -b)].map((p) => p.toArray());
      const n = side.clone().cross(along), out3 = new THREE.Vector3(c.x, (c.y - H * 0.45) * 0.8, c.z).normalize(), tint = scale3(mix3(LEAF, [0.07, 0.085, 0.03], 0.6 * rand()), 0.75 + 0.6 * rand());
      const N = n.clone().multiplyScalar(-0.5).add(out3).normalize().toArray(), M = n.clone().multiplyScalar(0.5).add(out3).normalize().toArray();
      face(q, N, tint); face([...q].reverse(), M, scale3(tint, 1.1));
    }
    if (rand() < 0.75) for (let i = 0, m = 3 + Math.floor(4 * rand()); i < m; i++) {
      const c = on(0.93 + 0.07 * rand()), u = 6.283 * rand(), g = new THREE.CylinderGeometry(0.006, 0.017, 0.085, 5, 1, true).translate(0, -0.045, 0).rotateZ(0.35 * rand()).rotateY(u);
      out.push(objects.paint(g.translate(c.x + 0.05 * Math.cos(u), c.y - 0.01, c.z + 0.05 * Math.sin(u)), (x, y, z) => scale3(flower, 0.8 + 0.4 * noise(x * 40, z * 40, 116))));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return [g, ...out];
}

/** The metalworkers' yard. */
export function metalYard(rand) {
  const out = [], CANE = [0.25, 0.2, 0.11], BRONZE = [0.32, 0.17, 0.07];
  out.push(...at(furnace(rand), -1.05, 0, -0.45, 0.5));
  out.push(...at(brazier(rand, true), 0.05, 0, -0.1), ...at(brazier(rand, false), 0.62, 0, 0.5, 1));
  const [bl, bd] = Y.blowpipe;
  out.push(...at([cane(bl, bd, CANE)], 0.2, 0.19, 0.06, -1.1).map((g) => g), ...at([cane(bl * 0.94, bd, scale3(CANE, 0.85))], 0.35, bd / 2, 0.75, 0.25), ...at([cane(bl, bd, CANE)], 0.42, bd / 2, 0.85, 0.12));
  // Charcoal in a basket, some spilled.
  out.push(...at(basket(rand), -0.32, 0, -0.85));
  for (let i = 0; i < 34; i++) { const a = 2.4 * i, r = i < 24 ? 0.032 * Math.sqrt(i) : 0.24 + 0.22 * rand(), k = 0.018 + 0.022 * rand(); out.push(...at([cobble([k * 1.5, k, k], scale3(SOOT, 0.7 + 0.9 * rand()), rand)], -0.32 + Math.cos(a) * r, i < 24 ? 0.15 + 0.03 * rand() : k * 0.7, -0.85 + Math.sin(a) * r)); }
  // The stone the metal is beaten on, and the river cobbles it is beaten with.
  out.push(...at([cobble([0.27, 0.17, 0.21], (x, y) => scale3(GRANITE, y > 0.11 ? 1.15 : 0.8), rand)], 1.15, 0.09, -0.35, 0.4));
  for (const [x, z] of [[1.42, 0.02], [0.92, 0.06], [1.22, 0.16]]) out.push(...at([cobble([0.06, 0.045, 0.05], [0.09, 0.085, 0.08], rand)], x, 0.04, z, 6 * rand()));
  out.push(...at([objects.box(0.17, 0.006, 0.05, BRONZE)], 1.14, 0.265, -0.36, 0.3));
  // Crucibles, a two-part mould of clay lying open, an axe blank beside it.
  for (const [x, z] of [[-0.05, 0.62], [0.13, 0.75]]) out.push(...at([objects.lathe([[0, 0], [0.03, 0.002], [0.045, 0.035], [0.05, 0.06], [0.04, 0.06], [0.03, 0.03], [0, 0.02]], 9, scale3(Y.clay, 0.5))], x, 0, z));
  for (const s of [0, 1]) { const x = -0.5 + 0.24 * s; out.push(...at([objects.box(0.17, 0.045, 0.2, scale3(Y.clay, 0.9)), objects.box(0.09, 0.002, 0.13, SOOT).translate(0, 0.045, 0)], x, 0, 0.62, 0.1 - 0.25 * s)); }
  out.push(...at([objects.box(0.085, 0.014, 0.12, scale3(BRONZE, 0.7))], -0.38, 0, 0.88, 0.7));
  // Slag thrown aside.
  for (let i = 0; i < 26; i++) { const a = 2.4 * i, r = 0.062 * Math.sqrt(i) * (1 + 0.3 * rand()), k = 0.02 + 0.035 * rand() ** 2; out.push(...at([cobble([k * 1.3, k * 0.8, k], i % 9 === 4 ? [0.05, 0.11, 0.075] : scale3(Y.slag, 0.7 + 0.8 * rand()), rand)], -1.35 + Math.cos(a) * r, k * 0.4, 0.62 + Math.sin(a) * r * 0.8)); }
  return out;
}

/** The ornament makers' place: a hide, schist split and rounded, a grinding slab of sandstone, hammerstones, flakes. */
export function ornamentYard(rand) {
  const out = [], SAND = [0.16, 0.12, 0.08], [d0, d1] = Y.disc, slate = () => scale3(Y.schist, 0.75 + 0.5 * rand());
  // The raw slabs, stacked.
  for (let i = 0; i < 5; i++) { const g = new THREE.CylinderGeometry(0.24 - 0.025 * i, 0.25 - 0.025 * i, 0.035, 7).scale(1.2, 1, 0.8), c = slate(); out.push(...at([objects.paint(g, c)], -0.75 + 0.05 * rand(), 0.018 + 0.036 * i, -0.5 + 0.05 * rand(), 6 * rand())); }
  // On the hide: discs in work, a few with their hole, pendants.
  for (let i = 0; i < 11; i++) {
    const r = lerp(d0, d1, rand()) / 2, x = 0.25 + 0.42 * (rand() - 0.5) * 2, z = 0.05 + 0.3 * (rand() - 0.5) * 2, c = slate(), th = 0.009;
    const g = i % 3 === 0 ? new THREE.CylinderGeometry(r, r, th, 14) : new THREE.CylinderGeometry(r, r * 1.04, th, 6 + Math.floor(3 * rand()));
    out.push(...at([objects.paint(g, c), ...(i % 3 === 0 ? [objects.paint(new THREE.CircleGeometry(r * 0.18, 7).rotateX(-Math.PI / 2).translate(0, th / 2 + 0.001, 0), scale3(c, 0.25))] : [])], x, 0.03, z, 6 * rand()));
  }
  // The slab they are ground on, dished and wet, with its pale sludge.
  out.push(...at([objects.paint(new THREE.CylinderGeometry(0.25, 0.27, 0.09, 26, 1).scale(1.25, 1, 0.8), (x, y) => (y > 0 ? scale3(SAND, 0.75) : SAND))], -0.45, 0.045, 0.45, 0.4));
  for (const [x, z, k] of [[0.95, 0.35, 0.055], [1.02, 0.08, 0.045], [-0.1, 0.62, 0.05], [0.85, -0.4, 0.065]]) out.push(...at([cobble([k * 1.2, k * 0.85, k], [0.11, 0.105, 0.1], rand)], x, k * 0.7, z, 6 * rand()));
  // Flakes.
  for (let i = 0; i < 60; i++) { const a = 6.283 * rand(), r = 0.35 + 0.75 * Math.sqrt(rand()), k = 0.012 + 0.03 * rand(); out.push(...at([objects.box(k * 1.6, 0.005, k, slate())], -0.4 + Math.cos(a) * r, 0.004, -0.1 + Math.sin(a) * r * 0.8, 6 * rand())); }
  // Water in a bowl.
  out.push(...at([objects.lathe([[0, 0.01], [0.07, 0], [0.12, 0.05], [0.13, 0.085], [0.12, 0.085], [0.1, 0.055], [0, 0.055]], 14, (x, y) => (y > 0.05 && Math.hypot(x) < 0.09 ? [0.05, 0.055, 0.05] : scale3(Y.clay, 0.9)))], -0.02, 0, 0.92));
  return out;
}

/** Jars wedged upright with stones, two cups, and cloth of the fine weave folded on a flat stone. */
export function offering(rand, { jars, cloth }) {
  const out = [], [h0, h1] = Y.jar;
  for (let i = 0; i < jars; i++) {
    const h = i === 0 ? h1 : lerp(h0, h1, 0.6 * rand()), x = 0.42 * (i - (jars - 1) / 2), z = i % 2 ? -0.1 : 0.04;
    out.push(...at(fired(objects.paintedUrpu(h, rand, ['fern', 'rhomb', 'zigzag'][i % 3])), x, -0.02, z, 0.5 * (rand() - 0.5)));
    for (let k = 0; k < 5; k++) { const a = 1.257 * k + rand() * 0.4, r = 0.13 * h / 0.4; out.push(...at([cobble([0.05, 0.04, 0.045], scale3(GRANITE, 0.75 + 0.4 * rand()), rand)], x + Math.cos(a) * r, 0.02, z + Math.sin(a) * r, 6 * rand())); }
  }
  for (const s of [0, 1]) out.push(...at(fired(objects.kero(0.17, rand, 12)), -0.1 + 0.16 * s, 0, 0.42 + 0.03 * s));
  if (cloth) {
    const x = 0.42 * (jars - 1) / 2 + 0.55, RED = [0.2, 0.025, 0.02], [cream, , , , yellow] = L.loom.colours, dark = [0.03, 0.028, 0.035];
    out.push(...at([cobble([0.34, 0.075, 0.27], GRANITE, rand)], x, 0.035, 0.12, 0.2));
    // Folded in eight: a red ground with a band of small squares along the hem.
    for (let i = 0; i < 4; i++) {
      const w = 0.44 - 0.012 * i, d = 0.32 - 0.01 * i, g = new THREE.BoxGeometry(w, 0.022, d, 11, 1, 8).translate(0, 0.011, 0);
      const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + 0.006 * Math.sin(p.getX(k) * 9 + i) * Math.cos(p.getZ(k) * 11));
      g.computeVertexNormals();
      out.push(...at([crisp(objects.paint(g, RED), (px, pz) => { const u = Math.floor(px / 0.04 + 40), v = Math.floor((d / 2 - pz) / 0.04); return v < 2 ? [cream, dark, yellow, RED][(((u + 2 * v) % 4) + 4) % 4] : RED; })], x + 0.006 * (rand() - 0.5), 0.098 + 0.023 * i, 0.12, 0.2 + 0.05 * (rand() - 0.5)));
    }
  }
  return out;
}
