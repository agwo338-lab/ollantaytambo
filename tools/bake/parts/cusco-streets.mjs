// The streets from Qorikancha to Haukaypata and the walled blocks along them
// (data/sites/cusco/plan/streets.json; parameters and evidence
// params/sites/cusco/streets.js): Loreto between the walls of the Aqllawasi
// and Amarukancha, Hatunkancha with its one gate, the nine kanchas of
// Kusikancha. Walls are plain leaning faces whose stones the viewer draws
// (pattern coursed), in coordinates laid along each wall's foot, so that the
// courses follow the street.
//
// Inside the works every ground is a sheet of its own (streets, lanes, yards,
// floors), stepping only inside walls; the ground patch lies below them and
// comes up outside.

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { SITE_DATA } from '../../../src/shared/config.js';
import { LANDCOVER, TOWN, values } from '../../../src/shared/params/index.js';
import { CU_LANDMARKS } from '../../../src/shared/params/sites/cusco/landmarks.js';
import { CU_STREETS } from '../../../src/shared/params/sites/cusco/streets.js';
import { cross, dirOf, FAR, left, meet, Mesh, sharedByTiles, u16, wallRun } from '../coursed-wall.mjs';
import { block, mason, placed } from '../dry-stone.mjs';
import { inRing, ringDistance } from '../features.mjs';
import { rnd } from '../llaqta/ashlar.mjs';
import { groundPatch } from '../patch.mjs';
import { roundTower } from '../round-tower.mjs';
import { lightRoof, noise } from '../town/lightRoof.mjs';
import { place } from '../town/shapes.mjs';
import { Collector, SCENE_FRAME } from './town.mjs';
import { collector } from './temple.mjs';
import { buildPlaza, thingsPart, CENTRE, inCentre, PLAZA, plazaGround, sandAt } from './cusco-plaza.mjs';
import { cuscoLife } from './cusco-life.mjs';
import { loadTerrain, NEAR } from './terrain.mjs';

/** The streets to Qorikancha (plan/streets.json) and the rest of the centre (plan/centre.json) as one plan. */
export const STREETS = (() => {
  const S = JSON.parse(readFileSync(`${SITE_DATA}/plan/streets.json`, 'utf8')), C = CENTRE, more = (st) => { const e = C.extend[st.id]; return e ? { ...st, nodes: [...e.before, ...st.nodes, ...e.after], into: e.into } : st; };
  return { frames: { ...S.frames, ...C.frames }, nodes: { ...S.nodes, ...C.nodes }, streets: [...S.streets.map(more), ...C.streets], blocks: [...S.blocks, ...C.blocks], sides: S.sides.filter((w) => w.street === 'loreto') };
})();
const P = values(CU_STREETS), LM = values(CU_LANDMARKS), PAL = LM.palace, W = P.wall, KA = P.kancha, SOIL = values(LANDCOVER).albedo.bareSoil, { thatch: THATCH, timber: TIMBER } = values(TOWN).albedo;
const RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, scale3 = (a, k) => a.map((v) => v * k), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };
const PAMPA = 3395.96; // Intipampa, level with Qorikancha's (./qorikancha.mjs)

// --- Frames, nodes, streets --------------------------------------------------------------------------------------------
const FRAMES = Object.fromEntries(Object.entries(STREETS.frames).map(([k, { origin: o, azimuth, right }]) => {
  const d = [Math.sin(azimuth * RAD), -Math.cos(azimuth * RAD)], q = right ? [-d[1], d[0]] : [d[1], -d[0]];
  return [k, { d, q, right: !!right, at: (s, t) => [o[0] + d[0] * s + q[0] * t, o[1] + d[1] * s + q[1] * t], local: (x, z) => [(x - o[0]) * d[0] + (z - o[1]) * d[1], (x - o[0]) * q[0] + (z - o[1]) * q[1]] }];
}));
const NODES = Object.fromEntries(Object.entries(STREETS.nodes).map(([k, [f, s, t, y]]) => [k, { p: FRAMES[f].at(s, t), y }]));

const LINES = STREETS.streets.map((st) => {
  const nodes = st.nodes.map((n) => NODES[n]), segs = nodes.slice(1).map((b, i) => ({ a: nodes[i], b, d: dirOf(nodes[i].p, b.p), l: Math.hypot(b.p[0] - nodes[i].p[0], b.p[1] - nodes[i].p[1]) }));
  let from = 0; for (const g of segs) { g.from = from; from += g.l; }
  return { ...st, segs, length: from, half: st.width / 2 };
});
const byId = (id) => LINES.find((l) => l.id === id);
/** The street's line `o` metres to its left: its points at the nodes, cut at the edge of the street it runs into. */
function row(L, o) {
  const pts = [];
  for (let i = 0; i <= L.segs.length; i++) {
    const a = L.segs[i - 1], b = L.segs[i], one = a ?? b, p0 = (b ? b.a : a.b).p, q = left(one.d), p = [p0[0] + q[0] * o, p0[1] + q[1] * o];
    if (a && b) { const r = left(b.d); pts.push(meet(p, a.d, [p0[0] + r[0] * o, p0[1] + r[1] * o], b.d)); continue; }
    // A river's walls run on from street to street.
    const on = L.canal && LINES.find((k) => k !== L && k.canal && k.nodes.at(i ? 0 : -1) === L.nodes.at(i ? -1 : 0));
    if (on) { const d = (i ? on.segs[0] : on.segs.at(-1)).d, r = left(d); pts.push(Math.abs(cross(one.d, d)) < 1e-3 ? p : meet(p, one.d, [p0[0] + r[0] * o, p0[1] + r[1] * o], d)); continue; }
    const into = L.into?.[i ? 1 : 0];
    if (!into) { pts.push(p); continue; }
    const T = byId(into), g = T.segs.reduce((m, s) => { const t = clamp((p0[0] - s.a.p[0]) * s.d[0] + (p0[1] - s.a.p[1]) * s.d[1], 0, s.l), e = Math.hypot(s.a.p[0] + s.d[0] * t - p0[0], s.a.p[1] + s.d[1] * t - p0[1]); return !m || e < m.e - 1e-6 ? { s, e } : m; }, null).s;
    const n = left(g.d), side = Math.sign((i ? -1 : 1) * (one.d[0] * n[0] + one.d[1] * n[1])); // the side this street comes from
    pts.push(meet(p, one.d, [g.a.p[0] + n[0] * side * T.half, g.a.p[1] + n[1] * side * T.half], g.d));
  }
  return pts;
}
/** The point of one street's line nearest to p. */
const street2 = (L, p) => L.segs.reduce((m, g, i) => { const t = clamp((p[0] - g.a.p[0]) * g.d[0] + (p[1] - g.a.p[1]) * g.d[1], 0, g.l), q = [g.a.p[0] + g.d[0] * t, g.a.p[1] + g.d[1] * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]); return !m || d < m.d ? { i, d, p: q, y: lerp(g.a.y, g.b.y, t / g.l) } : m; }, null);
/** Where (x, z) lies along the nearest street: { L, d (off its middle), s, y }. */
export function street(x, z) {
  let best = null;
  for (const L of LINES) for (const g of L.segs) {
    const t = clamp((x - g.a.p[0]) * g.d[0] + (z - g.a.p[1]) * g.d[1], 0, g.l), d = Math.hypot(x - g.a.p[0] - g.d[0] * t, z - g.a.p[1] - g.d[1] * t);
    if (!best || d - L.half < best.d - best.L.half) best = { L, d, s: g.from + t, y: lerp(g.a.y, g.b.y, t / g.l), deep: L.canal ? lerp(L.canal.deep[L.segs.indexOf(g)], L.canal.deep[L.segs.indexOf(g) + 1], t / g.l) : 0 };
  }
  return best;
}

// --- Blocks ------------------------------------------------------------------------------------------------------------
const rects = (B) => [...B.kanchas, ...B.halls];
export const BLOCKS = STREETS.blocks.map((B) => {
  const F = FRAMES[B.frame], ring = B.ring.map(([s, t, y]) => ({ x: F.at(s, t)[0], z: F.at(s, t)[1], y })), samples = [];
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], n = Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 6); for (let k = 0; k < n; k++) samples.push([lerp(a.x, b.x, k / n), lerp(a.z, b.z, k / n), lerp(a.y, b.y, k / n)]); });
  const natural = (x, z) => { let w = 0, y = 0; for (const [a, b, c] of samples) { const k = 1 / ((a - x) ** 2 + (b - z) ** 2 + 0.05) ** 1.5; w += k; y += k * c; } return y / w; };
  return { ...B, F, poly: ring, natural };
});
const sideOf = (F, letter) => (letter.length === 2 ? letter : null) ?? ({ n: 's0', s: 's1', e: F.right ? 't0' : 't1', w: F.right ? 't1' : 't0' })[letter];
const box = ([s0, t0, s1, t1]) => ({ s0, t0, s1, t1 });
const contains = ([s0, t0, s1, t1], s, t, m = 0) => s > s0 - m && s < s1 + m && t > t0 - m && t < t1 + m;
/** A side of a rectangle as a line: its two ends (s, t). */
const edgeOf = (r, side) => { const { s0, t0, s1, t1 } = box(r); return { s0: [[s0, t0], [s0, t1]], s1: [[s1, t0], [s1, t1]], t0: [[s0, t0], [s1, t0]], t1: [[s0, t1], [s1, t1]] }[side]; };
/** The ring's edge a rectangle's side lies along, if any: { i, off }. */
function onRing(B, r, side) {
  const [a, b] = edgeOf(r, side), d = dirOf(a, b), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let i = 0; i < B.ring.length; i++) {
    const p = B.ring[i], q = B.ring[(i + 1) % B.ring.length], e = dirOf(p, q), off = Math.abs(cross([m[0] - p[0], m[1] - p[1]], e));
    if (Math.abs(cross(d, e)) < 0.03 && off < 1.1) return { i, off };
  }
  return null;
}

const OUTWARD = { s0: [-1, 0], s1: [1, 0], t0: [0, -1], t1: [0, 1] };
for (const B of BLOCKS) {
  for (const k of B.kanchas) {
    k.doors_ = [k.door].flat().map((d) => sideOf(B.F, d)); k.door_ = k.doors_[0]; k.ringAt = Object.fromEntries(['s0', 's1', 't0', 't1'].map((e) => [e, onRing(B, k.rect, e)]));
    layout(B, k);
    k.y ??= +B.natural(...B.F.at(...k.gate)).toFixed(2);
    // Where a doorway looks on a street wall that does not run along it, that wall opens opposite.
    for (const [i, { side, p: gate }] of k.gates.entries()) {
      const to = [k.to].flat()[i]; if (to === undefined || to === null || k.ringAt[side]) continue;
      const p = B.ring[to], q = B.ring[(to + 1) % B.ring.length], e = dirOf(p, q), n = OUTWARD[side], den = cross(n, e), h = cross([p[0] - gate[0], p[1] - gate[1]], e) / den, L = Math.hypot(q[0] - p[0], q[1] - p[1]), at = clamp((gate[0] + n[0] * h - p[0]) * e[0] + (gate[1] + n[1] * h - p[1]) * e[1], 1.8, L - 1.8), w = B.walls[to];
      if (Math.abs(den) > 0.5) { w.openings = [...(w.openings ?? []).filter((o) => Math.abs(o.at - at) > 2.4), { at, kind: 'door' }]; }
    }
  }
  for (const h of B.halls) { const side = sideOf(B.F, h.front), [a, b] = edgeOf(h.rect, side); h.y ??= +Math.max(...[0.1, 0.5, 0.9].map((f) => B.natural(...B.F.at(lerp(a[0], b[0], f), lerp(a[1], b[1], f))))).toFixed(2); }
}

/** The houses round a kancha's court, and where its doorways stand (`gates`, on the rectangle's sides; `gate`, the first). A palace's houses are deeper. */
function layout(B, k) {
  const { s0, t0, s1, t1 } = box(k.rect), depth = k.depth = k.rank === 'palace' ? PAL.house : KA.house, gap = KA.passage, ins = (e) => (k.ringAt[e] ? W.thick + 0.65 - k.ringAt[e].off : KA.wall[0] / 2);
  const I = { s0: s0 + ins('s0'), s1: s1 - ins('s1'), t0: t0 + ins('t0'), t1: t1 - ins('t1') }, wide = I.t1 - I.t0, long = I.s1 - I.s0;
  k.inner = I; k.houses = [];
  /** Houses side by side from a to b; the doorway's side leaves the passage open. Returns the passage's middle. */
  const along = (a, b, door, put, id) => {
    const run = b - a, two = (door && (run - gap) / 2 >= 5.5) || run >= 33;
    if (two) { const l = (run - gap) / 2; put(a, a + l, `${id}a`); put(b - l, b, `${id}b`); return (a + b) / 2; }
    if (door) { if (run - gap - 0.4 >= 4.5) put(a, b - gap - 0.4, id); return b - gap / 2; }
    put(a, b, id); return (a + b) / 2;
  };
  const has = (e) => k.doors_.includes(e), gate = {};
  for (const e of ['s0', 's1']) gate[e] = along(I.t0, I.t1, has(e), (a, b, id) => k.houses.push({ id, rect: e === 's0' ? [I.s0, a, I.s0 + depth, b] : [I.s1 - depth, a, I.s1, b], front: e === 's0' ? 's1' : 's0' }), e);
  const c0 = I.s0 + depth + 1.3, c1 = I.s1 - depth - 1.3, rows = wide >= 2 * depth + 4.6 ? ['t0', 't1'] : wide >= depth + 4.6 ? [has('t0') ? 't1' : 't0'] : [];
  for (const e of ['t0', 't1']) { if (!rows.includes(e)) { gate[e] = (c0 + c1) / 2; continue; } gate[e] = along(c0, c1, has(e), (a, b, id) => k.houses.push({ id, rect: e === 't0' ? [a, I.t0, b, I.t0 + depth] : [a, I.t1 - depth, b, I.t1], front: e === 't0' ? 't1' : 't0' }), e); }
  k.gates = k.doors_.map((side) => ({ side, p: { s0: [s0, gate.s0], s1: [s1, gate.s1], t0: [gate.t0, t0], t1: [gate.t1, t1] }[side] })); k.gate = k.gates[0].p;
  if (k.pool) { const [l, w] = LM.pool, c = [(s0 + s1) / 2 + l / 2 + 7, (t0 + t1) / 2]; k.pool = [c[0] - l / 2, c[1] - w / 2, c[0] + l / 2, c[1] + w / 2]; } // beside the way from gate to gate
}

/** The level of the ground inside a block at (s, t) of its frame. */
function levelIn(B, s, t, own = null) {
  const r = own ?? rects(B).find((k) => contains(k.rect, s, t)); if (r) return r.y;
  const w = B.ways?.find((v) => contains(v.rect, s, t, 0.01)); if (w) return lerp(w.y[0], w.y[1], clamp((s - w.rect[0]) / (w.rect[2] - w.rect[0]), 0, 1));
  return B.natural(...B.F.at(s, t));
}
const blockAt = (x, z) => BLOCKS.find((B) => inRing(B.poly, x, z));
/** The level a walker stands on at (x, z) in the works, or null. */
export function streetLevel(x, z) { const c = !blockAt(x, z) && plazaGround(x, z); if (c && c.use === 'under') return c.y; const B = blockAt(x, z); if (B) return levelIn(B, ...B.F.local(x, z)); const q = street(x, z); return q.d < q.L.half + 0.5 ? q.y : null; }

// --- Meshes ------------------------------------------------------------------------------------------------------------
/** A pole of five sides, open at its ends. */
function pole(A, B, r) {
  const e = B.clone().sub(A).normalize(), u = new THREE.Vector3(-e.z, 0, e.x); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); const v = e.clone().cross(u), at = (P, k) => P.clone().addScaledVector(u, r * Math.cos((k * 2 * Math.PI) / 5)).addScaledVector(v, r * Math.sin((k * 2 * Math.PI) / 5)), pos = [];
  for (let k = 0; k < 5; k++) for (const q of [at(A, k), at(A, k + 1), at(B, k + 1), at(A, k), at(B, k + 1), at(B, k)]) pos.push(q.x, q.y, q.z);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.userData = { smooth: true }; return g;
}
/** Its frame: rafters every 1.7 m, hips, a ridge pole and a tie or two. */
function lightFrame({ length: L, span, eave, pitch, over = 0.35 }) {
  const tan = Math.tan(pitch), a = L / 2 + over, b = span / 2 + over, run = Math.max(0, a - b), cx = L / 2, cz = span / 2, y = (d) => eave + (d - over) * tan - 0.09, V = (x, h, z) => new THREE.Vector3(x, h, z), out = [];
  const n = Math.round((2 * a) / 1.7); for (let i = 1; i < n; i++) { const x = cx - a + (2 * a * i) / n, d = Math.min(b, a - Math.abs(x - cx)); if (d > 0.8) for (const s of [-1, 1]) out.push(pole(V(x, y(0.32), cz + s * (b - 0.32)), V(x, y(d), cz + s * (b - d)), 0.05)); }
  const m = Math.round((2 * b) / 1.7); for (let i = 1; i < m; i++) { const z = cz - b + (2 * b * i) / m, d = b - Math.abs(z - cz); if (d > 0.8) for (const s of [-1, 1]) out.push(pole(V(cx + s * (a - 0.32), y(0.32), z), V(cx + s * (a - d), y(d), z), 0.05)); }
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(pole(V(cx + x * (a - 0.45), y(0.45), cz + z * (b - 0.45)), V(cx + x * run, y(b), cz), 0.07));
  if (run > 0.2) out.push(pole(V(cx - run, y(b), cz), V(cx + run, y(b), cz), 0.08));
  const t = Math.floor(L / 6); for (let i = 0; i < t; i++) { const x = cx + (i - (t - 1) / 2) * (L / Math.max(1, t)); out.push(pole(V(x, eave + 0.02, 0.2), V(x, eave + 0.02, span - 0.2), 0.08)); }
  return out;
}

/** The corners (s, t) in the order that keeps the outside to the right in the scene. */
const turned = (F, pts) => { const Q = pts.map((p) => F.at(...p)), area = Q.reduce((s, p, i) => { const q = Q[(i + 1) % Q.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); return area > 0 ? [...pts].reverse() : pts; };

const E = (key, label, evidence, source, ref, extra = {}) => ({ key: `cusco-streets:${key}`, label, kind: 'building', evidence, source, ref, ...extra });
const PALACES = { article: 'palaces-of-cusco' };
const USE = {
  aqlla: ['House of the Aqllawasi', 'garcilaso1609', 'Many rooms on either side of a narrow lane that ran the length of the house (Garcilaso IV, 1); their arrangement is inferred'],
  puca: ['House in Hatunkancha', 'mar2021', 'Whether kanchas or rows of halls filled this side of Hatunkancha is not decided by the excavations (Mar et al. 2021, pp. 111–113)'],
  hatun: ['House in Hatunkancha', 'mar2021', 'Walls of enclosures lie under Casa Concha (Mar et al. 2021, pp. 111–113); the houses are inferred'],
  kusi: ['House of Kusikancha', 'mar2021', 'Nine kanchas on a grid of alleys were excavated here (Mar et al. 2021, pp. 105–109); doors, heights and roofs are inferred'],
  qasana: ['House of Qasana', 'pizarro1571', 'The houses of Huayna Capac on the plaza (P. Pizarro, ch. 21); the courts behind the great hall are a design of the model\'s own', PALACES],
  'cora-cora': ['House of Cora Cora', 'garcilaso1609', 'Garcilaso (VII, 10) sets the houses of Inca Roca on the plaza beside Qasana; the two great courts are a design of the model\'s own', PALACES],
  kiswarkancha: ['House of Kiswarkancha', 'mar2021', 'The enclosures behind the great hall on the plaza; their houses are laid out by rule', PALACES],
  'inka-roqa': ['House on the platform of Hatunrumiyoq', 'mar2021', 'The platform behind the wall of fitted stones; what stood on it is not known', PALACES],
  town: ['House between Romeritos and San Agustín', 'mar2021', 'Inferred from the walls under the hotel in this block (Mar et al. 2021, p. 108)'],
  amaru: ['House of Amarukancha', 'mar2021', 'Room for some kanchas in a strip along Loreto (Mar et al. 2021, p. 121); the houses are inferred', PALACES],
};
const K = {
  flag: E('flags', 'Flags along the foot of the walls', 'inferred', 'betanzos1551', 'Set close together where the eaves drip (Betanzos, ch. XXI)', { kind: 'road', pattern: 'pecked' }),
  kerb: E('kerb', 'Stone-lined channel of the street', 'sourced', 'sancho1534', '"Down the middle runs a gutter for water lined with stone" (Sancho 1534)', { kind: 'water', pattern: 'pecked' }),
  water: E('water', 'Water in the street\'s channel', 'sourced', 'sancho1534', 'Running water in the streets (Sancho 1534)', { kind: 'water', pattern: 'river' }),
  cobble: E('cobbles', 'Street of small stones', 'inferred', 'sancho1534', 'The streets were "paved" (Sancho); between flags and channel lay small stones, gravel and sandy earth (Betanzos)', { kind: 'road', pattern: 'paving' }),
  yard: E('yard', 'Lane or yard inside the block', 'choice', null, 'Packed earth', { kind: 'ground', pattern: 'trodden' }),
  court: E('court', 'Court of a kancha', 'choice', null, 'Packed earth', { kind: 'ground', pattern: 'trodden' }),
  saphi: E('saphi', 'Walled channel of the Saphi', 'inferred', 'mar2021', 'The river ran 4 to 5 m wide between walls of stone, some 6 m below the plaza in the 1860s (Squier 1877); its line follows the streets over it (OpenStreetMap)', { kind: 'water', pattern: 'coursed' }),
  tullu: E('tullumayu', 'Walled channel of the Tullumayu', 'sourced', 'mar2021', '2 m wide, straight for 800 m, in a street 7 to 8 m wide with paths of 2.5 m on either side, of coursed stone; its line follows today\'s street', { kind: 'water', pattern: 'coursed' }),
  deck: E('deck', 'Deck over the Saphi', 'inferred', 'garcilaso1609', 'The stream between the two plazas "was covered with thick beams and great slabs over them" (Garcilaso VII, 11)', { kind: 'bridge', pattern: 'pecked' }),
  slab: E('bridge', 'Bridge of slabs', 'inferred', 'cieza1553', 'Stone bridges crossed the river at intervals (Cieza XXXV); their places are a choice', { kind: 'bridge', pattern: 'pecked' }),
  step: E('steps', 'Steps to a doorway', 'choice', null, 'Where the floor lies higher or lower than the lane', { kind: 'stairs', pattern: 'pecked' }),
  plaster: E('plaster', 'Clay plaster on adobe', 'inferred', 'gasparini1980', 'Stone below, adobe above; its height is a choice'),
  painted: E('painted', 'Painted plaster', 'inferred', 'sancho1534', 'The lords\' houses round the plaza were "of stone, painted and carved" (Sancho 1534); the colours and their places are inferred from other Inca walls', PALACES),
  portal: E('portal', 'Door of coloured stone', 'sourced', 'sancho1534', 'The best of the four houses was Huayna Capac\'s, "and the door of it is of marble white and red and of other colours" (Sancho 1534); the stones\' order is a choice', PALACES),
  serpents: E('serpents', 'Lintel with serpents', 'inferred', 'squier1877', 'Squier saw serpents carved in relief on the lintel of the main door; Amarukancha means enclosure of the serpents. Where the door stood and the size of the stone are inferred', PALACES),
  pool: E('pool', 'Ticcicocha, the pool of Qasana', 'inferred', 'cobo1653', '"Within which was a lake named Ticcicocha, a chief place of worship" (Cobo XIII, 14); its form and size are a choice', { kind: 'water', pattern: 'pecked', ...PALACES }),
  poolWater: E('pool-water', 'Ticcicocha, the pool of Qasana', 'inferred', 'cobo1653', 'Standing water', { kind: 'water', pattern: 'river', ...PALACES }),
  fitted: E('hatunrumiyoq', 'Wall of Hatunrumiyoq', 'sourced', 'mar2021', 'The wall of fitted green stones along Hatunrumiyoq and Inka Roqa streets still stands. Its line is that of the block (OpenStreetMap); its height and the single stones are the model\'s', { kind: 'wall', pattern: 'pecked', ...PALACES }),
  twelve: E('twelve', 'The stone of twelve angles', 'inferred', 'mar2021', 'The best known stone of this wall is cut with twelve angles round its neighbours. This one takes its number, not its outline', { kind: 'wall', pattern: 'pecked', ...PALACES }),
  bank: E('bank', 'Wall that holds the slope', 'choice', null, 'Where the hillside stands over the street', { kind: 'wall', pattern: 'coursed' }),
  sunturwasi: E('sunturwasi', 'Sunturwasi, the round tower', 'inferred', 'garcilaso1609', '"A most beautiful round tower" in the plaza before Amarukancha, its walls four estados high, "more than sixty feet" clear inside, a tall spear on its roof (Garcilaso, 2nd part). Place, width and openings are inferred', { pattern: 'coursed', ...PALACES }),
  sunturRoof: E('sunturwasi-roof', 'Roof of Sunturwasi', 'inferred', 'garcilaso1609', 'As high as any tower in Spain but Seville\'s, he writes', { kind: 'roof', ...PALACES }),
  spear: E('sunturwasi-spear', 'Spear on Sunturwasi', 'sourced', 'garcilaso1609', '"Over all the roof it had a very tall and thick spear"; its size and metal are a choice', { kind: 'object', ...PALACES }),
  qasanaTower: E('qasana-tower', 'Round tower of Qasana', 'sourced', 'pizarro1571', 'Two round towers "of finely worked stone, and very strong", one on either side near the corners of this square (P. Pizarro, ch. 21); their size is a choice', { pattern: 'coursed', ...PALACES }),
  qasanaRoof: E('qasana-tower-roof', 'Roof of the round tower', 'sourced', 'pizarro1571', '"Covered with straw very strangely laid": the eaves stood out a fathom from the wall', { kind: 'roof', ...PALACES }),
  earthFloor: E('tower-floor', 'Floor of the round tower', 'choice', null, 'Packed earth; in Qasana\'s towers a flat ceiling of thick beams with earth on it (P. Pizarro)', { kind: 'ground', pattern: 'trodden', ...PALACES }),
  pampa: E('pampa', 'Intipampa', 'inferred', 'garcilaso1609', 'The square before the temple', { kind: 'ground', pattern: 'trodden' }),
  grass: E('ground', 'Ground beside the streets', 'inferred', 'copernicusDem', 'The hillside of the 30 m elevation model', { kind: 'ground', pattern: 'sward' }),
};

// --- The ground patch --------------------------------------------------------------------------------------------------
const R0 = FRAMES.romeritos, asRing = (pts) => pts.map(([x, z]) => ({ x, z }));
const STRIP = asRing([[141, -52], [141, 108], [152, 108], [160, -52]].map((p) => R0.at(...p)));
const ROWS = LINES.map((L) => asRing([...row(L, L.half + 1.2), ...row(L, -L.half - 1.2).reverse()]));
const RINGS = [...BLOCKS.map((B) => B.poly), ...ROWS, STRIP, ...CENTRE.outline.map(asRing)], SHIFT = 7;
/** Whether the works' own ground lies at (x, z); a cell of the near terrain belongs to it by its middle. */
export const inStreets = (x, z, m = SHIFT) => inCentre(x, z) || RINGS.some((r) => inRing(r, x, z) || ringDistance(r, x, z) < m);

/** { holes, parts }; `other(x, z)`: cells of the near terrain that Qorikancha's ground covers. */
export function streetParts({ other = () => false } = {}) {
  const terrain = loadTerrain(), g = terrain.ground;
  // Two sets of meshes: the streets with the blocks along them, and the rest of the centre, whose shadows are coarser.
  const set = () => ({ stone: new Mesh(), adobe: new Mesh(), steps: collector(), roofs: new Collector({ heightAt: () => 0 }, () => false, () => Infinity) }), SETS = { streets: set(), centre: set() };
  let { stone, adobe, steps, roofs } = SETS.streets;
  const floor = new Mesh(), paved = new Mesh(), water = new Mesh(), count = { houses: 0, niches: 0 };
  const weld = new Map(); // floor vertices by place
  const tone = (id, k = 0.1) => 1 - k + 2 * k * rnd(id);

  /** The frame of a door of coloured stones, standing a little out of the wall's face: d along the wall, its outside to the right. */
  const coloured = (p, d, { w, h, sill }) => {
    const n = [-d[1], d[0]], C = LM.hall.portal, rows = 7, put = (a, y, wide, high, c, id) => steps.add(placed(block(wide, high, 0.5, 0.025), [p[0] + d[0] * a - n[0] * (0.2 + 0.035 * (y - sill)), p[1] + d[1] * a - n[1] * (0.2 + 0.035 * (y - sill))], d, n, y), scale3(c, tone(id, 0.05)), K.portal);
    for (const s of [-1, 1]) for (let k = 0; k < rows; k++) { const f = (k + 0.5) / rows, wide = k % 2 ? 0.52 : 0.74; put(s * (lerp(w[0], w[1], f) / 2 + wide / 2 - 0.04), sill + h * f, wide, h / rows - 0.008, C[k % 3], `portal|${s}|${k}`); }
    put(0, sill + h + 0.29, w[1] + 1.5, 0.58, C[0], 'portal|l'); put(0, sill + h + 0.74, w[1] + 1.1, 0.3, C[1], 'portal|m');
  };
  /** Two serpents in relief on the face of a lintel (`p`: the middle of the face, d along it, n out of it). */
  const serpents = (p, d, n, y) => {
    const [long, high, deep] = LM.serpents;
    for (const s of [-1, 1]) {
      const at = (t) => { const u = s * (0.09 + long * t); return [u, high * 0.36 * Math.sin(t * Math.PI * 5) * Math.min(1, 0.35 + 2 * t) * (1 - 0.35 * t)]; }, N = 40, M = 6, pos = [], idx = [];
      for (let i = 0; i <= N; i++) { const t = i / N, [u, v] = at(t), [u1, v1] = at(Math.min(1, t + 0.01)), [u0, v0] = at(Math.max(0, t - 0.01)), l = Math.hypot(u1 - u0, v1 - v0), c = [-(v1 - v0) / l, (u1 - u0) / l], w = 0.04 * (t < 0.1 ? 1.25 + 0.55 * Math.sin((t / 0.1) * Math.PI) - 0.9 * (1 - t / 0.1) : 1.25 * (1 - 0.8 * Math.max(0, (t - 0.55) / 0.45)));
        for (let j = 0; j <= M; j++) { const q = (j / M) * Math.PI, a = Math.cos(q) * w, b = Math.sin(q) * deep * Math.min(1, w / 0.04) - 0.004, U = u + c[0] * a, Y = v + c[1] * a; pos.push(p[0] + d[0] * U + n[0] * b, y + Y, p[1] + d[1] * U + n[1] * b); } }
      const g = new THREE.BufferGeometry(), V = (i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, q = [a, a + 1, a + M + 2, a + M + 1]; for (const t of [[0, 1, 2], [0, 2, 3]].map((k) => k.map((e) => q[e]))) { const [A, B, C] = t.map(V), e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0], mid = V(i * (M + 1) + (M >> 1)), ax = p[0] + ((mid[0] - p[0]) * d[0] + (mid[2] - p[1]) * d[1]) * d[0], az = p[1] + ((mid[0] - p[0]) * d[0] + (mid[2] - p[1]) * d[1]) * d[1], o = (A[0] - ax + n[0] * 0.02) * nx + (A[1] - mid[1]) * ny + (A[2] - az + n[1] * 0.02) * nz; idx.push(...(o >= 0 ? [t[0], t[1], t[2]] : [t[0], t[2], t[1]])); } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); steps.add(g, scale3(W.albedo, 1.12), K.serpents);
    }
  };

  // --- A house: four walls, stone below and adobe above, a hipped roof ---
  const house = (B, id, r, front, y, { doors, door, eave = KA.eave, pitch = KA.pitch, stoneTo = KA.stone, hidden = null, key, thick = KA.room, jamb = false, light = false, palace = false, base = W.albedo, main = null, portal = false, back = [] }) => {
    const F = B.F, { s0, t0, s1, t1 } = box(r), C = turned(F, [[s0, t0], [s1, t0], [s1, t1], [s0, t1]]), Q = C.map((p) => F.at(...p)), D = Q.map((p, i) => dirOf(p, Q[(i + 1) % 4])), colour = scale3(base, tone(`${id}|c`, 0.06));
    const [NW, NT, NH, NY, ND, NA] = KA.niche, [cs, ct] = [(s0 + s1) / 2, (t0 + t1) / 2];
    // The walls go down to the lowest ground beside them: a neighbour's court may lie a terrace lower.
    const low = Math.min(y, ...C.flatMap((p, i) => [0.05, 0.5, 0.95].map((f) => { const q = C[(i + 1) % 4], s = lerp(p[0], q[0], f), t = lerp(p[1], q[1], f); return levelIn(B, s + (Math.abs(p[0] - q[0]) < 1e-6 ? 0.6 * Math.sign(s - cs) : 0), t + (Math.abs(p[1] - q[1]) < 1e-6 ? 0.6 * Math.sign(t - ct) : 0)); }))) - 0.7;
    for (let i = 0; i < 4; i++) {
      const a = C[i], b = C[(i + 1) % 4], side = Math.abs(a[0] - b[0]) < 1e-6 ? (a[0] === s0 ? 's0' : 's1') : a[1] === t0 ? 't0' : 't1', l = Math.hypot(b[0] - a[0], b[1] - a[1]), isFront = side === front;
      const mid = (k) => main && 2 * k + 1 === doors, rear = side === { s0: 's1', s1: 's0', t0: 't1', t1: 't0' }[front];
      const d = isFront ? Array.from({ length: doors }, (_, k) => { const size = mid(k) ? main : door; return { at: thick + ((l - 2 * thick) * (k + 0.5)) / doors, w: size.slice(0, 2), h: size[2], sill: y, jamb: jamb && !(portal && mid(k)), portal: portal && mid(k) }; }) : rear ? back.map((v) => ({ at: Math.abs(v - (side[0] === 't' ? a[0] : a[1])), w: door.slice(0, 2), h: door[2], sill: y, jamb: false })) : [];
      const n = Math.floor((l - 2 * thick - 0.4) / NA), free = Array.from({ length: Math.max(0, n) }, (_, k) => thick + 0.2 + ((l - 2 * thick - 0.4) * (k + 0.5)) / n).filter((s) => d.every((q) => Math.abs(q.at - s) > q.w[0] / 2 + NW / 2 + 0.25));
      const common = { a: Q[i], b: Q[(i + 1) % 4], prev: D[(i + 3) % 4], next: D[(i + 1) % 4], y0: y, thick, lo: 0.035, line: [low + 0.7, low + 0.7], out: side !== hidden, seed: id, cell: light ? 3.2 : 1.35 };
      wallRun(stone, { ...common, foot: [low, low], top: [y + stoneTo, y + stoneTo], doors: d, niches: (light ? [] : free).map((s) => ({ at: s, w: [NW, NT], h: NH, y: y + NY, depth: ND })), key, colour });
      const clay = (from, to, k, c) => wallRun(adobe, { ...common, foot: [y + from - 0.02, y + from - 0.02], top: [y + to, y + to], off: 0.03, cap: false, key: k, colour: c });
      if (palace) { clay(stoneTo, stoneTo + PAL.band, K.painted, scale3(PAL.plaster[1], tone(`${id}|b`, 0.06))); clay(stoneTo + PAL.band, eave + 0.12, K.painted, scale3(PAL.plaster[0], tone(`${id}|p`, 0.06))); } else clay(stoneTo, eave + 0.12, K.plaster, scale3(P.plaster, tone(`${id}|p`, 0.12)));
      for (const q of d) if (q.portal) coloured([Q[i][0] + D[i][0] * q.at, Q[i][1] + D[i][1] * q.at], D[i], q);
    }
    // The roof, its ridge along the longer side.
    const L = s1 - s0, T = t1 - t0, long = L >= T, len = Math.max(L, T), span = Math.min(L, T), p0 = F.at(s0, t0), e = long ? F.d : F.q, f = long ? F.q : F.d;
    const flip = cross(e, f) < 0, o = flip ? F.at(long ? s0 : s1, long ? t1 : t0) : p0; // the frame's z to the right of its x, as rotateY turns it
    const pl = { theta: Math.atan2(-e[1], e[0]), x: o[0], z: o[1] }, seed = Math.floor(rnd(`${id}|roof`) * 1e6), age = rnd(`${id}|age`), new_ = age < 0.45 ? 0.12 * age : age < 0.8 ? 0.4 + 0.2 * rnd(`${id}|b`) : 0.8 + 0.2 * rnd(`${id}|b`);
    const hue = new_ < 0.5 ? THATCH[0].map((v, k) => lerp(v, THATCH[1][k], new_ * 2)) : THATCH[1].map((v, k) => lerp(v, THATCH[2][k], new_ * 2 - 1));
    const shape = { length: len, span, eave, pitch: pitch * RAD * (0.95 + 0.1 * rnd(`${id}|pitch`)) }; // no two were raised quite alike
    const own = E('roof', 'Thatched roof', 'inferred', 'sancho1534', 'The houses of the city were thatched; pitch and form are a choice', { kind: 'roof' });
    roofs.add('roofs', SCENE_FRAME, lightRoof({ ...shape, wear: 1 - new_, seed: seed % 997, grain: light ? 1.8 : 1, ...(palace ? { thick: [PAL.thatch, PAL.thatch * 0.6], over: 0.65 } : {}) }).map((q) => { const r = place(q, pl); if (light) r.userData = { ...r.userData, maxEdge: 9 }; return r; }), scale3(hue, tone(`${id}|straw`, 0.09)), y, own);
    if (!light) roofs.add('timber', SCENE_FRAME, lightFrame({ ...shape, ...(palace ? { over: 0.65 } : {}) }).map((q) => place(q, pl)), TIMBER[0], y, own);
    count.houses++;
  };

  // --- Steps where a doorway joins two levels: on the lower side, against the wall ---
  const slabOf = (w, h, d, r) => (steps === SETS.centre.steps ? new THREE.BoxGeometry(w, h, d) : block(w, h, d, r));
  const flight = (p, n, inside, outside, reach, width) => { // n: outwards; reach: [outwards, inwards] from p to the wall's faces
    const d = inside - outside, N = Math.abs(d) < 0.28 ? 0 : Math.ceil(Math.abs(d) / 0.21) - 1;
    const o = d > 0 ? n : [-n[0], -n[1]], low = Math.min(inside, outside), high = Math.max(inside, outside), k0 = d > 0 ? reach[0] : reach[1];
    for (let i = 0; i < N; i++) { const y = low + (Math.abs(d) * (N - i)) / (N + 1), q = k0 + 0.32 * (i + 0.5); steps.add(placed(slabOf(width - 0.02 * i, y - low + 0.3, 0.33, 0.02), [p[0] + o[0] * q, p[1] + o[1] * q], [-o[1], o[0]], o, (y + low - 0.3) / 2), scale3(P.street.flag, tone(`step|${p[0].toFixed(1)}|${i}`)), K.step); }
    // The threshold over the wall's own depth, at the higher level.
    const m = (reach[0] - reach[1]) / 2, w = reach[0] + reach[1]; steps.add(placed(slabOf(width, high - low + 0.3, w, 0.01), [p[0] + n[0] * m, p[1] + n[1] * m], [-n[1], n[0]], n, (high + low - 0.3) / 2 + 0.005), P.street.flag, K.step);
  };

  /** The ground as it is drawn: the works' own levels, else the hillside. */
  const hill = (x, z) => g.heightAt(x, z), things = [];
  const ground = (x, z) => { const q = street(x, z); if (q.d < q.L.half) return q.y; return plazaGround(x, z, (a, b) => street(a, b).y, hill)?.y ?? g.heightAt(x, z); };
  // --- Where the hillside stands over a street that has no block on that side: a wall to hold it ---
  const BANKS = LINES.filter((L) => L.id !== 'loreto').flatMap((L) => [-1, 1].flatMap((side) => {
    const edge = row(L, side * L.half), out = [], all = []; let run = [];
    L.segs.forEach((seg, i) => { const n = Math.max(1, Math.round(seg.l / 4)); for (let k = i ? 1 : 0; k <= n; k++) { const f = k / n, m = scale3(left(seg.d), side), p = [lerp(edge[i][0], edge[i + 1][0], f), lerp(edge[i][1], edge[i + 1][1], f)], y = lerp(seg.a.y, seg.b.y, f), at = (o) => [p[0] + m[0] * o, p[1] + m[1] * o];
      const free = [0.4, 1.6, 3].every((o) => { const q = at(o); return !blockAt(...q) && !other(...q) && street(...q).L === L && !plazaGround(...q, () => 0); }), top = hill(...at(3)) - y; all.push({ p, y, free, top, s: seg.from + seg.l * f }); } });
    const flush = () => { if (run.length > 3) out.push(run); run = []; };
    all.forEach((q, i) => { const mean = (all[Math.max(0, i - 1)].top + q.top + all[Math.min(all.length - 1, i + 1)].top) / 3; if (q.free && mean > 0.8) run.push({ ...q, top: q.y + Math.min(LM.bank[0], mean + LM.bank[2]) }); else flush(); }); flush();
    // Towards its ends the wall runs down to the street, and the slope with it.
    for (const r of out) r.forEach((q, i) => { q.top = q.y + (q.top - q.y) * ([0.12, 0.45, 0.8][Math.min(i, r.length - 1 - i)] ?? 1); });
    return out.map((r) => ({ L, side, from: r[0].s, to: r.at(-1).s, points: side > 0 ? r : [...r].reverse() }));
  }));
  /** The head of such a wall beside the point nearest to (x, z) on its street, or null. */
  const bankAt = (q, x, z) => { for (const b of BANKS) { if (b.L !== q.L || q.s < b.from || q.s > b.to) continue; const g = q.L.segs.find((v) => q.s <= v.from + v.l) ?? q.L.segs.at(-1), m = left(g.d); if (Math.sign((x - g.a.p[0]) * m[0] + (z - g.a.p[1]) * m[1]) !== b.side) continue; const P_ = b.side > 0 ? b.points : [...b.points].reverse(), i = Math.max(1, P_.findIndex((v) => v.s >= q.s)); return lerp(P_[i - 1].top, P_[i].top, clamp((q.s - P_[i - 1].s) / (P_[i].s - P_[i - 1].s || 1), 0, 1)); } return null; };
  if (BANKS.length) console.log(`Walls that hold the slope beside a street: ${BANKS.map((b) => `${b.L.id} ${(b.to - b.from).toFixed(0)} m`).join(', ')}`);
  /** Ticcicocha: a rim of dressed blocks round standing water. */
  const pool = (F, k) => {
    const [s0, t0, s1, t1] = k.pool, h = LM.pool[2], rim = 0.45, y = k.y, up = [0, 1, 0], id = water.id(K.poolWater), v = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map((q) => { const p = F.at(...q); return water.vert([p[0], y + h - 0.14, p[1]], up, [0.03, 0.036, 0.03], id, [32768, 32768, 1500, 0]); }); water.tri(v[0], v[1], v[2]); water.tri(v[0], v[2], v[3]);
    for (const [a, b, c, d, u, n] of [[s0 - rim, t0 - rim, s1 + rim, t0, F.d, F.q], [s0 - rim, t1, s1 + rim, t1 + rim, F.d, F.q], [s0 - rim, t0, s0, t1, F.q, F.d], [s1, t0, s1 + rim, t1, F.q, F.d]]) { const along = c - a > d - b, L = along ? c - a : d - b, m = Math.round(L / 1.1); for (let i = 0; i < m; i++) { const f = (L * (i + 0.5)) / m, p = F.at(along ? a + f : (a + c) / 2, along ? (b + d) / 2 : b + f); steps.add(placed(block(L / m - 0.01, h + 0.5, rim, 0.03), p, u, n, y + h / 2 - 0.25), scale3(W.albedo, 1.1 * tone(`pool|${a.toFixed(0)}|${i}`, 0.1)), K.pool); } }
  };
  /** The round towers of the plaza (../round-tower.mjs). */
  const tower = (t, level) => {
    const Q = LM[t.kind], S = t.kind === 'sunturwasi', R = Q.inside / 2 + Q.thick, round_ = Array.from({ length: 12 }, (_, i) => level(t.at[0] + (R + 0.5) * Math.cos((i * Math.PI) / 6), t.at[1] + (R + 0.5) * Math.sin((i * Math.PI) / 6))), y = Math.max(...round_) + LM.tower.plinth[1], own = S ? { wall: K.sunturwasi, roof: K.sunturRoof } : { wall: K.qasanaTower, roof: K.qasanaRoof };
    const size = roundTower({ stone, floor, steps, roofs, frame: SCENE_FRAME }, { id: t.id, at: t.at, y, foot: Math.min(...round_) - 0.8, inside: Q.inside, wall: Q.wall, thick: Q.thick, lean: 0.035, pitch: S ? Math.atan((Q.clear - Q.wall) / (R - 0.035 * Q.wall)) : Q.pitch * RAD, over: Q.over, straw: PAL.thatch, wear: S ? 0.25 : 0.5, seed: 11 + t.id.length, hue: THATCH[1], door: LM.tower.door, facing: t.facing, window: LM.tower.window, windows: LM.tower.windows, plinth: [LM.tower.plinth[0], y - Math.min(...round_)], ceiling: S ? null : 3.6, spear: S ? Q.spear : null, keys: { ...own, floor: K.earthFloor, spear: K.spear }, colour: scale3(W.albedo, 1.1), earth: SOIL, timber: TIMBER[0], metal: [0.32, 0.2, 0.09], pole });
    { const l = Math.hypot(...t.facing), d = t.facing.map((v) => v / l), pw = LM.tower.plinth[0], out = [t.at[0] + d[0] * (R + pw + 0.8), t.at[1] + d[1] * (R + pw + 0.8)]; flight([t.at[0] + d[0] * R, t.at[1] + d[1] * R], d, y + 0.005, level(...out), [pw + 0.02, 0.2], LM.tower.door[0] + 0.5); }
    console.log(`Round tower ${t.id}: ${(2 * size.radius).toFixed(1)} m across, ${size.high.toFixed(1)} m high`);
  };
  /** Inca Roca's wall: the stretches of a block's street wall marked `fitted`, laid stone by stone round their corner (../megalith.mjs). `list`: their ends and doors, in the order of the block's walls. */
  const fitted = (B, list) => {
    const T = LM.fitted, ends = list.filter((q) => !q.door).sort((p, q) => p.i - q.i || p.s - q.s), n = B.ring.length;
    if (ends.some((q) => q.i === 0) && ends.some((q) => q.i === n - 1)) ends.sort((p, q) => ((p.i + 1) % n) - ((q.i + 1) % n) || p.s - q.s);
    const held = Math.max(...ends.map((q) => q.held)), head = held + T.over, line = ends.filter((q, k) => !k || Math.hypot(q.p[0] - ends[k - 1].p[0], q.p[1] - ends[k - 1].p[1]) > 0.5).map((q) => ({ p: q.p, foot: q.y, held })).reverse(); // the open air on the left
    const long = line.slice(1).reduce((v, q, k) => [...v, v.at(-1) + Math.hypot(q.p[0] - line[k].p[0], q.p[1] - line[k].p[1])], [0]);
    const holes = list.filter((q) => q.door).map((q) => { let s = 0, near = 9; line.slice(1).forEach((v, k) => { const o = line[k].p, d = dirOf(o, v.p), t = (q.p[0] - o[0]) * d[0] + (q.p[1] - o[1]) * d[1], off = Math.abs(cross([q.p[0] - o[0], q.p[1] - o[1]], d)); if (off < near && t > 0 && t < long[k + 1] - long[k]) { near = off; s = long[k] + t; } }); const foot = q.y; return { s, width: q.door.w, height: q.door.h, sill: Math.max(0, q.door.sill - foot), depth: 0, double: true, frame: 0.42, door: true }; });
    let best = null; const all = [];
    const look = { colour: T.albedo, tone: [0.8, 1.2], joint: T.joint[0], swell: 0, name: (q) => { if (q.corners) all.push(q.corners); const ok = !best && q.corners === 12 && q.size > 0.5 && q.size < 1.5 && q.mid[1] > held - 0.8 && q.mid[1] < held + 2.2; if (!ok) return null; best = q; return K.twelve; } }, M = mason(steps, look);
    M.pierced(`${B.id}|fitted`, line, { thick: W.thick, lean: 0.09, courses: T.courses, grade: 0.92, breast: T.over, bury: 0.7, back: true, key: K.fitted, steps: T.steps, great: 0.16, aspect: [0.95, 1.6], even: 0.3, rim: T.joint[1] }, holes, { colour: T.albedo, key: K.fitted });
    console.log(`Hatunrumiyoq: ${M.count} stones over ${long.at(-1).toFixed(0)} m, ${all.filter((v) => v > 8).length} with more than eight corners, ${all.filter((v) => v === 12).length} with twelve${best ? `; the marked one ${best.mid.map((v) => v.toFixed(1))}, ${best.size.toFixed(2)} m` : '; none marked'}; head ${head.toFixed(1)}`);
  };
  for (const B of BLOCKS) {
    ({ stone, adobe, steps, roofs } = SETS[B.light ? 'centre' : 'streets']);
    const F = B.F, n = B.ring.length, built = new Set(), through = B.ring.map(() => []);
    // --- Kanchas: their walls and houses ---
    for (const k of B.kanchas) {
      const royal = k.rank === 'palace', base = k.tone === 'green' ? W.albedo.map((v, i) => (v + LM.fitted.albedo[i] * 1.15) / 2) : W.albedo, [label, source, ref, more = {}] = (k.rank || B.id === 'amarukancha' || !B.light ? USE[k.use] : null) ?? [`House in the centre: ${B.label}`, 'mar2021', `${B.ref ? `${B.ref}. ` : ''}The street lines are today's, many of them Inca; the houses round their courts are laid out by rule`], key = E(`${B.id}|${k.use}|${k.rank ?? ''}`, label, 'inferred', source, ref, { pattern: 'coursed', ...more }), wallKey = E(`${B.id}|walls`, `Wall of a kancha in ${B.label}`, 'inferred', 'mar2021', 'The grid of kanchas and alleys; heights are a choice', { kind: 'wall', pattern: 'coursed' });
      const C = turned(F, [[k.rect[0], k.rect[1]], [k.rect[2], k.rect[1]], [k.rect[2], k.rect[3]], [k.rect[0], k.rect[3]]]), Q = C.map((p) => F.at(...p));
      for (let i = 0; i < 4; i++) {
        const a = C[i], b = C[(i + 1) % 4], side = Math.abs(a[0] - b[0]) < 1e-6 ? (a[0] === k.rect[0] ? 's0' : 's1') : a[1] === k.rect[1] ? 't0' : 't1', isDoor = k.doors_.includes(side), e = dirOf(Q[i], Q[(i + 1) % 4]), I = left(e);
        const [w0, w1, h] = P.door, gate = F.at(...(k.gates.find((v) => v.side === side)?.p ?? k.gate));
        if (k.ringAt[side]) { if (isDoor) through[k.ringAt[side].i].push({ p: gate, w: [w0, w1], h, jamb: royal, floor: k.y }); continue; }
        const name = [a, b].map((p) => p.map((v) => v.toFixed(1)).join()).sort().join('|'); if (built.has(name)) continue; built.add(name);
        const [thick, over] = KA.wall, L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = (p) => [p[0] - I[0] * thick / 2, p[1] - I[1] * thick / 2];
        // Levels on the far side, along the run.
        const far = Array.from({ length: 9 }, (_, j) => { const p = [lerp(Q[i][0], Q[(i + 1) % 4][0], j / 8), lerp(Q[i][1], Q[(i + 1) % 4][1], j / 8)], q = F.local(p[0] - I[0] * 0.7, p[1] - I[1] * 0.7); return levelIn(B, ...q); }), low = Math.min(k.y, ...far), high = Math.max(k.y, ...far.map((v) => Math.max(Math.min(v, k.y + 1.2), v - over + 0.7)));
        const doors = isDoor ? [{ at: (gate[0] - Q[i][0]) * e[0] + (gate[1] - Q[i][1]) * e[1], w: [w0, w1], h, jamb: royal, sill: 0 }] : [];
        if (isDoor) { const q = F.local(gate[0] - I[0] * 0.7, gate[1] - I[1] * 0.7), outside = levelIn(B, ...q); doors[0].sill = Math.max(outside, k.y); flight(gate, [-I[0], -I[1]], k.y, outside, [thick / 2, thick / 2], w0 + 0.3); }
        const D = [C[(i + 3) % 4], a, b, C[(i + 2) % 4]].map((p) => F.at(...p));
        wallRun(stone, { a: o(D[1]), b: o(D[2]), prev: dirOf(D[0], D[1]), next: dirOf(D[2], D[3]), y0: k.y, foot: [low - 0.6, low - 0.6], top: [high + over, high + over], line: [far[0] - 0.7, far[8] - 0.7], thick, lo: 0.03, li: 0.03, doors, key: wallKey, colour: scale3(base, tone(`${k.id}|${side}`, 0.05)), seed: k.id });
      }
      for (const h of k.houses) { const [a, b, c, d] = h.rect, run = h.front[0] === 's' ? d - b : c - a, back = { s0: 's1', s1: 's0', t0: 't1', t1: 't0' }[h.front]; house(B, `${k.id}|${h.id}`, h.rect, h.front, k.y, { doors: clamp(Math.round(run / 6), 1, 3), door: KA.door, hidden: k.ringAt[back] ? null : back, key, ...(royal ? { palace: true, door: PAL.door, jamb: true, eave: PAL.eave, stoneTo: PAL.stone, pitch: PAL.pitch, base } : { light: !!B.light }) }); }
      if (k.pool) pool(F, k);
    }
    for (const h of B.halls) {
      const side = sideOf(F, h.front), H = LM.hall, key = E(h.id, h.label, 'inferred', /Pizarro/.test(h.ref) ? 'pizarro1571' : 'mar2021', h.ref, { pattern: 'coursed', ...PALACES }), [a, b] = edgeOf(h.rect, side);
      house(B, h.id, h.rect, side, h.y, { doors: h.doors, door: H.door, main: H.main, portal: !!h.portal, jamb: true, eave: h.eave, pitch: h.pitch ?? P.hall[3], stoneTo: H.stone, thick: 0.95, palace: true, back: h.back ?? [], key });
      const n = F.d.map((v, k) => v * OUTWARD[side][0] + F.q[k] * OUTWARD[side][1]), len = Math.hypot(b[0] - a[0], b[1] - a[1]), sill = (p, m, w) => flight(p, m, h.y, B.natural(p[0] + m[0] * 0.6, p[1] + m[1] * 0.6), [0, 0.95], w + 0.3);
      for (let i = 0; i < h.doors; i++) { const f = (0.95 + ((len - 1.9) * (i + 0.5)) / h.doors) / len; sill(F.at(lerp(a[0], b[0], f), lerp(a[1], b[1], f)), n, 2 * i + 1 === h.doors ? H.main[0] : H.door[0] + 0.2); }
      const [c] = edgeOf(h.rect, { s0: 's1', s1: 's0', t0: 't1', t1: 't0' }[side]); for (const v of h.back ?? []) sill(F.at(...(side[0] === 't' ? [v, c[1]] : [c[0], v])), scale3(n, -1), H.door[0]);
    }
    for (const t of B.towers ?? []) tower({ ...t, at: F.at(...t.at), facing: scale3(F.q, B.id === 'qasana' ? 1 : -1) }, B.natural);
    // --- The wall on the streets ---
    const old_ = [];
    const order = turned(F, B.ring.map(([s, t]) => [s, t])), rev = order[0][0] !== B.ring[0][0] || order[0][1] !== B.ring[0][1], pt = (i) => { const j = ((i % n) + n) % n; return B.poly[rev ? n - 1 - j : j]; };
    for (let i = 0; i < n; i++) {
      const own = rev ? (((n - 2 - i) % n) + n) % n : i, w = B.walls[own], A = pt(i), Z = pt(i + 1), a = [A.x, A.z], b = [Z.x, Z.z], L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = dirOf(a, b), I = left(e), top = rev ? [w.top[1], w.top[0]] : w.top;
      if (w.open) continue;
      const openAt = (j) => { const m = ((j % n) + n) % n, o = rev ? (((n - 2 - m) % n) + n) % n : m; return !!B.walls[o].open; }, bare = [openAt(i - 1), openAt(i + 1)];
      const key = E(`${B.id}|${w.key}`, `Street wall of ${B.label}`, /inferred|choice|stands? under|buried/.test(w.ref) ? 'inferred' : 'sourced', /Squier/.test(w.ref) ? 'squier1877' : /Pizarro\)/.test(w.ref) ? 'pizarro1571' : 'mar2021', `${w.ref}. Its line is measured (OpenStreetMap)`, { kind: 'wall', pattern: 'coursed' });
      const inside = (s) => { const q = F.local(a[0] + e[0] * s + I[0] * 1.4, a[1] + e[1] * s + I[1] * 1.4); return levelIn(B, ...q); }, level = (s) => lerp(A.y, Z.y, s / L);
      const doors = [...(w.openings ?? []).map((q) => ({ at: rev ? L - q.at : q.at, ...(q.kind === 'door' ? { w: P.door.slice(0, 2), h: P.door[2] } : { w: P.gate.slice(0, 2), h: q.kind === 'service' ? 2.3 : P.gate[2], jamb: true, serpents: q.kind === 'portal' }) })), ...through[own].map((q) => ({ ...q, at: (q.p[0] - a[0]) * e[0] + (q.p[1] - a[1]) * e[1] }))]
        .map((q) => { const y = level(q.at), f = q.floor ?? inside(q.at); flight([a[0] + e[0] * q.at, a[1] + e[1] * q.at], [-I[0], -I[1]], f, y, [0, W.thick], q.w[0] + 0.3); return { ...q, sill: Math.max(y, f) }; });
      const [nw, nh] = W.niche, [sill, depth] = W.nicheSill, m = Math.floor((L - 2.4) / W.nicheApart), niches = B.id !== 'hatunkancha' ? [] : Array.from({ length: m }, (_, k) => { const at = 1.2 + ((L - 2.4) * (k + 0.5)) / m; return { at, w: [nw, nw * 0.85], h: nh, y: inside(at) + sill, depth }; })
        .filter((q) => doors.every((d) => Math.abs(d.at - q.at) > d.w[0] / 2 + 0.6) && q.y + nh < level(q.at) + lerp(top[0], top[1], q.at / L) - 0.35);
      // Long runs of niches rise with the floor by steps of their own: one sill to a stretch.
      count.niches += niches.length;
      const out = Array.from({ length: 12 }, (_, k) => { const s = (L * (k + 0.5)) / 12; return ground(a[0] + e[0] * s - I[0] * 1.5, a[1] + e[1] * s - I[1] * 1.5); }), open = street((a[0] + b[0]) / 2 - I[0] * 1.5, (a[1] + b[1]) / 2 - I[1] * 1.5).d > 4, drop = open ? Math.max(0, Math.max(A.y, Z.y) - Math.min(...out)) : 0;
      // Where the court inside lies higher than the wall reaches, the wall holds it up, in a stretch of its own.
      const head = (s) => level(s) + lerp(top[0], top[1], s / L), N = Math.max(4, Math.ceil(L / 1.5)), held = Array.from({ length: N }, (_, k) => inside((L * (k + 0.5)) / N)), cuts = [0];
      if (held.some((v, k) => v + 0.7 > head((L * (k + 0.5)) / N))) held.forEach((v, k) => { if (k && Math.abs(v - held[k - 1]) > 0.35 && (L * k) / N - cuts.at(-1) > 3 && L - (L * k) / N > 3) cuts.push((L * k) / N); });
      cuts.push(L);
      for (const q of doors) if (q.serpents) { const y = q.sill + q.h + 0.24, high = 0.66, lean = W.lean * (y + high / 2 - (A.y + Z.y) / 2), at = [a[0] + e[0] * q.at + I[0] * lean, a[1] + e[1] * q.at + I[1] * lean], out = [-I[0], -I[1]]; steps.add(placed(block(q.w[1] + 2, high, 0.6, 0.03), [at[0] + I[0] * 0.24, at[1] + I[1] * 0.24], e, out, y + high / 2 - 0.02), scale3(W.albedo, 1.08), K.serpents); serpents([at[0] + out[0] * 0.058, at[1] + out[1] * 0.058], e, out, y + high / 2); }
      // The stretch of fitted stones is laid by itself (below): the coursed wall stops at its ends.
      const old = w.fitted ? (rev ? [L - w.fitted[1], L - w.fitted[0]] : w.fitted).map((v) => (v < 0.5 ? 0 : v > L - 0.5 ? L : v)) : null;
      if (old) { for (let k = cuts.length - 1; k >= 0; k--) if (Math.abs(cuts[k] - old[0]) < 2 && cuts[k] !== 0 && cuts[k] !== L || Math.abs(cuts[k] - old[1]) < 2 && cuts[k] !== 0 && cuts[k] !== L) cuts.splice(k, 1); cuts.push(...old.filter((v) => !cuts.includes(v))); cuts.sort((p, q) => p - q);
        for (const s of old) old_.push({ i, s, p: [a[0] + e[0] * s, a[1] + e[1] * s], y: level(s), held: inside(clamp(s, 2.5, L - 2.5)) });
        for (const q of doors) if (q.at > old[0] && q.at < old[1]) old_.push({ i, s: q.at, door: q, p: [a[0] + e[0] * q.at, a[1] + e[1] * q.at], y: level(q.at) }); }
      for (let c = 0; c + 1 < cuts.length; c++) {
        const [s0, s1] = [cuts[c], cuts[c + 1]]; if (old && s0 >= old[0] - 0.01 && s1 <= old[1] + 0.01) continue; const first = !c, last = c + 2 === cuts.length, at = (s) => [a[0] + e[0] * s, a[1] + e[1] * s], within = (q) => q.at >= s0 && q.at < s1, moved = (q) => ({ ...q, at: q.at - s0 });
        const least = Math.max(0, ...held.map((v, k) => { const s = (L * (k + 0.5)) / N; return s > s0 && s < s1 ? v + 0.7 - head(s) : 0; }));
        wallRun(stone, { a: at(s0), b: at(s1), prev: first && !bare[0] ? dirOf([pt(i - 1).x, pt(i - 1).z], a) : null, next: last && !bare[1] ? dirOf(b, [pt(i + 2).x, pt(i + 2).z]) : null, ends: [first ? bare[0] : true, last ? bare[1] : true], y0: (A.y + Z.y) / 2, foot: [level(s0) - 1 - drop, level(s1) - 1 - drop], line: [level(s0) - drop, level(s1) - drop], top: [head(s0) + least, head(s1) + least], thick: W.thick, lo: W.lean, doors: doors.filter(within).map(moved), niches: niches.filter(within).map(moved), key, colour: W.albedo, seed: w.key + (c || '') });
      }
    }
    if (old_.length) fitted(B, old_);
    // --- The ground inside, a sheet cut at every wall's middle ---
    const lines = (k0, k1, i) => { const at = new Set([k0, k1]); for (const r of [...rects(B), ...(B.ways ?? [])]) { at.add(r.rect[i]); at.add(r.rect[i + 2]); } const q = [...at].filter((v) => v >= k0 && v <= k1).sort((p, r) => p - r).filter((v, j, all) => !j || v - all[j - 1] > 1e-6); return q.flatMap((v, j) => { if (j === q.length - 1) return [v]; const m = Math.max(1, Math.round((q[j + 1] - v) / 2.5)); return Array.from({ length: m }, (_, u) => lerp(v, q[j + 1], u / m)); }); };
    const rs = B.ring.map((p) => p[0]), rt = B.ring.map((p) => p[1]), S = lines(Math.min(...rs), Math.max(...rs), 0), T = lines(Math.min(...rt), Math.max(...rt), 1);
    // The block's ground in convex pieces: whole, or, round an inward corner, triangle by triangle; 0.45 m short of the street walls.
    const area = B.ring.reduce((m, p, i) => m + cross(p, B.ring[(i + 1) % n]), 0), convex = B.ring.every((p, i) => cross(dirOf(B.ring[(i + n - 1) % n], p), dirOf(p, B.ring[(i + 1) % n])) * Math.sign(area) > -1e-6);
    const pieces = convex ? [B.ring.map((_, i) => i)] : THREE.ShapeUtils.triangulateShape(B.ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
    const planesOf = (ids) => ids.map((a, i) => { const b = ids[(i + 1) % ids.length], p = B.ring[a], c = dirOf(p, B.ring[b]), m = [-c[1], c[0]], mid = ids.reduce((s, v) => [s[0] + B.ring[v][0] / ids.length, s[1] + B.ring[v][1] / ids.length], [0, 0]); return { p, m: scale3(m, Math.sign((mid[0] - p[0]) * m[0] + (mid[1] - p[1]) * m[1])), in_: (a + 1) % n === b ? (B.walls[a].open ? -0.02 : 0.45) : (b + 1) % n === a ? (B.walls[b].open ? -0.02 : 0.45) : 0 }; });
    const convexes = pieces.map(planesOf);
    const clip = (poly, planes) => planes.reduce((Q, { p, m, in_ }) => { const d = (q) => (q[0] - p[0]) * m[0] + (q[1] - p[1]) * m[1] - in_; return Q.flatMap((q, i) => { const r = Q[(i + 1) % Q.length], a = d(q), b = d(r), x = a / (a - b); return [...(a >= 0 ? [q] : []), ...((a >= 0) !== (b >= 0) ? [[lerp(q[0], r[0], x), lerp(q[1], r[1], x)]] : [])]; }); }, poly);
    for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < T.length; j++) {
      const mid = [(S[i] + S[i + 1]) / 2, (T[j] + T[j + 1]) / 2], r = rects(B).find((k) => contains(k.rect, ...mid)), way = !r && B.ways?.find((v) => contains(v.rect, ...mid));
      const y = (s, t) => (r ? r.y : way ? lerp(way.y[0], way.y[1], (s - way.rect[0]) / (way.rect[2] - way.rect[0])) : B.natural(...F.at(s, t))), key = r ? K.court : K.yard, id = floor.id(key);
      const seen = `${B.id}|${id}|${r ? r.id : way ? 'way' : ''}`;
      for (const planes of convexes) { const poly = clip([[S[i], T[j]], [S[i + 1], T[j]], [S[i + 1], T[j + 1]], [S[i], T[j + 1]]], planes); if (poly.length < 3) continue;
      const v = poly.map(([s, t]) => { const k = `${seen}|${s.toFixed(3)}|${t.toFixed(3)}`; if (weld.has(k)) return weld.get(k); const made = (() => { const [x, z] = F.at(s, t), Y = y(s, t), dx = (y(s + 0.5, t) - y(s - 0.5, t)), dz = (y(s, t + 0.5) - y(s, t - 0.5)), nn = [-dx * F.d[0] - dz * F.q[0], 1, -dx * F.d[1] - dz * F.q[1]], l = Math.hypot(...nn); return floor.vert([x, Y, z], r || way ? [0, 1, 0] : nn.map((c) => c / l), scale3(SOIL, 0.84 + 0.2 * noise(x / 6, z / 6, 3) + 0.1 * noise(x / 1.7, z / 1.7, 4)), id); })(); weld.set(k, made); return made; });
      for (let k = 1; k + 1 < v.length; k++) floor.tri(v[0], v[k], v[k + 1]); }
    }
  }

  ({ stone, adobe, steps, roofs } = SETS.streets);

  // --- The streets ---
  const ST = P.street;
  /** A street with a walled river down its middle: paths of small stones, flags at the walls, the river's walls, bed and water; or, in the plaza, a deck of slabs over it. */
  const canal = (L, R, P3, earth) => {
    const { width, deep, deck } = L.canal, h = L.half, ch = width / 2, up = [0, 1, 0], kb = 0.36, wet = PLAZA.bed, key = K[L.id.startsWith('saphi') ? 'saphi' : 'tullu'], col = scale3(W.albedo, 0.95);
    const D = (i, f) => lerp(deep[i], deep[i + 1], f), Q3 = (o, i, f, dy) => { const p = P3(o, i, f); p[1] += dy; return p; };
    L.segs.forEach((seg, i) => {
      const nu = Math.round(seg.l / 2.2), q = left(seg.d), fall = seg.b.y - deep[i + 1] < seg.a.y - deep[i] ? seg.d : scale3(seg.d, -1);
      for (const s of [-1, 1]) {
        const f = (u, v, y) => [u16((s > 0 ? 3 : 40) + (i * 7) % 60 + u * seg.l), clamp(Math.round((v * y + 0.3) * 100), 0, 32000), FAR, FAR];
        stone.grid(nu, Math.max(2, Math.round(deep[i] / 1.3)), (u, v) => { const y = D(i, u) + 0.35, lean = 0.05 * (1 - v) * y; return { p: Q3(s * (ch - lean), i, u, -y + 0.02 + v * (y - 0.02)), n: [-q[0] * s, 0.05, -q[1] * s], f: f(s > 0 ? u : 1 - u, v, y) }; }, col, key);
        if (deck) continue;
        floor.grid(nu, 1, (u, v) => ({ p: P3(s * (v ? h + 0.5 : ch + kb - 0.1), i, u, -0.015), n: up }), earth, K.cobble);
      }
      paved.grid(nu, 2, (u, v) => ({ p: Q3((v * 2 - 1) * ch, i, u, -D(i, u)), n: up }), scale3(ST.flag, 0.55), key);
      const F2 = [Math.round((fall[0] * 0.5 + 0.5) * FAR), Math.round((fall[1] * 0.5 + 0.5) * FAR), Math.round(0.06 * FAR), 0];
      water.grid(nu, 1, (u, v) => ({ p: Q3((v * 2 - 1) * (ch - 0.02), i, u, -D(i, u) + wet), n: up, f: F2 }), [0.03, 0.036, 0.03], K.water);
      const slabs = (o0, o1, len, k2, lift, colour) => { const n = Math.max(1, Math.round(seg.l / len)), id = paved.id(k2), joint = (k) => (k <= 0 ? 0 : k >= n ? 1 : (k + 0.5 * (rnd(`${L.id}|${o0}|${i}|${k}|j`) - 0.5)) / n); if (deck) { const v = [[o0, 0], [o1, 0], [o1, 1], [o0, 1]].map(([o, f]) => paved.vert(P3(o, i, f, lift - 0.03), up, scale3(colour, 0.4), id)); paved.tri(v[0], v[1], v[2]); paved.tri(v[0], v[2], v[3]); }; for (let k = 0; k < n; k++) { const j = 0.006 / seg.l, t = tone(`${L.id}|${o0}|${i}|${k}|t`, 0.17), a = joint(k) + j, b = joint(k + 1) - j, v = [[o0, a], [o1, a], [o1, b], [o0, b]].map(([o, f]) => paved.vert(P3(o, i, f, lift), up, scale3(colour, t), id)); paved.tri(v[0], v[1], v[2]); paved.tri(v[0], v[2], v[3]); } };
      if (deck) { const [len, thick] = PLAZA.deck, w = h + 0.3; for (const [a, b] of [[-w, -w / 3], [-w / 3, w / 3], [w / 3, w]]) slabs(a + 0.006, b - 0.006, len, K.deck, 0.014, ST.flag);
        // Its ends: the slabs' thickness, and the beams that carry them as far in as one sees.
        for (const e of [0, 1]) for (let k = 0; k < 6; k++) { const f = e ? 1 - (0.3 + k * 0.9) / seg.l : (0.3 + k * 0.9) / seg.l, p = P3(0, i, f, -thick - 0.14), a = [p[0] + q[0] * (ch + 0.5), p[2] + q[1] * (ch + 0.5)], b = [p[0] - q[0] * (ch + 0.5), p[2] - q[1] * (ch + 0.5)]; roofs.add('timber', SCENE_FRAME, [pole(new THREE.Vector3(a[0], 0, a[1]), new THREE.Vector3(b[0], 0, b[1]), 0.15)], TIMBER[0], p[1], K.deck); }
        for (const e of [0, 1]) { const p = P3(0, i, e, 0); steps.add(placed(block(2 * w, thick, 0.4, 0.02), [p[0] + seg.d[0] * (e ? -0.18 : 0.18), p[2] + seg.d[1] * (e ? -0.18 : 0.18)], q, seg.d, p[1] - thick / 2 + 0.005), ST.flag, K.deck); }
        return; }
      for (const s of [-1, 1]) { const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]); slabs(...z(ch - 0.04, ch + kb), 1.1, K.kerb, 0.012, ST.flag); slabs(...z(h - ST.flags[0], h + 0.05), ST.flags[1], K.flag, 0.012, ST.flag); }
    });
    // Slabs across where a lane comes down to the river.
    if (deck) return;
    for (const O of LINES) for (const [e, id] of (O.into ?? []).entries()) {
      if (id !== L.id) continue;
      const p = (e ? O.segs.at(-1).b : O.segs[0].a).p, at = street2(L, p), g = L.segs[at.i], q = left(g.d), n = 3, len = PLAZA.bridge / n;
      for (let k = 0; k < n; k++) { const s = (k - 1) * len; steps.add(placed(block(width + 1.3, 0.28, len - 0.02, 0.04), [at.p[0] + g.d[0] * s, at.p[1] + g.d[1] * s], q, g.d, at.y - 0.05), scale3(ST.flag, tone(`${L.id}|${O.id}|${k}`)), K.slab); }
    }
  };
  for (const L of LINES) {
    const h = L.half, fl = Math.min(ST.flags[0], h * 0.42), ch = ST.channel / 2, kb = ST.kerb, up = [0, 1, 0];
    const rows = new Map(), R = (o) => { if (!rows.has(o)) rows.set(o, row(L, o)); return rows.get(o); };
    const P3 = (o, i, f, dy = 0) => { const p = R(o)[i], q = R(o)[i + 1], x = lerp(p[0], q[0], f), z = lerp(p[1], q[1], f); return [x, lerp(L.segs[i].a.y, L.segs[i].b.y, f) + dy, z]; };
    const earth = ([x, , z]) => scale3(ST.cobble, 0.88 + 0.24 * noise(x / 3.1, z / 3.1, 5));
    if (L.canal) { canal(L, R, P3, earth); continue; }
    L.segs.forEach((seg, i) => {
      const nu = Math.round(seg.l / 2);
      for (const [o0, o1, dy] of [[-h - 0.5, -h + fl + 0.15, -0.015], [-h + fl, -ch - kb, 0], [ch + kb, h - fl, 0], [h - fl - 0.15, h + 0.5, -0.015], [-ch - kb - 0.15, -ch, -0.015], [ch, ch + kb + 0.15, -0.015]]) floor.grid(nu, 1, (u, v) => ({ p: P3(v ? o1 : o0, i, u, dy), n: up }), earth, K.cobble);
      // Flags and the channel's stones, each a slab with an open joint.
      const slabs = (o0, o1, len, key, lift, colour) => { const n = Math.round(seg.l / len), id = paved.id(key); let from = 0; for (let k = 0; k < n; k++) { const to = k === n - 1 ? 1 : (k + 1 + 0.35 * (rnd(`${L.id}|${o0}|${i}|${k}`) - 0.5)) / n, j = 0.006 / seg.l, t = tone(`${L.id}|${o0}|${i}|${k}|t`, 0.17), q = [[o0, from + j], [o1, from + j], [o1, to - j], [o0, to - j]].map(([o, f]) => paved.vert(P3(o, i, f, lift), up, scale3(colour, t), id)); paved.tri(q[0], q[1], q[2]); paved.tri(q[0], q[2], q[3]); from = to; } };
      slabs(-h - 0.05, -h + fl - 0.012, ST.flags[1], K.flag, 0.012, ST.flag); slabs(h - fl + 0.012, h + 0.05, ST.flags[1], K.flag, 0.012, ST.flag);
      slabs(-ch - kb, -ch, 0.8, K.kerb, 0.01, ST.flag); slabs(ch, ch + kb, 0.8, K.kerb, 0.01, ST.flag);
      const q = left(seg.d), [deep, wet] = ST.depth;
      for (const s of [-1, 1]) paved.grid(nu, 1, (u, v) => ({ p: P3(s * ch, i, u, v ? 0.01 : -deep), n: [-q[0] * s, 0, -q[1] * s] }), scale3(ST.flag, 0.8), K.kerb);
      paved.grid(nu, 1, (u, v) => ({ p: P3(v ? ch : -ch, i, u, -deep), n: up }), scale3(ST.flag, 0.6), K.kerb);
      const fall = seg.b.y < seg.a.y ? seg.d : scale3(seg.d, -1), f = [Math.round((fall[0] * 0.5 + 0.5) * FAR), Math.round((fall[1] * 0.5 + 0.5) * FAR), Math.round(0.3 * FAR), 0];
      water.grid(nu, 1, (u, v) => ({ p: P3(v ? ch : -ch, i, u, -deep + wet), n: up, f }), [0.03, 0.036, 0.03], K.water);
    });
  }
  // --- The far sides of the streets that have no block of their own ---
  for (const w of STREETS.sides) {
    const L = byId(w.street), key = E(w.key, w.top < 1.5 ? 'Parapet over the terraces' : 'Wall along the street', 'inferred', 'mar2021', w.ref, { kind: 'wall', pattern: 'coursed' }), pts = row(L, w.side * L.half), runs = [];
    L.segs.forEach((seg, i) => { const f0 = clamp((w.from - seg.from) / seg.l, 0, 1), f1 = clamp((L.length - w.to - seg.from) / seg.l, 0, 1); if (f1 - f0 < 0.02) return; const at = (f) => [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)]; runs.push({ a: at(f0), b: at(f1), ya: lerp(seg.a.y, seg.b.y, f0), yb: lerp(seg.a.y, seg.b.y, f1) }); });
    if (w.side < 0) { runs.reverse(); for (const r of runs) [r.a, r.b, r.ya, r.yb] = [r.b, r.a, r.yb, r.ya]; }
    runs.forEach((r, i) => { const d = dirOf(r.a, r.b), I = left(d), lows = [0.1, 0.4, 0.7, 1].map((f) => ground(lerp(r.a[0], r.b[0], f) + I[0] * 3, lerp(r.a[1], r.b[1], f) + I[1] * 3)), low = Math.min(r.ya, r.yb, ...lows) - 1;
      wallRun(stone, { a: r.a, b: r.b, prev: i ? dirOf(runs[i - 1].a, runs[i - 1].b) : null, next: i + 1 < runs.length ? dirOf(runs[i + 1].a, runs[i + 1].b) : null, y0: (r.ya + r.yb) / 2, foot: [low, low], line: [low, low].map((v, k) => (w.top < 1.5 ? v : k ? r.yb : r.ya)), top: [r.ya + w.top, r.yb + w.top], thick: w.thick, lo: W.lean, li: w.top < 1.5 ? W.lean : 0.03, ends: [!i, i + 1 === runs.length], key, colour: scale3(W.albedo, tone(w.key, 0.06)), seed: w.key }); });
  }

  buildPlaza({ stone, floor, paved, water, steps, near: (x, z) => street(x, z).y, hill, things });
  tower({ id: 'sunturwasi', kind: 'sunturwasi', at: LM.sunturwasi.at, facing: scale3(LM.sunturwasi.at, -1) }, sandAt);
  for (const { L, points } of BANKS) points.slice(1).forEach((q, i) => { const p = points[i], a = p.p, b = q.p; wallRun(stone, { a, b, prev: i ? dirOf(points[i - 1].p, a) : null, next: i + 2 < points.length ? dirOf(b, points[i + 2].p) : null, y0: [p.y, q.y], foot: [p.y - 0.7, q.y - 0.7], line: [p.y, q.y], top: [p.top, q.top], thick: LM.bank[1] + 0.8, lo: 0.09, inn: false, ends: [!i, i + 2 === points.length], cell: 2.4, key: K.bank, colour: scale3(W.albedo, tone(`${L.id}|bank`, 0.05)), seed: `${L.id}|bank` }); });
  const life = cuscoLife({ blocks: BLOCKS, street }); things.push(...life.plaza);

  // --- The ground round the works ---
  const design = (x, z) => {
    const B = blockAt(x, z); if (B && ringDistance(B.poly, x, z) > 0.05) { const [s, t] = B.F.local(x, z); return ringDistance(B.poly, x, z) < 0.6 ? { y: B.natural(x, z) - 0.05, use: 'yard' } : { y: Math.min(levelIn(B, s, t), B.natural(x, z)) - 0.55, use: 'under' }; }
    const q = street(x, z), held = bankAt(q, x, z);
    if (q.d < q.L.half + 0.1) return { y: q.y - (q.L.canal && q.d < Math.max(q.L.canal.width / 2 + 0.9, q.L.half - 0.9) ? q.deep + 0.7 : 0.3), use: 'under' };
    const [s, t] = R0.local(x, z), c = plazaGround(x, z, (a, b) => street(a, b).y, hill); if (c) return c.use === 'under' ? { ...c, y: c.y - 1.1 } : c;
    if (s > 141 && s < 164 && t > -54 && t < 104) return { y: PAMPA, use: 'pampa' };
    // Behind a wall that holds the slope the hill as it is, but no higher than the wall allows.
    if (held !== null) { const off = q.d - q.L.half; if (off < 0.65) return { y: q.y, use: 'yard' }; const y = hill(x, z), top = held - 0.3, more = Math.max(0, off - 1.4); return { y: clamp(y, top - more * 0.6, top + more * 0.45), use: 'bank' }; }
    return q.d < q.L.half + 2.4 && q.L.id !== 'loreto' ? { y: q.y, use: 'yard' } : null;
  };
  const KEYS = [null, K.yard, K.pampa, K.yard, K.grass], ID = { under: 1, yard: 1, pampa: 2, bank: 4 };
  // Cells that lie under the works' own ground altogether, with 5 m to spare for the patch's edge, need none of the patch's.
  const NS = NEAR.step, covered = (x, z) => { const B = blockAt(x, z); if (B) return true; const q = street(x, z); return q.d < q.L.half + 0.05 || plazaGround(x, z, () => 0)?.use === 'under'; }, known = new Map();
  const buried = (x, z) => { const i = Math.floor((x - NEAR.x0) / NS), j = Math.floor((z - NEAR.z0) / NS), k = `${i},${j}`; if (!known.has(k)) { let ok = true; for (let a = 0; a <= 7 && ok; a++) for (let b = 0; b <= 7 && ok; b++) ok = covered(NEAR.x0 + i * NS - 5.4 + ((NS + 10.8) * a) / 7, NEAR.z0 + j * NS - 5.4 + ((NS + 10.8) * b) / 7); known.set(k, ok); } return known.get(k); };
  const others = seam(other), byBuried = (x, z) => [-5.2, 0, 5.2].some((a) => [-5.2, 0, 5.2].some((b) => buried(x + a, z + b)));
  const patch = groundPatch({ terrain, rings: RINGS, margin: SHIFT, step: 0.75, edge: 5, designed: design, skip: (x, z) => other(x, z) || buried(x, z), rim: (x, z) => others(x, z) ?? (byBuried(x, z) ? { height: design(x, z)?.y ?? g.heightAt(x, z), normal: [0, 1, 0] } : null),
    colour: (x, z, L) => { const n = noise(x / 9, z / 9, 3) * 0.6 + noise(x / 2.3, z / 2.3, 4) * 0.4, base = terrain.albedoAt(x, z, 7.5, true); return L && L.use !== 'bank' ? { albedo: scale3(SOIL, 0.86 + 0.24 * n), id: ID[L.use] } : { albedo: base, id: 4 }; } });

  const holes = [...patch.holes, ...[...known].filter(([k, ok]) => ok).map(([k]) => { const [i, j] = k.split(',').map(Number), x0 = NEAR.x0 + i * NS, z0 = NEAR.z0 + j * NS; return { x0, x1: x0 + NS, z0, z1: z0 + NS }; })];
  console.log(`Cusco's streets: ${LINES.map((l) => `${l.id} ${l.length.toFixed(0)} m`).join(', ')}; ${count.houses} houses, ${count.niches} niches`);
  const common = { article: 'streets-of-cusco', evidence: 'inferred' }, col = (k) => roofs.build(k), thatch = roofs.build('roofs'), C = SETS.centre, thatch2 = C.roofs.build('roofs'), mesh = (M) => { const { features, ...r } = M.part(); return { ...r, features }; };
  const stoneLod = [{ far: 0, error: 0.004, light: 0.04 }, { far: 60, error: 0.03 }, { far: 220, error: 0.12 }, { far: 700, error: 0.45 }];
  const WALL = { surface: 'stone', collide: 'solid', footprint: 0.5, bias: 0.02, sky: 0.5, smooth: { radius: 1.8, vertical: 0.4 }, skyFootprint: 0.4, lod: stoneLod }, CLAY = { surface: 'plaster', collide: 'solid', footprint: 0.5, bias: 0.02, sky: 0.5, smooth: { radius: 1.8, vertical: 0.4 }, lod: stoneLod };
  // (The rays start 9 cm off the straw: the caps' and lumps' own few centimetres would throw hairs of shadow where the sun grazes a slope.)
  const ROOF = { tile: 50, surface: 'thatch', collide: 'solid', footprint: 1.25, bias: 0.09, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 },
    lod: [{ far: 0, error: 0.002, light: 0.01 }, { far: 16, error: 0.012, light: 0.03 }, { far: 45, error: 0.03 }, { far: 180, error: 0.1 }, { far: 650, error: 0.2 }] };
  // Tiles: what is flat or has few triangles goes in larger ones, or a view over the city takes a thousand draws.
  const parts = [
    { name: 'streets-walls', label: 'Walls of Cusco', ...common, ...mesh(stone), facing: Uint16Array.from(stone.fac), ...WALL, atlas: { texel: 0.22, k: 2, central: true } },
    { name: 'centre-walls', label: 'Walls of Cusco', ...common, ...mesh(C.stone), facing: Uint16Array.from(C.stone.fac), ...WALL, sky: 0.35, atlas: { texel: 0.34, k: 2, central: true } },
    { name: 'streets-adobe', tile: 250, label: 'Walls of Cusco', ...common, ...mesh(adobe), facing: undefined, ...CLAY, atlas: { texel: 0.14, k: 2, central: true } },
    { name: 'centre-adobe', tile: 250, label: 'Walls of Cusco', ...common, ...mesh(C.adobe), facing: undefined, ...CLAY, sky: 0.35, atlas: { texel: 0.28, k: 2, central: true } },
    { name: 'streets-floor', tile: 250, label: 'Streets and courts of Cusco', ...common, ...mesh(floor), collide: 'ground', footprint: 0.5, bias: 0.03, surface: 'earth', sky: 0.5, smooth: { radius: 2.4 }, sunTexture: { texel: 0.25, k: 2, up: 0.6 }, lod: [{ far: 0, error: 0.004, light: 0.05 }, { far: 120, error: 0.05 }, { far: 400, error: 0.2 }] },
    { name: 'streets-flags', tile: 250, label: 'Paving of the streets', ...common, ...mesh(paved), facing: Uint16Array.from(paved.fac), collide: 'ground', footprint: 0.3, bias: 0.03, surface: 'stone', sky: 0.4, sunTexture: { texel: 0.25, k: 2, up: 0.6 }, lod: [{ far: 0, error: 0.002, light: 0.05 }, { far: 90, error: 0.03 }] },
    { name: 'streets-water', tile: 250, label: 'Channels of the streets', ...common, ...mesh(water), facing: Uint16Array.from(water.fac), collide: false, footprint: 0.3, surface: 'stone', sky: 0.4 },
    { name: 'streets-steps', tile: 250, label: 'Steps to the doorways', ...common, ...steps.build(), collide: 'solid', footprint: 0.02, bias: 0.02, surface: 'stone', sky: 0.4 },
    { name: 'centre-steps', tile: 250, label: 'Steps to the doorways', ...common, ...C.steps.build(), collide: 'solid', footprint: 0.02, bias: 0.02, surface: 'stone', sky: 0.3, smooth: { radius: 1.2, cos: 0.99, offset: 0.03 } },
    { name: 'streets-ground', tile: 125, label: 'Ground beside the streets', ...common, geometry: patch.geometry, albedo: patch.albedo, features: { keys: KEYS, ids: patch.ids }, collide: 'ground', footprint: 0.3, bias: 0.05, surface: 'earth', sky: 0.4, sunTexture: { texel: 0.28, k: 2, up: 0.6 }, lod: [{ far: 0, error: 0.05, light: 0.08 }, { far: 120, error: 0.12 }, { far: 650, error: 0.5 }] },
    { name: 'streets-roofs', label: 'Thatched roofs of Cusco', ...common, ...thatch, lock: sharedByTiles(thatch.geometry, 50), ...ROOF, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.14, central: true } },
    { name: 'centre-roofs', label: 'Thatched roofs of Cusco', ...common, ...thatch2, lock: sharedByTiles(thatch2.geometry, 100), ...ROOF, tile: 100, sky: 0.35, sunTexture: { texel: 0.35, k: 3 }, atlas: { texel: 0.25, central: true } },
    { name: 'plaza-things', label: 'For the harvest feast on the plaza', ...common, ...thingsPart(things), collide: 'solid', footprint: 0.05, bias: 0.01, surface: 'plain', sky: 0.4, lod: [{ far: 30, error: 0.008 }, { far: 90, error: 0.03 }, { far: 260, error: 0.08 }] },
    { name: 'streets-timber', label: 'Roof frames of Cusco', ...common, ...col('timber'), collide: false, footprint: 0.05, bias: 0.01, sky: 0.25 },
    ...life.parts,
  ].filter((p) => p.geometry);
  for (const { geometry } of parts) { const nn = geometry.attributes.normal.array; for (let i = 0; i < nn.length; i += 3) if (!Number.isFinite(nn[i] + nn[i + 1] + nn[i + 2])) { nn[i] = 0; nn[i + 1] = 1; nn[i + 2] = 0; } }
  return { holes, parts };
}

const cellOf = (v, o) => o + (Math.floor((v - o) / NEAR.step) + 0.5) * NEAR.step;
/**
 * What a ground patch meets where another's cells (`other`, asked at their middles) begin: Intipampa, level. It holds
 * over the band in which a patch turns into its neighbour (edge, 5 m), or the elevation model would show through there.
 */
export const seam = (other) => (x, z) => ([-5.2, -0.2, 0.2, 5.2].some((a) => [-5.2, -0.2, 0.2, 5.2].some((b) => other(cellOf(x + a, NEAR.x0), cellOf(z + b, NEAR.z0)))) && ((q) => q[0] > 115 && q[0] < 185 && q[1] > -64 && q[1] < 100)(R0.local(x, z)) ? { height: PAMPA, normal: [0, 1, 0] } : null);
