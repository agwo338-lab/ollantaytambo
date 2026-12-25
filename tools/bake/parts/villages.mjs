// The villages of common people (data/regions/<region>/villages/*.json): the
// ground cut and walled for them (../village/ground.mjs), round houses under
// thatch (../village/houses.mjs), the Inca's rectangular buildings (as the
// stops along the trail, ./stops.mjs), canals, yards and terraced fields in
// the maize harvest. Measures: src/shared/params/rural.js.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LANDCOVER, PUMATALLIS, TOWN, values } from '../../../src/shared/params/index.js';
import { RURAL } from '../../../src/shared/params/rural.js';
import { mix3, noise, scale3 } from '../terraces.mjs';
import { pieced, sheets, villageGround, walk } from '../village/ground.mjs';
import { longHouse, roofs, roundHouse, rubble, shapeOf, toward } from '../village/houses.mjs';
import { corners, settle, wearOf } from '../village/plan.mjs';
import { byTheDoor, canal, stook, flights, deck, slabs } from '../village/things.mjs';
import { random } from './approaches.mjs';
import { stopParts } from './stops.mjs';
import { buildPlants, plantParts } from './vegetation.mjs';
import { collector } from './temple.mjs';

// The levels a village's ground is drawn at from afar, its open and its worked part in one (bake/export.mjs, joinBlocks): from 1.5 km a pixel is 3 m.
const FAR_GROUND = { far: 1500, error: 0.8, lod: [{ far: 3500, error: 2 }, { far: 7000, error: 4.5 }, { far: 14000, error: 10 }] };
const R = values(RURAL), LC = values(LANDCOVER).albedo, EARTH = values(TOWN).albedo.earth, STALK = values(PUMATALLIS).cover.stalk, STRAW = [0.235, 0.185, 0.1], WATER = [0.03, 0.035, 0.03];
const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** The upward normal of three points [x, y, z], unscaled. */
function upright([a, b, c]) {
  const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  return n[1] < 0 ? n.map((v) => -v) : n;
}
/** Whether a face of the ground is a steep bank that no wall before it would cover: too high for turf, and standing out by more than a step does. */
function bank(p) {
  const n = upright(p), ys = p.map((q) => q[1]), dy = Math.max(...ys) - Math.min(...ys), run = (dy * n[1]) / Math.max(1e-6, Math.hypot(n[0], n[2]));
  return dy > 0.45 && run > 0.16 && dy / run > 1.3;
}

/** What the readout says of the paths from a village to its fields, its neighbours and the road (./plans' `paths`, draped on the hillside). */
export const villagePaths = (plan) => ({ key: `village:${plan.id}:paths`, label: `Path of ${plan.name}`, kind: 'path', evidence: 'choice', source: null, article: plan.article, ref: plan.notes?.paths ?? 'Its line is a choice: the easiest way over the slope to the next village or road' });

/**
 * One village.
 * @param plan its plan, in the frame of the parts
 * @param host.base (x, z) → the ground the host's mesh draws @param host.normalAt, host.coverAt, host.albedoAt (x, z) → its normal, soil cover and colour
 * @param host.pitch (x, z) → m between the vertices of the host's mesh there
 * @param host.block the levels its ground is drawn at from afar @param host.roads (x, z) → m to the edge of the model's own roads
 */
export function villageParts(plan, host) {
  const S = settle(plan, { ...host, steepest: R.field.steepest }), G = villageGround({ base: host.base, levels: S.levels, ways: plan.ways }), wear = wearOf(plan), rand = random(seedOf(plan.id));
  const entry = (id, label, ref, extra = {}) => ({ key: `village:${plan.id}:${id}`, label: `${plan.name}: ${label}`, kind: 'part', evidence: plan.evidence ?? 'inferred', source: plan.source ?? null, article: plan.article, ref, ...extra });
  const note = (k, d) => plan.notes?.[k] ?? d;
  const E = {
    yard: entry('yards', 'yard', note('yards', 'Trodden earth before the doors; its reach is a choice'), { pattern: 'trodden' }),
    way: entry('ways', 'path', note('ways', 'Worn between the houses, a choice'), { pattern: 'trodden', kind: 'path' }),
    steps: entry('steps', 'steps over a wall', 'A choice: every path must cross the walls somehow; the flights are not recorded', { pattern: 'terrace' }),
    open: entry('open', 'open ground of the town', 'Grazed and trodden, a choice', { pattern: 'sward' }),
    bed: entry('bed', 'floor of the reservoir', note('pools', ''), { pattern: 'trodden' }),
    coping: entry('coping', 'wall of the reservoir', note('pools', ''), { pattern: 'paving' }),
    stubble: entry('stubble', 'field of maize, cut', note('fields', 'What grew on each terrace is a choice'), { pattern: 'stubble' }),
    stooked: entry('stooked', 'field of maize, the stalks set up to dry', note('fields', 'What grew on each terrace is a choice'), { pattern: 'stubble' }),
    dug: entry('dug', 'field, its potatoes lifted', note('fields', 'What grew on each plot is a choice'), { pattern: 'trodden' }),
    quinoa: entry('quinoa', 'field of quinoa, cut', note('fields', 'What grew on each plot is a choice'), { pattern: 'stubble' }),
    fallow: entry('fallow', 'terrace lying fallow', note('fields', 'What grew on each terrace is a choice'), { pattern: 'sward' }),
    wall: entry('walls', 'retaining wall', note('terraces', 'Holds what is cut into the slope or built out from it'), { pattern: 'terrace' }),
    house: entry('houses', 'house of common people', note('houses', ''), { kind: 'building', pattern: 'house' }),
    store: entry('stores', 'storehouse', note('stores', ''), { kind: 'building', pattern: 'house' }),
    corral: entry('corrals', 'wall of a yard or corral', 'Rough stone, low, between the houses or round the llamas; none is recorded here, a choice', { evidence: 'choice', source: null, pattern: 'house' }),
    roof: entry('roofs', 'thatched roof', 'None survives; straw over poles, a cone on a round wall (Cobo Bk. 14 ch. 3)', { kind: 'roof', source: 'cobo1895' }),
    tomb: entry('tombs', 'tomb (chullpa)', note('tombs', ''), { kind: 'building', pattern: 'house' }),
    canal: entry('canal', 'canal', note('canals', ''), { pattern: 'terrace' }),
    water: entry('water', 'water', note('canals', ''), { kind: 'water', pattern: 'river' }),
    kit: entry('kit', 'household things by the door', 'Firewood, dried dung, jars, a grinding slab, a broom and a basket: what a household of the valley keeps by its door; a choice', { evidence: 'choice', source: 'cobo1895' }),
    stook: entry('stooks', 'stalks of maize set up to dry', 'May is the month of the maize harvest (Guaman Poma, manuscript p. 1153); after the custom of the valley today', { evidence: 'choice', source: 'guamanPoma1615' }),
  };
  // Houses that belong to a place of their own within the plan (`places`: id → name) are named after it.
  const own = new Map(), named = (e, id) => { const name = plan.places?.[id]; if (!name) return e; const k = `${id}|${e.key}`; if (!own.has(k)) own.set(k, { ...e, key: `${e.key}:${id}`, label: e.label.replace(plan.name, name) }); return own.get(k); };
  const riverOf = (r, what) => entry(`${r.id}-${what}`, what, r.ref, what === 'water' ? { label: r.name, kind: 'water', pattern: 'river' } : { label: `${r.name}: ${what === 'floor' ? 'floor of its channel' : 'bridge of slabs'}`, pattern: what === 'bridge-edges' ? 'fieldstone' : 'paving' });
  E.river = entry('river-floor', 'floor of the river\'s channel', 'Paved between its walls, as the rivers of the city were', { pattern: 'paving' });
  const parts = [], common = { article: plan.article, evidence: plan.evidence ?? 'inferred' };

  // --- The ground ----------------------------------------------------------------------------------------------------
  const jit = (x, z) => 0.88 + 0.24 * noise(x * 0.9, z * 0.9, 51);
  const TROD = (x, z) => scale3(EARTH, 0.66 + 0.28 * noise(x * 0.5, z * 0.5, 52) + 0.1 * noise(x * 2.7, z * 2.7, 53));
  const COLOUR = {
    yard: TROD, way: TROD, open: (x, z) => mix3(host.albedoAt(x, z), TROD(x, z), 0.25 + 0.65 * smooth(wear(x, z) * 1.4 - 0.2 + 0.5 * (noise(x * 0.3, z * 0.3, 59) - 0.5))), bed: (x, z) => scale3(EARTH, 0.4 + 0.1 * noise(x, z, 54)),
    coping: (x, z) => scale3(R.house.stone, 0.95 + 0.25 * noise(x * 1.7, z * 1.7, 55)),
    // Earth flecked with straw, weeds come up between the hills.
    stubble: (x, z) => mix3(scale3(mix3(LC.bareSoil, STALK, 0.2 + 0.14 * noise(x * 0.8, z * 0.8, 8)), 0.72 * jit(x, z)), host.albedoAt(x, z), 0.45 * smooth((noise(x * 0.22, z * 0.22, 28) * 0.65 + noise(x * 1.1, z * 1.1, 29) * 0.35 - 0.46) / 0.22)),
    fallow: (x, z) => scale3(host.albedoAt(x, z), jit(x, z)),
  };
  COLOUR.dug = (x, z) => mix3(scale3(R.field.dug, 0.75 + 0.5 * noise(x * 0.7, z * 0.7, 61)), host.albedoAt(x, z), 0.35 * smooth((noise(x * 0.2, z * 0.2, 62) - 0.5) / 0.25));
  COLOUR.river = COLOUR.coping; COLOUR.stooked = COLOUR.stubble; COLOUR.quinoa = (x, z) => mix3(COLOUR.stubble(x, z), scale3(STRAW, 0.8 * jit(x, z)), 0.3);
  const banks = []; // steep faces where steps meet, held by stones like the rest
  plan.ground.forEach((patch, n) => {
    const pitch = host.pitch((patch.x0 + patch.x1) / 2, (patch.z0 + patch.z1) / 2);
    if (patch.rects) patch = { ...patch, ...pieced(patch, pitch) };
    const border = [], side = (a, b) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]; for (let s = 0; s < len - 1e-6;) { const p = [a[0] + u[0] * s, a[1] + u[1] * s]; border.push([...p, host.base(...p)]); s += host.pitch(p[0] + u[0] * 0.5, p[1] + u[1] * 0.5); } };
    const c = [[patch.x0, patch.z0], [patch.x1, patch.z0], [patch.x1, patch.z1], [patch.x0, patch.z1]];
    if (patch.rects) border.push(...patch.border.map((p) => [...p, host.base(...p)])); else c.forEach((p, i) => side(p, c[(i + 1) % 4]));
    const M = G.mesh(patch, border, Math.min(8, pitch)), soil = grower(), works = grower();
    const keys = [null], idOf = (k) => { let i = keys.indexOf(k); if (i < 0) { i = keys.length; keys.push(k); } return i; };
    for (const t of M.tris) {
      if (bank(t.map((v) => M.points[v]))) { banks.push([t.map((v) => M.points[v]), upright(t.map((v) => M.points[v]))]); continue; }
      const l = M.levels[t[0]], one = l && t.every((v) => M.levels[v] === l), mid = [0, 2].map((k) => t.reduce((s, v) => s + M.points[v][k] / 3, 0));
      const way = !(one && ['bed', 'coping', 'river'].includes(l.kind)) && G.wayAt(...mid).d < 0, kind = way && (one || !t.some((v) => M.levels[v])) ? 'way' : one ? l.kind : null, into = kind ? works : soil;
      into.tri(t.map((v) => {
        const [x, y, z] = M.points[v], flat = one && l.y !== undefined;
        return into.at(`${v}|${kind}`, () => {
          const n = flat ? [0, 1, 0] : host.normalAt(x, z);
          if (kind) return { p: [x, y, z], n, a: COLOUR[kind](x, z), id: idOf(E[kind]) };
          const w = Math.max(0.85 * smooth(wear(x, z) * 1.5 - 0.35 + 0.5 * (noise(x * 0.4, z * 0.4, 57) - 0.5)), 0.8 * smooth(1 - G.wayAt(x, z).d / 0.8)), h = host.coverAt(x, z);
          return { p: [x, y, z], n, a: mix3(host.albedoAt(x, z), TROD(x, z), w), c: [h[0], h[1], h[2], h[3] * (1 - w)] };
        });
      }));
    }
    const texel = Math.max(0.4, (Math.max(patch.x1 - patch.x0, patch.z1 - patch.z0) + 20) / 4000), ground = { ...common, collide: 'ground', footprint: 0.5, bias: 0.05, sky: 0.5, smooth: { radius: 1.2, cos: 0.97, offset: 0.12 }, group: 'terrain', tile: 250, block: { ...host.block, ...FAR_GROUND }, join: `village-${plan.id}-ground${n || ''}`, patch };
    const name = `village-${plan.id}-ground${n || ''}`, D = soil.build(), W = works.build();
    parts.push({ name, label: plan.name, ...ground, evidence: 'measured', geometry: D.geometry, albedo: D.albedo, cover: D.cover, surface: 'soil', sunTexture: { texel, k: 2 } });
    if (W.geometry) parts.push({ name: `${name}-worked`, label: `Yards, paths and fields of ${plan.name}`, ...ground, geometry: W.geometry, albedo: W.albedo, features: { keys, ids: W.ids }, surface: 'earth', sunTexture: { texel, k: 2, up: 0.75 } });
  });

  // --- The houses ----------------------------------------------------------------------------------------------------
  const walls = collector(), thatch = roofs(), things = collector(), water = collector(), outer = (h) => h.r + R.house.thick / 2;
  for (const h of S.houses) {
    const own = random(seedOf(`${plan.id}|${h.id}`)), H = roundHouse(h, h.y, G.heightAt, own), g = H.stone;
    walls.add(rounded(g, h), rubble(scale3(R.house.stone, 0.85 + 0.35 * own()), 61 + Math.floor(own() * 9)), named(h.tomb ? E.tomb : E.house, h.place));
    thatch.add(H.roof, h.tomb ? E.tomb : E.roof, h.tomb ? EARTH : undefined);
    if (!h.tomb && own() < R.house.kit) for (const q of byTheDoor(h, h.y, outer(h), own)) { const c = q.attributes.color; let i = 0; things.add(q, () => [c.getX(i), c.getY(i), c.getZ(i++)], E.kit); }
  }
  // Plans of the valley's villages (`light`) build their rectangular houses here; the others as the Inca's own buildings, below.
  if (plan.light) for (const b of S.buildings) {
    const own = random(seedOf(`${plan.id}|${b.id}`)), H = longHouse(b, b.y, G.heightAt, own);
    walls.add(parted(H.stone), rubble(scale3(R.house.stone, 0.85 + 0.35 * own()), 61 + Math.floor(own() * 9)), named(b.store ? E.store : E.house, b.place));
    thatch.add(H.roof, E.roof);
    if (!b.store && own() < R.house.kit) { const q = byTheDoor({ at: corners({ ...b, l: 0.01, w: 0 })[0], door: b.turn + 90 }, b.y, b.w / 2, own); for (const g of q) { const c = g.attributes.color; let i = 0; things.add(g, () => [c.getX(i), c.getY(i), c.getZ(i++)], E.kit); } }
  }
  // The walls of their yards and corrals: a rough wall, two faces and an uneven head.
  if (plan.light) for (const w of plan.walls) {
    const line = walk(w.line, 1.1), side = (o, y) => line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = p[0] - ((b[1] - a[1]) / d) * o, z = p[1] + ((b[0] - a[0]) / d) * o; return [x, y === null ? Math.min(G.heightAt(x, z), G.heightAt(...p)) - 0.25 : G.heightAt(...p) + w.height * (0.82 + 0.3 * noise(p[0] * 0.6, p[1] * 0.6, 88)), z]; });
    const t = w.thick / 2, A = side(t, null), B = side(t * 0.72, 1), C = side(-t * 0.72, 1), D = side(-t, null), quads = [];
    for (let i = 0; i + 1 < line.length; i++) { const u = [line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]], n = [-u[1], 0, u[0]]; quads.push([[A[i], A[i + 1], B[i + 1], B[i]], n], [[D[i], D[i + 1], C[i + 1], C[i]], n.map((v) => -v)], [[B[i], B[i + 1], C[i + 1], C[i]], [0, 1, 0]]); }
    for (const [i, k] of [[0, -1], [line.length - 1, 1]]) { const j = i ? i - 1 : 1, u = [(line[i][0] - line[j][0]), 0, (line[i][1] - line[j][1])]; quads.push([[A[i], B[i], C[i], D[i]], u]); }
    walls.add(parted(sheets(quads)), rubble(scale3(R.house.stone, 1.0), 79), E.corral);
  }
  // The walls that hold the steps, but where a house's own wall does.
  const held = (l, x, z) => S.houses.some((h) => { const dx = x - h.at[0], dz = z - h.at[1], d = Math.hypot(dx, dz); if (d > h.r + 0.4) return false; const f = toward(h.door); return d < shapeOf(h)(Math.atan2(-dx * f[1] + dz * f[0], dx * f[0] + dz * f[1])) + 0.2; });
  const tone = rubble(scale3(R.house.stone, 0.95), 71);
  for (const w of G.revetments({ least: 0.28, lean: R.field.lean, skip: held })) walls.add(parted(sheets(w.quads)), tone, E.wall);
  if (banks.length) walls.add(parted(sheets(banks)), tone, E.wall);
  const over = (x, z) => { const l = G.levelAt(x, z); return l?.kind === 'river' ? l.bank : G.heightAt(x, z); }; // (a path goes over a river on its bridge)
  for (const w of plan.ways) { const q = flights(w, over); if (q.length) walls.add(parted(sheets(q)), rubble(scale3(R.house.stone, 1.1), 77), E.steps); }
  for (const c of plan.canals ?? []) {
    const C = canal({ line: c.line, section: R.canal.section, heightAt: G.heightAt });
    walls.add(parted(sheets(C.stone)), rubble(scale3(R.house.stone, 1.05), 75), E.canal); water.add(parted(sheets(C.water)), WATER, E.water);
  }
  // Slabs: paving on their faces, plain stone on their edges.
  const laid = (faces, r) => { for (const [on, what] of [[true, 'bridge'], [false, 'bridge-edges']]) walls.add(parted(sheets(faces.filter((f) => (f[1][1] !== 0) === on))), rubble(scale3(R.house.stone, 1.25), 73), riverOf(r, what)); };
  for (const r of S.rivers) {
    const at = (e, y) => e.map((p) => [p[0], y, p[1]]), key = riverOf(r, 'water'), W2 = r.reaches.map((q, i) => { const y0 = (r.reaches[i - 1] ?? q).y + R.canal.river, y1 = q.y + R.canal.river; return [[...at(q.a, y0), ...at(q.b, y1).reverse()], [0, 1, 0]]; });
    water.add(parted(sheets(W2)), WATER, key);
    if (r.mouth) { const q = r.reaches[0], [a, b] = q.a, d = [q.b[0][0] - a[0], q.b[0][1] - a[1]], l = Math.hypot(...d), P2 = (p, o, y) => [p[0] + (d[0] / l) * o, y, p[1] + (d[1] / l) * o]; things.add(parted(sheets([[[P2(a, 0.3, q.y - 0.1), P2(b, 0.3, q.y - 0.1), P2(b, 0.3, q.bank - 0.32), P2(a, 0.3, q.bank - 0.32)], [d[0], 0, d[1]]]])), [0.004, 0.004, 0.004], key); walls.add(parted(sheets([[[P2(a, 0.55, q.bank - 0.36), P2(b, 0.55, q.bank - 0.36), P2(b, 0.55, q.bank + 0.1), P2(a, 0.55, q.bank + 0.1)], [d[0], 0, d[1]]], [[P2(a, -0.6, q.bank + 0.1), P2(b, -0.6, q.bank + 0.1), P2(b, 0.55, q.bank + 0.1), P2(a, 0.55, q.bank + 0.1)], [0, 1, 0]], [[P2(a, 0.3, q.bank - 0.36), P2(b, 0.3, q.bank - 0.36), P2(b, 0.55, q.bank - 0.36), P2(a, 0.55, q.bank - 0.36)], [0, -1, 0]]])), rubble(scale3(R.house.stone, 1.25), 73), riverOf(r, 'bridge')); }
    if (r.from) laid(deck(r, r.reaches, host.base), r);
    for (const w of plan.ways) { const q = slabs(w, r); if (q.length) laid(q, r); }
  }
  for (const q of S.pools) { const f = THREE.ShapeUtils.triangulateShape(q.outline.map((p) => new THREE.Vector2(...p)), []), y = q.top - q.free; water.add(parted(sheets(f.map((t) => [t.map((i) => [q.outline[i][0], y, q.outline[i][1]]), [0, 1, 0]]))), WATER, E.water); }

  // --- Stooks on the cut fields --------------------------------------------------------------------------------------
  const [height, foot, count, share] = R.field.stook, step = Math.sqrt(share);
  let drying = 0;
  for (const f of plan.fields) {
    const xs = f.outline.map((p) => p[0]), zs = f.outline.map((p) => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
      const px = x + step * 0.7 * (rand() - 0.5), pz = z + step * 0.7 * (rand() - 0.5), l = G.levelAt(px, pz);
      if (l?.field !== f || l.kind !== 'stooked' || G.wayAt(px, pz).d < 0.9 || [0, 1, 2, 3, 4, 5].some((k) => G.levelAt(px + 1.15 * Math.cos(k * 1.047), pz + 1.15 * Math.sin(k * 1.047)) !== l)) continue;
      const K = stook([px, pz], G.heightAt(px, pz), [height, foot, count], rand), y0 = G.heightAt(px, pz), k = 0.85 + 0.3 * rand();
      things.add(K.core, (x1, y, z1) => scale3(STRAW, k * (0.32 + 0.3 * noise(x1 * 22, z1 * 22 + y * 3, 82)) * (0.7 + (0.3 * (y - y0)) / K.tie)), E.stook);
      things.add(K.stalks, (x1, y, z1) => scale3(STRAW, k * (0.7 + 0.45 * noise(x1 * 9, z1 * 9, 83))), E.stook);
      things.add(K.leaves, (x1, y, z1) => scale3(STRAW, k * (0.75 + 0.5 * noise(x1 * 7 + y * 2, z1 * 7, 84))), E.stook);
      drying++;
    }
  }

  // --- The rectangular buildings and the walls that stand alone --------------------------------------------------------
  const mean = S.buildings.length || plan.walls.length ? Math.round(host.base(...plan.at)) : 0;
  const stop = { id: plan.id, name: plan.name, origin: { bearing: 0 }, model: { floor: mean }, Y: mean, P: ([u, v]) => ({ x: plan.at[0] + u, z: plan.at[1] - v }), UV: (x, z) => [x - plan.at[0], plan.at[1] - z], stairs: [], floors: [], water: [], rocks: [],
    buildings: (plan.light ? [] : S.buildings).map((b) => asBuilding(b, plan, mean)), walls: (plan.light ? [] : plan.walls).flatMap((w) => asWall(w, plan, G.heightAt, mean)) };
  if (stop.buildings.length || stop.walls.length) for (const p of stopParts([stop])) {
    p.name = p.name.replace('stop-', 'village-').replace(/-walls$/, '-built').replace(/-roof$/, '-hall-roofs');
    p.article = plan.article;
    if (p.features) {
      p.features.keys = p.features.keys.map((k) => (k && typeof k === 'object' ? { ...k, key: k.key.replace(/^stop:/, 'village:'), article: plan.article, ...(k.source === 'fejos1944' ? { source: plan.source, ref: 'As the roofs and doorways of the Inca\'s own buildings; none stands here' } : {}) } : k));
      if (plan.plaster) plastered(p, S.buildings, R.pumamarka.plaster);
    }
    parts.push(p);
  }

  // --- Trees by the houses ---------------------------------------------------------------------------------------------
  if (plan.trees?.length) {
    const b = buildPlants(plan.trees.map((t) => ({ x: t.at[0], y: G.heightAt(...t.at) - 0.1, z: t.at[1], species: t.species, scale: t.scale, seed: seedOf(`${plan.id}|${t.at}`) })), () => 2);
    for (const p of plantParts(b, `village-${plan.id}-trees`, { label: `Trees at ${plan.name}`, ...common, evidence: 'choice', article: 'ground-cover-model' })) parts.push(p.thin ? p : { ...p, minor: true, trees: true });
  }

  const W = walls.build(), N = things.build(), Q = water.build(), T = thatch.build();
  parts.push(...[
    { name: `village-${plan.id}-walls`, label: `Walls of ${plan.name}`, ...common, ...W, surface: 'stone', collide: 'solid', footprint: 0.2, bias: 0.02, sky: 0.4, smooth: { radius: 1.5, vertical: 0.4 } },
    { name: `village-${plan.id}-roofs`, label: `Thatched roofs of ${plan.name}`, ...common, ...T, surface: 'thatch', collide: 'solid', footprint: 0.6, bias: 0.02, sky: 0.6, smooth: { radius: 1.2, cos: 0.8, offset: 0.3 } },
    { name: `village-${plan.id}-things`, label: `Yards and harvest of ${plan.name}`, ...common, evidence: 'choice', ...N, collide: false, footprint: 0.03, bias: 0.01, sky: 1 / 6, minor: true, tile: 25 },
    { name: `village-${plan.id}-water`, label: `Water at ${plan.name}`, ...common, ...Q, surface: 'stone', collide: false, footprint: 0.1, bias: 0.02, sky: 0.4 },
  ].filter((p) => p.geometry));
  const tris = (p) => (p.geometry.index ?? p.geometry.attributes.position).count / 3;
  console.log(`Village ${plan.name}: ${S.houses.length} round houses and tombs, ${S.buildings.length} rectangular buildings, ${S.treads.length} terraces, ${drying} stooks; ${parts.map((p) => `${p.name.slice(9 + plan.id.length)} ${tris(p)}`).join(', ')} triangles`);
  // A village out in the valley is a file of its own, streamed by the distance from it (../../bake.mjs, GROUPS).
  return plan.area ? parts.map((p) => ({ ...p, group: `town-${plan.area}` })) : parts;
}

/** Vertices gathered under a name, for parts whose colours change at an edge. */
function grower() {
  const m = new Map(), V = [], I = [];
  return {
    at(k, make) { if (!m.has(k)) { m.set(k, V.length); V.push(make()); } return m.get(k); },
    tri(t) { I.push(...t); },
    build() {
      if (!I.length) return {};
      const g = new THREE.BufferGeometry(), f = (k) => new Float32Array(V.flatMap((v) => v[k]));
      g.setAttribute('position', new THREE.BufferAttribute(f('p'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(f('n'), 3)); g.setIndex(new THREE.Uint32BufferAttribute(I, 1));
      return { geometry: g, albedo: f('a'), cover: V[0].c ? f('c') : undefined, ids: Uint16Array.from(V, (v) => v.id ?? 0) };
    },
  };
}
/** Sheets with their normals, flat, equal corners of a face joined. */
const parted = (g) => { const q = g.toNonIndexed(); q.computeVertexNormals(); return mergeVertices(q, 1e-4); };
/** A round wall: its upright faces shaded round, the rest flat. */
function rounded(g, h) {
  const q = g.toNonIndexed(); q.computeVertexNormals();
  const p = q.attributes.position, n = q.attributes.normal;
  if (!h.back) for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i), nz = n.getZ(i), dx = p.getX(i) - h.at[0], dz = p.getZ(i) - h.at[1], d = Math.hypot(dx, dz), c = (nx * dx + nz * dz) / d;
    if (Math.abs(n.getY(i)) < 0.3 && Math.abs(c) > 0.9) n.setXYZ(i, (Math.sign(c) * dx) / d, 0, (Math.sign(c) * dz) / d);
  }
  return mergeVertices(q, 1e-4);
}

/** A plan's building as ./stops.mjs takes it. */
function asBuilding(b, plan, mean) {
  const uv = ([x, z]) => [x - plan.at[0], plan.at[1] - z], [A, B, C, D] = corners(b).map(uv), t = b.thick, side = { front: [A, B], right: [B, C], back: [C, D], left: [D, A] };
  // (Hipped roofs stand on walls drawn by their middle line, gables on their outer faces.)
  const hip = b.roof === 'hip', outline = hip ? corners(b, -t / 2).map(uv) : [A, B, C, D], on = (s, k) => { const i = ['front', 'right', 'back', 'left'].indexOf(s), [p, q] = hip ? [outline[i], outline[(i + 1) % 4]] : side[s]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
  const openings = [...b.doors.map(([s, k]) => ({ type: 'door', at: on(s, k), width: b.door?.[0] ?? 1, height: b.door?.[1] ?? 1.75 })), ...(b.windows ?? []).map(([s, k, sill, w, h]) => ({ type: 'window', at: on(s, k), sill, width: w, height: h })), ...(b.open ?? []).map((s) => ({ type: 'front', at: on(s, 0.5) }))];
  if (hip) for (const s of ['front', 'back', 'left', 'right']) if (b.niches && !b.doors.some(([d]) => d === s)) for (const k of [0.3, 0.7]) openings.push({ type: 'niche', at: on(s, k), width: 0.5, height: 0.7, sill: 1.1, depth: 0.35 });
  return { id: b.id, outline, floor: b.y - mean, height: b.height, thick: t, batter: 3, stone: 'coursed', evidence: b.evidence ?? 'inferred', source: b.source ?? plan.source, ref: b.ref ?? plan.notes?.buildings ?? '', roof: { type: hip ? 'hip' : 'gable', pitch: b.pitch ?? 52, eave: 0.7 }, openings,
    fills: [{ fields: ['roof'], evidence: 'inferred', why: 'No roof survives; thatch as on the buildings the Inca are known to have roofed' }] };
}

/** A free-standing wall that follows the ground, in pieces that share a head at their ends. */
function asWall(w, plan, heightAt, mean) {
  const line = walk(w.line, 2.6, w.closed), lo = [], hi = [];
  for (const [x, z] of line) { const ys = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].map(([a, b]) => heightAt(x + a, z + b)); lo.push(Math.min(...ys) - 0.5 - mean); hi.push(Math.max(...ys) + w.height * (0.94 + 0.12 * noise(x * 0.4, z * 0.4, 58)) - mean); }
  return [{ id: w.id, kind: 'enclosure', line: line.map(([x, z]) => [x - plan.at[0], plan.at[1] - z]), closed: !!w.closed, thick: w.thick, foot: lo, head: hi, batter: 3, stone: 'rustic', evidence: w.evidence ?? 'inferred', source: w.source ?? plan.source, ref: w.ref ?? plan.notes?.walls ?? '', y: 0 }];
}

/** Mud plaster over the stones of a village's buildings, worn off in patches, more at the foot and the head. */
function plastered(p, buildings, colour) {
  if (!/-(built|heads)$/.test(p.name)) return;
  const { keys, ids } = p.features, pos = p.geometry.attributes.position, house = keys.map((k) => /: house$/.test(k?.label ?? ''));
  for (let i = 0; i < pos.count; i++) {
    if (!house[ids[i]]) continue;
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), n = 0.6 * noise(x * 0.7 + y * 0.5, z * 0.7 - y * 0.4, 66) + 0.4 * noise(x * 2.3, z * 2.3 + y * 1.9, 67), k = smooth((0.72 - n) / 0.16), a = [...p.albedo.subarray(i * 3, i * 3 + 3)], t = 0.85 + 0.25 * noise(x * 0.3 + 5, z * 0.3 + y * 0.4, 68);
    p.albedo.set(mix3(a, scale3(colour, t), 0.92 * k), i * 3);
  }
}
