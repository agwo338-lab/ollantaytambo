// Haukaypata and Kusipata, the double plaza of Cusco (data/sites/cusco/plan/centre.json, written by
// tools/cusco/centre.py; parameters and evidence params/sites/cusco/plaza.js): its sand with flags along the
// buildings, the deck over the Saphi, the stepped platform, the round stone in its basin, the terrace before the great
// hall, the wall round Kusipata, and the terraces between Amarukancha and the river. The pieces go into the meshes of
// the streets (./cusco-streets.mjs), whose sheets and patch they join.

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SITE_DATA } from '../../../src/shared/config.js';
import { LANDCOVER, values } from '../../../src/shared/params/index.js';
import { CU_PLAZA } from '../../../src/shared/params/sites/cusco/plaza.js';
import { CU_QORIKANCHA } from '../../../src/shared/params/sites/cusco/qorikancha.js';
import { CU_STREETS } from '../../../src/shared/params/sites/cusco/streets.js';
import { dirOf, left, wallRun } from '../coursed-wall.mjs';
import { block, placed } from '../dry-stone.mjs';
import { inRing, ringDistance } from '../features.mjs';
import * as objects from '../life/objects.mjs';
import { basket } from '../life/tasks.mjs';
import { rnd } from '../llaqta/ashlar.mjs';
import { noise } from '../town/lightRoof.mjs';
import { place } from '../village/things.mjs';

export const CENTRE = JSON.parse(readFileSync(`${SITE_DATA}/plan/centre.json`, 'utf8'));
const P = values(CU_PLAZA), S = values(CU_STREETS), GOLD = values(CU_QORIKANCHA).gold.f0, SOIL = values(LANDCOVER).albedo.bareSoil, Z = CENTRE.plaza;
const lerp = (a, b, t) => a + (b - a) * t, scale3 = (a, k) => a.map((v) => v * k), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mid = (a, b, f) => a.map((v, i) => lerp(v, b[i], f));
const ringOf = (r) => r.map(([x, z]) => ({ x, z }));

// --- Levels ------------------------------------------------------------------------------------------------------------
const SAMPLES = [Z.haukaypata, Z.kusipata].flatMap((R) => R.flatMap((a, i) => { const b = R[(i + 1) % R.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); return Array.from({ length: n }, (_, k) => mid(a, b, k / n)); }));
/** The plaza's level: smooth between the levels along its edges. */
export const sandAt = (x, z) => { let w = 0, y = 0; for (const [a, b, c] of SAMPLES) { const k = 1 / ((a - x) ** 2 + (b - z) ** 2 + 0.05) ** 1.5; w += k; y += k * c; } return y / w; };
const SAND = Z.sand.map(ringOf), STAGE = ringOf(Z.stage.ring), FILLS = CENTRE.fills.map(ringOf), KUSI = ringOf(Z.kusipata), T = CENTRE.terraces, N = T.top.length, TREADS = 4;
const CELLS = T.top.slice(1).map((b, i) => ({ i, ring: ringOf([T.top[i], b, T.foot[i + 1], T.foot[i]]) }));
/** A point of the terraces: i along, f from the top (0) to the river's path (1). */
const onSlope = (i, f) => { const p = mid(T.top[i], T.foot[i], f); return [p[0], p[1]]; };
const treadAt = (u, k) => { const i = clamp(Math.floor(u), 0, N - 2), a = mid(T.top[i], T.top[i + 1], u - i)[2], b = mid(T.foot[i], T.foot[i + 1], u - i)[2]; return lerp(a, b, (k + 1) / TREADS); };
function terrace(x, z) {
  const c = CELLS.find((q) => inRing(q.ring, x, z)); if (!c) return null;
  const { i } = c, away = (a, b) => { const d = dirOf(a, b); return Math.abs((x - a[0]) * d[1] - (z - a[1]) * d[0]); }, up = away(T.top[i], T.top[i + 1]), down = away(T.foot[i], T.foot[i + 1]), l = Math.hypot(T.top[i][0] - T.top[i + 1][0], T.top[i][1] - T.top[i + 1][1]) || 1;
  const d = dirOf(T.top[i], T.top[i + 1]), u = clamp(((x - T.top[i][0]) * d[0] + (z - T.top[i][1]) * d[1]) / l, 0, 1), k = Math.min(TREADS - 1, Math.floor((up / (up + down)) * TREADS));
  return treadAt(i + u, k);
}
/** The head of the wall round Kusipata at a point of it: about level with the slope behind. */
const westTop = (x, z, hill) => { const s = sandAt(x, z); return clamp(hill(x, z) + 0.35, s + 1.1, s + P.west[0] + 1); };
/** The ground of the plaza's works at (x, z): { y, use } or null; `use` 'under' where a sheet of their own covers it. */
export function plazaGround(x, z, near = null, hill = null) {
  if (SAND.some((r) => inRing(r, x, z))) return { y: sandAt(x, z), use: 'under' };
  if (inRing(STAGE, x, z)) return { y: Z.stage.y, use: 'under' };
  const t = terrace(x, z); if (t !== null) return { y: t, use: 'under' };
  if (near && FILLS.some((r) => inRing(r, x, z))) return { y: near(x, z), use: 'under' };
  // Behind Kusipata's wall the slope is filled up to its head, or cut back to it.
  const d = hill ? ringDistance(KUSI, x, z) : 99; if (d > 9) return null;
  if (d < 1) return { y: sandAt(x, z), use: 'under' }; // under the wall's thickness
  const y = hill(x, z), top = westTop(x, z, hill) - 0.12, bank = Math.max(0, d - 1.2), at = clamp(y, top - bank * 0.6, top + bank * 0.45);
  return at === y ? null : { y: at, use: 'bank' };
}

// --- Sheets ------------------------------------------------------------------------------------------------------------
/** A level or gently falling ground over a ring of points, its triangles no longer than `size`. */
export function sheet(M, ring, level, entry, colour, size = 6) {
  const id = M.id(entry), known = new Map(), V = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const vert = ([x, z]) => { const k = `${x.toFixed(3)}|${z.toFixed(3)}`; if (!known.has(k)) { const h = 0.6, y = level(x, z), n = [level(x - h, z) - level(x + h, z), 2 * h, level(x, z - h) - level(x, z + h)], l = Math.hypot(...n); known.set(k, M.vert([x, y, z], n.map((v) => v / l), colour([x, y, z]), id)); } return known.get(k); };
  const cut = (a, b, c, deep = 0) => { // the longest side first, so that neighbours split the sides they share alike
    const L = [[a, b, c], [b, c, a], [c, a, b]].map((q) => ({ q, l: Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) })).sort((p, q) => q.l - p.l)[0];
    if (L.l <= size || deep > 24) { M.tri(vert(a), vert(b), vert(c)); return; }
    const [p, q, r] = L.q, m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; cut(p, m, r, deep + 1); cut(m, q, r, deep + 1);
  };
  for (const t of THREE.ShapeUtils.triangulateShape(V, [])) cut(...t.map((i) => ring[i]));
}

const E = (key, label, evidence, source, ref, extra = {}) => ({ key: `cusco-plaza:${key}`, label, kind: 'building', evidence, source, ref, article: 'haukaypata', ...extra });
const K = {
  sand: E('sand', 'Sand of Haukaypata and Kusipata', 'sourced', 'mar2021', 'Sand from the coast up to two and a half spans deep, with figures and vessels of gold and silver buried in it (Polo de Ondegardo, who had it taken out in 1559)', { kind: 'ground', pattern: 'trodden' }),
  margin: E('margin', 'Flags along the edge of the plaza', 'inferred', 'sancho1534', 'Sancho saw the plaza "paved with small stones", Polo sand: drawn as sand with a paved edge', { kind: 'road', pattern: 'pecked' }),
  deck: E('deck', 'Deck over the Saphi', 'inferred', 'garcilaso1609', 'The stream that parts the two plazas "was covered with thick beams and great slabs over them" (Garcilaso VII, 11)', { kind: 'bridge', pattern: 'pecked' }),
  ushnu: E('ushnu', 'Stepped platform (ushnu)', 'inferred', 'mar2021', 'A platform with a stair stood near the middle of the plaza (p. 98); place, size and the number of its tiers are inferred or a choice', { kind: 'building', pattern: 'coursed' }),
  floor: E('ushnu-floor', 'Stepped platform (ushnu)', 'inferred', 'mar2021', 'Its floors and stair', { kind: 'building', pattern: 'pecked' }),
  idol: E('stone', 'Round stone cased in gold', 'sourced', 'pizarro1571', '"A round stone they had for an idol", with a cover of gold and at night a round hut of mats (P. Pizarro, an eyewitness); its form and place are inferred', { kind: 'object', pattern: 'metal' }),
  basin: E('basin', 'Basin about the round stone', 'sourced', 'pizarro1571', '"A small pool made round it", drained by pipes underground; maize beer was poured into it', { kind: 'water', pattern: 'pecked' }),
  water: E('basin-water', 'Water in the basin', 'inferred', 'pizarro1571', 'What the basin held in May is not reported', { kind: 'water', pattern: 'river' }),
  drain: E('drain', 'Slabs over the drain', 'inferred', 'pizarro1571', 'The basin drained underground; that the drain ran to the Saphi is inferred', { kind: 'water', pattern: 'pecked' }),
  stage: E('stage', 'Terrace before the great hall', 'inferred', 'mar2021', 'Raised ground on the plaza\'s north-east side; its height and depth are inferred from the lie of the land', { kind: 'wall', pattern: 'coursed' }),
  stageFloor: E('stage-floor', 'Terrace before the great hall', 'inferred', 'mar2021', 'Trodden earth', { kind: 'ground', pattern: 'trodden' }),
  stair: E('stairs', 'Stairs to the terrace', 'choice', null, 'Three, along the front', { kind: 'stairs', pattern: 'pecked' }),
  west: E('west', 'Wall round Kusipata', 'inferred', 'mar2021', 'Where the slope rises beyond the plaza; its line follows today\'s square', { kind: 'wall', pattern: 'coursed' }),
  terrace: E('terraces', 'Terraces over the Saphi', 'inferred', 'mar2021', 'About four terraces of some 3 m stepped down from the street to the river for about 500 m (p. 99); their lines are inferred', { kind: 'wall', pattern: 'coursed' }),
  field: E('fields', 'Cut maize on the terraces', 'choice', null, 'What grew here is not reported', { kind: 'field', pattern: 'stubble' }),
  jar: E('jars', 'Jars of maize beer for the harvest feast', 'inferred', 'cobo1653', 'In the month that answers to May the maize was brought in and stored with the feast of Aymoray (XIII, 27); beer was poured into the basin in the plaza (P. Pizarro). That the jars stood here in rows is a choice', { kind: 'object' }),
  cobs: E('cobs', 'Baskets of maize', 'inferred', 'cobo1653', 'Maize carried in from the fields "dancing with songs" at the feast of Aymoray; the place is a choice', { kind: 'object' }),
  fill: E('yard', 'Open ground between the blocks', 'choice', null, 'Packed earth', { kind: 'ground', pattern: 'trodden' }),
};

const random = (seed) => { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** M: { stone, floor, paved, water } meshes, steps: a collector; near(x, z): the nearest street's level. */
export function buildPlaza({ stone, floor, paved, water, steps, near, hill, things }) {
  const FLAG = S.street.flag, W = S.wall, up = [0, 1, 0], tone = (id, k = 0.12) => 1 - k + 2 * k * rnd(id);
  const grain = (c, k = 0.2) => ([x, , z]) => scale3(c, 1 - k / 2 + k * noise(x / 7, z / 7, 11) + 0.5 * k * (noise(x / 1.6, z / 1.6, 12) - 0.5));
  for (const r of Z.sand) sheet(floor, r, (x, z) => sandAt(x, z) - 0.02, K.sand, grain(P.sand, 0.16));
  for (const r of CENTRE.fills) sheet(floor, r, (x, z) => near(x, z) - 0.03, K.fill, grain(SOIL));
  sheet(floor, Z.stage.ring, () => Z.stage.y, K.stageFloor, grain(SOIL));

  // Flags along the buildings: slabs in rows beside a line, on the plaza's side of it (to its right).
  const slab = (M, a, d, len, wide, y, key, id) => { const q = [-d[1], d[0]], j = 0.008, c = scale3(FLAG, tone(id, 0.17)), f = M.id(key), v = [[j, 0], [len - j, 0], [len - j, wide - j], [j, wide - j]].map(([s, t]) => { const p = [a[0] + d[0] * s + q[0] * t, a[1] + d[1] * s + q[1] * t]; return M.vert([p[0], y(p[0], p[1]), p[1]], up, c, f); }); M.tri(v[0], v[1], v[2]); M.tri(v[0], v[2], v[3]); };
  const margin = (a, b, id) => { const [rows, wide, long] = P.margin, d = dirOf(a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / long), q = [-d[1], d[0]]; for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) slab(paved, [a[0] + (d[0] * L * k) / n + q[0] * r * wide, a[1] + (d[1] * L * k) / n + q[1] * r * wide], d, L / n, wide, (x, z) => sandAt(x, z) + 0.012, K.margin, `${id}|${r}|${k}`); };
  const H = Z.haukaypata; margin(H[0], H[1], 'nw'); margin(H[2], H[3], 'ne'); margin(H[6], H[7], 'se'); margin(H[8], H[9], 'amaru');

  // The terrace before the great hall, and its stairs.
  const R = Z.stage.ring, sideWall = (a, b, prev, next, key, top, foot, id) => wallRun(stone, { a, b, prev, next, y0: foot, foot: foot.map((v) => v - 0.7), line: foot, top, thick: 0.9, lo: 0.08, inn: false, key, colour: scale3(W.albedo, tone(id, 0.05)), seed: id });
  const yS = (p) => sandAt(p[0], p[1]), up_ = Z.stage.y + 0.02; sideWall(R[0], R[1], null, dirOf(R[1], R[2]), K.stage, [up_, up_], [yS(R[0]), yS(R[1])], 'stage'); sideWall(R[1], R[2], dirOf(R[0], R[1]), null, K.stage, [up_, up_], [yS(R[1]), yS(R[2])], 'stage-e');
  const flight = (at, d, out, from, to, width, tread, key, id) => { // steps down from `at` (the head's edge) along `out`
    const n = Math.max(1, Math.round((to - from) / 0.2)), r = (to - from) / n; for (let k = 1; k < n; k++) { const y = to - k * r, s = tread * (k - 0.5), h = y - from + 0.35; steps.add(placed(block(width - 0.01 * k, h, tread + 0.01, 0.02), [at[0] + out[0] * s, at[1] + out[1] * s], d, out, y - h / 2), scale3(FLAG, tone(`${id}|${k}`)), key); } };
  { const d = dirOf(R[0], R[1]), out = [-d[1], d[0]], L = Math.hypot(R[1][0] - R[0][0], R[1][1] - R[0][1]); for (const f of [0.28, 0.55, 0.82]) { const p = [R[0][0] + d[0] * L * f, R[0][1] + d[1] * L * f]; flight(p, d, out, sandAt(p[0] + out[0] * 2, p[1] + out[1] * 2), Z.stage.y, P.stage[0], P.stage[1], K.stair, `stage|${f}`); } }

  // The stepped platform, square to the plaza's long side, its stair towards the temple of the Sun.
  { const U = P.ushnu, d = dirOf(R[0], R[1]), q = [-d[1], d[0]], c = U.at, at = (s, t) => [c[0] + d[0] * s + q[0] * t, c[1] + d[1] * s + q[1] * t], y0 = sandAt(...c), low = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => sandAt(...at(s * 8, t * 8))));
    U.tiers.forEach((w, i) => { const h = w / 2, base = i ? y0 + i * U.rise : low, top = y0 + (i + 1) * U.rise, C = [[-h, -h], [-h, h], [h, h], [h, -h]].map(([s, t]) => at(s, t)), D = C.map((p, k) => dirOf(p, C[(k + 1) % 4])), turn = D[0][0] * D[1][1] - D[0][1] * D[1][0] > 0 ? C : [...C].reverse(), G = turn.map((p, k) => dirOf(p, turn[(k + 1) % 4]));
      const cw = (() => { const m = left(G[0]), p = mid(turn[0], turn[1], 0.5); return (c[0] - p[0]) * m[0] + (c[1] - p[1]) * m[1] > 0; })(), O = cw ? turn : [...turn].reverse(), F = O.map((p, k) => dirOf(p, O[(k + 1) % 4]));
      for (let k = 0; k < 4; k++) wallRun(stone, { a: O[k], b: O[(k + 1) % 4], prev: F[(k + 3) % 4], next: F[(k + 1) % 4], y0: base, foot: [base - 0.5, base - 0.5], line: [base - 0.3, base - 0.3], top: [top, top], thick: 0.8, lo: 0.07, inn: false, key: K.ushnu, colour: scale3(W.albedo, 1.06), seed: `ushnu|${i}` });
      const inner = h - 0.75, n = Math.round((2 * inner) / 0.95), s = (2 * inner) / n; slab(paved, at(-inner, -inner), d, 2 * inner, 2 * inner, () => top - 0.03, K.floor, `ushnu|${i}`); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const p = at(-inner + a * s, -inner + b * s), hidden = i < 2 && Math.abs(-inner + (a + 0.5) * s) < U.tiers[i + 1] / 2 - 1 && Math.abs(-inner + (b + 0.5) * s) < U.tiers[i + 1] / 2 - 1; if (!hidden) slab(paved, p, d, s, s, () => top - 0.004, K.floor, `ushnu|${i}|${a}|${b}`); } });
    const [w, per, tread] = U.stair, H3 = U.tiers.length * U.rise, h = U.tiers.at(-1) / 2 - 0.1, n = U.tiers.length * per; flight(at(h, 0), q, d, y0 - 0.02, y0 + H3, w, Math.max(tread, (U.tiers[0] / 2 + 0.15 - h) / (n - per)), K.floor, 'ushnu'); }

  // The round stone in its basin, and the slabs over the drain to the river.
  { const [h, r, rb, wet] = P.stone.size, c = P.stone.at, y = sandAt(...c), prof = [[0, 0], [1, 0], [1.02, 0.35], [0.93, 0.62], [0.74, 0.84], [0.42, 0.97], [0, 1]].map(([a, b]) => new THREE.Vector2(a * r, b * h)), g = new THREE.LatheGeometry(prof, 28); g.translate(c[0], y - 0.05, c[1]); steps.add(g, GOLD, K.idol);
    for (let k = 0; k < 8; k++) { const a = ((k + 0.5) * Math.PI) / 4, out = [Math.cos(a), Math.sin(a)], w = 2 * (rb + 0.4) * Math.tan(Math.PI / 8); steps.add(placed(block(w - 0.012, 0.75, 0.42, 0.03), [c[0] + out[0] * (rb + 0.2), c[1] + out[1] * (rb + 0.2)], [-out[1], out[0]], out, y + 0.05), scale3(FLAG, tone(`basin|${k}`)), K.basin); }
    const w = water.id(K.water), o = water.vert([c[0], y - 0.05 + wet, c[1]], up, [0.03, 0.036, 0.03], w, [32768, 32768, 1500, 0]), e = Array.from({ length: 16 }, (_, k) => water.vert([c[0] + (rb + 0.1) * Math.cos((k * Math.PI) / 8), y - 0.05 + wet, c[1] + (rb + 0.1) * Math.sin((k * Math.PI) / 8)], up, [0.03, 0.036, 0.03], w, [32768, 32768, 1500, 0])); for (let k = 0; k < 16; k++) water.tri(o, e[k], e[(k + 1) % 16]);
    const d = dirOf(R[0], R[1]), q = [-d[1], d[0]], a = Z.haukaypata[0], b = Z.haukaypata.at(-1), e2 = dirOf(a, b), run = ((a[0] - c[0]) * e2[1] - (a[1] - c[1]) * e2[0]) / (q[0] * e2[1] - q[1] * e2[0]) - 3.6 - rb - 0.5, n = Math.round(run / 0.9);
    for (let k = 0; k < n; k++) { const s = rb + 0.45 + (run * k) / n; slab(paved, [c[0] + q[0] * s + d[0] * 0.35, c[1] + q[1] * s + d[1] * 0.35], q, run / n, 0.7, (x, z) => sandAt(x, z) + 0.014, K.drain, `drain|${k}`); } }

  // The wall round Kusipata, its head following the slope behind, with steps up where the ways go out.
  { const Q = [...Z.kusipata.slice(1), Z.kusipata[0]], gap = P.west[1], runs = [];
    // Both ends stop at the deck's edge, short of the river's middle where the ring turns.
    const short = (p, q) => mid(p, q, 3.9 / Math.hypot(q[0] - p[0], q[1] - p[1])); [Q[0], Q[Q.length - 1]] = [short(Q[0], Q[1]), short(Q.at(-1), Q.at(-2))];
    for (let i = 0; i + 1 < Q.length; i++) { const a = Q[i], b = Q[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9)); for (let k = 0; k < n; k++) runs.push([mid(a, b, k / n), mid(a, b, (k + 1) / n)]);
      if (P.ways.includes(i)) { const p = mid(a, b, 0.5), d = dirOf(a, b); flight([p[0], p[1]], d, scale3(left(d), -1), p[2], westTop(p[0], p[1], hill) - 0.05, gap, 0.36, K.stair, `west|${i}`); } }
    const D = runs.map(([a, b]) => dirOf(a, b)), top = (p) => westTop(p[0], p[1], hill);
    runs.forEach(([a, b], i) => wallRun(stone, { a, b, prev: D[i - 1] ?? null, next: D[i + 1] ?? null, y0: [a[2], b[2]], foot: [a[2] - 0.6, b[2] - 0.6], line: [a[2], b[2]], top: [top(a), top(b)], thick: 1.6, lo: 0.08, inn: false, ends: [!i, i === runs.length - 1], cell: 2.4, key: K.west, colour: W.albedo, seed: 'west' })); }

  // For the harvest feast: jars of maize beer in rows before the terrace, baskets of cobs beside the platform.
  { const rand = random(1520), d = dirOf(R[0], R[1]), q = [-d[1], d[0]], turn = Math.atan2(-q[0], q[1]), put = (list, x, z, key, a = turn) => { for (const g of place(list, x, sandAt(x, z) - 0.02, z, a + 0.5 * (rand() - 0.5))) things.push({ g, key }); }, at = (s, t) => [R[0][0] + d[0] * s + q[0] * t, R[0][1] + d[1] * s + q[1] * t];
    for (const [s0, n] of P.jars) for (let k = 0; k < 2 * n; k++) { const p = at(s0 + 0.95 * (k % n) + 0.12 * rand(), 13 + 1.1 * Math.floor(k / n) + 0.15 * rand()); put(objects.urpu(0.78 + 0.2 * rand(), rand, 12).map((g) => g.rotateX(-0.08)), ...p, K.jar); }
    const c = P.ushnu.at, h = P.ushnu.tiers[0] / 2 + 1; for (let k = 0; k < P.baskets; k++) { const s = -5.5 + 1.05 * (k % 11) + 0.2 * rand(), t = h + 0.95 * Math.floor(k / 11) + 0.2 * rand(); put(basket(rand, 'cobs').map((g) => g.scale(1.35, 1.35, 1.35)), c[0] + d[0] * s + q[0] * t, c[1] + d[1] * s + q[1] * t, K.cobs, 6.28 * rand()); } }

  // The terraces over the river: a wall below each tread, the treads stubble.
  { const at = (i, k) => onSlope(i, k / TREADS), id = 'terrace', yOf = (i, k) => treadAt(i, k);
    for (let k = 1; k < TREADS; k++) for (let i = 0; i + 1 < N; i++) { const a = at(i, k), b = at(i + 1, k); wallRun(stone, { a, b, prev: i ? dirOf(at(i - 1, k), a) : null, next: i + 2 < N ? dirOf(b, at(i + 2, k)) : null, y0: [yOf(i, k), yOf(i + 1, k)], foot: [yOf(i, k) - 0.6, yOf(i + 1, k) - 0.6], line: [yOf(i, k), yOf(i + 1, k)], top: [yOf(i, k - 1) + 0.03, yOf(i + 1, k - 1) + 0.03], thick: 0.75, lo: 0.09, inn: false, cell: 2.4, key: K.terrace, colour: scale3(W.albedo, tone(`${id}|${k}`, 0.05)), seed: `${id}|${k}` }); }
    for (let k = 0; k < TREADS; k++) floor.grid(N - 1, 3, (u, v) => { const s = u * (N - 1), i = Math.min(N - 2, Math.floor(s)), p = mid(at(i, k + v), at(i + 1, k + v), s - i); return { p: [p[0], treadAt(s, k), p[1]], n: up }; }, grain(P.terrace, 0.22), K.field);
    // Its ends: against the plaza, and where it stops before Qorikancha.
    const [a, b] = [T.top[0], T.foot[0]]; sideWall([b[0], b[1]], [a[0], a[1]], null, null, K.terrace, [b[2] + 0.02, a[2] + 0.02], [b[2] - 0.4, a[2] - 0.5], 'terrace-n');
    for (let k = 0; k < TREADS - 1; k++) { const y = yOf(N - 1, k), a2 = at(N - 1, k + 1), b2 = at(N - 1, k); sideWall(a2, b2, null, null, K.terrace, [y + 0.03, y + 0.03], [y - 3, y - 3], `terrace-s${k}`); } }
}
/** Whether something of the plaza's stands at (x, z), so that no tree grows there. */
export const inCentre = (() => { const R = CENTRE.outline.map(ringOf); return (x, z, m = 0) => R.some((r) => inRing(r, x, z) || (m > 0 && ringDistance(r, x, z) < m)); })();
/** The things set down on the plaza as one part's geometry. */
export function thingsPart(list) {
  const keys = [null, ...new Set(list.map((t) => t.key))], M = mergeGeometries(list.map(({ g }) => { const c = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) c.setAttribute(k, g.attributes[k]); const n = g.attributes.position.count; c.setIndex(g.index ?? Array.from({ length: n }, (_, i) => i)); return c; }));
  const albedo = Float32Array.from(M.attributes.color.array, (v) => v * 0.72), ids = Uint16Array.from(list.flatMap(({ g, key }) => Array(g.attributes.position.count).fill(keys.indexOf(key)))); M.deleteAttribute('color');
  return { geometry: M, albedo, features: { keys, ids } };
}
export { K as PLAZA_KEYS, P as PLAZA };
