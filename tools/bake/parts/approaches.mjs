// The two outworks on Machu Picchu's approaches
// (data/sites/machu-picchu/approaches.json; measures and evidence in
// src/shared/params/sites/machu-picchu/approaches.js; the ground under them
// ../approaches.mjs): Intipunku, the gate through which the Inca Trail
// reaches the llaqta, a room with niches and a row of tall piers at the head
// of a broad stair, on a platform across a pass; and the Inca Bridge, a high
// facing against a cliff that carries the southern road, with a slot in its
// top that logs span.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MP_BUILDINGS, MP_TERRACES, LANDCOVER, TERRAIN, TOWN, values } from '../../../src/shared/params/index.js';
import { MP_APPROACHES } from '../../../src/shared/params/sites/machu-picchu/approaches.js';
import { MP_TRAPPINGS } from '../../../src/shared/params/sites/machu-picchu/trappings.js';
import { loadApproaches } from '../approaches.mjs';
import { cord, fieldstone, log } from '../llaqta/fixtures.mjs';
import { cobble } from '../llaqta/kits.mjs';
import { along, faces, paved, stone } from '../llaqta/stonework.mjs';
import { rockMesh, smax, weathered } from '../rock.mjs';
import { mix3, noise, scale3, smooth } from '../terraces.mjs';
import { eaveHead, eaveSection, hipFrame, place, subdivide, wall } from '../town/shapes.mjs';
import { hipRoof } from '../town/thatch.mjs';
import { localFrame } from '../water/shapes.mjs';
import { collector } from './temple.mjs';
import { Collector, roofLook, SCENE_FRAME } from './town.mjs';

const A = values(MP_APPROACHES), WOOD = values(MP_TRAPPINGS).wood, TR = values(MP_TERRACES);
const GRANITE = TR.albedo.granite, LAWN = TR.albedo.lawn, SWARD = TR.albedo.sward, SOIL = values(LANDCOVER).albedo.bareSoil, ROCK = values(TERRAIN).cover.rockGranite;
const { thatch: [CORD, THATCH], timber: [TIMBER] } = values(TOWN).albedo;
const ARTICLE = 'inca-trail';
const lerp = (a, b, t) => a + (b - a) * t;
export const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const entry = (key, label, evidence, source, ref, extra = {}) => ({ key: `approach:${key}`, label, kind: 'part', evidence, source, ref, article: ARTICLE, ...extra });

const PHOTO = 'arrangement and heights from openly licensed photographs, on the outline OpenStreetMap traces';
const E = {
  room: entry('intipunku-room', 'Intipunku: room with niches', 'inferred', 'outworks2020', `Rectangular rooms in rustic masonry with trapezoidal openings and niches (Tomo II p. 238); ${PHOTO}`, { kind: 'building', pattern: 'house' }),
  pier: entry('intipunku-piers', 'Intipunku: piers of the front', 'inferred', 'outworks2020', `Three tall piers at the head of the stair, their openings without lintels today; ${PHOTO}. How much was rebuilt is not known`, { kind: 'building', pattern: 'house' }),
  terrace: entry('intipunku-terraces', 'Intipunku: terrace walls', 'inferred', 'outworks2020', `Two groups of terraces stand on both sides of the road here (Tomo II p. 238); ${PHOTO}`, { pattern: 'terrace' }),
  stair: entry('intipunku-stair', 'Intipunku: stair to the gate', 'inferred', 'outworks2020', 'About twelve steps of long slabs, narrowing into the opening, counted on photographs', { pattern: 'steps' }),
  floor: entry('intipunku-floor', 'Intipunku: trodden floor', 'inferred', 'outworks2020', 'Trodden earth with flat stones along the way through, as in the photographs'),
  grass: entry('intipunku-treads', 'Intipunku: terraces above the gate', 'inferred', 'outworks2020', PHOTO, { pattern: 'sward' }),
  flags: entry('intipunku-flags', 'Flagstones of the way through Intipunku', 'inferred', 'outworks2020', 'Photographs show flat stones laid along the way through; each one\'s place is a choice', { pattern: 'pecked' }),
  altar: entry('intipunku-outcrop', 'Carved outcrop on a low platform', 'inferred', 'outworks2020', 'A flat granite outcrop, cut level in steps, within a low wall beside the way (photograph by P. Špindler); what it was for is not known', { kind: 'rock', pattern: 'pecked' }),
  rock: entry('intipunku-rock', 'Standing rock at Intipunku', 'inferred', 'outworks2020', 'Bedrock left in the room\'s corner and a pointed rock behind its end wall, as in the photographs', { kind: 'rock', pattern: 'boulder' }),
  heap: entry('intipunku-heap', 'Stone heap at the pass', 'inferred', 'garcilaso1609', 'Travellers laid a stone, or straw, at the head of a climb (Garcilaso II, 4); none is recorded here'),
  roof: entry('intipunku-roof', 'Thatched roof of Intipunku\'s room', 'inferred', 'outworks2020', 'No roof is recorded: a niched room behind a front of piers is the form of a wayrana, a hall open on one side, and level wall heads suit a hipped roof', { kind: 'roof' }),
  frame: entry('intipunku-frame', 'Roof frame of Intipunku\'s room', 'inferred', 'outworks2020', 'As the llaqta\'s roofs; the post and beam on the open side are a choice'),
  facing: entry('bridge-facing', 'Facing of the Inca Bridge', 'sourced', 'wrightValencia2000', 'Tomo I pp. 335–337: a stone facing carries the road along the cliff. One wall of small stones, its height from photographs', { pattern: 'house' }),
  fill: entry('bridge-slot', 'Wall below the slot of the Inca Bridge', 'inferred', 'wrightValencia2000', 'In photographs the slot is cut into the top of the wall, which runs on below it in rougher stone', { pattern: 'terrace' }),
  coping: entry('bridge-coping', 'Coping of the Inca Bridge\'s facing', 'inferred', 'wrightValencia2000', 'Flat stones along the edge in photographs', { pattern: 'pecked' }),
  tenons: entry('bridge-tenons', 'Stones left standing out of the facing', 'inferred', 'wrightValencia2000', 'Slanting rows of projecting stones on both sides of the slot in photographs, taken as the masons\' footholds; their places a choice', { pattern: 'pecked' }),
  logs: entry('bridge-logs', 'Log crossing of the Inca Bridge', 'inferred', 'wrightValencia2000', 'Tomo I pp. 335–337: a movable crossing of logs that could be drawn back. The timbers there today are replacements; number and length after them'),
  parapet: entry('bridge-parapet', 'Parapet of the Inca Bridge road', 'sourced', 'outworks2020', 'Tomo II p. 238: a wall on the side of the precipice, in places with windows a few centimetres above the road; where it stands here is a choice', { pattern: 'house' }),
};
export const granite = (seed) => (x, y, z) => scale3(GRANITE, 0.86 + 0.26 * noise(x * 0.9 + y * 0.7, z * 0.9 - y * 0.5, seed));
const lichened = (x, y, z) => { const c = smooth((noise((x + z) * 1.3, y * 1.1, 64) * 0.6 + noise((x - z) * 4, y * 3, 65) * 0.4 - 0.38) / 0.4); return scale3(mix3(scale3(GRANITE, 0.85), scale3(ROCK, 0.9), c), 0.92 + 0.16 * noise(x * 3, z * 3 + y * 2, 66)); };
/** A geometry as the collector takes it: divided to `edge`, flat faces, indexed. (The normals before dividing: on the small triangles rounding turns some by a degree, and those fall out of their wall's shadow chart.) */
export const flat = (g, edge = 0.8) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return mergeVertices(subdivide(n, edge), 1e-4); };

/** Where the Inca Trail breaks off for the gate, for the roads (./inca-roads.mjs, v2.gates). */
export function gateOf(I) {
  const F = localFrame({ x: I.origin[0], z: I.origin[1] }, I.bearing), end = ([u, w], y) => ({ ...F.xz(u, w), y: I.floor + y });
  return { x: I.origin[0], z: I.origin[1], r: I.road.r, ends: [end(I.road.in, -I.road.drop), end(I.road.out, 0)] };
}

const span = ([a, b]) => Math.abs(b - a);
/** A wall of the plan: a box [u0, u1] × [w0, w1] of the frame between two levels, its long faces battered, niches in one, its head sloping where `head` gives its two ends' heights. */
function planWall(F, Y, q) {
  const alongU = span(q.u) >= span(q.w), t = alongU ? span(q.w) : span(q.u), N = A.intipunku.niche;
  const outer = q.niches ? { '-u': '+u', '+u': '-u', '-w': '+w', '+w': '-w' }[q.niches.face] : alongU ? (q.w[0] < 0 ? '-w' : '+w') : '+u';
  const k = outer[0] === '+' ? 1 : 0, P = alongU ? [[q.u[0], q.w[k]], [q.u[1], q.w[k]]] : [[q.u[k], q.w[0]], [q.u[k], q.w[1]]];
  const [a, b] = P.map(([u, w]) => F.xz(u, w)), sg = k ? -1 : 1, inward = alongU ? { x: F.f.x * sg, z: F.f.z * sg } : { x: F.a.x * sg, z: F.a.z * sg };
  const h = q.y[1] - q.y[0], lean = A.intipunku.batter, pier = q.of === 'pier';
  const niches = (q.niches?.at ?? []).map((at) => ({ at, width: N[0], topWidth: N[1], height: N[2], sill: N[3], depth: N[4] }));
  const parts = wall({ a, b, inward, thickness: t, floor: Y + q.y[0], height: h, foundation: q.foot, niches, batter: { outer: lean, inner: q.of === 'terrace' ? 0 : lean * 0.6 }, taper: pier ? [lean, lean] : [0, 0] });
  for (const g of parts) if (q.head) {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { const c = F.uv(p[i], p[i + 2]), s = alongU ? (c.u - q.u[0]) / span(q.u) : (c.v - q.w[0]) / span(q.w), y = p[i + 1] - Y - q.y[0]; if (y > 0) p[i + 1] = Y + q.y[0] + y * lerp(...q.head, Math.min(1, Math.max(0, s))) / h; }
  }
  return parts;
}

/** A flat stone of five to seven sides about (x, z), its top `up` over y. */
export function flag(x, y, z, r, up, rand) {
  const n = 5 + Math.floor(3 * rand()), t0 = 6.28 * rand(), sq = 0.65 + 0.35 * rand();
  const ring = Array.from({ length: n }, (_, i) => { const t = t0 + ((i + 0.5 * (rand() - 0.5)) / n) * 2 * Math.PI, q = r * (0.85 + 0.3 * rand()); return [x + q * Math.cos(t), z + q * sq * Math.sin(t)]; });
  return paved(ring, [], y - 0.08, y + up, 0.5);
}

function intipunku(I, { walls, ground, rocks }) {
  const Y = I.floor, F = localFrame({ x: I.origin[0], z: I.origin[1] }, I.bearing), rand = random(15201), P = A.intipunku;
  const box = ([u0, u1], [w0, w1]) => [[u0, w0], [u1, w0], [u1, w1], [u0, w1]].map(([u, w]) => { const q = F.xz(u, w); return [q.x, q.z]; });
  const EARTH = scale3(mix3(SOIL, GRANITE, 0.2), P.earth);
  const earth = (x, y, z) => scale3(EARTH, 0.86 + 0.2 * noise(x * 0.8, z * 0.8, 91) + 0.08 * noise(x * 3.1, z * 3.1, 92));
  const grass = (x, y, z) => scale3(mix3(SWARD, LAWN, 0.3 + 0.6 * noise(x * 0.5, z * 0.5, 93)), 0.88 + 0.24 * noise(x * 1.1, z * 1.1, 94));

  // --- The floors and the treads of the terraces ---
  for (const q of I.zones) if (q.pad) {
    const [u0, u1, w0, w1] = q.over ?? [...q.u, ...q.w], cut = (q.cut ?? []);
    // (A zone with a stair let into it is laid in strips about the stair.)
    const rects = cut.length ? [[u0, cut[0][0], w0, w1], [cut[0][1], u1, w0, w1], [cut[0][0], cut[0][1], w0, cut[0][2]]] : [[u0, u1, w0, w1]];
    for (const [a, b, c, d] of rects) if (b - a > 0.2 && d - c > 0.2) ground.add(flat(paved(box([a, b], [c, d]), [], Y + q.y - 0.5, Y + q.y, 0.6), 0.6), q.ground === 'grass' ? grass : earth, q.ground === 'grass' ? E.grass : E.floor);
  }

  // --- The walls ---
  for (const q of I.walls) for (const g of planWall(F, Y, q)) walls.add(flat(g), granite(95), E[q.of]);

  // --- The stairs ---
  {
    const S = I.stair, n = S.risers, R = (S.y[1] - S.y[0]) / n, T = (S.w[1] - S.w[0]) / n;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), y = Y + S.y[0] + (i + 1) * R, w = S.w[0] + i * T, u = [0, 1].map((k) => lerp(S.u[0][k], S.u[1][k], t));
      walls.add(stone(F, u, [y - R - 0.5, y - 0.01 * rand()], [w - 0.03 * rand(), w + T + 0.12], { j: 0.012, r: 0.02, rand }), granite(96), E.stair);
    }
  }
  {
    const S = I.steps, n = S.risers, R = (S.y[1] - S.y[0]) / n, T = (S.w[1] - S.w[0]) / n; // (climbing towards -w)
    for (let i = 0; i < n; i++) { const y = Y + S.y[0] + (i + 1) * R, w = S.w[0] + i * T; walls.add(stone(F, S.u, [y - R - 0.5, y], [w + T - 0.12, w + 0.02 * rand()], { j: 0.015, r: 0.02, rand }), granite(96), E.stair); }
  }

  // --- The way through, laid with flat stones ---
  {
    const L = along(I.way);
    for (let s = 0.3; s < L.L; s += 0.42) for (const o of [-0.62, 0.02, 0.66]) {
      if (rand() < (o ? 0.42 : 0.22)) continue;
      const q = L.at(s + 0.25 * (rand() - 0.5)), ux = q.dx, uz = q.dz, c = F.xz(q.x - uz * (o + 0.2 * (rand() - 0.5)), q.z + ux * (o + 0.2 * (rand() - 0.5)));
      rocks.add(flat(flag(c.x, Y, c.z, 0.2 + 0.16 * rand(), 0.025 + 0.02 * rand(), rand)), granite(97), E.flags);
    }
    // The landing before the stair, close laid.
    const Z = I.zones.find((z) => z.id === 'landing');
    for (let u = Z.u[0] + 0.4; u < Z.u[1] - 0.2; u += 0.62) for (let w = Z.w[0] + 0.4; w < S0(I) - 0.1; w += 0.6) {
      if (rand() < 0.12) continue;
      const c = F.xz(u + 0.2 * (rand() - 0.5), w + 0.2 * (rand() - 0.5));
      rocks.add(flat(flag(c.x, Y + Z.y, c.z, 0.3 + 0.08 * rand(), 0.025 + 0.02 * rand(), rand)), granite(97), E.flags);
    }
  }

  // --- The carved outcrop on its platform, the rock in the room and behind it ---
  {
    const B = I.altar, [u0, w0, a, b, up] = B.rock, top = Y + B.y;
    ground.add(flat(paved(box(B.u, B.w), [], top - 0.4, top, 0.6), 0.6), earth, E.floor);
    const c = F.xz(u0, w0), grain = weathered(0.05, 31), fine = weathered(0.015, 32);
    const field = (x, y, z) => {
      const { u, v } = F.uv(x, z), p = u - u0, q = v - w0, out = (Math.hypot(p / a, q / b) - 1) * Math.min(a, b) * 0.9;
      // Cut level in three shelves, the highest at the back, with a channel's width between.
      const h = p > 0.55 ? up : p > -0.75 ? up * 0.72 : up * 0.36;
      return smax(out + 0.35 * Math.max(0, y - top), (y - top - h), 0.08) + grain(x, y, z) + fine(3 * x, 3 * y, 3 * z);
    };
    rocks.add(rockMesh({ box: { x0: c.x - a - 0.6, x1: c.x + a + 0.6, z0: c.z - a - 0.6, z1: c.z + a + 0.6, y0: top - 0.3, y1: top + up + 0.4 }, cell: 0.11, field }), lichened, E.altar);
  }
  {
    const [u, w, a, b, up] = I.slab, c = F.xz(u, w), g = fieldstone([c.x, Y + up * 0.4, c.z], [a, up, b], 0.5, rand, 3, 3);
    rocks.add(g, lichened, E.rock);
  }
  {
    const [u, w, a, b, up] = I.stone, c = F.xz(u, w), grain = weathered(0.14, 41), deep = 3.5;
    const field = (x, y, z) => { const q = F.uv(x, z), t = Math.max(0, (y - Y + deep) / (up + deep)), r = 1.5 - 1.25 * t ** 1.3; return smax(smax(Math.abs(q.u - u) / a - r, Math.abs(q.v - w + 0.25 * t) / b - r, 0.3) * 0.75, (y - Y - up) * 0.8, 0.2) + grain(x, y, z); };
    const m = 2.6;
    rocks.add(rockMesh({ box: { x0: c.x - m, x1: c.x + m, z0: c.z - m, z1: c.z + m, y0: Y - deep, y1: Y + up + 0.3 }, cell: 0.2, field }), lichened, E.rock);
  }

  // --- The stone heap ---
  {
    const [u, w, r, h] = I.heap, [n, size] = P.heap;
    for (let i = 0; i < n; i++) {
      const q = Math.sqrt((i + 0.5) / n), t = i * 2.39996, d = r * q * (0.95 + 0.1 * rand()), c = F.xz(u + d * Math.cos(t), w + 0.8 * d * Math.sin(t));
      const k = size * (0.7 + 0.9 * rand()), g = cobble([k, k * 0.62, k * 0.8], [1, 1, 1], rand).rotateY(6 * rand()).translate(c.x, Y + h * (1 - q * q) * (0.9 + 0.1 * rand()) + 0.02, c.z);
      if (g.attributes.color) g.deleteAttribute('color');
      const tone = 0.75 + 0.4 * rand();
      rocks.add(g, scale3(GRANITE, tone), E.heap);
    }
    // Its core, so that no light comes through between the stones.
    const c = F.xz(u, w), N = 14, pos = [c.x, Y + h * 0.92, c.z], idx = [];
    for (let j = 1; j <= 4; j++) for (let i = 0; i < N; i++) { const q = j / 4, t = (i / N) * 2 * Math.PI, e = F.xz(u + r * 0.97 * q * Math.cos(t), w + 0.8 * r * 0.97 * q * Math.sin(t)); pos.push(e.x, Y + h * 0.92 * (1 - q * q) - 0.02, e.z); }
    const id = (j, i) => (j ? 1 + (j - 1) * N + (i % N) : 0);
    for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) { idx.push(id(j, i), id(j + 1, i + 1), id(j + 1, i)); if (j) idx.push(id(j, i), id(j, i + 1), id(j + 1, i + 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
    rocks.add(g, scale3(GRANITE, 0.7), E.heap);
  }
}
const S0 = (I) => I.stair.w[0];

/** Intipunku's roof, as the houses' (./llaqta-houses.mjs), in parts of its own: the gate stands too far from the llaqta for one shadow texture. */
function gateRoof(I) {
  const col = new Collector({ heightAt: () => I.floor }, () => false, () => Infinity);
  const q = I.roof, F = localFrame({ x: I.origin[0], z: I.origin[1] }, I.bearing);
  const R = { ...values(TOWN).roof, ...values(MP_BUILDINGS).roof }, pitch = (R.pitch * Math.PI) / 180, eave = I.floor + q.eave, r = A.intipunku.roof / 2;
  const lean = A.intipunku.batter * q.eave, length = span(q.w) - 2 * lean, width = span(q.u) - lean, seed = 7207, look = roofLook(seed, 0.45, THATCH);
  const S = eaveSection({ eave: 0, pitch, ledge: 0.04, plate: values(TOWN).roof.plate, rafter: values(TOWN).roof.rafterDiameter }), O = values(TOWN).roof;
  const h = hipRoof({ length, span: width, eave: S.raise, pitch, overhang: O.overhang, thickness: O.thatch, look, seed });
  const f = hipFrame({ length, span: width, eave: S.raise, pitch, overhang: O.overhang, spacing: R.rafterSpacing, rafter: O.rafterDiameter, ridgePole: O.ridgePole, lash: O.lashing, foot: h.soffit + 0.04, plates: { y: S.plate.y, r: S.plate.r, in: S.plate.in } });
  // x of the roof runs along +w from the north-east corner, z towards -u.
  const c = F.xz(q.u[1] - lean, q.w[0] + lean), pl = { theta: Math.atan2(-F.f.z, F.f.x), x: c.x, z: c.z }, put = (g) => place(g, pl);
  col.add('roofs', SCENE_FRAME, [...h.thatch, ...h.detail].map(put), THATCH, eave, E.roof);
  if (h.cords.length) col.add('timber', SCENE_FRAME, h.cords.map(put), CORD, eave, E.frame);
  // The open side's beam on its post, and the beam over the front's openings.
  const V = (u, y, w) => { const p = F.xz(u, w); return new THREE.Vector3(p.x, y, p.z); }, ub = q.u[0] + 0.22;
  const own = [[V(ub, -r, q.w[0] + 0.15), V(ub, -r, q.w[1] - 0.2)], [V(q.u[0] + 0.1, -r, q.w[0] + 0.4), V(q.u[1] - 0.4, -r, q.w[0] + 0.4)], [V(ub, -q.eave - 0.2, -0.3), V(ub, -2 * r, -0.3)]];
  const logs = own.flatMap(([a, b], i) => { const g = log(a, b, [r, r * 0.92], { sides: 9, seed: 30 + i }); return [g.bark, g.ends]; }).map((g) => (g.index ? g.toNonIndexed() : g));
  col.add('timber', SCENE_FRAME, [...f.timber, ...f.plates].map(put), TIMBER, eave, E.frame);
  col.add('timber', SCENE_FRAME, logs, TIMBER, eave, E.frame);
  col.add('timber', SCENE_FRAME, f.cords.map(put), CORD, eave, E.frame);
  col.add('walls', SCENE_FRAME, eaveHead({ eave: 0, section: S, x0: 0.3, x1: length - 0.3, zo: 0, dz: 1, width: 0.7 }).map(put), GRANITE, eave, E.room);
  const part = (name, label, list, extra) => { const b = col.build(list); return b && { name, label, article: ARTICLE, evidence: 'inferred', ...b, footprint: 0.05, bias: 0.01, ...extra }; };
  return [
    part('approach-roof', 'Thatched roof of Intipunku', 'roofs', { surface: 'thatch', collide: 'solid', footprint: 1.25, bias: 0.02, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.12 }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } }),
    part('approach-fringe', 'Thatched roof of Intipunku', 'fringe', { surface: 'thatch', collide: false, sky: 1 / 3 }),
    part('approach-timber', 'Roof frame of Intipunku', 'timber', { collide: false, sky: 1 / 3 }),
    part('approach-heads', 'Walls of Intipunku', 'walls', { surface: 'stone', collide: 'solid', sky: 0.5 }),
  ].filter(Boolean);
}

/** One side of a body swept along the road: points P(s, i) for the columns S and rows 0..n, turned to face away from `from(s)`. */
function strip(S, n, P, from) {
  const pos = [], idx = [], W = n + 1;
  for (const s of S) for (let i = 0; i <= n; i++) pos.push(...P(s, i / n));
  for (let k = 0; k + 1 < S.length; k++) for (let i = 0; i < n; i++) { const a = k * W + i; idx.push(a, a + W, a + W + 1, a, a + W + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = Math.floor(S.length / 2) * W + Math.floor(n / 2), p = g.attributes.position, q = g.attributes.normal, c = from(S[Math.floor(S.length / 2)]);
  if ((p.getX(m) - c[0]) * q.getX(m) + (p.getY(m) - c[1]) * q.getY(m) + (p.getZ(m) - c[2]) * q.getZ(m) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

function incaBridge(road, B, P, { walls, ground, rocks, logs }) {
  const { s0, s1, side, level, height, out } = B, g = road.gap, D = A.bridge, rand = random(4117), hw = road.hw;
  const at = (s, d, y) => { const q = road.xz(s, side * d); return [q.x, y, q.z]; };
  const cols = (a, b, step = 0.7) => { const n = Math.max(1, Math.ceil((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
  /** A body from a to b along the road, d0..d1 across, y0..y1 high: its long faces, ends and head. */
  const body = (a, b, d0, d1, y0, y1, into, colour, key, { inner = true, ends = true, head = true } = {}) => {
    const S = cols(a, b), mid = (s) => at(s, (d0 + (typeof d1 === 'function' ? d1(s, y1(s)) : d1)) / 2, (y0(s) + y1(s)) / 2), O = typeof d1 === 'function' ? d1 : () => d1, n = Math.max(1, Math.ceil(Math.max(...S.map((s) => y1(s) - y0(s))) / 0.7));
    into.add(strip(S, n, (s, t) => { const y = lerp(y0(s), y1(s), t); return at(s, O(s, y), y); }, mid), colour, key);
    if (inner) into.add(strip(S, n, (s, t) => at(s, d0, lerp(y0(s), y1(s), t)), mid), colour, key);
    if (head) into.add(strip(S, 1, (s, t) => at(s, lerp(d0, O(s, y1(s)), t), y1(s)), mid), colour, key);
    if (ends) for (const s of [a, b]) into.add(strip([0, 0.5, 1], n, (k, t) => { const y = lerp(y0(s), y1(s), t); return at(s, lerp(d0, O(s, y), k), y); }, () => mid((a + b) / 2)), colour, key);
  };
  const BACK = -1.7, foot = (s) => level(s) - height(s) - 1.2, top = (s) => level(s) - 0.27, floor = level((g.s0 + g.s1) / 2) - slotDepth(road);
  body(s0, g.s0, BACK, out, foot, top, walls, granite(98), E.facing, { inner: false });
  body(g.s1, s1, BACK, out, foot, top, walls, granite(98), E.facing, { inner: false });
  // Below the slot the wall runs on, a little back and rougher.
  body(g.s0 - 0.1, g.s1 + 0.1, BACK, (s, y) => out(s, y) - 0.16, foot, (s) => floor + 0.35 * (noise(s * 1.7, 3, 99) - 0.5), walls, granite(98), E.fill, { inner: false, ends: false });
  // The edge: flat stones, bedded on the head.
  for (const [a, b] of [[s0, g.s0], [g.s1, s1]]) for (let s = a; s < b - 0.15;) {
    const l = Math.min(b - s, 0.35 + 0.4 * rand()), y = level(s + l / 2), p = [at(s + 0.01, hw - 0.04, 0), at(s + l - 0.01, hw - 0.04, 0), at(s + l - 0.01, out(s, y) + 0.03 + 0.05 * rand(), 0), at(s + 0.01, out(s, y) + 0.03 + 0.05 * rand(), 0)].map((q) => [q[0], q[2]]);
    rocks.add(flat(paved(p, [], y - 0.34, y + 0.015 + 0.05 * rand(), 0.6)), granite(97), E.coping);
    s += l;
  }
  // Rows of stones left standing out of the face, falling away from the slot.
  const [far, every] = D.tenons;
  for (const [a, sg, y0, n] of [[g.s0, -1, 1.5, 9], [g.s1, 1, 1.1, 9], [g.s0, -1, 4.6, 6], [g.s1, 1, 4.2, 7]]) for (let i = 0; i < n; i++) {
    const s = a + sg * (0.9 + every * i + 0.2 * (rand() - 0.5)), y = level(s) - y0 - 0.52 * i + 0.1 * (rand() - 0.5);
    if (s < s0 + 0.4 || s > s1 - 0.4 || y < level(s) - height(s) + 0.3) continue;
    const e = out(s, y), h = 0.07 + 0.03 * rand(), w = 0.13 + 0.06 * rand(), o = far * (0.8 + 0.5 * rand()), Q = (d, k, v) => at(s + k * w, d, y + v * h);
    const lo = [Q(e - 0.15, -1, -1), Q(e - 0.15, 1, -1), Q(e + o, 0.85, -0.8), Q(e + o, -0.85, -0.8)], hi = [Q(e - 0.15, -1, 1), Q(e - 0.15, 1, 1), Q(e + o, 0.85, 0.8), Q(e + o, -0.85, 0.8)];
    rocks.add(faces([lo, hi, ...[1, 2, 3].map((k) => [lo[k], lo[(k + 1) % 4], hi[(k + 1) % 4], hi[k]])], at(s, e, y)), granite(97), E.tenons);
  }
  // The logs, side by side, a little askew, tied near both ends.
  {
    const [n, L, d] = D.logs, m = (g.s0 + g.s1) / 2, y = level(m) + d / 2 - 0.02;
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * (d + 0.02), sk = 0.1 * (rand() - 0.5), e = [m - L / 2 + 0.5 * (rand() - 0.5), m + L / 2 + 0.5 * (rand() - 0.5)], flip = i % 2;
      const r = [d * 0.54, d * 0.44], q = log(at(e[0], o - sk, y), at(e[1], o + sk, y), flip ? r.reverse() : r, { bend: 0.03, sides: 9, seed: 60 + i });
      const tone = 0.8 + 0.3 * rand(), grey = mix3(WOOD, [0.13, 0.125, 0.115], 0.6); // weathered to grey
      logs.add(q.bark, (x, yy, z) => scale3(grey, tone * (0.8 + 0.4 * noise(x * 2 + z * 2, yy * 30, 88))), E.logs); logs.add(q.ends, scale3(grey, 1.15), E.logs);
    }
    const w = (n * (d + 0.02)) / 2 + 0.02;
    for (const s of [g.s0 - 0.55, g.s1 + 0.55]) for (const k of [0, 0.05]) {
      const loop = [[-w, -d / 2], [-w, 0.02], [-w * 0.9, d / 2 + 0.025], [0, d / 2 + 0.02], [w * 0.9, d / 2 + 0.025], [w, 0.02], [w, -d / 2]].map(([o, v]) => at(s + k, o, y + v));
      logs.add(cord(loop, 0.018), CORD, E.logs);
    }
  }
  // The parapet on the approach, with its windows.
  {
    const [h, t, w] = D.parapet, a = g.s0 - P.parapet[0], b = g.s0 - P.parapet[1], d0 = hw + 0.06, sill = 0.1;
    const holes = P.windows.map((q) => g.s0 - q).sort((p, q) => p - q), key = E.parapet, c = granite(98), ragged = (s) => level(s) + h * (0.86 + 0.24 * noise(s * 0.5, 5, 87)), low = (s) => level(s) - 0.7;
    let s = a;
    for (const o of holes) {
      body(s, o - w / 2, d0, d0 + t, low, ragged, walls, c, key);
      body(o - w / 2, o + w / 2, d0, d0 + t, low, (q) => level(q) + sill, walls, c, key, { ends: false });
      body(o - w / 2 - 0.02, o + w / 2 + 0.02, d0, d0 + t, (q) => level(q) + sill + w, ragged, walls, c, key);
      s = o + w / 2;
    }
    body(s, b, d0, d0 + t, low, ragged, walls, c, key);
  }
}
/** The slot's depth, as the road has it. */
const slotDepth = (road) => road.profile.level((road.gap.s0 + road.gap.s1) / 2) - road.slot.floor;

/**
 * @param o.works the ground under the outworks (../approaches.mjs, outworks())
 * @param o.roads the roads (./inca-roads.mjs, v2)
 */
export function approachParts({ works, roads }) {
  const D = loadApproaches(), walls = collector(), ground = collector(), rocks = collector(), logs = collector();
  const road = roads.plan.roads.find((r) => r.gap);
  intipunku(D.intipunku, { walls, ground, rocks });
  incaBridge(road, works.facing, D.bridge.facing, { walls, ground, rocks, logs });
  const common = { article: ARTICLE, evidence: 'inferred' };
  const parts = [
    { name: 'approach-ground', label: 'Floors of Intipunku', ...common, ...ground.build(), surface: 'earth', collide: 'ground', footprint: 0.12, bias: 0.03, sky: 0.5, smooth: { radius: 1.2, cos: 0.97, offset: 0.12 }, sunTexture: { texel: 0.25, k: 2, up: 0.75 } },
    { name: 'approach-walls', label: 'Walls of Intipunku and the Inca Bridge', ...common, ...walls.build(), surface: 'stone', collide: 'solid', footprint: 0.2, bias: 0.02, sky: 0.4, atlas: { texel: 0.15, k: 2 }, smooth: { radius: 3, vertical: 0.4 } },
    { name: 'approach-stones', label: 'Stones of Intipunku and the Inca Bridge', ...common, ...rocks.build(), surface: 'stone', collide: 'solid', footprint: 0.05, bias: 0.012, sky: 1 },
    { name: 'approach-logs', label: 'Log crossing of the Inca Bridge', ...common, ...logs.build(), collide: 'ground', footprint: 0.05, bias: 0.01, sky: 1, step: [0.004, 0.004, 0.004] },
    ...gateRoof(D.intipunku),
  ];
  console.log(`Approaches: Intipunku and the Inca Bridge (slot ${(road.gap.s1 - road.gap.s0).toFixed(1)} m wide, ${slotDepth(road).toFixed(1)} m deep), ${parts.map((p) => `${p.name.slice(9)} ${(p.geometry.index ?? p.geometry.attributes.position).count / 3}`).join(', ')} triangles`);
  return parts;
}
