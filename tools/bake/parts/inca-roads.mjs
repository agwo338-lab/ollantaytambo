// Machu Picchu's Inca roads (data/sites/machu-picchu/features/inca-roads.geojson,
// made by tools/osm-roads.mjs; parameters src/shared/params/roads.js; article
// encyclopedia/machu-picchu/inca-trail.md):
// - in the near terrain (7.5 m), built in full (../road.mjs): the Inca Trail
//   from where it enters the near mesh over Intipunku down to the llaqta's
//   ground, the Inca bridge road with its log crossing, and the Huayna Picchu
//   stair; each on a ground patch cut into the near mesh (`holes`);
// - on the coarse terrain (30 m) beyond it, the trail from Llulluchapampa as
//   a strip draped on the terrain's triangles, lit by them (../drape.mjs).
// The trail's sections from the corridor's edge to Llulluchapampa are the
// region's (tools/bake/corridor.mjs).

import { ROADS, MP_TERRACES, TOWN, values } from '../../../src/shared/params/index.js';
import { drape, gridLocator } from '../drape.mjs';
import { loadFeatures } from '../features.mjs';
import { COVER } from '../landcover.mjs';
import { buildRoads, gather, planRoads, roadGround } from '../road.mjs';
import { smooth } from '../terraces.mjs';
import { loadTerrain, NEAR, nearCover } from './terrain.mjs';

export const ROAD_LAYER = 'inca-roads';
const RD = values(ROADS);
const ARTICLE = 'inca-trail';
const GRANITE = values(MP_TERRACES).albedo.granite, EARTH = values(TOWN).albedo.earth;
// The near road starts this far inside the near mesh's edge, the draped one
// reaches this far in: there the near mesh is still the coarse surface
// (../relief.mjs keeps 60 m clear), so the two overlap on the same ground.
const NEAR_START = 22.5, DRAPE_IN = 30;
// How far a traced line may move across the slope onto the ground's own
// line for the road (../road.mjs, snap): about the lines' error, and up to
// 80 m on the stretch from Wiñay Wayna to Intipunku, where the traced line
// runs up to 150 m below the contour the trail keeps on the elevation model.
const SHIFT = (key) => (key === 'inca-roads:trail-7a' ? 80 : 15);

const box = (m) => ({ x0: NEAR.x0 + m, x1: NEAR.x1 - m, z0: NEAR.z0 + m, z1: NEAR.z1 - m });
const inBox = (b, x, z, m = 0) => x >= b.x0 - m && x <= b.x1 + m && z >= b.z0 - m && z <= b.z1 + m;

/** A feature's line every metre, each point carrying the feature's key. */
function dense(f) {
  const out = [];
  f.points.forEach((p, i) => {
    if (i === 0) { out.push({ x: p.x, z: p.z, key: f.key }); return; }
    const a = f.points[i - 1], l = Math.hypot(p.x - a.x, p.z - a.z), n = Math.max(1, Math.round(l));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((p.x - a.x) * k) / n, z: a.z + ((p.z - a.z) * k) / n, key: f.key });
  });
  return out;
}

/** Runs of consecutive points where keep(p) holds and no gap exceeds 3 m. */
function runs(points, keep, min = 20) {
  const out = [];
  let cur = [];
  const close = () => { if (cur.length > min) out.push(cur); cur = []; };
  points.forEach((p, i) => {
    if (i > 0 && Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z) > 3) close();
    if (keep(p)) cur.push(p); else close();
  });
  close();
  return out;
}

/**
 * @param holes the llaqta's ground patch cells (../parts/llaqta.mjs): the roads stop short of them
 * @param v2 terrain v2 (../terrain2/): { box, crossing, dip }: the roads are
 *   built in full inside `box` (the detail box) and their ground is left to
 *   the height images (no patch, no draped strip); trail specs take the
 *   crossing limits and dip window given
 * @returns { holes, parts, plan, groundKeys, lines } — holes for the near
 *   mesh; parts with their groups; for v2 the trail's lines beyond the box
 */
export function incaRoadParts({ holes: llaqtaHoles, LOD, v2 = null }) {
  const t = loadTerrain();
  const F = loadFeatures();
  const mine = F.features.filter((f) => f.layer === ROAD_LAYER);
  const byKey = new Map(mine.map((f) => [f.key, f]));
  const nat = (x, z) => t.ground.heightAt(x, z);
  const cover = nearCover();
  const inLlaqta = (x, z, m = 0) => llaqtaHoles.some((h) => inBox(h, x, z, m));

  // --- Feature entries ------------------------------------------------------
  const FEJOS = 'pp. 54–57';
  const shared = {
    riser: { key: 'roads:steps', label: 'Steps of the Inca road', kind: 'part', evidence: 'inferred', source: 'fejos1944', pattern: 'pecked',
      ref: `${FEJOS}: stairs part built, part cut in the rock; flights where the elevation model's slope needs them, each of even risers (src/shared/params/roads.js)` },
    rockStep: { key: 'roads:rock-steps', label: 'Steps cut in the granite', kind: 'part', evidence: 'inferred', source: 'fejos1944', pattern: 'terrace',
      ref: `${FEJOS}: stairs part cut in the rock, and outcrops cut down to the road's surface; here where the near terrain is rock` },
    drain: { key: 'roads:drain', label: 'Drain channel beside the steps', kind: 'part', evidence: 'inferred', source: 'fejos1944', pattern: 'pecked',
      ref: `${FEJOS}: staircases carry a small drain channel beside them` },
    wall: { key: 'roads:wall', label: 'Retaining wall of the Inca road', kind: 'part', evidence: 'inferred', source: 'fejos1944', pattern: 'terrace',
      ref: `${FEJOS}: mountainside roads built up on the outer side with a well-built wall, 8 m or more high on the steepest ground; heights here from the elevation model, the masonry the coursed granite fieldstone of the llaqta's terraces` },
    culvert: { key: 'roads:culvert', label: 'Culvert under the Inca road', kind: 'part', evidence: 'inferred', source: 'wright2021', pattern: 'terrace',
      ref: 'Drains run under Inca roads and trails (Wright 2021); one at the low point of each causeway' },
    cliff: { key: 'roads:cliff', label: 'Cliff face at the Inca bridge', kind: 'part', evidence: 'inferred', source: 'wrightValencia2000', pattern: 'pecked',
      ref: 'Machupicchu. Investigaciones interdisciplinarias, Tomo I pp. 335–337: the bridge road runs on a built facing along a sheer cliff; here the rock face beside the log crossing, where the elevation model does not resolve the cliff' },
    logs: { key: 'roads:logs', label: 'Log crossing of the Inca bridge road', kind: 'part', evidence: 'sourced', source: 'wrightValencia2000',
      ref: 'Machupicchu. Investigaciones interdisciplinarias, Tomo I pp. 335–337: a gap in the stone facing crossed by movable logs; their number and size a choice' },
  };
  const waynaSteps = { ...shared.riser, key: 'roads:wayna-steps', label: 'Steps of the Huayna Picchu stair', source: 'osm',
    ref: 'OpenStreetMap way 42871036 (steps); how much of the stair is original is open; flights from the elevation model' };
  const entry = (kind, fkey) => {
    const f = byKey.get(fkey);
    if (kind === 'tread') return { key: `${fkey}:tread`, label: f.label, kind: 'path', evidence: f.evidence, source: f.source, ref: f.ref, article: ARTICLE, pattern: 'flags' };
    if (kind === 'riser' && f.id === 'wayna-stair') return waynaSteps;
    return shared[kind];
  };
  const groundKeys = [
    { key: 'roads:hillside', label: 'Ridge and gorge of Machu Picchu', kind: 'part', evidence: 'measured', source: 'copernicusDem', article: 'machu-picchu', ref: 'The elevation model\'s surface round the roads' },
    { key: 'roads:shoulder', label: 'Shoulder of the Inca road', kind: 'part', evidence: 'choice', ref: 'Trodden earth between the paving and the bank (src/shared/params/roads.js, shoulder)' },
    { key: 'roads:bank', label: 'Bank of the Inca road', kind: 'part', evidence: 'inferred', source: 'fejos1944', ref: `${FEJOS}: the road built up on its outer side rather than cut in; the cut and fill here are the bench its profile needs` },
    { key: 'roads:gap', label: 'Break in the facing of the Inca bridge road', kind: 'part', evidence: 'sourced', source: 'wrightValencia2000', article: ARTICLE,
      ref: 'Machupicchu. Investigaciones interdisciplinarias, Tomo I pp. 335–337: the stone facing breaks off and logs span the gap; here a level slot under the logs, open downhill, where the elevation model does not resolve the cliff' },
  ];

  // --- The roads in the near terrain -------------------------------------
  const inner = v2 ? { x0: v2.box.x0 + 30, x1: v2.box.x1 - 30, z0: v2.box.z0 + 30, z1: v2.box.z1 - 30 } : box(NEAR_START);
  const keepNear = (p) => inBox(inner, p.x, p.z) && !inLlaqta(p.x, p.z, 2);
  const trailFeatures = mine.filter((f) => (f.id.startsWith('trail-') || f.id === 'gate') && f.attr('structure') !== 'tunnel')
    .sort((a, b) => (a.id === 'gate') - (b.id === 'gate') || a.id.localeCompare(b.id));
  const trailLine = trailFeatures.flatMap(dense);
  const specs = [];
  const trailCrossing = v2 ? { crossing: v2.crossing, dip: v2.dip } : {};
  runs(trailLine, keepNear).forEach((pts, i) => specs.push({ name: `trail${i}`, points: pts, hw: RD.width.trail / 2, gmax: RD.gradient.trail, shift: SHIFT, span: 400, crossings: true, ...trailCrossing }));
  const bridge = mine.find((f) => f.id === 'inca-bridge');
  // The bridge road's facing and gap stand on a cliff of the fault face,
  // which the 7.5 m terrain does not resolve: round the gap the ground is
  // taken as the granite (cut faces, rock-cut steps, rock cover).
  let cliff = () => 0;
  if (bridge) {
    const pts = dense(bridge);
    const node = pts[pts.length - 1];
    cliff = (x, z) => 1 - smooth((Math.hypot(x - node.x, z - node.z) - 7) / 7);
    // Run on 12 m past the bridge, so the gap is crossed onto a stretch of road.
    const a = pts[pts.length - 2], b = pts[pts.length - 1], l = Math.hypot(b.x - a.x, b.z - a.z);
    for (let k = 1; k <= 12; k++) pts.push({ x: b.x + ((b.x - a.x) / l) * k, z: b.z + ((b.z - a.z) / l) * k, key: b.key });
    runs(pts, keepNear).forEach((q, i, all) => specs.push({ name: `bridge${i}`, points: q, hw: RD.width.bridge / 2, gmax: RD.gradient.trail, shift: 20, freeEnd: true, crossings: true, gap: i === all.length - 1 ? 12 : 0 }));
  }
  const wayna = mine.find((f) => f.id === 'wayna-stair');
  if (wayna) runs(dense(wayna), keepNear).forEach((q, i) => specs.push({ name: `wayna${i}`, points: q, hw: RD.width.wayna / 2, gmax: RD.gradient.wayna, passes: 6, landing: RD.switchback.landing / 2, wallMax: RD.switchback.wall, openEnd: true, zigzag: { g: RD.switchback.gradient, half: RD.switchback.half } }));

  const plan = planRoads({ roads: specs, nat, rockAt: (x, z) => Math.max(cover(x, z)[3], cliff(x, z)) });
  if (v2) return v2Roads();
  const skipBox = box(7.5);
  const G = roadGround(plan, { terrain: t, nat, entries: groundKeys, skip: (x, z) => inLlaqta(x, z) || !inBox(skipBox, x, z) });
  // The soil pattern's cover: the near mesh's on the hillside, none on the
  // road's earthworks except rock in cuts made in rock.
  {
    const pos = G.geometry.attributes.position.array, nor = G.geometry.attributes.normal.array, n = pos.length / 3;
    const c = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], z = pos[i * 3 + 2], L = plan.designed(x, z), q = cover(x, z);
      if (!L || (L.kind === 'bank' && L.cut < 0.05 && L.fill < 0.05)) c.set(q, i * 4);
      else c.set([nor[i * 3 + 1], L.kind === 'bank' ? q[1] * 0.5 : 0, 0.5, L.kind === 'bank' && L.cut > 0.05 && L.rock > 0.5 ? q[3] : 0], i * 4);
      // The slot under the log crossing: the cliff's rock.
      if (L?.kind === 'gap') c[i * 4 + 3] = Math.max(c[i * 4 + 3], cliff(x, z));
    }
    G.cover = c;
  }
  const groundAt = (x, z) => { const L = plan.designed(x, z); return L ? L.y : nat(x, z); };
  let seed = 1520;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const built = buildRoads(plan, { ground: groundAt, nat, rand, entry });
  for (const r of plan.roads) {
    const p = r.profile, stairs = p.pieces.filter((q) => q.type === 'stair');
    console.log(`${r.name}: ${r.L.toFixed(0)} m (moved up to ${r.moved.toFixed(0)} m across, bent up to ${r.bent.toFixed(1)} m into gullies), ${p.risers.length} steps in ${stairs.length} flights, ${p.corners.length} landings, walls ${r.stats.wallLength.toFixed(0)} m (up to ${r.stats.maxWall.toFixed(1)} m at ${r.stats.maxWallAt.toFixed(0)}), ${r.stats.culverts} culverts`);
  }
  const paving = gather(built.paving), walls = gather(built.walls), timber = gather(built.timber);

  // --- The trail on the coarse terrain -------------------------------------
  const n = t.n;
  const dbox = box(DRAPE_IN);
  const canopy = (x, z) => { let k = 0; for (const dx of [-10, 0, 10]) for (const dz of [-10, 0, 10]) if (t.classAt(x + dx, z + dz) === COVER.FOREST) k++; return k / 9; };
  const lines = mine.filter((f) => f.id.startsWith('trail-') && f.attr('structure') !== 'tunnel').flatMap((f) => runs(dense(f), (p) => !inBox(dbox, p.x, p.z), 2)
    .map((points) => ({ points, hw: RD.width.trail / 2, verge: RD.verge, entry: f.key, tread: f.attr('surface') === 'paved' ? GRANITE : EARTH })));
  const D = drape({
    lines: lines.map((l) => ({ ...l, entry: { key: l.entry } })),
    grid: { x0: t.meta.originX, z0: t.meta.originZ, s: t.meta.spacing, heightAt: (x, z) => t.hf.heightAt(x, z), locate: gridLocator(t.hf, (c, r) => (c >= 0 && r >= 0 && c < n && r < n ? r * n + c : -1)) },
    vertexAlbedo: t.albedo, vertexNormal: t.normals, canopy, lift: 0.05, step: 4,
  });
  if (D) D.features.keys = D.features.keys.map((k) => k.key);
  console.log(`Inca Trail on the coarse terrain: ${lines.length} lines, ${D ? D.geometry.attributes.position.count : 0} vertices`);

  const common = { article: ARTICLE, group: 'town', tile: 50, lod: LOD.town };
  // Terrain v2: the road's ground is the height images' (the designed
  // levels written into them); the paving, steps, walls and logs as before,
  // and the trail's lines beyond the box for the images' material.
  function v2Roads() {
    const groundAt = (x, z) => { const L = plan.designed(x, z); return L ? L.y : nat(x, z); };
    let seed = 1520;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const built = buildRoads(plan, { ground: groundAt, nat, rand, entry });
    for (const r of plan.roads) {
      const p = r.profile, stairs = p.pieces.filter((q) => q.type === 'stair');
      console.log(`${r.name}: ${r.L.toFixed(0)} m (moved up to ${r.moved.toFixed(0)} m across, bent up to ${r.bent.toFixed(1)} m into gullies), ${p.risers.length} steps in ${stairs.length} flights, walls ${r.stats.wallLength.toFixed(0)} m (up to ${r.stats.maxWall.toFixed(1)} m), ${r.stats.culverts} culverts`);
    }
    const paving = gather(built.paving), walls = gather(built.walls), timber = gather(built.timber);
    const common = { article: ARTICLE, group: 'town', tile: 50, lod: LOD.town };
    const outer = { x0: v2.box.x0 + 40, x1: v2.box.x1 - 40, z0: v2.box.z0 + 40, z1: v2.box.z1 - 40 };
    const lines = mine.filter((f) => f.id.startsWith('trail-') && f.attr('structure') !== 'tunnel').flatMap((f) => runs(dense(f), (p) => !inBox(outer, p.x, p.z), 2)
      .map((points) => ({ points, hw: RD.width.trail / 2, verge: RD.verge, key: f.key, tread: f.attr('surface') === 'paved' ? GRANITE : EARTH })));
    return {
      holes: [], plan, nat, groundKeys, lines, cliff,
      parts: [
        paving && { name: 'road-paving', label: 'Inca roads', evidence: 'inferred', ...paving, surface: 'stone', collide: 'ground', footprint: 0.2, bias: 0.02, sky: 1 / 4, ...common },
        walls && { name: 'road-walls', label: 'Retaining walls of the Inca roads', evidence: 'inferred', ...walls, surface: 'stone', collide: 'solid', footprint: 0.3, bias: 0.02, sky: 1 / 4, ...common },
        timber && { name: 'road-logs', label: 'Log crossing of the Inca bridge road', evidence: 'sourced', ...timber, collide: 'ground', footprint: 0.1, bias: 0.01, sky: 1 / 4, ...common },
      ].filter(Boolean),
    };
  }
  const parts = [
    { name: 'road-ground', label: 'Inca roads', article: ARTICLE, evidence: 'inferred', geometry: G.geometry, albedo: G.albedo, features: G.features, cover: G.cover,
      collide: 'ground', footprint: 0.3, bias: 0.05, sky: 1 / 3, surface: 'soil', group: 'terrain', tile: 250, lod: [{ far: 45, error: 0.03 }, ...(LOD.ground ?? [])] },
    paving && { name: 'road-paving', label: 'Inca roads', evidence: 'inferred', ...paving, surface: 'stone', collide: 'ground', footprint: 0.2, bias: 0.02, sky: 1 / 4, ...common },
    walls && { name: 'road-walls', label: 'Retaining walls of the Inca roads', evidence: 'inferred', ...walls, surface: 'stone', collide: 'solid', footprint: 0.3, bias: 0.02, sky: 1 / 4, ...common },
    timber && { name: 'road-logs', label: 'Log crossing of the Inca bridge road', evidence: 'sourced', ...timber, collide: 'ground', footprint: 0.1, bias: 0.01, sky: 1 / 4, ...common },
    D && { name: 'trail-drape', label: 'Inca Trail', article: ARTICLE, evidence: 'inferred', geometry: D.geometry, albedo: D.albedo, features: D.features,
      collide: false, footprint: 0, decal: true, across: D.across, copyLight: { part: 'terrain', ...D.copyLight }, group: 'terrain', tile: 1000 },
  ].filter(Boolean);
  return { holes: G.holes, parts, plan };
}
