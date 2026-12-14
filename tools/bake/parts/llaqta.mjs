// The terraces and platforms of Machu Picchu's llaqta: the walls OpenStreetMap
// traces (data/sites/machu-picchu/features/llaqta-terraces.geojson) and the
// plazas (llaqta-plazas.geojson), built by the shared terrace builder
// (../terraces.mjs) over the surface model inside the site's outline.
// Parameters: src/shared/params/sites/machu-picchu/terraces.js (MP_TERRACES).
//
// The agricultural treads show the maize harvest of 20 May 1520: stubble on
// the cut treads, the dry crop still standing on the others (the plants
// themselves are a later stage, with the life layer). Urban platforms and
// plazas are trodden earth and short grass.

import { LANDCOVER, MP_LEVELS, MP_TERRACES, PUMATALLIS, ROADS, values } from '../../../src/shared/params/index.js';
import { inRing, loadFeatures, ringDistance } from '../features.mjs';
import { loadMeasured } from '../measured.mjs';
import { buildTerraces, hash, KIND, mix3, noise, scale3, smooth } from '../terraces.mjs';
import { collector } from './temple.mjs';
import { loadTerrain, NEAR } from './terrain.mjs';

/** The feature layers this part builds. */
export const LLAQTA_LAYERS = ['llaqta-terraces', 'llaqta-buildings', 'llaqta-plazas', 'llaqta-cast'];

const P = values(MP_TERRACES);
const RD = values(ROADS);
// The Inca Trail's line through the main gate (data/sites/machu-picchu/features/inca-roads.geojson)
// and how far beyond the site's outline its stretch in the works begins
// (the designed ground reaches 12 m past it).
const TRAIL_KEY = 'inca-roads:gate', TRAIL_IN = 11;
const NET = values(MP_LEVELS).network;
const LC = values(LANDCOVER).albedo;
const STALK = values(PUMATALLIS).cover.stalk;
const ARTICLE = 'machu-picchu';
const entry = (key, label, evidence, source, ref, extra = {}) => ({ key: `llaqta:${key}`, label, kind: 'part', evidence, source, ref, ...extra });
const entryOf = (f, extra = {}) => ({ key: f.key, label: f.label, kind: f.kind, evidence: f.evidence, source: f.source, ref: f.ref, ...extra });

/**
 * @param area ring [{x, z}]: the site's outline (the cleared llaqta and its fields)
 * @returns {{ holes, parts, groundAt(x, z) }}
 */
export function llaqtaParts({ area }) {
  const terrain = loadTerrain();
  const F = loadFeatures();
  const mine = F.features.filter((f) => LLAQTA_LAYERS.includes(f.layer));
  const walls = mine.filter((f) => f.kind === 'terrace').map((f) => ({ key: f.key, points: f.points, use: f.attr('use', 'platform'), f }));
  const stairs = mine.filter((f) => f.kind === 'path' && f.attr('surface') === 'steps')
    .map((f) => ({ key: f.key, points: f.points, width: f.attr('width', P.stairs.width), f }));
  // The Inca Trail's last stretch inside the works (../parts/inca-roads.mjs
  // builds it up to the llaqta's ground): from where the designed ground
  // begins to the first stair of the llaqta it meets, as a stair of the
  // trail's width on a profile smoothed over P.stairs.trailSmooth, so it
  // reaches the works on a built bed rather than over the hillside.
  const trail = F.features.find((f) => f.key === TRAIL_KEY);
  if (trail) {
    const ends = stairs.flatMap((s) => [s.points[0], s.points.at(-1)]);
    const pts = [];
    for (let i = 0; i < trail.points.length; i++) {
      const q = trail.points[i], d = inRing(area, q.x, q.z) ? 0 : ringDistance(area, q.x, q.z);
      if (!pts.length) {
        if (d > TRAIL_IN || i === 0) continue;
        // Enter where the line comes within TRAIL_IN of the outline.
        const a = trail.points[i - 1], da = inRing(area, a.x, a.z) ? 0 : ringDistance(area, a.x, a.z), t = Math.max(0, Math.min(1, (da - TRAIL_IN) / Math.max(1e-6, da - d)));
        pts.push({ x: a.x + (q.x - a.x) * t, z: a.z + (q.z - a.z) * t });
      }
      pts.push({ x: q.x, z: q.z });
      if (ends.some((e) => Math.hypot(e.x - q.x, e.z - q.z) < 1)) break;
    }
    if (pts.length >= 2) stairs.push({ key: trail.key, points: pts, width: RD.width.trail, smooth: P.stairs.trailSmooth, f: trail });
  }
  const plazas = mine.filter((f) => f.kind === 'platform');
  const claims = mine.filter((f) => f.kind === 'claim' && f.ring);
  const byKey = new Map(mine.map((f) => [f.key, f]));
  if (trail) byKey.set(trail.key, trail);
  const net = measuredLevels(mine, terrain, area);

  // Ground features: what the readout names for each kind of ground.
  const keys = [null];
  const idOf = new Map();
  const id = (k) => { const s = k.key; if (!idOf.has(s)) { idOf.set(s, keys.length); keys.push(k); } return idOf.get(s); };
  const fieldKey = entry('fields', 'Agricultural terraces in the maize harvest', 'choice', 'burger2020',
    'Treads levelled on the traced walls (levels fitted to the elevation model); maize after the pollen record (Burger, Tomo I p. 95); stubble or the dry crop standing per tread a choice');
  // Grass (platforms, plazas, banks, the open hillside) takes the sward: the
  // earth shader's scattered stones would read as pits in it.
  const SWARD = { pattern: 'sward' };
  const platformKey = entry('platforms', 'Platform of the urban sector', 'inferred', 'osm',
    'Treads levelled on the walls OpenStreetMap traces; levels fitted to the elevation model', SWARD);
  const bankKey = entry('banks', 'Bank of a terrace', 'inferred', 'copernicusDem', 'Where a wall ends, its step is let down into a grassed bank to the hillside or the next tread', SWARD);
  const hillKey = entry('hillside', 'Hillside between the works', 'choice', 'copernicusDem', 'The ground of the elevation model where no tread or platform is traced, grassed as the platforms are', SWARD);
  const padKey = entry('pads', 'Building platform', 'inferred', 'osm',
    'Levelled under a traced building outline (OpenStreetMap): the level of the tread or plaza it stands on, or fitted to the ground and shared with the buildings beside it', SWARD);
  const laneKey = entry('lanes', 'Lane or court between the platforms', 'inferred', 'astete2020',
    'Open ground enclosed by the traced terraces and building platforms (Astete, Tomo I pp. 315–316: passages laid out before the walls), levelled across between the floors on either side, so that the platforms round it stand on their walls; trodden earth, swept');
  const rockKey = entry('rock', 'Bank cut into the granite', 'inferred', 'astete2020', 'The llaqta stands on a granite boulder field cleared by burning (Astete, Tomo I pp. 315–316); banks cut steeply into it show the rock', SWARD);

  // Crop state per agricultural tread (the wall below it): cut, or standing.
  const cutShare = P.cover.shares[0];
  const isCut = (run) => hash(`${run.key}#crop`) < cutShare;
  const padOf = (x, z) => plazas.find((p) => inPoly(p.ring, x, z)) ?? null;
  const LAWN = P.albedo.lawn;
  const grassy = (x, z, k) => mix3(LC.bareSoil, LAWN, k + 0.25 * (noise(x * 0.35, z * 0.35, 21) - 0.5));
  const colour = (x, z, L, blend) => {
    const base = terrain.albedoAt(x, z, NEAR.step, true);
    // The open hillside inside the works: grass, as the platforms (the near
    // terrain's colour here is today's ruin and lawn from imagery).
    if (!L) return { albedo: mix3(base, scale3(grassy(x, z, 0.65), 0.9 + 0.2 * noise(x * 1.7, z * 1.7, 7)), blend), id: id(hillKey) };
    const jit = 0.9 + 0.2 * noise(x * 1.7, z * 1.7, 7);
    let a, fid;
    const run = L.wall;
    if (L.kind === KIND.LANE) {
      // Lanes and courts: trodden earth, swept, the grass worn away but
      // for a fringe along the walls.
      a = scale3(grassy(x, z, 0.3), jit);
      if (L.masonry < 0.8) a = mix3(a, LAWN, 0.3 * (1 - L.masonry / 0.8));
      fid = id(laneKey);
    } else if (L.stair) {
      a = scale3(mix3(LC.bareSoil, P.albedo.granite, 0.4), 0.95 * jit);
      fid = id(entryOf(byKey.get(L.stair.key)));
    } else if (L.kind === KIND.BANK) {
      a = scale3(grassy(x, z, 0.65), jit);
      fid = id(bankKey);
    } else if (L.kind === KIND.PAD && L.pad && !L.pad.plaza) {
      // Round the houses: trodden earth, the grass worn away.
      a = scale3(grassy(x, z, 0.5), jit);
      fid = id(padKey);
    } else if (L.kind === KIND.PAD) {
      const plaza = padOf(x, z);
      a = scale3(grassy(x, z, 0.75), jit);
      fid = plaza ? id(entryOf(plaza, SWARD)) : id(platformKey);
    } else if (run?.use === 'field' && (L.kind === KIND.TREAD || L.kind === KIND.WALL)) {
      // Stubble: earth flecked with straw; under standing maize the earth is
      // littered with dead leaves and shaded.
      a = isCut(run) ? scale3(mix3(LC.bareSoil, STALK, 0.18 + 0.12 * noise(x * 0.8, z * 0.8, 8)), 0.92 * jit)
        : scale3(mix3(LC.bareSoil, STALK, 0.45 + 0.15 * noise(x * 0.8, z * 0.8, 8)), 0.6 * jit);
      // Cured grass along the walls.
      if (L.masonry < 1.2) a = mix3(a, LAWN, 0.6 * (1 - L.masonry / 1.2));
      fid = id(fieldKey);
    } else {
      // Platforms, aprons and the plazas: trodden earth and short grass.
      const plaza = padOf(x, z);
      a = scale3(grassy(x, z, plaza ? 0.75 : 0.7), jit);
      if (L.masonry < 1) a = mix3(a, LAWN, 0.4 * (1 - L.masonry));
      fid = plaza ? id(entryOf(plaza, SWARD)) : id(platformKey);
    }
    return { albedo: mix3(base, a, blend), id: fid };
  };

  const T = buildTerraces({
    terrain, walls, stairs, area, colour, log: 'llaqta', hill: net?.hill, measured: net,
    // The plazas are each one plane; every building's outline stands on a
    // level pad (its floor, for the buildings' stage: `floors`).
    pads: plazas.filter((f) => !net?.uneven.has(f.key)).map((f) => ({ key: f.key, ring: f.ring })),
    claims: claims.map((f) => ({ key: f.key, ring: f.ring })),
    P: {
      step: P.ground.step, head: P.walls.top[0], body: P.walls.top[1], batter: P.walls.batter, riser: P.walls.riser,
      fieldRiserMax: P.walls.fieldRiserMax, platformRiserMin: P.walls.platformRiserMin, riserAim: P.walls.riserAim, platformRiserSoft: P.walls.platformRiserSoft, capMin: P.walls.slopeCapFrom,
      riserAimWeight: P.walls.riserAimWeight, slopeCap: P.walls.slopeCap, cut: P.ground.cut, side: P.walls.side,
      apron: P.walls.apron, relax: P.ground.relax, lane: P.ground.lane[0], court: P.ground.lane[1], laneCut: P.ground.lane[2], foot: P.ground.foot, patch: [28, 3],
      pad: { margin: P.ground.pad[0], gap: P.ground.pad[1], merge: P.ground.pad[2], body: P.ground.pad[3], cutWall: P.ground.pad[4], cut: P.ground.padFill,
        snap: P.ground.padMeasured[0], scanMerge: P.ground.padMeasured[1], measuredRise: P.ground.padMeasured[2] },
      stair: { riser: P.stairs.riser, gradient: P.stairs.gradient, width: P.stairs.width }, stepWall: P.ground.stepWall,
    },
  });

  // --- Banks cut into the hill: the granite ------------------------------------
  {
    const g = T.ground.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array, alb = T.ground.albedo;
    const ids = T.ground.ids, rock = id(rockKey);
    for (let i = 0; i < pos.length / 3; i++) {
      const ny = nor[i * 3 + 1];
      if (ny > 0.85) continue;
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const L = T.designed(x, z);
      if (L && L.kind !== KIND.BANK && Math.abs(L.y - y) < 0.4) continue; // a tread, a stair or under a wall
      const cut = terrain.ground.heightAt(x, z) - y;
      if (cut < 0.3) continue; // fill: grass
      // Rock only on the steep cuts (over about 45°, a metre deep); gentler banks stay grass.
      const t = smooth((0.72 - ny) / 0.2) * smooth((cut - 0.5) / 1.5) * (0.7 + 0.3 * noise(x * 0.6, z * 0.6, 11));
      const tint = 0.8 + 0.35 * noise(x * 0.3 + y * 0.2, z * 0.3, 12);
      for (let k = 0; k < 3; k++) alb[i * 3 + k] += (P.albedo.granite[k] * tint - alb[i * 3 + k]) * t;
      if (t > 0.5) ids[i] = rock;
    }
  }

  // --- Masonry ---------------------------------------------------------------
  const granite = P.albedo.granite;
  const stone = (x, y, z, low) => {
    // Stone to stone the shade varies; soil splashed up the foot.
    const k = 0.82 + 0.3 * noise(x * 1.1 + y * 0.7, z * 1.1 - y * 0.5, 31);
    return scale3(granite, k * (0.84 + 0.16 * smooth((y - low) / 0.6)));
  };
  const masonry = collector();
  for (const w of T.walls) {
    const f = byKey.get(w.key);
    masonry.add(w.geometry, (x, y, z) => stone(x, y, z, w.lowY), entryOf(f, { pattern: 'granite' }));
    // The fill behind the head: the tread's soil.
    masonry.add(w.strip, (x, y, z) => colour(x, z, T.designed(x, z), 1).albedo, w.run.use === 'field' ? fieldKey : platformKey);
  }
  const stepKey = entry('step-walls', 'Retaining wall where a terrace steps', 'inferred', 'astete2020',
    'Where a terrace\'s tread steps down to the next beyond the end of a traced wall, a retaining wall holds the step: the llaqta\'s terraces and platforms end in returns of masonry, not in slopes of earth (Astete, Tomo I pp. 315–316, 322: retaining walls built before the houses throughout the works)', { pattern: 'granite' });
  for (const w of T.padWalls) {
    const f = byKey.get(w.key);
    if (w.step) {
      masonry.add(w.geometry, (x, y, z) => stone(x, y, z, w.lowY), stepKey);
      masonry.add(w.strip, (x, y, z) => colour(x, z, T.designed(x, z), 1).albedo, w.run?.use === 'field' ? fieldKey : w.run ? platformKey : laneKey);
      continue;
    }
    const wallKey = w.pad.plaza && !w.cut ? entryOf(f, { pattern: 'granite' })
      : w.cut ? entry('cut-walls', 'Retaining wall of a platform cut into the slope', 'inferred', 'osm', 'Holds the hillside behind the level pad of a traced building outline where the pad is cut into the ground', { pattern: 'granite' })
        : entry('pad-walls', 'Retaining wall of a building platform', 'inferred', 'osm', 'Holds the level pad under a traced building outline where the ground falls away before it', { pattern: 'granite' });
    masonry.add(w.geometry, (x, y, z) => stone(x, y, z, w.lowY), wallKey);
    masonry.add(w.strip, (x, y, z) => colour(x, z, T.designed(x, z), 1).albedo, w.cut ? bankKey : w.pad.plaza ? entryOf(f, SWARD) : padKey);
  }
  for (const w of T.sides) {
    const f = byKey.get(w.key);
    masonry.add(w.geometry, (x, y, z) => stone(x, y, z, -Infinity), entryOf(f, { pattern: 'granite' }));
  }
  for (const s of T.steps) masonry.add(s.geometry, (x, y, z) => scale3(stone(x, y, z, -Infinity), 0.95), entryOf(byKey.get(s.key), { pattern: 'pecked' }));
  const M = masonry.build();

  return {
    holes: T.holes,
    groundAt: T.levelAt,
    // Each building claim's floor: claim key -> { y (m a.s.l.), pad (key of
    // the pad it shares), on ('tread', 'plaza' or 'fitted'), claims (on the pad) }.
    floors: T.floors,
    report: T.report,
    debug: T,
    parts: [
      { name: 'llaqta-ground', label: 'Terraces of Machu Picchu', article: ARTICLE, evidence: 'inferred',
        geometry: T.ground.geometry, albedo: T.ground.albedo, features: { keys, ids: T.ground.ids },
        collide: 'ground', footprint: P.ground.step * 0.4, bias: 0.05, surface: 'earth', sky: 0.5,
        sunTexture: { texel: 0.25, k: 2, up: 0.75 } },
      { name: 'llaqta-walls', label: 'Terrace walls of Machu Picchu', article: ARTICLE, evidence: 'sourced', ...M, surface: 'stone', collide: 'solid',
        footprint: 0.2, bias: 0.02, sky: 0.4, atlas: { texel: 0.15, k: 2 }, smooth: { radius: 3, vertical: 0.4 } },
    ],
  };
}

/**
 * The level network's data from the scan (../measured.mjs): the tread level
 * and riser of each measured wall, each measured floor and plaza level, with
 * weights from their spread (src/shared/params/sites/machu-picchu/levels.js,
 * network); and the hillside (the scan's ground, its holes filled).
 * @returns null where the site has no measured levels
 */
function measuredLevels(mine, terrain, area) {
  const M = loadMeasured();
  if (!M) return null;
  const [minCover, minStations, minCells] = NET.trust, [K, sMin, hillShare] = NET.weight;
  const weight = (p10, p90) => K / Math.max(sMin, (p90 - p10) / 2.56) ** 2;
  const walls = new Map(), claims = new Map(), pads = new Map(), uneven = new Set(), used = { walls: 0, claims: 0, pads: 0, cast: 0 };
  for (const f of mine) {
    const r = M.features.get(f.key), m = r?.measured;
    if (f.kind === 'terrace' && f.source === M.source) {
      // Walls the scan traced (llaqta-cast): their levels either side.
      const top = f.attr('top'), riser = f.attr('riser');
      if (top == null) continue;
      walls.set(f.key, { upper: top, w: weight(0, 1), riser: riser ?? null, wr: weight(0, 1), riserHi: riser ?? null });
      used.cast++;
      continue;
    }
    // (A floor with less coverage stands where what the scan saw of it is tight.)
    const tight = f.kind === 'claim' && m && r.coverage >= NET.trustTight[0] && m.p90 - m.p10 <= NET.trustTight[1];
    if (!m || !(r.coverage >= minCover || tight)) continue;
    if (f.kind === 'terrace' && m.found && m.upper && m.measured >= minStations) {
      walls.set(f.key, { upper: m.upper.median, w: weight(m.upper.p10, m.upper.p90), riser: m.riser?.median ?? null,
        wr: m.riser ? weight(m.riser.p10, m.riser.p90) : 0, riserHi: m.riser?.p90 ?? null });
      used.walls++;
    } else if (f.kind === 'claim' && m.n >= minCells) {
      claims.set(f.key, { y: m.median, w: weight(m.p10, m.p90) });
      used.claims++;
    } else if (f.kind === 'platform' && m.n >= minCells && m.p90 - m.p10 > NET.uneven) {
      // Not one plane: the scan shows terraces under the drawn outline,
      // which the walls there build.
      uneven.add(f.key);
    } else if (f.kind === 'platform' && m.n >= minCells) {
      // A plaza's spread includes the higher terraces at its edge; its own
      // level is the lower half's, so the spread is read from that side.
      pads.set(f.key, { y: m.median, w: weight(m.p10, 2 * m.median - m.p10) });
      used.pads++;
    }
  }
  const hill = M.hill((x, z) => terrain.ground.heightAt(x, z), area, { smooth: NET.smooth, blur: NET.holeBlur });
  console.log(`llaqta: measured levels (${M.source}) for ${used.walls} traced walls, ${used.cast} walls from the scan, ${used.claims} floors, ${used.pads} plazas${uneven.size ? ` (${[...uneven].map((k) => k.split(':')[1]).join(', ')} not one level)` : ''}`);
  return { walls, claims, pads, uneven, hill, hillShare, used, M, weight, profile: (line, o) => M.profile(line, o),
    split: { min: NET.split[0], platform: NET.split[1], field: NET.split[2], penalty: NET.split[3], coverage: minCover, stations: minStations, bound: NET.profile[0], near: NET.profile[1] } };
}

function inPoly(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
