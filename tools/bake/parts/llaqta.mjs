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

import { LANDCOVER, MP_TERRACES, PUMATALLIS, values } from '../../../src/shared/params/index.js';
import { loadFeatures } from '../features.mjs';
import { buildTerraces, hash, KIND, mix3, noise, scale3, smooth } from '../terraces.mjs';
import { collector } from './temple.mjs';
import { loadTerrain, NEAR } from './terrain.mjs';

/** The feature layers this part builds. */
export const LLAQTA_LAYERS = ['llaqta-terraces', 'llaqta-buildings', 'llaqta-plazas'];

const P = values(MP_TERRACES);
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
  const plazas = mine.filter((f) => f.kind === 'platform');
  const byKey = new Map(mine.map((f) => [f.key, f]));

  // Ground features: what the readout names for each kind of ground.
  const keys = [null];
  const idOf = new Map();
  const id = (k) => { const s = k.key; if (!idOf.has(s)) { idOf.set(s, keys.length); keys.push(k); } return idOf.get(s); };
  const fieldKey = entry('fields', 'Agricultural terraces in the maize harvest', 'choice', 'burger2020',
    'Treads levelled on the traced walls (levels fitted to the elevation model); maize after the pollen record (Burger, Tomo I p. 95); stubble or the dry crop standing per tread a choice');
  const platformKey = entry('platforms', 'Platform of the urban sector', 'inferred', 'osm',
    'Treads levelled on the walls OpenStreetMap traces; levels fitted to the elevation model');
  const bankKey = entry('banks', 'Bank of a terrace', 'inferred', 'copernicusDem', 'Where a wall ends, its step is let down into a grassed bank to the hillside or the next tread');

  // Crop state per agricultural tread (the wall below it): cut, or standing.
  const cutShare = P.cover.shares[0];
  const isCut = (run) => hash(`${run.key}#crop`) < cutShare;
  const padOf = (x, z) => plazas.find((p) => inPoly(p.ring, x, z)) ?? null;
  const grassy = (x, z, k) => mix3(LC.bareSoil, LC.grass, k + 0.25 * (noise(x * 0.35, z * 0.35, 21) - 0.5));
  const colour = (x, z, L, blend) => {
    const base = terrain.albedoAt(x, z, NEAR.step, true);
    if (!L) return { albedo: base, id: 0 };
    const jit = 0.9 + 0.2 * noise(x * 1.7, z * 1.7, 7);
    let a, fid;
    const run = L.wall;
    if (L.stair) {
      a = scale3(mix3(LC.bareSoil, P.albedo.granite, 0.4), 0.95 * jit);
      fid = id(entryOf(byKey.get(L.stair.key)));
    } else if (L.kind === KIND.BANK) {
      a = scale3(grassy(x, z, 0.65), jit);
      fid = id(bankKey);
    } else if (L.kind === KIND.PAD) {
      const plaza = padOf(x, z);
      a = scale3(grassy(x, z, 0.75), jit);
      fid = plaza ? id(entryOf(plaza)) : id(platformKey);
    } else if (run?.use === 'field' && (L.kind === KIND.TREAD || L.kind === KIND.WALL)) {
      // Stubble: earth flecked with straw; under standing maize the earth is
      // littered with dead leaves and shaded.
      a = isCut(run) ? scale3(mix3(LC.bareSoil, STALK, 0.18 + 0.12 * noise(x * 0.8, z * 0.8, 8)), 0.92 * jit)
        : scale3(mix3(LC.bareSoil, STALK, 0.45 + 0.15 * noise(x * 0.8, z * 0.8, 8)), 0.6 * jit);
      // Cured grass along the walls.
      if (L.masonry < 1.2) a = mix3(a, LC.grass, 0.6 * (1 - L.masonry / 1.2));
      fid = id(fieldKey);
    } else {
      // Platforms, aprons and the plazas: trodden earth and short grass.
      const plaza = padOf(x, z);
      a = scale3(grassy(x, z, plaza ? 0.75 : 0.7), jit);
      if (L.masonry < 1) a = mix3(a, LC.grass, 0.4 * (1 - L.masonry));
      fid = plaza ? id(entryOf(plaza)) : id(platformKey);
    }
    return { albedo: mix3(base, a, blend), id: fid };
  };

  const T = buildTerraces({
    terrain, walls, stairs, area, colour, log: 'llaqta',
    // The plazas are levelled where no tread lies. The buildings' outlines
    // are not: most stand on traced platforms already, and the rest, levelled
    // alone, stood as mounds among the banks; their claims wait for the
    // buildings' stage.
    pads: plazas.map((f) => ({ key: f.key, ring: f.ring })),
    P: {
      step: P.ground.step, head: P.walls.top[0], body: P.walls.top[1], batter: P.walls.batter, riser: P.walls.riser,
      fieldRiserMax: P.walls.fieldRiserMax, platformRiserMin: P.walls.platformRiserMin, cut: P.ground.cut, side: P.walls.side,
      stair: { riser: P.stairs.riser, gradient: P.stairs.gradient, width: P.stairs.width },
    },
  });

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
    masonry.add(w.geometry, (x, y, z) => stone(x, y, z, w.lowY), entryOf(f, { pattern: 'rubble' }));
    // The fill behind the head: the tread's soil.
    masonry.add(w.strip, (x, y, z) => colour(x, z, T.designed(x, z), 1).albedo, w.run.use === 'field' ? fieldKey : platformKey);
  }
  for (const w of T.sides) {
    const f = byKey.get(w.key);
    masonry.add(w.geometry, (x, y, z) => stone(x, y, z, -Infinity), entryOf(f, { pattern: f.kind === 'path' ? 'fieldstone' : 'rubble' }));
  }
  for (const s of T.steps) masonry.add(s.geometry, (x, y, z) => scale3(stone(x, y, z, -Infinity), 0.95), entryOf(byKey.get(s.key), { pattern: 'pecked' }));
  const M = masonry.build();

  return {
    holes: T.holes,
    groundAt: T.levelAt,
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

function inPoly(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
