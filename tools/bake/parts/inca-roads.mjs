// The long-distance Inca roads (features/inca-roads.geojson of the sites and
// the region, written by tools/road-route.mjs; bridges in inca-bridges.geojson
// beside them; parameters src/shared/params/roads.js; article
// encyclopedia/machu-picchu/inca-trail.md), built by ../road.mjs:
// - Machu Picchu's (incaRoadParts): the Inca Trail from the corridor over
//   Intipunku to the llaqta, the upper road, the branch to Wiñay Wayna, the
//   Inca bridge road and the Huayna Picchu stair. On terrain v2 the whole
//   tile's ground takes their levels (../terrain2/); on v1 the near terrain
//   does, on a patch, and beyond it the trail is a strip draped on the ground
//   (../drape.mjs).
// - The corridor's and Ollantaytambo's (benchRoads): the ground there is a
//   mesh of 7.5 to 45 m that no road could be cut into, so the road is a bed
//   of its own laid on it, flush with the hillside at its uphill edge and
//   walled down to it on the other, with the draped strip under it for the
//   eye far off.

import { existsSync, readFileSync } from 'node:fs';
import { lonLatToScene, SITE_DATA } from '../../../src/shared/config.js';
import { ROADS, MP_TERRACES, TOWN, values } from '../../../src/shared/params/index.js';
import { drape, gridLocator, STRIP_LOD } from '../drape.mjs';
import { loadFeatures } from '../features.mjs';
import { COVER } from '../landcover.mjs';
import { buildRoads, gather, planRoads, roadGround } from '../road.mjs';
import { buildBridge } from '../road-bridges.mjs';
import { tunnelRock } from '../road-tunnel.mjs';
import { smooth } from '../terraces.mjs';
import { loadTerrain, NEAR, nearCover } from './terrain.mjs';

export const ROAD_LAYER = 'inca-roads';
const RD = values(ROADS);
const ARTICLE = 'inca-trail', FEJOS = 'pp. 54–57';
const GRANITE = values(MP_TERRACES).albedo.granite, EARTH = values(TOWN).albedo.earth;
// The near road starts this far inside the near mesh's edge, the draped one
// reaches this far in: there the near mesh is still the coarse surface
// (../relief.mjs keeps 60 m clear), so the two overlap on the same ground.
const NEAR_START = 22.5, DRAPE_IN = 30;
// How far a line may move across the slope onto the ground's own line for the
// road (../road.mjs, snap): one laid on the model's ground already
// (tools/road-route.mjs) a little, a traced one about its error.
const shiftOf = (byKey) => (key) => ((byKey.get(key)?.attr('line') ?? 'traced') === 'traced' ? 15 : 4);
const paving = (byKey) => (key) => ['paved', 'steps'].includes(byKey.get(key)?.attr('surface') ?? 'paved');

/** Within `m` of an Inca road's line (features/inca-roads.geojson), where no tree or shrub stands. */
export function onRoad(m = 2.6) {
  const cells = new Map(), C = 20;
  for (const f of loadFeatures().byKind('path').filter((q) => q.layer === ROAD_LAYER)) f.points.slice(1).forEach((b, i) => {
    const a = f.points[i], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
    for (let k = 0; k <= n; k++) {
      const p = [a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n], key = `${Math.floor(p[0] / C)},${Math.floor(p[1] / C)}`;
      cells.get(key)?.push(p) ?? cells.set(key, [p]);
    }
  });
  return (x, z) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (cells.get(`${Math.floor(x / C) + i},${Math.floor(z / C) + j}`)?.some(([a, b]) => Math.hypot(a - x, b - z) < m)) return true;
    return false;
  };
}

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

/** The points with others between them where they lie more than about a metre apart. */
function densify(points) {
  return points.flatMap((p, i) => {
    if (!i) return [p];
    const a = points[i - 1], n = Math.max(1, Math.round(Math.hypot(p.x - a.x, p.z - a.z)));
    return Array.from({ length: n }, (_, k) => ({ ...p, x: a.x + ((p.x - a.x) * (k + 1)) / n, z: a.z + ((p.z - a.z) * (k + 1)) / n }));
  });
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

/** What the pieces of a road are called and rest on: entry(kind, feature key). byKey: the features by key. */
function roadEntries(byKey, ways = new Map()) {
  const shared = {
    riser: { key: 'roads:steps', label: 'Steps of the Inca road', kind: 'part', evidence: 'inferred', source: 'fejos1944', pattern: 'steps',
      ref: `${FEJOS}: stairs part built, part cut in the rock; flights where the elevation model's slope needs them, each of even risers (src/shared/params/roads.js)` },
    rockStep: { key: 'roads:rock-steps', label: 'Steps cut in the granite', kind: 'part', evidence: 'inferred', source: 'fejos1944', pattern: 'boulder',
      ref: `${FEJOS}: stairs part cut in the rock, and outcrops cut down to the road's surface; here where the near terrain is rock` },
    drain: { key: 'roads:drain', label: 'Drain channel beside the steps', kind: 'part', evidence: 'inferred', source: 'fejos1944', pattern: 'road',
      ref: `${FEJOS}: staircases carry a small drain channel beside them` },
    wall: { key: 'roads:wall', label: 'Retaining wall of the Inca road', kind: 'part', evidence: 'inferred', source: 'fejos1944', pattern: 'terrace',
      ref: `${FEJOS}: mountainside roads built up on the outer side with a well-built wall, 8 m or more high on the steepest ground; heights here from the elevation model, the masonry the granite fieldstone of the llaqta's terraces` },
    pier: { key: 'roads:pier', label: 'Pier of an Inca bridge', kind: 'part', evidence: 'inferred', source: 'protzen2014', pattern: 'terrace',
      ref: 'ch. 1: the bridge at Ollantaytambo stood on a pier in the river, of which the footing remains; its height and the floor over it the model\'s' },
    bridge: { key: 'roads:bridge', label: 'Bridge of the Inca road', kind: 'part', evidence: 'inferred', source: 'squier1877',
      ref: 'pp. 505, 545: a floor of sticks and matting on cables of plaited fibre, a smaller cable each side; the form of 1865, taken for the Inca bridge\'s; small rivers on logs' },
    culvert: { key: 'roads:culvert', label: 'Culvert under the Inca road', kind: 'part', evidence: 'inferred', source: 'wright2021', pattern: 'terrace',
      ref: 'Drains run under Inca roads and trails (Wright 2021); one at the low point of each causeway' },
    cliff: { key: 'roads:cliff', label: 'Cliff face at the Inca bridge', kind: 'part', evidence: 'inferred', source: 'wrightValencia2000', pattern: 'pecked',
      ref: 'Machupicchu. Investigaciones interdisciplinarias, Tomo I pp. 335–337: the bridge road runs on a built facing along a sheer cliff; here the rock face beside the log crossing, where the elevation model does not resolve the cliff' },
    tunnel: { key: 'roads:tunnel', label: 'Granite over the tunnel of the Inca road', kind: 'part', evidence: 'inferred', source: 'fejos1944', pattern: 'boulder',
      ref: 'p. 56: the road passes about 20 m through solid granite along a cleft, its halves parted by an opening of about two thirds of a metre; the elevation model shows no rock there, and the form of the buttress is a choice' },
    logs: { key: 'roads:logs', label: 'Log crossing of the Inca bridge road', kind: 'part', evidence: 'sourced', source: 'wrightValencia2000',
      ref: 'Machupicchu. Investigaciones interdisciplinarias, Tomo I pp. 335–337: a gap in the stone facing crossed by movable logs; their number and size a choice' },
  };
  const waynaSteps = { ...shared.riser, key: 'roads:wayna-steps', label: 'Steps of the Huayna Picchu stair', source: 'osm',
    ref: 'OpenStreetMap way 42871036 (steps); how much of the stair is original is open; flights from the elevation model' };
  const entry = (kind, fkey) => {
    const f = byKey.get(fkey) ?? ways.get(fkey);
    if (kind === 'tread') return { key: `${fkey}:tread`, label: f.label, kind: 'path', evidence: f.evidence, source: f.source, ref: f.ref, article: f.article ?? ARTICLE, pattern: f.attr('structure') === 'tunnel' ? 'boulder' : ways.has(fkey) || paving(byKey)(fkey) ? 'road' : 'trodden' };
    if (kind === 'riser' && f.id === 'wayna-stair') return waynaSteps;
    return shared[kind];
  };
  return entry;
}

/** The roads' parts from their plan: the bed and steps, the walls, the wood and fibre; with a line in the log for each road. */
function builtParts(plan, { ground, nat, entry, LOD, bridges = [], name = 'road' }) {
  let seed = 1520;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const { paving, walls, timber } = buildRoads(plan, { ground, nat, rand, entry });
  for (const r of plan.roads) if (r.spec.tunnel) tunnelRock(r, { nat, M: walls, entry: entry('tunnel', r.key(0)) });
  for (const b of bridges) timber.push(...buildBridge(b.f, { deck: b.deck, nat: ground, M: walls, entry, rand }).timber);
  for (const r of plan.roads) {
    const p = r.profile, stairs = p.pieces.filter((q) => q.type === 'stair');
    console.log(`${r.name}: ${r.L.toFixed(0)} m (moved up to ${r.moved.toFixed(0)} m across, bent up to ${r.bent.toFixed(1)} m into gullies), ${p.risers.length} steps in ${stairs.length} flights, ${p.corners.length} landings, walls ${r.stats.wallLength.toFixed(0)} m (up to ${r.stats.maxWall.toFixed(1)} m at ${r.stats.maxWallAt.toFixed(0)}), ${r.stats.culverts} culvert mouths`);
  }
  // Lean meshes on long tiles: full detail to 45 m, then the town's levels.
  const common = { article: ARTICLE, group: 'roads', tile: 120, step: [0.01, 0.01, 0.01], lod: (LOD.town ?? []).filter((l) => l.far >= 45) };
  const P = paving.part(), W = walls.part(), T = gather(timber);
  return [
    P && { name: `${name}-paving`, label: 'Inca roads', evidence: 'inferred', ...P, surface: 'stone', collide: 'ground', footprint: 0.2, bias: 0.03, sky: 1 / 4, ...common },
    W && { name: `${name}-walls`, label: 'Retaining walls of the Inca roads', evidence: 'inferred', ...W, surface: 'stone', collide: 'solid', footprint: 0.3, bias: 0.03, sky: 1 / 4, ...common },
    T && { name: `${name}-logs`, label: 'Bridges of the Inca roads', evidence: 'inferred', ...T, collide: 'ground', footprint: 0.1, bias: 0.02, sky: 1 / 4, ...common },
  ].filter(Boolean);
}

/** The level of a road's bed where it leaves a tile at p, over the ground nat across its width: the same from both sides. */
function edgeLevel(nat, p, tile, hw) {
  const alongX = Math.min(p.x - tile.x0, tile.x1 - p.x) < Math.min(p.z - tile.z0, tile.z1 - p.z);
  let y = -Infinity;
  for (const o of [-1, -0.5, 0, 0.5, 1]) y = Math.max(y, nat(alongX ? p.x : p.x + o * (hw + RD.wall.thickness), alongX ? p.z + o * (hw + RD.wall.thickness) : p.z));
  return y;
}

/**
 * The bridges ("spans", features of structure `bridge`) over a ground (x, z) → y.
 * @returns { onSpan(p): the bridge p lies on, over its abutments' faces, or null;
 *   decks: Map(key → [level at its first end, at its last]); deckAt(p): the level at which a road meets the bridge that ends at p, or null }
 */
function bridgesOver(spans, ground) {
  /** Where p lies along a bridge (m from its first abutment; null clear of it), over the abutments' faces. */
  const onSpan = (p) => {
    for (const b of spans) {
      const a = b.points[0], e = b.points.at(-1), l = Math.hypot(e.x - a.x, e.z - a.z), dx = (e.x - a.x) / l, dz = (e.z - a.z) / l;
      const s = (p.x - a.x) * dx + (p.z - a.z) * dz;
      if (s > 0 && s < l && Math.abs((p.x - a.x) * -dz + (p.z - a.z) * dx) < 4) return b;
    }
    return null;
  };
  const highest = (p) => Math.max(...[[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].map(([a, b]) => ground(p.x + a, p.z + b)));
  const decks = new Map(spans.map((f) => {
    const rise = f.attr('rise') ?? (f.attr('bridge') === 'suspension' ? [0.6, 0.6] : [0.5, 0.5]), y = [f.points[0], f.points.at(-1)].map((p, i) => highest(p) + rise[i]);
    // A log bridge lies level, on the higher bank's level.
    return [f.key, f.attr('bridge') === 'suspension' ? y : [Math.max(...y), Math.max(...y)]];
  }));
  const deckAt = (p) => {
    for (const b of spans) for (const e of [0, 1]) { const q = e ? b.points.at(-1) : b.points[0]; if (Math.hypot(p.x - q.x, p.z - q.z) < 6) return decks.get(b.key)[e] - 0.02; }
    return null;
  };
  return { onSpan, decks, deckAt };
}

/**
 * The roads of a scene whose ground is a mesh too coarse to cut them into (the
 * corridor, Ollantaytambo): each a bed on the ground as it is drawn, with
 * its bridges.
 * @param ground (x, z) → the drawn mesh's height
 * @param tiles the tiles ({ x0, x1, z0, z1 }) a road may end at the edge of
 * @param gates, ways where roads end at a stop's own, and the ways of the stops (../stops.mjs, stopEnds, stopWays)
 * @returns { plan, nat, parts, lines } — lines: the features drawn, for the draped strip
 */
export function benchRoads({ ground, LOD, name, tiles = [], gates = [], ways = [], planOnly = false }) {
  const F = loadFeatures().byKind('path').filter((f) => [ROAD_LAYER, 'inca-bridges'].includes(f.layer)), byKey = new Map(F.map((f) => [f.key, f]));
  const spans = F.filter((f) => f.attr('structure') === 'bridge'), lines = F.filter((f) => !f.attr('structure'));
  const entry = roadEntries(byKey, new Map(ways.map((w) => [w.key, { ...w, attr: () => undefined }])));
  // Sections that follow on from one another make one road.
  const chains = [];
  for (const f of lines) {
    const last = chains.at(-1)?.at(-1)?.points.at(-1), a = f.points[0];
    if (last && Math.hypot(last.x - a.x, last.z - a.z) < 3) chains.at(-1).push(f); else chains.push([f]);
  }
  const { onSpan, decks, deckAt } = bridgesOver(spans, ground);
  const endLevel = (p) => {
    for (const g of gates) for (const e of g.ends) if (Math.hypot(p.x - e.x, p.z - e.z) < 0.1) return e.y;
    { const y = deckAt(p); if (y !== null) return y; }
    for (const t of tiles) if (Math.min(Math.abs(p.x - t.x0), Math.abs(p.x - t.x1), Math.abs(p.z - t.z0), Math.abs(p.z - t.z1)) < 3) return edgeLevel(ground, p, t, RD.width.trail / 2);
    return null;
  };
  // Where a line crosses a watercourse of the map, without a bridge.
  const file = `${SITE_DATA}/osm/waterways.json`;
  const streams = (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).ways : []).map((w) => w.coords.map(([lat, lon]) => lonLatToScene(lon, lat)));
  const crossings = (line) => {
    const out = [];
    for (let i = 0; i + 1 < line.length; i++) for (const w of streams) for (let k = 0; k + 1 < w.length; k++) {
      const a = line[i], c = w[k], rx = line[i + 1].x - a.x, rz = line[i + 1].z - a.z, sx = w[k + 1].x - c.x, sz = w[k + 1].z - c.z, d = rx * sz - rz * sx;
      if (Math.abs(d) < 1e-9) continue;
      const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / d, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / d;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push({ x: a.x + t * rx, z: a.z + t * rz });
    }
    return out;
  };
  const specs = chains.flatMap((c) => {
    const pts = c.flatMap(dense);
    return runs(pts, (p) => !onSpan(p), 5).map((points, i) => ({ name: `${c[0].id}${i ? `-${i}` : ''}`, points, passes: 10,
      hw: (c[0].attr('width') ?? (c[0].id.startsWith('left-bank') || c[0].id.startsWith('town-') ? RD.bench.width : RD.width.trail)) / 2, gmax: RD.gradient.trail, bench: true, dip: RD.causeway.dip,
      streams: crossings(points), y0: endLevel, y1: endLevel, paved: paving(byKey) }));
  });
  for (const w of ways) specs.push({ name: w.name, points: densify(w.points.map((p) => ({ ...p, key: w.key }))), hw: w.hw, gmax: RD.gradient.trail, passes: 4, bench: true, dip: RD.causeway.dip, streams: [], paved: () => true, y0: w.y0, y1: w.y1 });
  const plan = planRoads({ roads: specs, nat: ground });
  const parts = planOnly ? [] : builtParts(plan, { ground, nat: ground, entry, LOD, name, bridges: spans.map((f) => ({ f, deck: decks.get(f.key) })) });
  return { plan, nat: ground, parts, spans, lines: lines.map((f) => ({ points: f.points, key: f.key, tread: paving(byKey)(f.key) ? GRANITE : EARTH })) };
}

/**
 * @param holes the llaqta's ground patch cells (../parts/llaqta.mjs): the roads stop short of them
 * @param v2 terrain v2 (../terrain2/): { crossing, dip }: the roads are
 *   built in full over the whole tile and their ground is left to the height
 *   images (no patch, no draped strip); trail specs take the crossing limits
 *   and dip window given
 * @param planOnly the plan without its geometry (tools/review/roads.mjs)
 * @returns { holes, parts, plan, groundKeys } — holes for the near mesh;
 *   parts with their groups
 */
export function incaRoadParts({ holes: llaqtaHoles, LOD, v2 = null, planOnly = false }) {
  const t = loadTerrain();
  const F = loadFeatures();
  const mine = F.features.filter((f) => f.layer === ROAD_LAYER), spans = v2 ? F.features.filter((f) => f.attr('structure') === 'bridge') : [];
  const byKey = new Map([...mine, ...spans].map((f) => [f.key, f]));
  const nat = (x, z) => t.ground.heightAt(x, z);
  const { onSpan, decks, deckAt } = bridgesOver(spans, nat);
  const cover = nearCover();
  const inLlaqta = (x, z, m = 0) => llaqtaHoles.some((h) => inBox(h, x, z, m));

  const entry = roadEntries(byKey, new Map((v2?.ways ?? []).map((w) => [w.key, { ...w, attr: () => undefined }])));
  const groundKeys = [
    { key: 'roads:hillside', label: 'Ridge and gorge of Machu Picchu', kind: 'part', evidence: 'measured', source: 'copernicusDem', article: 'machu-picchu', ref: 'The elevation model\'s surface round the roads' },
    { key: 'roads:shoulder', label: 'Shoulder of the Inca road', kind: 'part', evidence: 'choice', ref: 'Trodden earth between the paving and the bank (src/shared/params/roads.js, shoulder)' },
    { key: 'roads:bank', label: 'Bank of the Inca road', kind: 'part', evidence: 'inferred', source: 'fejos1944', ref: `${FEJOS}: the road built up on its outer side rather than cut in; the cut and fill here are the bench its profile needs` },
    { key: 'roads:gap', label: 'Break in the facing of the Inca bridge road', kind: 'part', evidence: 'sourced', source: 'wrightValencia2000', article: ARTICLE,
      ref: 'Machupicchu. Investigaciones interdisciplinarias, Tomo I pp. 335–337: the stone facing breaks off and logs span the gap; here a level slot under the logs, open downhill, where the elevation model does not resolve the cliff' },
  ];

  // --- The roads built in full ---------------------------------------------
  // On v2 over the whole tile, on v1 in the near terrain; both stop short of the llaqta.
  const span = (t.meta.size - 1) * t.meta.spacing, tile = { x0: t.meta.originX, x1: t.meta.originX + span, z0: t.meta.originZ, z1: t.meta.originZ + span };
  const inner = v2 ? tile : box(NEAR_START);
  const keepNear = (p) => inBox(inner, p.x, p.z) && !inLlaqta(p.x, p.z, 2);
  const TRUNK = /^trail-\d/; // the Inca Trail itself, its sections in order, and the road at the city gate
  const trailFeatures = mine.filter((f) => (TRUNK.test(f.id) || f.id === 'gate') && f.attr('structure') !== 'tunnel')
    .sort((a, b) => (a.id === 'gate') - (b.id === 'gate') || a.id.localeCompare(b.id));
  const specs = [];
  const trailCrossing = v2 ? { crossing: v2.crossing, dip: v2.dip } : {};
  const SHIFT = shiftOf(byKey), common0 = { paved: paving(byKey), y0: endLevel, y1: endLevel };
  /** A road's end at the tile's edge meets the corridor's bed (benchRoads), one at the llaqta its ground. */
  function endLevel(p) {
    for (const g of v2?.gates ?? []) for (const e of g.ends) if (Math.hypot(p.x - e.x, p.z - e.z) < 0.1) return e.y;
    if (Math.min(p.x - tile.x0, tile.x1 - p.x, p.z - tile.z0, tile.z1 - p.z) < 1) return edgeLevel(nat, p, tile, RD.width.trail / 2);
    return deckAt(p) ?? (inLlaqta(p.x, p.z, 6) ? nat(p.x, p.z) + 0.02 : null);
  }
  const trailSpec = { hw: RD.width.trail / 2, gmax: RD.gradient.trail, shift: SHIFT, span: 400, crossings: true, ...trailCrossing, ...common0 };
  // At a gate (`v2.gates`: { x, z, r, ends: [{ x, z, y }, …] }) the trail breaks off, to run through it on the gate's own floor and steps.
  const gates = v2?.gates ?? [], gateAt = (p, m = 0) => gates.find((g) => Math.hypot(p.x - g.x, p.z - g.z) < g.r + m);
  const toGate = (pts) => {
    const meet = (p) => { const g = gateAt(p, 3); return g ? [g.ends.map((e) => ({ ...e, key: p.key })).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]] : []; };
    return densify([...meet(pts[0]), ...pts, ...meet(pts.at(-1))]);
  };
  runs(trailFeatures.flatMap(dense), (p) => keepNear(p) && !gateAt(p)).forEach((pts, i) => specs.push({ name: `trail${i}`, points: gates.length ? toGate(pts) : pts, ...trailSpec }));
  // Its tunnel, between the two stretches that end at its mouths; on v1 the trail breaks off there.
  if (v2) for (const f of mine.filter((g) => g.attr('structure') === 'tunnel')) specs.push({ name: f.id, points: dense(f), hw: RD.tunnel.width / 2 + 0.25, gmax: 1, passes: 0, tunnel: true, paved: () => true });
  // Its branches, each from the edge of the road it leaves.
  for (const f of mine.filter((g) => ['trail-upper', 'winay-wayna', 'sayacmarca-stair', 'chachabamba'].includes(g.id))) runs(dense(f), keepNear).forEach((pts, i) => specs.push({ name: `${f.id}${i}`, points: pts, ...trailSpec }));
  // The ways of the stops beside the trail (`v2.ways`, ../stops.mjs), as laid.
  for (const w of v2?.ways ?? []) specs.push({ name: w.name, points: densify(w.points.map((p) => ({ ...p, key: w.key }))), hw: w.hw, gmax: RD.gradient.trail, passes: 4, paved: () => true, y0: w.y0, y1: w.y1 });
  // The roads of the river: down both banks, over its bridges, and up to the llaqta.
  if (v2) for (const f of mine.filter((g) => ['chachabamba-bridge', 'right-bank', 'andenes-orientales', 'choqesuysuy-west'].includes(g.id))) runs(dense(f), (p) => keepNear(p) && !onSpan(p), 5).forEach((pts, i) => specs.push({ name: `${f.id}${i}`, points: pts, ...trailSpec }));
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
    runs(pts, keepNear).forEach((q, i, all) => specs.push({ name: `bridge${i}`, points: q, hw: RD.width.bridge / 2, gmax: RD.gradient.trail, shift: SHIFT, freeEnd: true, crossings: true, ...common0, y1: null, gap: i === all.length - 1 ? 12 : 0, ...(v2?.facing && { facing: v2.facing }) }));
  }
  const wayna = mine.find((f) => f.id === 'wayna-stair');
  if (wayna) runs(dense(wayna), keepNear).forEach((q, i) => specs.push({ name: `wayna${i}`, points: q, hw: RD.width.wayna / 2, gmax: RD.gradient.wayna, passes: 1, landing: RD.switchback.landing / 2, wallMax: RD.switchback.wall, openEnd: true, paved: paving(byKey) }));

  const plan = planRoads({ roads: specs, nat, rockAt: (x, z) => Math.max(cover(x, z)[3], cliff(x, z)) });
  const groundAt = (x, z) => { const L = plan.designed(x, z); return L ? L.y : nat(x, z); };
  // Terrain v2: the roads' ground is the height images' (the designed levels written into them).
  if (v2) return { holes: [], plan, nat, groundKeys, cliff,
    masses: plan.roads.filter((r) => r.spec.tunnel).map((r) => ({ ...r.xz(r.L / 2), r: r.L / 2 + 4 })), spans, parts: planOnly ? [] : builtParts(plan, { ground: groundAt, nat, entry, LOD, bridges: spans.map((f) => ({ f, deck: decks.get(f.key) })) }) };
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
  const built = builtParts(plan, { ground: groundAt, nat, entry, LOD });

  // --- The trail on the coarse terrain -------------------------------------
  const n = t.n;
  const dbox = box(DRAPE_IN);
  const canopy = (x, z) => { let k = 0; for (const dx of [-10, 0, 10]) for (const dz of [-10, 0, 10]) if (t.classAt(x + dx, z + dz) === COVER.FOREST) k++; return k / 9; };
  const lines = mine.filter((f) => (f.id.startsWith('trail-') || ['winay-wayna', 'sayacmarca-stair', 'chachabamba'].includes(f.id)) && f.attr('structure') !== 'tunnel').flatMap((f) => runs(dense(f), (p) => !inBox(dbox, p.x, p.z), 2)
    .map((points) => ({ points, hw: RD.width.trail / 2, verge: RD.verge, entry: f.key, tread: f.attr('surface') === 'paved' ? GRANITE : EARTH })));
  const D = drape({
    lines: lines.map((l) => ({ ...l, entry: { key: l.entry } })),
    grid: { x0: t.meta.originX, z0: t.meta.originZ, s: t.meta.spacing, heightAt: (x, z) => t.hf.heightAt(x, z), locate: gridLocator(t.hf, (c, r) => (c >= 0 && r >= 0 && c < n && r < n ? r * n + c : -1)) },
    vertexAlbedo: t.albedo, vertexNormal: t.normals, canopy, lift: 0.05, step: 4,
  });
  if (D) D.features.keys = D.features.keys.map((k) => k.key);
  console.log(`Inca Trail on the coarse terrain: ${lines.length} lines, ${D ? D.geometry.attributes.position.count : 0} vertices`);

  const parts = [
    { name: 'road-ground', label: 'Inca roads', article: ARTICLE, evidence: 'inferred', geometry: G.geometry, albedo: G.albedo, features: G.features, cover: G.cover,
      collide: 'ground', footprint: 0.3, bias: 0.05, sky: 1 / 3, surface: 'soil', group: 'terrain', tile: 250, lod: [{ far: 45, error: 0.03 }, ...(LOD.ground ?? [])] },
    ...built,
    D && { name: 'trail-drape', label: 'Inca Trail', article: ARTICLE, evidence: 'inferred', geometry: D.geometry, albedo: D.albedo, features: D.features,
      collide: false, footprint: 0, decal: true, across: D.across, copyLight: { part: 'terrain', ...D.copyLight }, group: 'terrain', tile: 1000, lod: STRIP_LOD },
  ].filter(Boolean);
  return { holes: G.holes, parts, plan };
}
