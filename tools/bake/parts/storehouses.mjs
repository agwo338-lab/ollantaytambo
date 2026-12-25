// The storehouses (qollqa) on Pinkuylluna, the slope above the east side of
// the town (encyclopedia/storehouses-of-pinkuylluna.md;
// src/shared/params/sites/ollantaytambo/storehouses.js, STOREHOUSES). Outlines and groups come
// from the feature layer data/sites/ollantaytambo/features/pinkuylluna-storehouses.geojson.
//
// Type 2 (P31–P33): a long hall along the contour, its downhill
// front wall low and its uphill rear wall high, under an asymmetric gable
// roof whose two slopes share one pitch (Protzen Fig. 5.15). The rear half
// of the floor is raised and crossed by covered ducts; high windows in both
// long walls, a door and a window in each gable. Each stands on a platform
// cut into the hill: the passage behind it lies 2.4 m above its floor, held
// by the lower part of the rear wall, and the next building up stands on a
// retaining wall above that passage.
// Type 1 (P110–P112): three small chambers side by side under a gable roof,
// each with a small opening near the floor in the downhill wall; P111 was
// left unfinished.
//
// Frames. A group has an axis e along the contour and d uphill (a proper
// rotation, d = (-e.z, e.x)); s and t are coordinates along them from the
// group's centre. A building is built in its own frame: x along e from its
// end (0..L), z along d from the outer face of the front wall (0..W), y
// above its front floor.
//
// The elevation model (30 m) puts the contour across these buildings at up
// to 48°, so a level building would be buried at one end. Round each group
// the hillside is reshaped into a plane rising across the axis at the slope
// of Protzen's section (39°), and tapered back into the model.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STOREHOUSES, TOWN, values } from '../../../src/shared/params/index.js';
import { loadFeatures } from '../features.mjs';
import { groundPatch } from '../patch.mjs';
import { planTrail, setTrailPlan, TRAIL_TOWN_RECT } from '../trail.mjs';
import { fromTriangles, gableFrame, subdivide, wall as shapeWall } from '../town/shapes.mjs';
import { gableRoof, EAVE_LIGHT } from '../town/thatch.mjs';
import { collector } from './temple.mjs';
import { loadTerrain, NEAR } from './terrain.mjs';
import { Collector, roofLook } from './town.mjs';

/** The feature layer this part builds (the surveyed structures leave it alone). */
export const STOREHOUSE_LAYER = 'pinkuylluna-storehouses';

const S = values(STOREHOUSES);
const T2 = S.type2, T1 = S.type1;
const TV = values(TOWN);
const ROOF = TV.roof;
const THATCH = TV.albedo.thatch, TIMBER = TV.albedo.timber;
const ARTICLE = 'storehouses-of-pinkuylluna';
const RAD = Math.PI / 180;
const PITCH = T2.pitch * RAD, TAN = Math.tan(PITCH);
const SLOPE = T2.slope[0] / T2.slope[1]; // the hillside under P3 (Fig. 5.15)
const STEP = 0.5; // ground patch spacing (m); a step smears over up to 0.71 m, so it lies inside a base 1.4–1.5 m thick
const APRON = 1.8; // m of platform past each gable
const BASE = 0.75; // m: the rear base reaches this far behind the rear wall; the front one 0.9 m out
const FRONT_STEP = -0.15; // m: where the ground steps up to the floor, inside the front base
const [SECTION_F, , , SECTION_DF] = T2.section;
const OUTER = T2.interior[1] + 2 * T2.wall; // outer width of P31–P33, which the section is scaled by

const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const lerp = (a, b, t) => a + (b - a) * t;
const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix3 = (a, b, t) => [0, 1, 2].map((k) => lerp(a[k], b[k], t));
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
const entry = (key, label, evidence, ref, extra = {}) => ({ key: `storehouses:${key}`, label, kind: 'part', evidence, source: 'protzen2014', ref, ...extra });

const CULVERT = [0.012, 0.011, 0.01]; // the shadowed mouth of a culvert

const ENTRY = {
  base: entry('retaining', 'Retaining walls of the storehouse platforms', 'inferred', 'Ch. 5: the lower part of the rear wall is a retaining wall leaning into the hill (Fig. 5.17); the platforms step up the slope (Fig. 5.15)', { pattern: 'fieldstone' }),
  bench: entry('raised-floor', 'Raised rear half of the storehouse floor', 'measured', 'Ch. 5, Fig. 5.15: the rear half 40 cm above the front half'),
  duct: entry('ducts', 'Covered ventilation ducts in the raised floor', 'measured', 'Ch. 5, Fig. 5.16: covered ducts about every 1.2 m', { pattern: 'fieldstone' }),
  ledge: entry('ledge', 'Ledge under the rear windows', 'measured', 'Ch. 5: a ledge of 15–20 cm at the base of the rear windows'),
  pegs: entry('gable-pegs', 'Stone pegs under the verge', 'measured', 'Ch. 13, Fig. 13.17: pegs about 12 cm thick projecting 20 cm at 65 cm'),
  adobe: entry('adobe-gable', 'Adobe gable on the stone wall', 'sourced', 'Ch. 5 and 7, Fig. 7.1: the gable above P4\'s door is adobe on stone; adobes 82–84 × 18–20 × 5–6 cm'),
  floor: entry('platforms', 'Storehouse platforms and passages', 'inferred', 'Figs. 5.14–5.15: level passages between the stepped buildings, linking the gable doors'),
  path: entry('path', 'Path to the storehouses', 'choice', 'A bench 1.5 m wide cut into the hill from the corner of Laris Calle up to the gables of P110 and P31, at a constant gradient with steps where it climbs (ch. 1, the Chogana road); between low walls across the field (ch. 1, Fig. 1.5); the gable passages, Figs. 5.14–5.15'),
  steps: entry('path-steps', 'Steps and drain of the path to the storehouses', 'choice', 'One or two long fieldstones a step, 0.2 m high; a channel along the uphill edge, as beside the road at T\'iyupunku (ch. 2)', { pattern: 'fieldstone' }),
  pathWall: entry('path-wall', 'Retaining wall of the path to the storehouses', 'inferred', 'Fieldstone in clay, battered, without parapet, as the retaining walls of the Kachiqhata roads (ch. 6) and of the platforms (ch. 5, Fig. 5.17)', { pattern: 'fieldstone' }),
  culvert: entry('path-culvert', 'Culvert under the path to the storehouses', 'choice', 'Drains run under Inca roads and trails (Wright 2021)', { source: 'wright2021' }),
  unfinished: entry('unfinished', 'Unplastered fieldstone of an unfinished storehouse', 'sourced', 'Ch. 5: one type 1 building and two chambers left unfinished', { pattern: 'fieldstone' }),
};

// Buildings by layer id: inside size (from Protzen's appendix) and fit-out.
const L2 = T2.lengths; // P1-5, unlabelled, P31, P32, P33, P4, P61, P62, P7
// `adobe: [first, second]` raises a gable in adobe above the front eave (P4, P7; not built yet).
const SPEC = {
  P31: { type: 2, inside: [L2[2], 3.10], windows: T2.windows },
  P32: { type: 2, inside: [L2[3], 3.05], windows: T2.windows },
  P33: { type: 2, inside: [L2[4], 3.10], windows: T2.windows },
  P110: { type: 1 },
  P111: { type: 1, unfinished: true },
  P112: { type: 1, duct: true },
};
const GROUPS = [['P31', 'P32', 'P33'], ['P110', 'P111', 'P112']];
const T1_WALL = 0.5, T1_PARTITION = 0.4;

/**
 * townHole: { x0, x1, z0, z1 } the town ground covers (./town.mjs); the
 * patch leaves it alone except for TRAIL_TOWN_RECT, which the town ground
 * leaves to it.
 */
export function storehouseParts({ townHole = null } = {}) {
  const terrain = loadTerrain();
  const DEM = (x, z) => terrain.ground.heightAt(x, z);
  const F = loadFeatures();
  const mine = F.features.filter((f) => f.layer === STOREHOUSE_LAYER);
  const feat = (id) => {
    const f = mine.find((x) => x.id === id);
    if (!f) throw new Error(`storehouses: feature ${STOREHOUSE_LAYER}:${id} missing`);
    return f;
  };

  // --- Buildings and groups ----------------------------------------------------
  const groups = GROUPS.map((ids) => {
    const bs = ids.map((id) => {
      const f = feat(id), spec = SPEC[id], ring = f.ring;
      const c = ring.reduce((a, p) => ({ x: a.x + p.x / ring.length, z: a.z + p.z / ring.length }), { x: 0, z: 0 });
      // The long axis: the longest edge.
      let best = null;
      ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.z - p.z); if (!best || l > best.l) best = { l, x: (q.x - p.x) / l, z: (q.z - p.z) / l }; });
      let e = { x: best.x, z: best.z };
      // d = (-e.z, e.x) must point uphill.
      const g = { x: DEM(c.x + 2, c.z) - DEM(c.x - 2, c.z), z: DEM(c.x, c.z + 2) - DEM(c.x, c.z - 2) };
      if (-e.z * g.x + e.x * g.z < 0) e = { x: -e.x, z: -e.z };
      const b = { id, f, spec, c, e, d: { x: -e.z, z: e.x } };
      if (spec.type === 2) {
        b.t = T2.wall; b.L = spec.inside[0] + 2 * b.t; b.W = spec.inside[1] + 2 * b.t;
        b.dF = SECTION_DF * (b.W / OUTER); b.eF = SECTION_F;
        b.rise = T2.passage;
      } else {
        b.t = T1_WALL; b.L = 3 * T1.chamber[0] + 2 * T1_PARTITION + 2 * b.t; b.W = T1.chamber[1] + 2 * b.t;
        b.dF = b.W / 2; b.eF = T1.height;
        b.rise = 1.2; // the cut behind a type 1 building (choice)
      }
      b.ridge = b.eF + b.dF * TAN;
      b.eB = b.ridge - (b.W - b.dF) * TAN;
      return b;
    });
    // The group frame: the mean axis, centred on the buildings.
    const e0 = bs[0].e;
    const ex = bs.reduce((a, b) => a + (b.e.x * e0.x + b.e.z * e0.z > 0 ? b.e.x : -b.e.x), 0), ez = bs.reduce((a, b) => a + (b.e.x * e0.x + b.e.z * e0.z > 0 ? b.e.z : -b.e.z), 0);
    const el = Math.hypot(ex, ez), e = { x: ex / el, z: ez / el }, d = { x: -e.z, z: e.x };
    const C = { x: bs.reduce((a, b) => a + b.c.x, 0) / bs.length, z: bs.reduce((a, b) => a + b.c.z, 0) / bs.length };
    const st = (x, z) => ({ s: (x - C.x) * e.x + (z - C.z) * e.z, t: (x - C.x) * d.x + (z - C.z) * d.z });
    const grp = { bs, e, d, C, st };
    for (const b of bs) {
      // Each building square to the group's axis, its outline centred on the traced one.
      b.e = e; b.d = d;
      b.O = { x: b.c.x - e.x * b.L / 2 - d.x * b.W / 2, z: b.c.z - e.z * b.L / 2 - d.z * b.W / 2 };
      const o = st(b.O.x, b.O.z);
      b.s0 = o.s; b.t0 = o.t;
      b.map = (x, z) => ({ x: b.O.x + e.x * x + d.x * z, z: b.O.z + e.z * x + d.z * z });
      b.local = (x, z) => { const dx = x - b.O.x, dz = z - b.O.z; return { x: dx * e.x + dz * e.z, z: dx * d.x + dz * d.z }; };
      b.frame = { map: b.map, mapNormal: (x, z, nx, nz) => [e.x * nx + d.x * nz, e.z * nx + d.z * nz] };
    }
    // The reshaped hillside: a plane at Protzen's slope through the model's mean along the axis.
    const sMin = Math.min(...bs.map((b) => b.s0)) - APRON - 2, sMax = Math.max(...bs.map((b) => b.s0 + b.L)) + APRON + 2;
    const tMin = Math.min(...bs.map((b) => b.t0)) - 4.5, tMax = Math.max(...bs.map((b) => b.t0 + b.W)) + 5;
    let h = 0, n = 0;
    for (let s = sMin; s <= sMax; s += 1) for (let t = tMin; t <= tMax; t += 1) { const p = { x: C.x + e.x * s + d.x * t, z: C.z + e.z * s + d.z * t }; h += DEM(p.x, p.z) - SLOPE * t; n++; }
    grp.h0 = h / n;
    grp.plane = (t) => grp.h0 + SLOPE * t;
    grp.taper = bs[0].spec.type === 2 ? 14 : 8;
    grp.core = { sMin, sMax, tMin, tMax };
    // Downhill the taper is short, so that the patch stays off the valley
    // floor, where its shadow texture would meet the near mesh's shading.
    grp.down = 5;
    grp.weight = (x, z) => {
      const { s, t } = st(x, z);
      const ds = Math.max(0, sMin - s, s - sMax);
      const dt = t < tMin ? (tMin - t) / grp.down : Math.max(0, t - tMax) / grp.taper;
      return (1 - smooth(ds / grp.taper)) * (1 - smooth(dt));
    };
    const P = (s, t) => ({ x: C.x + e.x * s + d.x * t, z: C.z + e.z * s + d.z * t });
    const m = grp.taper;
    grp.ring = [P(sMin - m, tMin - grp.down), P(sMax + m, tMin - grp.down), P(sMax + m, tMax + m), P(sMin - m, tMax + m)];
    // Floors: each passage cut 0.3 m into the plane at the rear face.
    for (const b of bs) b.F = grp.plane(b.t0 + b.W) - b.rise + 0.3;
    // A building's front stands on the passage of the one below where that reaches it.
    for (const b of bs) {
      const below = bs.filter((o) => o !== b && o.t0 < b.t0);
      b.lower = below.length ? Math.max(...below.map((o) => o.F + o.rise)) : b.F - (b.spec.type === 2 ? 1.2 : 0.6);
    }
    console.log(`storehouses ${ids.join(' ')}: floors ${bs.map((b) => b.F.toFixed(1)).join(', ')} m; hillside ${grp.h0.toFixed(1)} m at the axis`);
    return grp;
  });
  const buildings = groups.flatMap((g) => g.bs);

  const natural = (x, z) => {
    let h = DEM(x, z);
    for (const g of groups) { const w = g.weight(x, z); if (w > 0) h = lerp(h, g.plane(g.st(x, z).t), w); }
    return h;
  };

  // --- Designed ground ------------------------------------------------------
  // Platforms (floor level, round the building and past its gables), then
  // passages behind, then aprons in front.
  const designed = (x, z) => {
    let pass = null, apron = null;
    for (const b of buildings) {
      const p = b.local(x, z);
      if (p.x < -APRON || p.x > b.L + APRON) continue;
      if (p.z >= FRONT_STEP && p.z < b.W) return { y: b.F, b };
      if (p.z >= b.W && p.z < b.W + 3 && !pass) pass = { y: b.F + b.rise, b };
      if (p.z < FRONT_STEP && p.z >= -1.6 && !apron) apron = { y: b.lower, b };
    }
    return pass ?? apron;
  };
  // --- The path up from the town (../trail.mjs) ---------------------------------
  // It ends at the north gable of P110 and the south gable door of P31,
  // beyond each platform, at its floor.
  const gableEnd = (id, north, across) => {
    const b = buildings.find((q) => q.id === id);
    const out = -b.e.z < 0 === north ? -1 : 1; // the end whose outward direction points the way asked
    const p = b.map(out < 0 ? -APRON - 0.3 : b.L + APRON + 0.3, across(b));
    return { x: p.x, z: p.z, y: b.F, axis: b.e };
  };
  const trail = planTrail({ nat: natural, p1: gableEnd('P110', true, (b) => b.W / 2), p3: gableEnd('P31', false, (b) => b.t + 0.85) });
  setTrailPlan(trail);
  console.log(`storehouse path: ${trail.runs.map((r) => `${r.name} ${r.L.toFixed(0)} m${r.risers.length ? `, ${r.risers.length} steps` : ''}`).join('; ')}; ${trail.landings.length} landings`);
  const site = designed;
  const designedAll = (x, z) => site(x, z) ?? trail.designed(x, z);
  const inBox = (b, x, z) => b && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
  const R = TRAIL_TOWN_RECT;
  if (townHole && !(R.x0 >= townHole.x0 && R.x1 <= townHole.x1 && R.z0 >= townHole.z0 && R.z1 <= townHole.z1)) throw new Error('storehouses: the path\'s rectangle must lie in the town ground');
  const rectRing = [{ x: R.x0 + 0.01, z: R.z0 + 0.01 }, { x: R.x1 - 0.01, z: R.z0 + 0.01 }, { x: R.x1 - 0.01, z: R.z1 - 0.01 }, { x: R.x0 + 0.01, z: R.z1 - 0.01 }];

  const earth = values(TOWN).albedo.earth;
  const colour = (x, z, L, w) => {
    // The hillside as the near mesh colours it, so the patch does not show.
    const base = terrain.albedoAt(x, z, NEAR.step, true);
    if (!L) return { albedo: base, id: 0 };
    const jit = 0.9 + 0.2 * hash(`${Math.round(x * 2)},${Math.round(z * 2)}`);
    if (L.trail === 'tread') return { albedo: mix3(base, scale3(earth, 0.8 * jit), w), id: 2 };
    if (L.trail === 'bank') return { albedo: mix3(base, scale3(earth, 0.95 * jit), w * 0.45 * smooth((L.y - natural(x, z) + 0.6) / 0.6)), id: 0 };
    if (L.trail) return { albedo: base, id: 2 };
    return { albedo: mix3(base, scale3(earth, jit), w), id: 1 };
  };
  // The town ground where the patch meets it: its 1 m grid, linear between
  // the grid's vertices (so the patch's 0.5 m border leaves no cracks), and
  // its normal.
  const townRim = (x, z) => {
    if (!inBox(townHole, x, z)) return null;
    const grid = (a, c) => {
      const x0 = Math.floor(a), z0 = Math.floor(c), fx = a - x0, fz = c - z0;
      const n = (i, j) => natural(x0 + i, z0 + j);
      return (n(0, 0) * (1 - fx) + n(1, 0) * fx) * (1 - fz) + (n(0, 1) * (1 - fx) + n(1, 1) * fx) * fz;
    };
    const d = 1, h = grid;
    const dx = (h(x + d, z) - h(x - d, z)) / (2 * d), dz = (h(x, z + d) - h(x, z - d)) / (2 * d), l = Math.hypot(dx, 1, dz);
    return { height: h(x, z), normal: [-dx / l, 1 / l, -dz / l] };
  };
  const patch = groundPatch({ terrain, rings: [...groups.map((g) => g.ring), ...trail.rings, rectRing], margin: 6, step: STEP, edge: 5,
    designed: designedAll, natural, colour,
    skip: (x, z) => inBox(townHole, x, z) && !inBox(R, x, z), rim: townRim });

  // --- Buildings ----------------------------------------------------------------
  const col = new Collector(terrain.ground);
  const stone = collector();
  const plaster = S.albedo.plaster, fieldstone = S.albedo.fieldstone, adobe = S.albedo.adobe;
  for (const b of buildings) {
    const key = b.f.key;
    const unfinished = !!b.spec.unfinished;
    const wallColour = unfinished ? fieldstone : plaster;
    const wallKey = unfinished ? { ...ENTRY.unfinished, label: `${b.f.label}: unplastered fieldstone` } : key;
    const parts = b.spec.type === 2 ? type2(b) : type1(b);
    col.add('walls', b.frame, parts.walls, wallColour, b.F, wallKey);
    if (parts.adobe.length) col.add('walls', b.frame, parts.adobe, adobe, b.F, ENTRY.adobe);
    if (parts.fit.length) col.add('walls', b.frame, parts.fit, plaster, b.F, ENTRY.bench);
    if (parts.ledge.length) col.add('walls', b.frame, parts.ledge, plaster, b.F, ENTRY.ledge);
    if (parts.roofs.length) {
      col.add('roofs', b.frame, parts.roofs, THATCH[1], b.F, key);
      col.add('timber', b.frame, parts.timber, TIMBER[0], b.F, key);
    }
    for (const g of parts.stone) stone.add(toScene(g.g, b), scale3(fieldstone, g.k ?? 1), g.entry);
    // Retaining bases: in front from the lower ground to the floor, behind
    // from the floor to the passage, each across the platform and its aprons.
    const x0 = -APRON, x1 = b.L + APRON;
    // The front base in lengths of up to a metre, each down to the ground
    // round it (the hillside, or the path cut past a gable), so it never hangs.
    const nb = Math.ceil(x1 - x0);
    const low = (x, z) => { const L = designedAll(x, z); return Math.min(natural(x, z), L ? L.y : Infinity); };
    for (let i = 0; i < nb; i++) {
      const a = x0 + ((x1 - x0) * i) / nb, c = x0 + ((x1 - x0) * (i + 1)) / nb;
      const hill = Math.min(...[[a - 1, -1.9], [c + 1, -1.9], [a - 1, b.t + 1], [c + 1, b.t + 1]].map(([u, v]) => { const q = b.map(u, v); return low(q.x, q.z); }));
      stone.add(toScene(box(a, c, Math.min(b.lower, hill) - b.F - 0.4, -0.02, -0.9, b.t), b), scale3(fieldstone, 0.95), ENTRY.base);
    }
    stone.add(toScene(box(x0, x1, -0.3, b.rise - 0.04, b.W - Math.min(BASE, b.t), b.W + BASE), b), scale3(fieldstone, 0.9), ENTRY.base);
  }

  // The path's steps and walls, seated on the patch as built.
  const groundAt = (x, z) => { const L = designedAll(x, z); return L ? L.y : natural(x, z); };
  const steps = collector(), pathWalls = collector();
  let seed = 1536;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const it of trail.build(groundAt, rand)) {
    if (it.kind === 'dark') pathWalls.add(it.g, CULVERT, ENTRY.culvert);
    else (it.kind === 'step' ? steps : pathWalls).add(it.g, scale3(fieldstone, it.shade), it.kind === 'step' ? ENTRY.steps : ENTRY.pathWall);
  }

  const walls = col.build('walls'), roofs = col.build('roofs'), fringe = col.build('fringe'), timber = col.build('timber');
  const St = stone.build(), Sp = steps.build(), Wp = pathWalls.build();
  return {
    holes: patch.holes,
    groundAt,
    parts: [
      { name: 'storehouse-ground', label: 'Storehouse platforms', article: ARTICLE, evidence: 'inferred', geometry: patch.geometry, albedo: patch.albedo,
        features: { keys: [null, ENTRY.floor, ENTRY.path], ids: patch.ids }, collide: 'ground', footprint: STEP * 0.4, bias: 0.05, sunTexture: { texel: 0.2, k: 2 }, surface: 'earth' },
      { name: 'storehouse-walls', label: 'Storehouses', article: ARTICLE, evidence: 'inferred', ...walls, surface: 'plaster', collide: 'solid',
        footprint: 0.6, bias: 0.02, sky: 0.5, atlas: { texel: 0.1, k: 2 }, smooth: { radius: 2.4, vertical: 0.4 }, skyFootprint: 0.5 },
      { name: 'storehouse-roofs', label: 'Storehouse roofs', article: ARTICLE, evidence: 'inferred', ...roofs, surface: 'thatch', collide: 'solid',
        footprint: 1.25, bias: 0.02, sky: 0.5, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.12 }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } },
      fringe && { name: 'storehouse-fringe', label: 'Storehouse roofs', article: ARTICLE, evidence: 'inferred', ...fringe, surface: 'thatch', collide: false, smooth: EAVE_LIGHT,
        footprint: 0.05, bias: 0.01, sky: 1 / 4 },
      { name: 'storehouse-timber', label: 'Storehouse roof frames', article: ARTICLE, evidence: 'choice', ...timber, collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 4 },
      { name: 'storehouse-stone', label: 'Storehouse platforms', article: ARTICLE, evidence: 'inferred', ...St, surface: 'stone', collide: 'solid',
        footprint: 0.2, bias: 0.02, sky: 0.5, atlas: { texel: 0.12, k: 2 } },
      { name: 'storehouse-path-steps', label: 'Path to the storehouses', article: ARTICLE, evidence: 'choice', ...Sp, surface: 'stone', collide: 'ground',
        footprint: 0.15, bias: 0.01, sky: 1 / 3 },
      { name: 'storehouse-path-walls', label: 'Path to the storehouses', article: ARTICLE, evidence: 'choice', ...Wp, surface: 'stone', collide: 'solid',
        footprint: 0.25, bias: 0.02, sky: 0.5 },
    ].filter(Boolean),
  };
}

// --- Building geometry, in the building's frame ------------------------------------

/** A type 2 storehouse: walls, gables, fit-out and roof. */
function type2(b) {
  const { L, W, t, eF, eB, dF, ridge } = b;
  const [nRear, nFront] = b.spec.windows;
  const [ww, wh] = T2.windowSize;
  const [dw, dh, gw, gh] = T2.door;
  const run = L - 2 * t;
  const row = (n, sill) => Array.from({ length: n }, (_, i) => ({ at: (run * (i + 0.5)) / n, bottom: sill, width: ww, height: wh }));
  const walls = [], adobe = [], fit = [], ledge = [], stone = [];
  walls.push(...shapeWall({ a: { x: t, z: 0 }, b: { x: L - t, z: 0 }, inward: { x: 0, z: 1 }, thickness: t, floor: 0, height: eF, foundation: 0.3, holes: row(nFront, 1.5) }));
  const rearSill = 3.6;
  walls.push(...shapeWall({ a: { x: t, z: W }, b: { x: L - t, z: W }, inward: { x: 0, z: -1 }, thickness: t, floor: 0, height: eB, foundation: 0.3, holes: row(nRear, rearSill) }));
  // Gables: stone to the eave of the front wall, above it stone or adobe.
  for (const [k, x0, sx] of [[0, 0, 1], [1, L, -1]]) {
    const door = { at: t + 0.85, width: dw, top: dw * 0.85, height: dh };
    walls.push(extrude([[0, -0.3], [W, -0.3], [W, eF], [0, eF]], [trapezoid(door, 0)], x0, sx, t));
    const win = { at: dF, width: gw, top: gw, height: gh };
    (b.spec.adobe?.[k] ? adobe : walls).push(extrude([[0, eF], [W, eF], [W, eB], [dF, ridge]], [trapezoid(win, rearSill)], x0, sx, t));
    // Pegs under the verge, along both slopes of the gable's outer face.
    const [pd, pp, ps] = T2.pegs;
    const along = (z0, z1) => { const n = Math.floor(Math.hypot(z1 - z0, (z1 - z0) * TAN) / ps); return Array.from({ length: n }, (_, i) => z0 + ((z1 - z0) * (i + 0.5)) / n); };
    for (const z of [...along(0.3, dF - 0.3), ...along(dF + 0.3, W - 0.3)]) {
      const y = (z <= dF ? eF + z * TAN : ridge - (z - dF) * TAN) - 0.3;
      // From inside the wall out through its outer face at x0.
      stone.push({ g: box(sx > 0 ? x0 - pp : x0 - 0.05, sx > 0 ? x0 + 0.05 : x0 + pp, y - pd / 2, y + pd / 2, z - pd / 2, z + pd / 2), entry: ENTRY.pegs, k: 1.1 });
    }
  }
  // Wall heads up to the rafters.
  walls.push(wallHead({ x0: t, x1: L - t, zo: 0, dz: 1, width: t, eave: eF, pitch: PITCH, rafter: ROOF.rafterDiameter }));
  walls.push(wallHead({ x0: t, x1: L - t, zo: W, dz: -1, width: t, eave: eB, pitch: PITCH, rafter: ROOF.rafterDiameter }));
  // The raised rear floor, its covered ducts, and the ledge under the rear windows.
  const zb = W / 2, step = T2.floorStep;
  fit.push(box(t, L - t, -0.05, step, zb, W - t));
  for (let x = t + 0.6; x < L - t - 0.3; x += T2.ductSpacing) {
    stone.push({ g: box(x - 0.18, x + 0.18, step, step + 0.05, zb + 0.03, W - t - 0.03), entry: ENTRY.duct, k: 1.05 });
    stone.push({ g: box(x - 0.1, x + 0.1, step - 0.2, step - 0.06, zb - 0.01, zb + 0.02), entry: ENTRY.duct, k: 0.25 });
  }
  ledge.push(box(t, L - t, rearSill - 0.08, rearSill, W - t - T2.ledge, W - t));
  const roof = storeRoof(b);
  return { walls, adobe, fit, ledge, stone, ...roof };
}

/** A type 1 storehouse: three chambers under a gable roof, or its unfinished walls. */
function type1(b) {
  const { L, W, t, eF, dF, ridge } = b;
  const [cw] = T1.chamber;
  const [ow, oh] = T1.opening;
  const walls = [], stone = [];
  const unfinished = !!b.spec.unfinished;
  const h = unfinished ? 1.3 : eF;
  const centres = [0, 1, 2].map((i) => t + cw / 2 + i * (cw + T1_PARTITION));
  // One opening near the floor of each chamber, in the downhill wall (measured: at most 49 × 65 cm).
  const openings = centres.map((c) => ({ at: c - t, bottom: 0.15, width: ow, height: oh }));
  walls.push(...shapeWall({ a: { x: t, z: 0 }, b: { x: L - t, z: 0 }, inward: { x: 0, z: 1 }, thickness: t, floor: 0, height: h, foundation: 0.3, holes: openings }));
  walls.push(...shapeWall({ a: { x: t, z: W }, b: { x: L - t, z: W }, inward: { x: 0, z: -1 }, thickness: t, floor: 0, height: h, foundation: 0.3 }));
  const gable = unfinished ? [[0, -0.3], [W, -0.3], [W, h], [0, h]] : [[0, -0.3], [W, -0.3], [W, eF], [dF, ridge], [0, eF]];
  const win = { at: dF, width: 0.3, top: 0.3, height: 0.35 };
  for (const [x0, sx] of [[0, 1], [L, -1]]) walls.push(extrude(gable, unfinished ? [] : [trapezoid(win, eF + 0.3)], x0, sx, t));
  // Partitions up to the rafters.
  const inner = unfinished ? [[t, 0], [W - t, 0], [W - t, h - 0.3], [t, h - 0.3]]
    : [[t, -0.3], [W - t, -0.3], [W - t, eF + t * TAN - 0.15], [dF, ridge - 0.15], [t, eF + t * TAN - 0.15]];
  for (let i = 1; i < 3; i++) {
    const x = t + i * cw + (i - 1) * T1_PARTITION;
    walls.push(extrude(inner, [], x, 1, T1_PARTITION));
  }
  if (b.spec.duct) stone.push({ g: box(t + 0.2, L - t - 0.2, -0.02, 0.03, W / 2 - 0.12, W / 2 + 0.12), entry: ENTRY.duct, k: 0.7 });
  if (unfinished) {
    // Stone brought up for the walls, stacked beside the building.
    let r = hash(b.id);
    const rnd = () => { r = (r * 9301 + 49297) % 233280 / 233280; return r; };
    for (let i = 0; i < 14; i++) {
      const x = L + 0.4 + rnd() * 1.1, z = 0.4 + rnd() * (W - 0.8), s = 0.22 + 0.15 * rnd();
      stone.push({ g: box(x - s, x + s, (i % 3) * 0.2, (i % 3) * 0.2 + s * 0.9, z - s * 0.8, z + s * 0.8), entry: ENTRY.unfinished, k: 0.9 + 0.2 * rnd() });
    }
    return { walls, adobe: [], fit: [], ledge: [], stone, roofs: [], timber: [] };
  }
  walls.push(wallHead({ x0: t, x1: L - t, zo: 0, dz: 1, width: t, eave: eF, pitch: PITCH, rafter: ROOF.rafterDiameter }));
  walls.push(wallHead({ x0: t, x1: L - t, zo: W, dz: -1, width: t, eave: eF, pitch: PITCH, rafter: ROOF.rafterDiameter }));
  return { walls, adobe: [], fit: [], ledge: [], stone, ...storeRoof(b) };
}

/**
 * The thatch and its frame. A symmetric gable roof (../town/thatch.mjs) of
 * span 2·dF is built, and its rear slope drawn up along itself so that its
 * eave comes onto the rear wall: the pitch and the slab's thickness keep, the
 * rear slope's courses close up.
 */
function storeRoof(b) {
  const { L, W, dF, eF } = b;
  const dB = W - dF;
  const seed = Math.round(b.c.x * 13.1) * 7919 + Math.round(b.c.z * 5.3);
  const look = roofLook(seed, 0.5, THATCH[1]);
  const span = 2 * dF;
  const r = gableRoof({ length: L, span, eave: eF, pitch: PITCH, overhang: ROOF.overhang, thickness: ROOF.thatch, look, seed });
  const frame = gableFrame({ span, eave: eF, pitch: PITCH, overhang: ROOF.overhang, spacing: ROOF.rafterSpacing, rafter: ROOF.rafterDiameter,
    ridgePole: ROOF.ridgePole, foot: r.soffit + 0.04, length: L, x0: b.t + 0.2, x1: L - b.t - 0.2 });
  const half = dF + ROOF.overhang;
  const pull = (g) => {
    if (dB >= dF - 1e-6) return g;
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const z = p[i + 2];
      if (z <= dF) continue;
      const dd = half - (z - dF);
      const shift = (dF - dB) * (1 - dd / half);
      p[i + 2] = z - shift;
      p[i + 1] += shift * TAN;
    }
    g.attributes.position.needsUpdate = true;
    return g;
  };
  return { roofs: [...r.thatch, ...r.detail].map(pull), timber: [...frame.timber, ...r.cords].map(pull) };
}

/**
 * Infill on a storehouse's flat wall head under a roof slope: a wedge along
 * the wall from `x0` to `x1` (along +x), rising from the outer top edge
 * (z = `zo`) to the rafters' underside over the inner face (`zo + dz *
 * width`), so the rafters bear on it. (The town's houses have rebated heads
 * with wall plates instead, ../town/shapes.mjs, eaveHead; no ledge is
 * recorded for the storehouses.) Building frame.
 */
function wallHead({ x0, x1, zo, dz, width, eave, pitch, rafter = 0.1 }) {
  const rise = width * Math.tan(pitch) - rafter / Math.cos(pitch);
  const zi = zo + dz * width;
  const P = (x, z, y) => new THREE.Vector3(x, y, z);
  const tri = (x) => [P(x, zo, eave - 0.02), P(x, zi, eave - 0.02), P(x, zi, eave + rise)];
  const [a0, a1, a2] = tri(x0), [b0, b1, b2] = tri(x1);
  return fromTriangles([a0, a1, a2, b0, b2, b1, a0, b0, b1, a0, b1, a1, a1, b1, b2, a1, b2, a2, a0, a2, b2, a0, b2, b0]);
}

/** An axis-aligned box in the building's frame, non-indexed. */
function box(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return g;
}

/** A trapezoidal opening { at, width, top, height } from `bottom`, as a hole path (z, y). */
function trapezoid(o, bottom) {
  return [[o.at - o.width / 2, bottom], [o.at - o.top / 2, bottom + o.height], [o.at + o.top / 2, bottom + o.height], [o.at + o.width / 2, bottom]];
}

/**
 * A wall across the building at x = x0, its outline given in (z, y) and
 * extruded by `depth` along +x (sx = 1) or -x (sx = -1); holes as paths.
 */
function extrude(outline, holes, x0, sx, depth) {
  const shape = new THREE.Shape(outline.map(([a, c]) => new THREE.Vector2(a, c)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([a, c]) => new THREE.Vector2(a, c))));
  let g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  if (g.index) g = g.toNonIndexed();
  const src = g.attributes.position.array, out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    out[i] = x0 + sx * src[i + 2];
    out[i + 1] = src[i + 1];
    out[i + 2] = src[i];
  }
  // (z, y, x·sx) is left-handed for sx = 1: flip the winding.
  if (sx > 0) {
    for (let i = 0; i < out.length; i += 9) for (let k = 0; k < 3; k++) { const v = out[i + 3 + k]; out[i + 3 + k] = out[i + 6 + k]; out[i + 6 + k] = v; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
  return geo;
}

/**
 * Maps building-frame geometry into the scene (for the stone collector),
 * split finely enough to carry the baked light, with shared vertices.
 */
function toScene(g, b) {
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) {
    const m = b.map(p[i], p[i + 2]);
    p[i] = m.x; p[i + 1] += b.F; p[i + 2] = m.z;
  }
  const s = subdivide(g, 0.8);
  s.computeVertexNormals();
  return mergeVertices(s, 1e-4);
}
