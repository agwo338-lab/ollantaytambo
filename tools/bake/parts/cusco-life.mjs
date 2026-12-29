// What stands out of doors in the centre of Cusco on a morning of the maize
// harvest, people and animals left out (parameters and evidence
// params/sites/cusco/life.js; kits ../life/trade.mjs and the household's own
// in ../life/). Each court gets work by what its block was: looms, yarn and
// beer in the house of the chosen women, loads and jars in the rulers'
// compounds, a household's maize, wood and jars everywhere else. In a court
// the ways from the gate to every door stay clear, what needs a wall stands
// at one, and what dries lies in the sun of 09:00. The plazas hold the market
// of Kusipata and the places where the dead kings were served.
//
// Everything is laid out in the blocks' own frames (s along, t across;
// ./cusco-streets.mjs), whose courts are level.

import { values } from '../../../src/shared/params/index.js';
import { CU_LIFE } from '../../../src/shared/params/sites/cusco/life.js';
import { CU_STREETS } from '../../../src/shared/params/sites/cusco/streets.js';
import { firewood, tuft } from '../life/decor.mjs';
import * as objects from '../life/objects.mjs';
import { sunDirection } from '../life/sunlight.mjs';
import * as tasks from '../life/tasks.mjs';
import * as trade from '../life/trade.mjs';
import { place } from '../village/things.mjs';
import { CENTRE, sandAt, thingsPart } from './cusco-plaza.mjs';
import { buildPlants, plantParts } from './vegetation.mjs';

const L = values(CU_LIFE), KA = values(CU_STREETS).kancha;
const random = (seed) => { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const shuffled = (list, rand) => list.map((v) => [rand(), v]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
const moved = (list, x, y, z, turn = 0) => list.map((g) => (turn ? g.rotateY(turn) : g).translate(x, y, z));

const E = (key, label, evidence, source, ref) => ({ key: `cusco-life:${key}`, label, kind: 'object', evidence, source, ref, article: key === 'market' || key === 'kings' ? 'haukaypata' : 'streets-of-cusco' });
const POMA = 'In May the maize was heaped, cleaned and shelled, the seed set apart, greens and herbs dried (Guaman Poma, p. 1143); Cobo has it brought from the fields to the houses in the same month (Bk. 13)';
const K = {
  maize: E('maize', 'Maize drying after the harvest', 'inferred', 'guamanPoma1615', `${POMA}. That it lay on cloths in the courts is a choice`),
  shelling: E('shelling', 'Maize being shelled and sorted', 'inferred', 'guamanPoma1615', POMA),
  greens: E('greens', 'Greens and herbs spread to dry', 'inferred', 'guamanPoma1615', POMA),
  jora: E('jora', 'Maize sprouting for beer', 'inferred', 'cieza1553', 'The women of the enclosures made beer (Cieza; Garcilaso IV, 1); sprouted maize was one way of making it (Cobo)'),
  brew: E('brew', 'Beer brewing', 'inferred', 'cobo1653', 'Every household brewed; in the enclosures of the chosen women it was their work (Cieza). The place in the court is a choice'),
  jars: E('jars', 'Jars', 'choice', 'cobo1653', 'Water and beer were kept and carried in them; the place is a choice'),
  fine: E('fine-loom', 'Upright loom for fine cloth', 'inferred', 'cobo1895', 'Fine cloth (cumbi) was woven on frames of four poles leant against a wall (Cobo, Bk. 14 ch. 11), by the chosen women among others; the pattern is a choice'),
  loom: E('loom', 'Ground loom', 'inferred', 'cobo1895', 'Two beams on four stakes, set up in the patio while weaving (Cobo, Bk. 14 ch. 11)'),
  yarn: E('yarn', 'Dyed yarn hung to dry', 'choice', 'garcilaso1609', 'The chosen women spun and wove (Garcilaso IV, 2); no dyers\' place is known in the city'),
  loads: E('loads', 'Loads set down', 'inferred', 'pizarro1571', 'Tribute came to the city by the load (P. Pizarro); that some stood here is a choice'),
  sacks: E('sacks', 'Sacks of maize', 'inferred', 'cobo1653', 'Carried in from the fields in small sacks (Cobo, Bk. 13); their place is a choice'),
  store: E('pirua', 'Household grain bin', 'inferred', 'garcilaso1609', 'Of trodden clay and straw (Garcilaso V, 5); out of doors, a choice'),
  wood: E('wood', 'Firewood', 'choice', 'cobo1653', 'What a household burned; its place is a choice'),
  ichu: E('ichu', 'Thatching grass', 'choice', null, 'For mending roofs in the dry season'),
  door: E('door', 'Household things beside the door', 'choice', 'cobo1895', 'Firewood, dried dung, jars, a broom, a grinding stone; the cane hurdle closed the house at night (Bk. 14 ch. 3)'),
  gate: E('gate', 'Set down by a gate', 'choice', 'cieza1553', 'Loads coming in, or a jar for water. The streets were kept clean (Cieza, ch. XCIII)'),
  tuft: E('tuft', 'Grass at the foot of a wall', 'choice', null, ''),
  market: E('market', 'Market in Kusipata', 'inferred', 'betanzos1551', 'Pachacuti set up a market in the square, "Cuxipata Cato" (Pt. 1 ch. XXI). Goods in small heaps in rows on the ground, bartered (Cobo, of his own day); cloths under them, its size and its place in the square are a choice. How far markets mattered in the Inca heartland is disputed'),
  kings: E('kings', 'Place of a dead king', 'inferred', 'pizarro1571', 'Each day the dead were brought out and seated in a row, before each a fire of dry wood cut to one length and large jars of maize beer (ch. 15, seen in 1533). The bodies are left out; where the row stood is a choice'),
};

// --- A court: its doors and the ways that stay clear -------------------------------------------------------------------
const OUT = { s0: [-1, 0], s1: [1, 0], t0: [0, -1], t1: [0, 1] };
/** { I, houses, doors: [{ p, n, id }], ways: [[a, b], …] } in the block's frame, for a kancha as ./cusco-streets.mjs laid it out. */
export function courtOf(k) {
  const I = k.inner, doors = [];
  for (const h of k.houses) {
    const [s0, t0, s1, t1] = h.rect, n = OUT[h.front], along = n[0] ? 1 : 0, a = along ? t0 : s0, l = along ? t1 - t0 : s1 - s0, m = clamp(Math.round(l / 6), 1, 3);
    for (let i = 0; i < m; i++) { const u = a + KA.room + ((l - 2 * KA.room) * (i + 0.5)) / m; doors.push({ p: along ? [n[0] > 0 ? s1 : s0, u] : [u, n[1] > 0 ? t1 : t0], n, id: `${h.id}|${i}` }); }
  }
  const g = OUT[k.door_], lane = k.houses.some((h) => { const [s0, t0, s1, t1] = h.rect; return g[0] ? Math.abs((g[0] > 0 ? s1 - I.s1 : s0 - I.s0)) < 0.1 : Math.abs((g[1] > 0 ? t1 - I.t1 : t0 - I.t0)) < 0.1; });
  const from = [k.gate[0] - g[0] * 0.4, k.gate[1] - g[1] * 0.4], deep = lane ? (k.depth ?? KA.house) + 2 : 2.2, mouth = [k.gate[0] - g[0] * deep, k.gate[1] - g[1] * deep];
  // One way to each house, to the door nearest the gate; the step before every door.
  const ways = [[from, mouth], ...(k.gates ?? []).slice(1).map(({ side, p }) => { const o = OUT[side], d = (k.depth ?? KA.house) + 2; return [p, [p[0] - o[0] * d, p[1] - o[1] * d]]; })], step = (d) => [d.p[0] + d.n[0] * 1.6, d.p[1] + d.n[1] * 1.6], far = (d) => Math.hypot(d.p[0] - mouth[0], d.p[1] - mouth[1]);
  for (const h of k.houses) { const mine = doors.filter((d) => d.id.startsWith(`${h.id}|`)).sort((a, b) => far(a) - far(b)); ways.push([mouth, step(mine[0])], ...mine.map((d) => [step(d), d.p])); }
  return { I, houses: k.houses.map((h) => h.rect), doors, ways, mouth };
}
const toSegment = ([a, b], p) => { const d = [b[0] - a[0], b[1] - a[1]], t = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1), 0, 1); return Math.hypot(a[0] + d[0] * t - p[0], a[1] + d[1] * t - p[1]); };

// --- What is set down --------------------------------------------------------------------------------------------------
// A kit that stands against a wall: its width, its depth from the wall, and what it is.
const WALL = {
  fine: [2.5, 1.45, K.fine, (r) => trade.uprightLoom(r)],
  brew: [4.3, 1.5, K.brew, (r) => trade.brewery(r, 3)],
  brewSmall: [3.6, 1.6, K.brew, (r) => trade.brewery(r, 2)],
  jars: [2.7, 0.8, K.jars, (r) => trade.jarRow(r, 4, 0.03)],
  jarsFine: [3.3, 1.4, K.jars, (r) => trade.jarRow(r, 5, 0.05, 2)],
  wood: [1.9, 0.95, K.wood, (r) => trade.woodPile(r, 1.7, lerp(0.35, 0.72, r()))],
  ichu: [1.7, 1.75, K.ichu, (r) => trade.ichu(r, 4, 2 + Math.floor(2 * r()))],
  sacks: [1.7, 1.4, K.sacks, (r) => moved(trade.sackStack(r, 4, 1 + Math.floor(2 * r())), 0, 0, 0.72)],
  loads: [2.6, 1.2, K.loads, (r) => [0, 1, 2, 3, 4].flatMap((i) => moved(trade.load(r), (i % 3 - 1) * 0.78 + (i > 2 ? 0.36 : 0), 0, i > 2 ? 0.88 : 0.32, 0.4 * (r() - 0.5)))],
  store: [1.3, 1.3, K.store, (r) => moved(objects.pirua(r), 0, 0, 0.66)],
  stalks: [1.6, 0.9, K.shelling, (r) => [...moved(objects.stalks(r), -0.35, 0, 0.4), ...moved(objects.stalks(r), 0.32, 0, 0.42)]],
};
// A kit that lies in the open court.
const OPEN = {
  maize: [2.9, 2.2, K.maize, (r) => trade.dryingMaize(r, 2.8, 2.1)],
  heap: [2.1, 2.1, K.maize, (r) => trade.maizeHeap(r)],
  kernels: [2.5, 1.6, K.maize, (r) => trade.kernels(r, 2.4, 1.5)],
  greens: [1.6, 1.1, K.greens, (r) => trade.kernels(r, 1.5, 1.0, true)],
  jora: [1.8, 1.2, K.jora, (r) => trade.kernels(r, 1.7, 1.1, true)],
  shelling: [2.4, 1.6, K.shelling, (r) => [...moved(tasks.shellingCloth(r), -0.35, 0, 0), ...moved(tasks.huskHeap(r), 0.85, 0, 0.25), ...moved(tasks.basket(r, 'kernels'), 0.75, 0, -0.5)]],
  loom: [1.8, 3.1, K.loom, (r) => moved(objects.loom(r), 0, 0, -0.25)],
  yarn: [3.8, 0.6, K.yarn, (r) => trade.dryingLine(r, 2.8)],
};
const PROGRAMME = {
  aqlla: ['fine', 'yarn', 'brew', 'jora', 'fine', 'jarsFine', 'loom', 'fine', 'kernels', 'yarn', 'heap', 'fine', 'brewSmall'],
  lord: ['loads', 'jarsFine', 'heap', 'sacks', 'fine', 'loads', 'maize', 'wood', 'sacks', 'brewSmall', 'loads', 'heap', 'yarn', 'jarsFine'],
  house: null,
};
const RULERS = new Set(['amarukancha', 'qasana', 'cora-cora', 'kiswarkancha', 'inka-roqa', 'snakes']);
const useOf = (B, k) => (k.use === 'aqlla' ? 'aqlla' : RULERS.has(B.id) ? 'lord' : 'house');
/** A household court's work: maize first, then what the draw gives. */
const household = (rand) => [...(rand() < L.maize ? ['heap', ...shuffled(['maize', 'shelling', 'kernels', 'heap'], rand).slice(0, 2)] : []), ...shuffled(['loom', 'brewSmall', 'wood', 'store', 'stalks', 'greens', 'jars', 'ichu', 'sacks', 'wood', 'maize', 'heap', 'stalks', 'loom'], rand)];

const DOOR = {
  wood: (r) => [...firewood(r).map((g) => g.rotateX(-0.2)), ...firewood(r).map((g) => g.rotateX(-0.22).rotateZ(0.07).translate(0.24, 0, 0.02))],
  dung: (r) => trade.dung(r),
  jars: (r) => [...objects.urpu(0.6, r, 12).map((g) => g.rotateX(-0.1).translate(0, -0.03, 0.24)), ...objects.olla(0.32, r, true, 10).map((g) => g.translate(0.42, 0, 0.2))],
  broom: (r) => [...tasks.broom(r).map((g) => g.rotateX(-0.22)), ...tasks.basket(r, 'cobs').map((g) => g.translate(0.36, 0, 0.26))],
  cook: (r) => [...objects.batan(r).map((g) => g.scale(0.85, 1, 0.85).translate(0, 0, 0.36)), ...tasks.fuelAtHand(r).map((g) => g.translate(0.6, 0, 0.24))],
  hurdle: (r) => objects.hurdle(r).map((g) => g.rotateX(-0.12).translate(0, 0, 0.26)),
  sacks: (r) => [...objects.sack(r).map((g) => g.scale(1.3, 1.3, 1.3).translate(0, 0, 0.24)), ...objects.sack(r).map((g) => g.scale(1.2, 1.2, 1.2).translate(0.44, 0, 0.26))],
};

/**
 * @param o.blocks the blocks as laid out (BLOCKS) @param o.street (x, z) → the nearest street { L, d, y }
 * @returns { parts, plaza } `plaza`: things for the plaza's own part, seen from farther off
 */
export function cuscoLife({ blocks, street }) {
  const things = [], plaza = [], trees = [], count = {}, sun = sunDirection(), flat = Math.hypot(sun.x, sun.z), rise = sun.y / flat, steep = Math.tan((KA.pitch * Math.PI) / 180);
  const put = (list, kit, [x, z], y, out, key) => { for (const g of place(kit, x, y, z, Math.atan2(-out[0], out[1]))) list.push({ g, key }); };
  for (const B of blocks) for (const k of B.kanchas) {
    const F = B.F, C = courtOf(k), { I } = C, rand = random(seedOf(`${B.id}|${k.id}|life`)), use = useOf(B, k), taken = k.pool ? [k.pool] : [];
    const world = (n) => [F.d[0] * n[0] + F.q[0] * n[1], F.d[1] * n[0] + F.q[1] * n[1]], S = [(sun.x * F.d[0] + sun.z * F.d[1]) / flat, (sun.x * F.q[0] + sun.z * F.q[1]) / flat];
    const inHouse = (s, t, m = 0) => C.houses.some((r) => s > r[0] - m && s < r[2] + m && t > r[1] - m && t < r[3] + m);
    /** Whether the sun reaches a point of the court: against the houses' roofs and the court's wall. */
    const lit = (s, t) => { for (let d = 0.5; d < 14; d += 0.5) { const a = s + S[0] * d, b = t + S[1] * d, h = 0.1 + d * rise; if (a < I.s0 || a > I.s1 || b < I.t0 || b > I.t1) return h > 4.5; const r = C.houses.find((q) => a > q[0] - 0.35 && a < q[2] + 0.35 && b > q[1] - 0.35 && b < q[3] + 0.35); if (r && h < KA.eave + Math.min(a - r[0], r[2] - a, b - r[1], r[3] - b) * steep) return false; } return true; };
    /** Whether a rectangle of the court is free: off the houses, the ways and what already stands. */
    const free = ([s0, t0, s1, t1], clear = L.clear) => {
      if (s0 < I.s0 - 0.01 || s1 > I.s1 + 0.01 || t0 < I.t0 - 0.01 || t1 > I.t1 + 0.01 || C.houses.some((r) => s0 < r[2] - 0.02 && s1 > r[0] + 0.02 && t0 < r[3] - 0.02 && t1 > r[1] + 0.02) || taken.some((r) => s0 < r[2] + 0.3 && s1 > r[0] - 0.3 && t0 < r[3] + 0.3 && t1 > r[1] - 0.3)) return false;
      const n = Math.ceil((s1 - s0) / 0.4), m = Math.ceil((t1 - t0) / 0.4);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p = [lerp(s0, s1, i / n), lerp(t0, t1, j / m)]; if (C.ways.some((w) => toSegment(w, p) < clear)) return false; }
      return true;
    };
    // The feet of the walls round the court: the houses' fronts and flanks, and the court's own wall where none stands at it.
    const feet = [];
    for (const [s0, t0, s1, t1] of C.houses) feet.push({ a: [s0, t1], e: [1, 0], l: s1 - s0, n: [0, 1] }, { a: [s0, t0], e: [1, 0], l: s1 - s0, n: [0, -1] }, { a: [s1, t0], e: [0, 1], l: t1 - t0, n: [1, 0] }, { a: [s0, t0], e: [0, 1], l: t1 - t0, n: [-1, 0] });
    feet.push({ a: [I.s0, I.t0], e: [1, 0], l: I.s1 - I.s0, n: [0, 1] }, { a: [I.s0, I.t1], e: [1, 0], l: I.s1 - I.s0, n: [0, -1] }, { a: [I.s0, I.t0], e: [0, 1], l: I.t1 - I.t0, n: [1, 0] }, { a: [I.s1, I.t0], e: [0, 1], l: I.t1 - I.t0, n: [-1, 0] });
    const at = (f, u, v) => [f.a[0] + f.e[0] * u + f.n[0] * v, f.a[1] + f.e[1] * u + f.n[1] * v], span = (p, q) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
    const atWall = (w, d, clear) => { for (let i = 0; i < 160; i++) { const f = feet[Math.floor(rand() * feet.length)]; if (f.l < w + 0.2) continue; const u = 0.1 + w / 2 + rand() * (f.l - w - 0.2), r = span(at(f, u - w / 2, 0.02), at(f, u + w / 2, d)); if (free(r, clear)) return { r, p: at(f, u, 0.06), n: f.n }; } return null; };
    const inOpen = (w, d) => { let best = null; const away = 0.5 + 7 * rand(); for (let i = 0; i < 220; i++) {
      const along = rand() < 0.5, a = (along ? w : d) / 2, b = (along ? d : w) / 2, s = lerp(I.s0 + a, I.s1 - a, rand()), t = lerp(I.t0 + b, I.t1 - b, rand()), r = [s - a, t - b, s + a, t + b]; if (!free(r)) continue;
      const seen = [[0, 0], [-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]].filter(([i2, j]) => lit(s + i2 * a, t + j * b)).length / 5, off = Math.min(...feet.map((f) => { const v = (s - f.a[0]) * f.n[0] + (t - f.a[1]) * f.n[1], u = (s - f.a[0]) * f.e[0] + (t - f.a[1]) * f.e[1]; return v > 0 && u > 0 && u < f.l ? v : 9; }));
      const q = 2.2 * seen - 0.2 * Math.abs(off - Math.max(a, b) - away) + 0.05 * Math.min(5, ...taken.map((q) => Math.hypot(s - (q[0] + q[2]) / 2, t - (q[1] + q[3]) / 2))) + 0.3 * rand(); if (!best || q > best.q) best = { q, r, p: [s, t], n: along ? [0, rand() < 0.5 ? 1 : -1] : [rand() < 0.5 ? 1 : -1, 0] }; } return best; };

    // Beside the doors.
    for (const d of C.doors) {
      if (rand() > (use === 'house' ? L.doors : L.doors * 0.5)) continue;
      const name = shuffled(Object.keys(DOOR), rand)[0], e = [-d.n[1], d.n[0]];
      for (const side of shuffled([1, -1], rand)) { const p = [d.p[0] + e[0] * side * 1.15 + d.n[0] * 0.05, d.p[1] + e[1] * side * 1.15 + d.n[1] * 0.05], r = span([p[0] - e[0] * 0.45, p[1] - e[1] * 0.45], [p[0] + e[0] * 0.45 + d.n[0] * 0.6, p[1] + e[1] * 0.45 + d.n[1] * 0.6]); if (!free(r, 0.4)) continue; taken.push(r); put(things, DOOR[name](rand), F.at(...p), k.y, world(d.n), K.door); count.door = (count.door ?? 0) + 1; break; }
    }
    // The court's work.
    const area = (I.s1 - I.s0) * (I.t1 - I.t0) - C.houses.reduce((m, r) => m + (r[2] - r[0]) * (r[3] - r[1]), 0), many = clamp(Math.round(area / L.courts), 3, 11), list = PROGRAMME[use] ?? household(rand), skip = use === 'aqlla' ? Math.floor(rand() * 3) : 0;
    for (let i = 0, set = 0; i < list.length && set < many; i++) {
      let name = list[(i + skip) % list.length]; if (name === 'brew' && !atWall(...WALL.brew.slice(0, 2))) name = 'brewSmall';
      const [w, d, key, make] = WALL[name] ?? OPEN[name], q = WALL[name] ? atWall(w, d) : inOpen(w, d); if (!q) continue;
      taken.push(q.r); put(things, make(rand), F.at(...q.p), k.y, world(q.n), key); count[name] = (count[name] ?? 0) + 1; set++;
    }
    // A shrub or a small tree, and grass where neither feet nor brooms reach.
    if (rand() < L.trees) { const q = atWall(2.4, 2.4, 0.5); if (q) { const p = F.at(q.p[0] + q.n[0] * 1.2, q.p[1] + q.n[1] * 1.2); taken.push(q.r); trees.push({ x: p[0], y: k.y - 0.05, z: p[1], species: 'kiswar', scale: lerp(0.6, 0.95, rand()), seed: seedOf(`${B.id}|${k.id}|tree`) }); } }
    for (let i = 0, n = Math.round(lerp(...L.tufts, rand())); i < n; i++) { const q = atWall(0.3, 0.25, 0.7); if (q) put(things, tuft(rand), F.at(...q.p), k.y - 0.01, world(q.n), K.tuft); }

    // By a gate on a street.
    if (k.ringAt[k.door_] && rand() < L.streets) {
      const n = OUT[k.door_], e = [-n[1], n[0]], out = k.ringAt[k.door_].off + 0.12;
      for (const side of shuffled([1, -1], rand)) {
        const p = [k.gate[0] + n[0] * out + e[0] * side * 1.75, k.gate[1] + n[1] * out + e[1] * side * 1.75], q = F.at(...p), far = F.at(p[0] + n[0] * 0.8, p[1] + n[1] * 0.8), a = street(...q), b = street(...far); if (a.d > a.L.half + 0.05 || b.d > b.L.half - 0.6 || a.L !== b.L || a.L.half < 1.6) continue;
        const kit = [(r) => [...moved(trade.load(r), 0, 0, 0.3), ...moved(trade.load(r), side * 0.75, 0, 0.32)], (r) => moved(objects.urpu(0.62, r, 12).map((g) => g.rotateX(-0.12)), 0, -0.03, 0.26), DOOR.wood, (r) => [...moved(trade.load(r), 0, 0, 0.3), ...moved(tasks.basket(r, 'cobs'), side * 0.62, 0, 0.26)]][Math.floor(rand() * 4)](rand);
        put(things, kit, q, a.y + 0.012, world(n), K.gate); count.gate = (count.gate ?? 0) + 1; break;
      }
    }
  }

  // --- The plazas ------------------------------------------------------------------------------------------------------
  {
    const rand = random(2305), Z = CENTRE.plaza, [a, b] = [Z.kusipata[0], Z.kusipata[1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], w = [-e[1], e[0]], [rows, many] = L.market.pitches, [ds, dt] = L.market.apart;
    const at = (s, t) => [a[0] + e[0] * s + w[0] * t, a[1] + e[1] * s + w[1] * t];
    // Rows along the river, back to back in pairs, a wide way through their middle; each row mostly of one kind of goods.
    for (let r = 0; r < rows; r++) {
      const kind = ['food', 'food', 'baskets', 'food', 'pots', 'cloth'][r % 6], face = r % 2 ? 1 : -1;
      for (let i = 0; i < many; i++) {
        if (rand() > L.market.open) continue;
        const s = l / 2 + (i - (many - 1) / 2) * ds + (i < many / 2 ? -1.8 : 1.8) + 0.5 * (rand() - 0.5), t = 24 + Math.floor(r / 2) * 2 * dt + (r % 2) * 3.4 + 0.5 * (rand() - 0.5), p = at(s, t), out = [w[0] * face, w[1] * face], y = sandAt(...p) + 0.0;
        const kit = [...trade.goods(rand, rand() < 0.75 ? kind : ['food', 'baskets', 'pots', 'cloth'][Math.floor(rand() * 4)])], v = rand();
        // Behind the cloth: what the goods came in.
        if (v < 0.3) kit.push(...moved(trade.load(rand), 0.5 * (rand() - 0.5), 0, -1.05, rand())); else if (v < 0.5) kit.push(...moved(tasks.basket(rand, 'cobs'), -0.45, 0, -0.85), ...moved(objects.sack(rand), 0.4, 0, -0.9)); else if (v < 0.62) kit.push(...moved(objects.urpu(0.5 + 0.2 * rand(), rand, 10), 0.6, -0.03, -0.85)); else if (v < 0.8) kit.push(objects.box(0.7, 0.012, 0.6, [0.3, 0.24, 0.13]).translate(0, 0, -0.85));
        const spin = 0.24 * (rand() - 0.5); put(plaza, kit.map((g) => g.rotateY(spin)), p, y, out, K.market); count.market = (count.market ?? 0) + 1;
      }
    }
    // The row of the dead kings, before the great hall, looking on the round stone.
    const R = Z.stage.ring, m = Math.hypot(R[1][0] - R[0][0], R[1][1] - R[0][1]), d = [(R[1][0] - R[0][0]) / m, (R[1][1] - R[0][1]) / m], q = [-d[1], d[0]];
    for (let i = 0; i < L.kings.places; i++) { const s = 46 + (i - (L.kings.places - 1) / 2) * L.kings.apart, p = [R[0][0] + d[0] * s + q[0] * 27, R[0][1] + d[1] * s + q[1] * 27]; put(plaza, trade.kingsPlace(rand), p, sandAt(...p), q, K.kings); }
  }
  const part = thingsPart(things); part.albedo.forEach((v, i, A) => { A[i] = v / 0.72; });
  console.log(`Cusco's daily life: ${Object.entries(count).map(([k, n]) => `${n} ${k}`).join(', ')}; ${trees.length} shrubs; ${(part.geometry.index.count / 3 / 1000).toFixed(0)} thousand triangles, the plaza's ${(plaza.reduce((s, { g }) => s + (g.index?.count ?? g.attributes.position.count) / 3, 0) / 1000).toFixed(0)}`);
  const common = { article: 'streets-of-cusco', evidence: 'choice' };
  return { plaza, parts: [
    { name: 'streets-life', label: 'Things of daily life', ...common, ...part, collide: false, footprint: 0.04, bias: 0.008, sky: 1 / 3, step: [0.002, 0.002, 0.002], minor: true, group: 'life', tile: 25 },
    ...(trees.length ? plantParts(buildPlants(trees, () => 2), 'streets-trees', { label: 'Shrubs in the courts', ...common, article: 'ground-cover-model' }).map((p) => (p.thin ? p : { ...p, minor: true, tile: 100, trees: true })) : []),
  ] };
}
