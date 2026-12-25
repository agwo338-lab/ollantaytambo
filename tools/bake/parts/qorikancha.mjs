// Qorikancha, the temple of the Sun: its enclosure with the curved wall, nine
// rooms round a court, the terraces down to the Saphi and the river's walled
// channel (data/sites/cusco/plan/qorikancha.json; parameters and evidence
// params/sites/cusco/qorikancha.js). The dressed walls are laid stone by stone
// (../llaqta/ashlar.mjs), the terraces' by ../dry-stone.mjs.

import { EAVE_LIGHT } from '../town/thatch.mjs';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { lonLatToScene, SITE_DATA } from '../../../src/shared/config.js';
import { LANDCOVER, TOWN, values } from '../../../src/shared/params/index.js';
import { CU_QORIKANCHA } from '../../../src/shared/params/sites/cusco/qorikancha.js';
import { CU_SAQSAYWAMAN } from '../../../src/shared/params/sites/cusco/saqsaywaman.js';
import { block, mason, placed } from '../dry-stone.mjs';
import { camelid } from '../life/figures.mjs';
import { inRing, ringDistance } from '../features.mjs';
import { rnd, stonesOf } from '../llaqta/ashlar.mjs';
import { strands } from '../llaqta/strands.mjs';
import { groundPatch } from '../patch.mjs';
import { addBuilding, Collector, SCENE_FRAME } from './town.mjs';
import { collector } from './temple.mjs';
import { stooks } from './qolqampata.mjs';
import { loadTerrain } from './terrain.mjs';

export const QORIKANCHA = JSON.parse(readFileSync(`${SITE_DATA}/plan/qorikancha.json`, 'utf8'));
const N = QORIKANCHA, P = values(CU_QORIKANCHA), W = P.wall, H = P.court, SOIL = values(LANDCOVER).albedo.bareSoil, STRAW = values(TOWN).albedo.thatch[1], PLASTER = values(CU_SAQSAYWAMAN).hilltop.plaster;
const TOP = H + W.height, EAVE = TOP + P.adobe, GOLD = P.gold.f0, SILVER = P.gold.silver;
const lerp = (a, b, t) => a + (b - a) * t, scale3 = (a, k) => a.map((v) => v * k), mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
function noise(a, b, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(a), j = Math.floor(b), u = smooth(a - i), v = smooth(b - j);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}

// The plan's frame: u metres west along the north wall from the north-east corner, v metres south.
const C0 = lonLatToScene(...N.corner), AZ = (N.azimuth * Math.PI) / 180, U = [Math.sin(AZ), -Math.cos(AZ)], V = [Math.sin(AZ - Math.PI / 2), -Math.cos(AZ - Math.PI / 2)];
const at = (u, v) => [C0.x + U[0] * u + V[0] * v, C0.z + U[1] * u + V[1] * v];
const local = (x, z) => { const a = x - C0.x, b = z - C0.z; return [a * U[0] + b * U[1], a * V[0] + b * V[1]]; };
const ringOf = (r) => r.map(([x, z]) => ({ x, z }));

const E = (key, label, evidence, source, ref, extra = {}) => ({ key: `qorikancha:${key}`, label, kind: 'building', evidence, source, ref, ...extra });
const K = {
  enclosure: E('enclosure', 'Enclosure wall of Qorikancha', 'measured', 'ziolkowski2018', 'Line and side lengths from the laser scan of 2011–2014; height, courses and joints inferred', { pattern: 'dressed' }),
  curve: E('curve', 'Curved wall of Qorikancha', 'measured', 'ziolkowski2018', 'Its line from the laser scan; about 6 m high; courses and joints inferred', { pattern: 'dressed' }),
  band: E('band', 'Band of gold', 'inferred', 'garcilaso1609', 'A band of gold plates ran round the head of the walls (Garcilaso III, 8–9; Cobo XIII, 12); Cieza has it half-way up. Stripped in 1533', { pattern: 'metal' }),
  front: E('gold-front', 'Gold plates on the house of the Sun', 'inferred', 'pizarro1571', 'Plates "fitted into the stones of the wall on the whole front of the house" of the Sun (Pizarro); seven hundred were taken down in 1533 (Xerez). That this room was the Sun\'s is a choice: its front has the two tall niches with fittings for plates', { pattern: 'metal' }),
  silver: E('silver', 'Silver on the walls of the Moon\'s room', 'inferred', 'garcilaso1609', 'The room of the Moon was lined with silver (Garcilaso III, 9); which room it was is a choice', { pattern: 'metal' }),
  adobe: E('adobe', 'Adobe over the dressed stone', 'inferred', 'gasparini1980', 'Stone to about the height that stands, adobe above it (p. 231)', {}),
  gate: E('gate', 'Doorway of Qorikancha', 'inferred', 'garcilaso1609', 'The main door looked north, its jambs plated with gold (Cieza); its place between the northern halls is a choice', { kind: 'gate', pattern: 'metal' }),
  basin: E('basin', 'Octagonal basin', 'sourced', 'squier1877', 'A long octagon of one stone, 2.13 by 1.22 m; whether it stands in its Inca place is not known', { kind: 'water', pattern: 'pecked' }),
  water: E('water', 'Water in the basin', 'choice', null, 'A hole in its bottom took a feed pipe (Squier 1877)', { kind: 'water', pattern: 'river' }),
  kerb: E('garden', 'Garden of the Sun', 'inferred', 'pizarro1571', 'A small garden before the room where the Sun slept, the size of a threshing floor, sown with maize; its place follows the choice of the room', { kind: 'field', pattern: 'pecked' }),
  maize: E('gold-maize', 'Maize of gold', 'inferred', 'pizarro1571', 'At three feasts, one of them the harvest\'s, the garden was filled with maize of gold, with its leaves and ears (Pizarro, an eyewitness; Cobo)', { kind: 'object', pattern: 'metal' }),
  llama: E('gold-llamas', 'Llamas of gold', 'inferred', 'cieza1553', 'More than twenty golden llamas with their lambs stood in the garden (Cieza XXVII); five are drawn, their places a choice', { kind: 'object', pattern: 'metal' }),
  terrace: E('terrace', 'Terraces of the Sun\'s gardens', 'inferred', 'mar2021', 'Five stepped walls curved round the foot of the temple (pp. 81–83); their lines and heights are inferred from the slope and the walls in OpenStreetMap', { kind: 'wall', pattern: 'carved' }),
  steps: E('steps', 'Steps between the terraces', 'choice', null, 'A ramp that joined temple and terraces was excavated in 1997 (Mar et al. 2021), without a published place', { kind: 'stairs', pattern: 'carved' }),
  saphi: E('saphi', 'Walled channel of the Saphi', 'inferred', 'mar2021', '4 to 5 m wide between walls of stone; its line follows Avenida El Sol, its level is inferred', { kind: 'wall', pattern: 'carved' }),
  river: E('saphi-water', 'Río Saphi', 'inferred', 'mar2021', 'The river ran walled and paved through the city', { kind: 'water', pattern: 'river' }),
  slab: E('bridge', 'Bridge of slabs over the Saphi', 'inferred', 'cieza1553', 'Stone bridges crossed it at intervals (Cieza XXXV); the place is a choice', { kind: 'bridge', pattern: 'pecked' }),
  court: E('court', 'Court of Qorikancha', 'choice', null, 'Its paving is not reported; the city\'s was of small stones (Sancho 1534)', { kind: 'ground', pattern: 'paving' }),
  yard: E('yard', 'Yard behind the rooms', 'choice', null, 'Packed earth', { kind: 'ground', pattern: 'trodden' }),
  pampa: E('intipampa', 'Intipampa', 'inferred', 'garcilaso1609', '"A great square before the temple", where those who might not enter stopped', { kind: 'ground', pattern: 'trodden' }),
  field: E('fields', 'Fields of the Sun after the harvest', 'inferred', 'mar2021', 'The terraces towards the Saphi are taken for the gardens of the Sun, under maize (Béjar 1990, in Mar et al. 2021)', { kind: 'field', pattern: 'stubble' }),
  bed: E('garden-earth', 'Garden of the Sun', 'inferred', 'pizarro1571', 'Real maize was sown here in season and watered by hand', { kind: 'field', pattern: 'trodden' }),
  grass: E('ground', 'Ground round Qorikancha', 'inferred', 'copernicusDem', 'The hillside of the 30 m elevation model', { kind: 'ground', pattern: 'sward' }),
};

/** A curve through the points, a corner about every `step` metres; every number of a point is interpolated. */
function curve(pts, step) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n; out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); }
  }
  return [...out, pts.at(-1)];
}
const WEST = [N.west[0], ...curve(N.west.slice(1, -1), 1.9), N.west.at(-1)];
const OUTLINE = [[0, 0], ...WEST, [0, N.east]];
const MARGIN = 5; // m of ground round the plan's ring
const LAND = 0.7; // m behind a wall's face where the ground steps down to its foot, hidden in the wall (two steps of the ground's grid thick)
const RING = ringOf(OUTLINE), inOutline = (u, v) => inRing(RING, u, v) && ringDistance(RING, u, v) > LAND;

// --- The terraces ------------------------------------------------------------------------------------------------------
const LINES = [0, 1, 2, 3, 4].map((k) => curve(N.terraces.stations.map(([[a, b], [c, d], top, fall]) => [lerp(a, c, k / 4), lerp(b, d, k / 4), top, fall]), 5)); // [u, v, level under the curved wall, fall a terrace]
/** How far p lies beyond a line (positive: downhill), and what the line holds there. */
function beyond(line, u, v) {
  let best = null;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], t = Math.min(l, Math.max(0, (u - a[0]) * e[0] + (v - a[1]) * e[1]));
    const d = Math.hypot(u - a[0] - e[0] * t, v - a[1] - e[1] * t);
    if (!best || d < best.d) best = { d, side: (u - a[0]) * e[1] - (v - a[1]) * e[0], top: lerp(a[2], b[2], t / l), fall: lerp(a[3], b[3], t / l) };
  }
  return { ...best, out: (best.side > 0 ? best.d : -best.d) + LAND };
}
const SAPHI = curve(N.saphi, 5), HALF = P.saphi.width / 2;
/** Where p lies along the Saphi: metres off its middle, metres along, the water's level. */
function river(u, v) {
  let best = null, from = 0;
  for (let i = 0; i + 1 < SAPHI.length; i++) {
    const [a, b] = [SAPHI[i], SAPHI[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (u - a[0]) * (b[0] - a[0]) / l + (v - a[1]) * (b[1] - a[1]) / l, c = Math.min(l, Math.max(0, t));
    const d = Math.hypot(u - a[0] - ((b[0] - a[0]) / l) * c, v - a[1] - ((b[1] - a[1]) / l) * c);
    if (!best || d < best.d) best = { d, s: from + c, y: lerp(a[2], b[2], c / l), end: (i === 0 && t < 0) || (i === SAPHI.length - 2 && t > l) };
    from += l;
  }
  return best;
}

/** The designed ground at (u, v): { y, use } or null for the hillside. `natural(u, v)` is evened over some metres. */
function design(natural) {
  const [g0, g1, g2, g3] = N.garden;
  return (u, v) => {
    if (inOutline(u, v)) {
      if (u > g0 && u < g2 && v > g1 && v < g3) return { y: H + 0.1, use: 'bed' };
      const [a, b, c, d] = N.court;
      return { y: H, use: (u > a - 0.5 && u < c + 0.5 && v > b - 0.5 && v < d + 0.5) || (Math.abs(u - N.gate) < 1.2 && v < b) ? 'court' : 'yard' };
    }
    const far = river(u, v);
    if (far.d < HALF + 0.85 && !far.end) return { y: far.y - P.saphi.depth, use: 'river' };
    if (v < 1 && v > -42 && u > -6 && u < 84) return { y: H - 0.04, use: 'pampa' };
    const first = beyond(LINES[0], u, v);
    if (first.out < 0) {
      if (v < 1 && u >= 84) return { y: lerp(H - 0.04, first.top, smooth((u - 84) / Math.max(1, u - 84 - first.out - 0.6))), use: v > -42 ? 'pampa' : null };
      if (u > 41 && v > 0 && v < N.east) return { y: first.top, use: 'yard' };
      return v >= N.east && first.out > -4 ? { y: first.top, use: 'field' } : null;
    }
    let n = 1, last = first;
    for (let k = 1; k < 5; k++) { const q = beyond(LINES[k], u, v); if (q.out < 0) break; last = q; n++; }
    if (n === 5) return far.d < 9 || last.out < 26 ? { y: natural(u, v), use: far.d > HALF + 2.2 && v > 8 ? 'field' : null } : null;
    const y = last.top - n * last.fall, y0 = natural(u, v);
    return { y: n > 1 ? Math.max(y, y0) : y, use: y0 > y + 0.4 && n > 1 ? null : 'field' };
  };
}

// --- The rooms ---------------------------------------------------------------------------------------------------------
/** A room as a chain of ./ashlar.mjs, begun in the middle of its back wall; run 2 is the front. */
function room(r) {
  const [u0, v0, u1, v1] = r.box;
  const side = { w: [[u1, v0], [u1, v1]], e: [[u0, v0], [u0, v1]], n: [[u0, v0], [u1, v0]], s: [[u0, v1], [u1, v1]] }[r.front];
  const back = { w: [[u0, v0], [u0, v1]], e: [[u1, v0], [u1, v1]], n: [[u0, v1], [u1, v1]], s: [[u0, v0], [u1, v0]] }[r.front];
  let ring = [back[1], side[1], side[0], back[0]]; // from the back's one end over the front to its other
  const S = ring.map(([a, b]) => at(a, b)), area = S.reduce((s, p, i) => { const q = S[(i + 1) % 4]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  if (area > 0) ring = ring.reverse(); // the outside to the right
  const mid = [(back[0][0] + back[1][0]) / 2, (back[0][1] + back[1][1]) / 2], points = [mid, ...ring, mid].map(([a, b]) => at(a, b));
  const len = (i) => Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]), heads = W.courses.map((h) => H + h);
  const along = (c) => { const q = r.front === 'e' || r.front === 'w' ? at(side[0][0], c) : at(c, side[0][1]), [a, b] = [points[2], points[3]]; return ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / len(2); };
  const D = P.door, T = P.tall, doors = r.doors.map((c) => { const s = along(c); return { foot: [s - D[0] / 2, s + D[0] / 2], top: [s - D[1] / 2, s + D[1] / 2], sill: H + 0.02, head: H + D[2] }; });
  const tall = (r.tall ?? []).map((c) => { const s = along(c); return { foot: [s - T[0] / 2, s + T[0] / 2], top: [s - T[1] / 2, s + T[1] / 2], sill: H + T[3], head: H + T[3] + T[2], depth: T[4] }; });
  const M = P.niche, row = (L) => { const n = Math.max(1, Math.round((L - 0.5) / P.nicheApart)); return Array.from({ length: n }, (_, i) => { const s = (L * (i + 0.5)) / n; return { foot: [s - M[0] / 2, s + M[0] / 2], top: [s - M[1] / 2, s + M[1] / 2], sill: H + M[2], head: H + M[3], depth: M[4] }; }); };
  const inner = (i) => len(i) - W.room * (i === 1 || i === 3 ? 2 : 1), faces = {};
  for (const i of [0, 1, 3, 4]) faces[`in${i}`] = { openings: row(inner(i)) };
  faces.out2 = { openings: [...doors, ...tall] };
  return { id: `qorikancha-${r.id}`, joint: W.joint[0], cut: W.joint[1],
    chains: [{ points, thickness: W.room, y0: H, lean: [W.lean, 0.01], foot: H - 0.25, heads, len: W.stones, ends: { start: null, end: null }, corners: [1, 2, 3, 4], faces }] };
}

/** The enclosure, begun on the east side behind the northern room. */
function enclosure() {
  const s0 = 15, line = [[0, s0], [0, 0], ...WEST, [0, N.east], [0, s0]], points = line.map(([a, b]) => at(a, b)), sw = 1 + WEST.length;
  const low = W.below.map((h) => H + h), heads = [...low, ...W.courses.map((h) => H + h)], outer = { foot: H - W.foot, heads };
  const [w0, w1, h] = P.gate, c = N.gate, M = P.niche, bay = [24.75, 25.65, 26.55, 27.45, 28.35].map((v) => v - s0);
  return { id: 'qorikancha-enclosure', joint: W.joint[0], cut: W.joint[1], levels: heads.length,
    chains: [{ points, thickness: W.enclosure, y0: H, lean: [W.leanOut, 0.02], foot: H - 0.25, heads: W.courses.map((q) => H + q), len: W.stones, ends: { start: null, end: null }, corners: [1, 2, sw, sw + 1],
      faces: { out0: outer, out1: { ...outer, foot: H - 0.6, heads: heads.slice(5), openings: [{ foot: [c - w0 / 2, c + w0 / 2], top: [c - w1 / 2, c + w1 / 2], sill: H + 0.02, head: H + h }] }, out2: { ...outer, len: [0.6, 1.15] }, out3: outer, out4: outer,
        in4: { openings: bay.map((s) => ({ foot: [s - M[0] / 2, s + M[0] / 2], top: [s - M[1] / 2, s + M[1] / 2], sill: H + M[2], head: H + M[3], depth: M[4] })) } } }] };
}

/** A dark sheet inside a chain's walls, so that no light shows through the joints. `gaps(i)`: [from, to, head] of the openings along run i. */
function core({ points, lean, y0, thickness }, foot, top, gaps) {
  const n = points.length - 1, dir = (i) => { const [a, b] = [points[i], points[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
  const at3 = (i, s, y, d) => { // s metres along run i, inwards of its leaning outer face, mitred at the run's ends
    const e = dir(i), q = [dir((i + n - 1) % n), dir((i + 1) % n)], inset = d + lean[0] * (y - y0), turn = (o) => (e[0] * o[1] - e[1] * o[0]) / (1 + e[0] * o[0] + e[1] * o[1]);
    const t = s <= 0 ? -inset * turn(q[0]) * -1 : s >= e[2] ? e[2] + inset * turn(q[1]) : s;
    return [points[i][0] + e[0] * t + e[1] * inset, y, points[i][1] + e[1] * t - e[0] * inset];
  };
  const list = [], sheet = (i, a, b, y, z) => { const e = dir(i); for (const [d, o] of [[0.1, 1], [0.13, -1]]) list.push(facing([at3(i, a, y, d), at3(i, b, y, d), at3(i, b, z, d), at3(i, a, z, d)], [-e[1] * o, 0, e[0] * o])); };
  for (let i = 0; i < n; i++) { let s = 0; for (const [a, b, h] of gaps(i).sort((p, q) => p[0] - q[0])) { sheet(i, s, a - 0.06, foot, top); sheet(i, a - 0.06, b + 0.06, h + 0.06, top); s = b + 0.06; } sheet(i, s, dir(i)[2], foot, top); }
  // Where the chain begins and ends, in the middle of a wall, its stones only abut: a strip behind the joint on either side.
  const seam = [], end = dir(n - 1)[2], sides = [[1, foot, () => 0.012], [-1, y0 - 0.2, (y) => thickness - 0.02 - (lean[0] + lean[1]) * (y - y0)]];
  for (const [i, a, b] of [[0, 0, 0.07], [n - 1, end - 0.07, end]]) { const e = dir(i); for (const [o, y, d] of sides) seam.push(facing([at3(i, a, y, d(y)), at3(i, b, y, d(y)), at3(i, b, top, d(top)), at3(i, a, top, d(top))], [-e[1] * o, 0, e[0] * o])); }
  return [faces(list), faces([seam[0], seam[2]]), faces([seam[1], seam[3]])];
}
const gapsOf = (m, run) => (i) => (i === run ? m.chains[0].faces[`out${run}`].openings.map((o) => [...o.foot, o.head]) : []);

/** Flat faces, each a list of corners seen from outside. */
function faces(list) {
  const pos = [], nor = [], idx = [];
  for (const q of list) {
    const [a, b, c] = q.map((p) => new THREE.Vector3(...p)), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), o = pos.length / 3;
    for (const p of q) { pos.push(...p); nor.push(n.x, n.y, n.z); }
    for (let i = 1; i + 1 < q.length; i++) idx.push(o, o + i, o + i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
/** Turns every face whose corners run the wrong way for the outward direction `out(p)`. */
const facing = (q, out) => { const [a, b, c] = q.map((p) => new THREE.Vector3(...p)), n = b.clone().sub(a).cross(c.clone().sub(a)); return n.dot(new THREE.Vector3(...out)) < 0 ? [...q].reverse() : q; };

/** `rim(x, z)`: what its ground meets at its border where another patch begins (./cusco-streets.mjs, seam). */
export function qorikanchaParts({ rim = null } = {}) {
  const terrain = loadTerrain(), g = terrain.ground, memo = new Map();
  const natural = (u, v) => { // the hillside over some 16 m
    const a = Math.round(u / 2), b = Math.round(v / 2), k = `${a},${b}`;
    if (!memo.has(k)) { let s = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) s += g.heightAt(...at(a * 2 + i * 4, b * 2 + j * 4)); memo.set(k, s / 25); }
    return memo.get(k);
  };
  const plan = design(natural), groundAt = (x, z) => plan(...local(x, z))?.y ?? g.heightAt(x, z);
  const stones = collector(), shine = collector(), adobe = collector(), rough = collector(), water = { pos: [], alb: [], fac: [], ids: [], idx: [] };

  // --- Dressed walls ---
  let laid = 0;
  const lay = (m, keyOf) => { for (const s of stonesOf(m)) {
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3)); q.setIndex(s.idx);
    const [, name, course] = s.key.split('.'), k = keyOf(name, course), warm = rnd(`${m.id}|${s.key}|w`) - 0.5;
    if (k.metal) stones.add(q, scale3(k.metal, 0.94 + 0.06 * s.tone), k.entry); else stones.add(q, W.albedo.map((v, i) => v * lerp(0.86, 1.12, rnd(`${m.id}|${s.key}|t`)) * (1 + [0.05, 0, -0.06][i] * warm)), k.entry);
    laid++;
  } };
  const DARK = scale3(W.albedo, 0.3), wall = enclosure();
  core(wall.chains[0], H - W.foot + 0.1, TOP - 0.02, gapsOf(wall, 1)).forEach((q, i) => stones.add(q, i ? W.albedo : DARK, K.enclosure));
  lay(wall, (name, course) => {
    if (name.startsWith('out1#')) return { metal: GOLD, entry: K.gate };
    const last = name === 'out1' ? wall.levels - 6 : wall.levels - 1;
    if (/^out\d$/.test(name) && +course === last) return { metal: GOLD, entry: K.band };
    return { entry: name === 'out2' ? K.curve : K.enclosure };
  });
  const roofs = new Collector({ heightAt: () => H }, () => false, () => Infinity), RAD = Math.PI / 180;
  for (const r of N.rooms) {
    const kept = r.state !== 'reconstructed', what = { sun: 'House of the Sun', moon: 'House of the Moon' }[r.use] ?? (kept ? 'Room of Qorikancha' : 'Hall of Qorikancha');
    const own = E(r.id, what, kept ? 'measured' : 'inferred', 'ziolkowski2018', kept ? `Footprint of room ${r.id} from the laser scan (±0.5 m); doors and niches as in the plan, their sizes inferred; roof inferred` : `Room ${r.id} of the reconstructed plan; nothing of it stands`, { pattern: 'dressed' });
    const m = room(r);
    core(m.chains[0], H - 0.2, TOP - 0.02, gapsOf(m, 2)).forEach((q, i) => stones.add(q, i === 2 && r.use ? (r.use === 'sun' ? GOLD : SILVER) : i ? W.albedo : DARK, i === 2 && r.use ? (r.use === 'sun' ? K.front : K.silver) : own));
    lay(m, (name, course) => {
      if (name === 'out2' && r.use === 'sun') return { metal: GOLD, entry: K.front };
      if (name.startsWith('out2#')) return { metal: GOLD, entry: r.use === 'sun' ? K.front : K.gate };
      if (/^out\d$/.test(name) && +course === W.courses.length - 1) return { metal: GOLD, entry: K.band };
      if (/^in\d/.test(name) && r.use) return r.use === 'sun' ? { metal: GOLD, entry: K.front } : { metal: SILVER, entry: K.silver };
      return { entry: own };
    });
    // The adobe over the stone, set back a little from its faces.
    const [u0, v0, u1, v1] = r.box, o = W.lean * W.height + 0.05, t = W.room - 0.16, [a0, b0, a1, b1] = [u0 + o, v0 + o, u1 - o, v1 - o];
    for (const [i, [c, d, w, l]] of [[(a0 + a1) / 2, b0 + t / 2, a1 - a0, t], [(a0 + a1) / 2, b1 - t / 2, a1 - a0, t], [a0 + t / 2, (b0 + b1) / 2, t, b1 - b0 - 2 * t], [a1 - t / 2, (b0 + b1) / 2, t, b1 - b0 - 2 * t]].entries()) {
      const box = new THREE.BoxGeometry(w, P.adobe + 0.12, l, Math.max(1, Math.round(w / 0.8)), 2, Math.max(1, Math.round(l / 0.8)));
      box.deleteAttribute('uv'); adobe.add(placed(box, at(c, d), U, V, TOP + (P.adobe + 0.12) / 2 - 0.02), scale3(PLASTER, 0.96 + 0.03 * i), K.adobe);
    }
    // The roof: the town's kit builds the whole house; its walls are left out (they are laid above).
    const long = r.front === 'e' || r.front === 'w', S = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map((p) => at(...p));
    const [o0, q0] = { s: [S[1], S[0]], n: [S[3], S[2]], e: [S[2], S[1]], w: [S[0], S[3]] }[r.front];
    const l = Math.hypot(q0[0] - o0[0], q0[1] - o0[1]), e = [(q0[0] - o0[0]) / l, (q0[1] - o0[1]) / l], depth = long ? u1 - u0 : v1 - v0;
    addBuilding(roofs, SCENE_FRAME, { theta: Math.atan2(-e[1], e[0]), x: o0[0], z: o0[1] }, { L: l, depth, thickness: W.room, eave: EAVE - H, roof: 'hip', pitch: P.pitch * RAD, front: [], back: { doors: [] },
      fit: { backNiches: 0, endNiches: [0, 0], windows: { front: [], back: [], ends: [[], []] }, legs: false }, use: 'hall' }, W.albedo, own, H);
  }

  // --- The doorway's inner jambs (a double jamb), the basin, the garden ---
  {
    const [w0, w1, h] = P.gate, c = N.gate, d0 = 0.42, d1 = 0.95, in0 = 0.15, X = (u, v, y) => { const p = at(u, v); return [p[0], y, p[1]]; };
    for (const s of [-1, 1]) {
      const a = [c + s * (w0 / 2 + 0.02), c + s * (w1 / 2 + 0.02)], b = [c + s * (w0 / 2 - in0), c + s * (w1 / 2 - in0)], y = [H, H + h - 0.16], n = [-s * U[0], 0, -s * U[1]];
      stones.add(faces([facing([X(b[0], d0, y[0]), X(b[0], d1, y[0]), X(b[1], d1, y[1]), X(b[1], d0, y[1])], n), facing([X(a[0], d0, y[0]), X(b[0], d0, y[0]), X(b[1], d0, y[1]), X(a[1], d0, y[1])], [-V[0], 0, -V[1]]), facing([X(a[0], d1, y[0]), X(b[0], d1, y[0]), X(b[1], d1, y[1]), X(a[1], d1, y[1])], [V[0], 0, V[1]])]), GOLD, K.gate);
    }
    const y = [H + h - 0.16, H + h + 0.01], e = [c - w1 / 2 - 0.05, c + w1 / 2 + 0.05];
    stones.add(faces([facing([X(e[0], d0, y[0]), X(e[1], d0, y[0]), X(e[1], d0, y[1]), X(e[0], d0, y[1])], [-V[0], 0, -V[1]]), facing([X(e[0], d1, y[0]), X(e[1], d1, y[0]), X(e[1], d1, y[1]), X(e[0], d1, y[1])], [V[0], 0, V[1]]), facing([X(e[0], d0, y[0]), X(e[1], d0, y[0]), X(e[1], d1, y[0]), X(e[0], d1, y[0])], [0, -1, 0])]), GOLD, K.gate);
  }
  const quad = (pts, dir, colour, turb, key) => { // a level sheet of water, its corners in turn round it
    const o = water.pos.length / 3, u16 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535);
    for (const p of pts) { water.pos.push(...p); water.alb.push(...colour); water.fac.push(u16(dir[0] * 0.5 + 0.5), u16(dir[1] * 0.5 + 0.5), turb < 0 ? 0 : u16(turb), turb < 0 ? 65535 : 0); water.ids.push(key); }
    for (let i = 1; i + 1 < pts.length; i++) { const [A, B, C] = [pts[0], pts[i], pts[i + 1]], up = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]) > 0; water.idx.push(o, ...(up ? [o + i, o + i + 1] : [o + i + 1, o + i])); }
  };
  const WET = [0.03, 0.036, 0.03];
  {
    const [L, B, deep] = P.basin, [rim, t] = P.rim, [cu, cv] = N.basin, cut = 0.36;
    const ring = (o) => [[-L / 2 + cut, -B / 2], [L / 2 - cut, -B / 2], [L / 2, -B / 2 + cut], [L / 2, B / 2 - cut], [L / 2 - cut, B / 2], [-L / 2 + cut, B / 2], [-L / 2, B / 2 - cut], [-L / 2, -B / 2 + cut]].map(([a, b]) => { const p = at(cu + b * (1 - (2 * o) / B), cv + a * (1 - (2 * o) / L)); return p; });
    const O = ring(0), I = ring(t), y0 = H - 0.1, y1 = H + rim, f = H + rim - deep, c = at(cu, cv), list = [];
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, out = [(O[i][0] + O[j][0]) / 2 - c[0], 0, (O[i][1] + O[j][1]) / 2 - c[1]], lift = (p, y) => [p[0], y, p[1]];
      list.push(facing([lift(O[i], y0), lift(O[j], y0), lift(O[j], y1), lift(O[i], y1)], out), facing([lift(I[i], f), lift(I[j], f), lift(I[j], y1), lift(I[i], y1)], out.map((v) => -v)), facing([lift(O[i], y1), lift(O[j], y1), lift(I[j], y1), lift(I[i], y1)], [0, 1, 0])); }
    rough.add(faces(list), scale3(W.albedo, 1.05), K.basin);
    quad(I.map((p) => [p[0], y1 - 0.09, p[1]]), [1, 0], WET, -1, 1);
  }
  const G = P.garden, [g0, g1, g2, g3] = N.garden, [kh, kw] = G.kerb;
  for (const [a, b, c, d] of [[g0, g1, g2, g1], [g0, g3, g2, g3], [g0, g1, g0, g3], [g2, g1, g2, g3]]) {
    const L = Math.hypot(c - a, d - b), n = Math.round(L / 1.15), flat = a !== c;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; rough.add(placed(block(L / n - 0.015, kh + 0.25, kw, 0.03), at(lerp(a, c, t), lerp(b, d, t)), flat ? U : V, flat ? V : U, H + kh / 2 - 0.125), scale3(W.albedo, 0.95 + 0.2 * rnd(`kerb|${a}|${b}|${i}`)), K.kerb); }
  }
  // Golden maize and golden llamas.
  const st = strands(), beasts = [[g0 + 1.0, g3 - 1.4, 2.4, 0], [g0 + 0.9, g3 - 3.4, 1.5, 1], [g0 + 0.85, g3 - 4.6, 1.8, 0], [g0 + 0.9, g1 + 1.6, 0.8, 0], [g0 + 1.0, g1 + 3.3, 1.2, 1]].slice(0, G.llamas);
  let plants = 0;
  for (let a = g0 + 0.55; a < g2 - 0.3; a += G.maize[0]) for (let b = g1 + 0.5; b < g3 - 0.3; b += G.maize[1]) {
    if (beasts.some(([p, q]) => Math.abs(a - p) < 0.75 && Math.abs(b - q) < 1.15)) continue;
    const id = `${a.toFixed(2)}|${b.toFixed(2)}`, R = (k) => rnd(`${id}|${k}`), [x, z] = at(a + 0.08 * (R(1) - 0.5), b + 0.1 * (R(2) - 0.5)), h = G.maize[2] * (0.9 + 0.2 * R(3)), y = H + 0.1, lean = [0.05 * (R(4) - 0.5), 0.05 * (R(5) - 0.5)], turn = 6.283 * R(6), on = (t) => [x + lean[0] * t, y + h * t, z + lean[1] * t];
    st.stalk([on(0), on(0.55), on(1)], [0.016, 0.013, 0.006]); plants++;
    for (let i = 0; i < 6; i++) { // leaves in two ranks, arching over
      const w = turn + (i % 2) * Math.PI + 0.3 * (R(10 + i) - 0.5), d = [Math.cos(w), Math.sin(w)], t = 0.16 + 0.13 * i, p = on(t), l = (0.42 + 0.12 * R(20 + i)) * (i > 4 ? 0.7 : 1);
      st.leaf([[0, 0], [0.42, 0.2], [0.8, 0.14], [1, -0.08]].map(([q, r]) => [p[0] + d[0] * l * q, p[1] + l * r, p[2] + d[1] * l * q]), [0.012, 0.032, 0.024, 0.003], [-d[1], 0, d[0]]);
    }
    for (const k of R(7) < 0.4 ? [0, 1] : [0]) { const w = turn + k * Math.PI + 0.4, p = on(0.5 + 0.1 * k), d = [Math.cos(w) * 0.09, Math.sin(w) * 0.09]; st.stalk([p, [p[0] + d[0] * 0.6, p[1] + 0.07, p[2] + d[1] * 0.6], [p[0] + d[0], p[1] + 0.2, p[2] + d[1]]], [0.014, 0.03, 0.01]); }
  }
  shine.add(st.geometry(), GOLD, K.maize);
  let seed = 5; const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [a, b, turn, young] of beasts) for (const q of camelid({ rng, head: 'up' })) {
    const s = young ? 0.55 : 0.92, [x, z] = at(a, b), m = new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(s, s, s)).setPosition(x, H + 0.1, z), c = new THREE.BufferGeometry();
    c.setAttribute('position', q.attributes.position.clone()); c.setAttribute('normal', q.attributes.normal.clone()); c.setIndex(q.index ? q.index.clone() : [...Array(q.attributes.position.count).keys()]);
    shine.add(c.applyMatrix4(m), GOLD, K.llama);
  }

  // --- Terraces, their steps, the river's channel ---
  const T = P.terrace, M = mason(rough, { colour: T.albedo, tone: [0.8, 1.14], joint: 0.045, swell: 0.03 });
  const flights = [];
  LINES.forEach((line, k) => {
    const pts = [...line].reverse().map(([u, v, top, fall], i, all) => { // from the south, the open air on the left
      const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], y = top - k * fall;
      const low = Math.min(...[0.9, 1.7].map((d) => { const s = n[0] > 0 ? 1 : -1; return plan(u + n[0] * d * s, v + n[1] * d * s)?.y ?? y; }));
      return { p: at(u, v), foot: Math.min(low, y), held: Math.max(y, plan(u - 1.6 * n[0] * (n[0] > 0 ? 1 : -1), v - 1.6 * n[1] * (n[0] > 0 ? 1 : -1))?.y ?? y), uv: [u, v] };
    });
    let run = [];
    const flush = () => { if (run.length > 1) { const h = run.reduce((s, c) => s + c.held - c.foot, 0) / run.length; M.wall(`qori-terrace|${k}|${run[0].uv[1].toFixed(0)}`, run, { thick: T.thick, lean: T.lean, courses: Math.max(2, Math.round((h + 0.5) / T.stone)), grade: 0.94, breast: 0.12, bury: 0.4, back: false, key: K.terrace, great: 0.12, plain: true }); } run = []; };
    for (const c of pts) { if (c.held - c.foot > 0.6) run.push(c); else flush(); }
    flush();
    const f = N.terraces.flights.find(([w]) => w === k + 1), i = f && Math.round((1 - f[1]) * (pts.length - 1)), [a, b] = f ? [pts[i], pts[i + 1]] : [];
    if (f && a.held - a.foot > 0.8) { const l = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]), u = [(b.p[0] - a.p[0]) / l, (b.p[1] - a.p[1]) / l]; flights.push({ top: a.p, run: u, n: [-u[1], u[0]], foot: Math.min(a.foot, pts[i - 1].foot), head: a.held + 0.1, width: T.step[2], tread: T.step[0], riser: T.step[1], key: K.steps, colour: T.albedo, groundAt }); }
  });
  for (const f of flights) M.flight(f);
  const rows = SAPHI.map(([u, v, y], i) => { const a = SAPHI[Math.max(0, i - 1)], b = SAPHI[Math.min(SAPHI.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { u, v, y, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; });
  const bank = (s) => rows.map((r) => { const n = [-r.d[1] * s, r.d[0] * s], held = plan(r.u + n[0] * (HALF + 1.9), r.v + n[1] * (HALF + 1.9))?.y ?? g.heightAt(...at(r.u + n[0] * (HALF + 1.9), r.v + n[1] * (HALF + 1.9))); return { p: at(r.u + n[0] * HALF, r.v + n[1] * HALF), foot: r.y - P.saphi.depth, held: Math.max(held, r.y + 1.2) }; });
  for (const s of [-1, 1]) {
    const line = bank(s), [a, b] = [line[0].p, line[1].p], mid = at(rows[0].u, rows[0].v), left = (b[0] - a[0]) * (mid[1] - a[1]) - (b[1] - a[1]) * (mid[0] - a[0]) < 0; // the river on the left
    M.wall(`saphi|${s}`, left ? line : line.reverse(), { thick: 1.3, lean: 0.06, courses: 5, grade: 0.95, breast: 0.2, bury: 0.4, back: false, key: K.saphi, great: 0.1, plain: true });
  }
  for (let i = 0; i + 1 < rows.length; i++) { const [a, b] = [rows[i], rows[i + 1]], X = (r, s) => { const p = at(r.u - r.d[1] * s * (HALF + 0.2), r.v + r.d[0] * s * (HALF + 0.2)); return [p[0], r.y, p[1]]; }, d = [U[0] * a.d[0] + V[0] * a.d[1], U[1] * a.d[0] + V[1] * a.d[1]]; quad([X(a, -1), X(a, 1), X(b, 1), X(b, -1)], d, WET, 0.18, 2); }
  for (const [i, j] of [[0, 1], [rows.length - 1, -1]]) { // a bridge at each end of the reach
    const r = rows[i], d = [r.d[0] * j, r.d[1] * j], [len, thick] = P.saphi.slab, n = 4, y = Math.max(...[-1, 1].map((s) => bank(s)[i].held)) + 0.22;
    for (let k = 0; k < n; k++) { const s = 0.4 + ((k + 0.5) * len) / n, p = at(r.u + d[0] * s, r.v + d[1] * s), e = [U[0] * d[0] + V[0] * d[1], U[1] * d[0] + V[1] * d[1]]; rough.add(placed(block(P.saphi.width + 2.2, thick, len / n - 0.03, 0.05), p, [-e[1], e[0]], e, y), scale3(W.albedo, 0.95 + 0.2 * rnd(`slab|${i}|${k}`)), K.slab); }
  }

  // --- The ground ---
  const keys = [null, K.court, K.yard, K.pampa, K.field, K.bed, K.grass], ID = { court: 1, yard: 2, pampa: 3, field: 4, bed: 5, river: 6 };
  const patch = groundPatch({ terrain, rings: [ringOf(N.ring.map(([u, v]) => at(u, v)))], margin: MARGIN, step: 0.625, edge: 5, rim, designed: (x, z) => { const q = plan(...local(x, z)); return q ? { y: q.y } : null; },
    colour: (x, z) => {
      const base = terrain.albedoAt(x, z, 7.5, true), n = noise(x / 9, z / 9, 3) * 0.6 + noise(x / 2.3, z / 2.3, 4) * 0.4, fine = noise(x * 0.8, z * 0.8, 8), use = plan(...local(x, z))?.use;
      if (use === 'court') return { albedo: scale3(P.paving, 0.92 + 0.16 * n), id: ID.court };
      if (use === 'field') return { albedo: mix3(scale3(mix3(values(LANDCOVER).albedo.bareSoil, STRAW, 0.18 + 0.12 * fine), 0.72 * (0.9 + 0.2 * n)), base, 0.3 * smooth((n - 0.55) / 0.2)), id: ID.field };
      if (use === 'bed') return { albedo: scale3(SOIL, 0.6 + 0.15 * fine), id: ID.bed };
      if (use === 'yard' || use === 'pampa') return { albedo: scale3(SOIL, 0.9 + 0.2 * n + 0.06 * fine), id: ID[use] };
      return { albedo: use === 'river' ? scale3(SOIL, 0.5) : base, id: ID.river };
    } });
  const extras = collector(), box = [[70, 0], [140, 30], [40, 200], [130, 100]].map((p) => at(...p)), bx = box.map((p) => p[0]), bz = box.map((p) => p[1]);
  const open = (x, z) => { const [u, v] = local(x, z); return plan(u, v)?.use === 'field' && LINES.every((l) => Math.abs(beyond(l, u, v).out) > 2.2); };
  const set = stooks([Math.min(...bx), Math.min(...bz), Math.max(...bx), Math.max(...bz)], open, groundAt, extras);
  console.log(`Qorikancha: ${laid} dressed stones, ${M.count} in terraces and channel, ${flights.length} flights, ${plants} plants of gold, ${set} stooks`);

  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(water.pos, 3)); sheet.setAttribute('normal', new THREE.Float32BufferAttribute(water.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); sheet.setIndex(water.idx);
  const common = { article: 'qorikancha', evidence: 'inferred' }, col = (k) => roofs.build(k);
  const FINE = [{ far: 0, error: 0.003, light: 0.03 }, { far: 25, error: 0.012, light: 0.05 }, { far: 70, error: 0.04 }, { far: 220, error: 0.14 }, { far: 700, error: 0.5 }];
  const parts = [
    { name: 'qorikancha-walls', label: 'Qorikancha', ...common, evidence: 'measured', ...stones.build(), surface: 'stone', collide: 'solid', footprint: 0.3, bias: 0.01, sky: 0.5, atlas: { texel: 0.08, k: 2 }, smooth: { radius: 1.2, vertical: 0.4 }, skyFootprint: 0.3, lod: FINE },
    { name: 'qorikancha-gold', label: 'Garden of the Sun', ...common, ...shine.build(), surface: 'stone', collide: false, footprint: 0.03, bias: 0.01, sky: 0.4, minor: true },
    { name: 'qorikancha-adobe', label: 'Qorikancha', ...common, ...adobe.build(), surface: 'plaster', collide: false, footprint: 0.4, bias: 0.02, sky: 0.5, smooth: { radius: 1.6, vertical: 0.4 } },
    { name: 'qorikancha-terraces', label: 'Terraces of Qorikancha', ...common, ...rough.build(), surface: 'stone', collide: 'solid', footprint: 0.12, bias: 0.015, sky: 0.4, lod: [{ far: 0, error: 0.006, light: 0.03 }, { far: 20, error: 0.016, light: 0.05 }, { far: 50, error: 0.04 }, { far: 180, error: 0.14 }, { far: 650, error: 0.5 }] },
    { name: 'qorikancha-ground', label: 'Qorikancha', ...common, geometry: patch.geometry, albedo: patch.albedo, features: { keys, ids: patch.ids }, collide: 'ground', footprint: 0.3, bias: 0.05, surface: 'earth', sky: 0.5, sunTexture: { texel: 0.2, k: 2, up: 0.6 }, lod: [{ far: 0, error: 0.04, light: 0.08 }, { far: 90, error: 0.08 }, { far: 180, error: 0.14 }, { far: 650, error: 0.5 }] },
    { name: 'qorikancha-stooks', label: 'Stalks of maize set up to dry', ...common, evidence: 'choice', ...extras.build(), collide: false, footprint: 0.05, bias: 0.02, sky: 0.3, minor: true },
    { name: 'qorikancha-water', label: 'Río Saphi', ...common, geometry: sheet, albedo: new Float32Array(water.alb), facing: Uint16Array.from(water.fac), features: { keys: [null, K.water, K.river], ids: Uint16Array.from(water.ids) }, surface: 'stone', collide: false, footprint: 0.5, sky: 0.5 },
    { name: 'qorikancha-roofs', label: 'Thatched roofs of Qorikancha', ...common, ...col('roofs'), surface: 'thatch', collide: 'solid', footprint: 1.25, bias: 0.02, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.12, central: true }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } },
    { name: 'qorikancha-fringe', label: 'Thatched roofs of Qorikancha', ...common, ...col('fringe'), surface: 'thatch', collide: false, smooth: EAVE_LIGHT, footprint: 0.05, bias: 0.01, sky: 1 / 3 },
    { name: 'qorikancha-timber', label: 'Roof frames of Qorikancha', ...common, ...col('timber'), collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 3 },
  ].filter((p) => p.geometry);
  for (const { geometry } of parts) { const n = geometry.attributes.normal.array; for (let i = 0; i < n.length; i += 3) if (!Number.isFinite(n[i] + n[i + 1] + n[i + 2])) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; } }
  return { holes: patch.holes, parts, flights };
}

/** Whether a cell of the near terrain, by its middle, belongs to the temple's ground. */
export const qorikanchaCell = (x, z) => { const r = ringOf(N.ring.map(([u, v]) => at(u, v))); return inRing(r, x, z) || ringDistance(r, x, z) < MARGIN; };
/** The temple's ground, on which nothing else stands. */
export const aroundQorikancha = (x, z) => { const [u, v] = local(x, z); return inRing(ringOf(N.ring), u, v) || (u > -10 && u < 48 && v > -38 && v < 80); };
export const courtOfQorikancha = () => at((N.court[0] + N.court[2]) / 2, N.court[3] - 4);
