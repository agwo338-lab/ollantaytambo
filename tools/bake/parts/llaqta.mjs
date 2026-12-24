// The terraces and platforms of Machu Picchu's llaqta: the walls OpenStreetMap
// traces (data/sites/machu-picchu/features/llaqta-terraces.geojson) and the
// scan shows (llaqta-cast.geojson), the plazas (llaqta-plazas.geojson) and
// the building outlines (llaqta-buildings.geojson), built from their plan
// (../llaqta/build.mjs: a cleaned wall network, one level per face, walls
// on its edges, ground cut to its faces), with the few corrections rules
// cannot settle in llaqta-edits.json (../llaqta/edits.mjs).
// Parameters: src/shared/params/sites/machu-picchu/terraces.js (MP_TERRACES).
//
// The agricultural treads show the maize harvest of 20 May 1520: stubble on
// the cut treads, the dry crop still standing on the others (the plants
// themselves are a later stage, with the life layer). Urban platforms and
// plazas are trodden earth and short grass.

import * as THREE from 'three';
import { TERRAIN_V2 } from '../../../src/shared/config.js';
import { LANDCOVER, MP_BUILDINGS, MP_LEVELS, MP_TERRACES, PUMATALLIS, ROADS, TERRAIN, values } from '../../../src/shared/params/index.js';
import { MP_TRAPPINGS } from '../../../src/shared/params/sites/machu-picchu/trappings.js';
import { inRing, loadFeatures, ringDistance } from '../features.mjs';
import { loadMeasured } from '../measured.mjs';
import { buildLlaqta } from '../llaqta/build.mjs';
import { closeEdges } from '../llaqta/close.mjs';
import { loadEdits } from '../llaqta/edits.mjs';
import { flyingStones } from '../llaqta/links.mjs';
import { loadPlans, boulderGeometry, rockGeometry } from '../llaqta/plan.mjs';
import { hash, KIND, mix3, noise, scale3, smooth } from '../terraces.mjs';
import { collector } from './temple.mjs';
import { loadTerrain, NEAR, nearCover } from './terrain.mjs';
import { loadHarvest } from '../llaqta/harvest.mjs';
import { loadWays, troddenYards } from '../llaqta/ways.mjs';

/** The feature layers this part builds. */
export const LLAQTA_LAYERS = ['llaqta-terraces', 'llaqta-buildings', 'llaqta-plazas', 'llaqta-cast'];

const P = values(MP_TERRACES);
const HOUSE = values(MP_BUILDINGS);
const RD = values(ROADS);
// The Inca Trail's line through the main gate (data/sites/machu-picchu/features/inca-roads.geojson)
// and how far beyond the site's outline its stretch in the works begins
// (the designed ground reaches 12 m past it).
const TRAIL_KEY = 'inca-roads:gate', TRAIL_IN = 11;
const NET = values(MP_LEVELS).network;
const LC = values(LANDCOVER).albedo;
const OUTCROP_ROCK = values(TERRAIN).cover.rockGranite;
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
  const walls = mine.filter((f) => f.kind === 'terrace').map((f) => ({ key: f.key, points: f.points, use: f.attr('use', 'platform'), above: f.layer === 'llaqta-cast' && f.id.startsWith('cast-foot-') ? 'hillside' : 'tread', src: f.layer === 'llaqta-cast' ? 'cast' : 'osm', f }));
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
  // The frozen plans of single areas (../llaqta/plan.mjs): their walls, stairs and ground, each named once per area.
  const plans = loadPlans();
  const planEntry = (p, key, label, kind, ref) => ({ key: `plan:${p.sector}/${key}`, label, kind, evidence: p.evidence ?? 'measured', source: p.source, ref: `${p.label}: ${p.basis ?? ref} (data/sites/machu-picchu/plan/${p.sector}.json)` });
  const planKeys = new Map();
  // A plan's walls apart: a line may carry its level's name, and the ground's entry has no masonry.
  const planWalls = new Map();
  // Ways between levels where the scan shows none (../llaqta/links.mjs).
  const LINK = { label: 'Stair between two levels', kind: 'path', evidence: 'inferred', source: 'wright1999', ref: 'No scan or photograph shows how this level was reached; a short flight between side walls, as the small stairs the scan shows, where the next ground is nearest and the climb goes on (links.flight in src/shared/params/sites/machu-picchu/terraces.js; data/sites/machu-picchu/links.json)' };
  for (const p of plans) {
    const walls = planEntry(p, 'walls', p.basis ? 'Retaining wall' : 'Retaining wall, from the laser scan', 'part', 'drawn on the wall faces the 2005 laser scan shows');
    const free = planEntry(p, 'free', 'Free-standing wall, from the laser scan', 'part', 'line and standing height from the 2005 laser scan; a ruin\'s wall may have stood higher');
    for (const l of p.lines) { planKeys.set(l.key, walls); planWalls.set(l.key, walls); }
    for (const w of p.free) planKeys.set(w.key, w.inferred ? { ...free, key: w.key, label: w.label ?? free.label, evidence: 'inferred', ref: `${p.label}: ${w.note ?? 'inferred'}` } : free);
    for (const r of p.rocks) planKeys.set(r.key, { ...planEntry(p, r.name, 'Bare granite', 'part', r.note ?? 'the scanned rock surface'), pattern: r.wrap ? 'boulder' : 'outcrop' });
    for (const b of p.boulders) {
      planKeys.set(b.key, { ...planEntry(p, b.name, 'Granite boulder', 'part', b.note ?? 'a block through the points the laser scan sees of it'), pattern: 'boulder' });
      planKeys.set(`${b.key}*`, { ...planEntry(p, b.name, b.label ?? 'Granite boulder', 'part', b.label ? b.note : 'where the scan is in shadow: its own boulders again, as thick on the ground as where it sees them'), key: `${b.key}*`, evidence: 'inferred', pattern: 'boulder' });
    }
    for (const st of p.stairs) byKey.set(st.key, st.link ? { ...LINK, key: st.key } : { key: st.key, label: st.evidence === 'inferred' ? 'Stair' : 'Stair, from the laser scan', kind: 'path', evidence: st.evidence ?? 'measured', source: p.source, ref: `${p.label}: line, width and profile from the 2005 laser scan; the steps' riser a rule${st.note ? `; ${st.note}` : ''}` });
    const ground = { plaza: planEntry(p, 'plaza', 'Plaza or court', 'part', 'level and tilt measured by the 2005 laser scan'), tread: planEntry(p, 'platforms', 'Platform or terrace', 'part', 'level measured by the 2005 laser scan'),
      lane: planEntry(p, 'courts', 'Court or lane', 'part', 'level measured by the 2005 laser scan; trodden earth, swept') };
    // (A face may carry its own name, `label`, and say its ground is packed earth, `ground: 'earth'`.)
    const named = (l, e) => (l.label ? { ...e, key: l.key, label: l.label } : e);
    for (const l of p.levels) planKeys.set(l.key, l.ground === 'earth' ? { ...named(l, ground.plaza), key: l.key, ref: `${ground.plaza.ref}; packed earth, dry and swept, grass only along the wall feet, as the photographs of the Sacred Plaza show it today (PT1, PT2), a choice; Reinhard's white sand (Tomo I pp. 290–291) not built` } : named(l, l.kind === 'lane' || l.kind === 'pad' ? ground.lane : { ...(l.kind === 'plaza' ? ground.plaza : ground.tread), pattern: 'sward' }));
  }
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
  const bankKey = entry('banks', 'Bank of grass and scrub', 'inferred', 'cast2005', 'Where a face of the plan meets the hillside without a wall, the ground is let down from its level to the measured hillside in a bank (about 50°, at most 10 m); slopes steeper than about 31° are banks too: grass with scrub, as on the unmown banks of the cleared terraces (the plan\'s hillside fit, tools/bake/llaqta/hillside.mjs)', SWARD);
  const hillKey = entry('hillside', 'Grassed hillside between the works', 'inferred', 'cast2005', 'The ground between the flights where no tread or platform is traced: the 2005 laser scan\'s ground where it sees it, its holes filled by the smoothest surface between the measured ground round them and held between the feet and heads of the walls round it; grass where gentler than about 31°, its colour the grass of the llaqta\'s lawns read from Sentinel-2 imagery (albedo.sward)', SWARD);
  const roundKey = entry('hillside-round', 'Hillside round the works', 'choice', 'copernicusDem', 'The ground of the elevation model, moved onto the scan, beyond the plan of the works', SWARD);
  const padKey = entry('pads', 'Building platform', 'inferred', 'osm',
    'Levelled under a traced building outline (OpenStreetMap): the level of the tread or plaza it stands on, or fitted to the ground and shared with the buildings beside it', SWARD);
  const laneKey = entry('lanes', 'Lane or court between the platforms', 'inferred', 'astete2020',
    'Open ground enclosed by the traced terraces and building platforms (Astete, Tomo I pp. 315–316: passages laid out before the walls), levelled across between the floors on either side, so that the platforms round it stand on their walls; trodden earth, swept');
  const OUTCROP = { pattern: 'outcrop' };
  const outcropKey = entry('outcrop', 'Granite outcrop', 'inferred', 'cast2005',
    'Where the 2005 laser scan sees the hillside steeper than earth or fill can lie (45°), over 6 m² or more clear of the masonry, or sees a slope of the works whole but nowhere as ground (the Intihuatana hill\'s east face above the Main Plaza, 55–75°, with no tread in it, no vegetation and the strongest returns of any surface), the ground is the rock itself, kept at the scan\'s surface: the granite the llaqta is built on and round (Astete, Tomo I pp. 315–316), jointed in sheets and blocks, lichened, with grass on its ledges', OUTCROP);
  // Crop state per agricultural tread (the wall below it): cut, or standing.
  const wayKey = entry('ways', 'Worn way', 'inferred', 'cast2005', 'Where people walk: the least-cost ways between the doorways, the gate, the fountains and the open places over the reconstructed ground, worn by the count of those passing (data/sites/machu-picchu/ways.json, tools/cast/plan/ways.mjs)');
  const cutShare = P.cover.shares[0];
  const isCut = (key) => hash(`${key}#crop`) < cutShare;
  const padOf = (x, z) => plazas.find((p) => inPoly(p.ring, x, z)) ?? null;
  const LAWN = P.albedo.lawn, SW = P.albedo.sward;
  // Short grass worn thin (platforms, plazas, lanes): the sward with worn
  // patches, a share k of the ground sward (the patch noise's quantiles, so
  // k is the share by area). A patch is damp trodden earth with the grass
  // left in it (P.cover.wear), longer along a direction that turns over tens
  // of metres, as paths run; its edge soft. As spots of the dry soil alone
  // they read as pale blotches across a lawn.
  const [damp, left, size, stretch, edge] = P.cover.wear;
  const EARTH = scale3(LC.bareSoil, damp), WORN = mix3(EARTH, SW, left);
  const patchQ = (() => {
    const v = [];
    for (let i = 0; i < 40000; i++) v.push(noise(((i * 7.31) % 997) + 0.5 * Math.sin(i), ((i * 5.17) % 991) + 0.5 * Math.cos(i), 21));
    v.sort((a, b) => a - b);
    return (q) => v[Math.min(v.length - 1, Math.max(0, Math.floor(q * v.length)))];
  })();
  const wearAt = (x, z) => {
    const a = 3.1 * noise(x * 0.012, z * 0.012, 23), c = Math.cos(a), s = Math.sin(a);
    const u = (x * c + z * s) / (size * stretch), v = (-x * s + z * c) / size;
    return noise(u, v, 21);
  };
  // earth: what the worn ground is (WORN on the lawns; EARTH, bare, on the lanes and round the houses).
  const grassy = (x, z, k, earth = WORN) => mix3(earth, SW, smooth((wearAt(x, z) - patchQ(1 - k)) / edge + 0.5));
  // Packed earth (a plan's face with `ground: 'earth'`: the Sacred Plaza, the
  // Torreón's floor): the bare soil with the fill's granite in it, dry and swept.
  const TROD = scale3(LC.bareSoil, P.cover.ways[3]);
  const FILL = scale3(mix3(LC.bareSoil, P.albedo.granite, P.cover.packed[1]), P.cover.packed[0]);
  // The hillside's surfaces (../llaqta/hillside.mjs): grass, grass and
  // scrub, the granite; each mottled at a few metres.
  const sward = (x, z) => {
    // The sward, cured or thin in patches (the lawns' mixed value), tufts darker.
    const a = mix3(SW, LAWN, 0.45 * smooth((noise(x * 0.22, z * 0.22, 41) - 0.35) / 0.4));
    return scale3(a, 0.88 + 0.24 * noise(x * 0.9, z * 0.9, 42));
  };
  const scrub = (x, z) => {
    // Grass with low scrub in clumps and earth showing on the steepest.
    const t = smooth((noise(x * 0.45, z * 0.45, 43) - 0.3) / 0.45);
    const a = mix3(mix3(SW, LC.shrub, 0.25 + 0.55 * t), LC.bareSoil, 0.18 * smooth((noise(x * 1.3, z * 1.3, 44) - 0.6) / 0.25));
    return scale3(a, 0.85 + 0.3 * noise(x * 1.1, z * 1.1, 45));
  };
  const outcropColour = (x, y, z) => {
    // The weathered granite of the outcrops: the bare rock of the granite's
    // slopes as measured (terrain.rockGranite: cliffs seen whole, lichen
    // included; the walls' dressed granite, albedo.granite, is lighter), each
    // sheet a little lighter or darker; the joints, lichen and streaks are
    // the outcrop pattern's (bakedMaterial.js).
    const k = 0.86 + 0.28 * noise(x * 0.4 + y * 0.3, z * 0.4 - y * 0.2, 12);
    return scale3(OUTCROP_ROCK, k);
  };
  // The worn ways (data/sites/machu-picchu/ways.json): how far the feet of a
  // day have worn the ground here, 0 .. 1, by the way's count of passing.
  const wayAt = loadWays(P.cover.ways, noise, troddenYards(values(MP_TRAPPINGS).yards.trodden));
  // The harvest's fields among the plans' treads (../llaqta/harvest.mjs).
  const crops = loadHarvest(plans);
  const CROP = Object.fromEntries([['cut', 'Maize field, cut and cleared'], ['stooked', 'Maize field, cut, the stalks set up to dry'], ['standing', 'Maize field, ripe and not yet cut']].map(([k, label]) => [k, {
    key: `harvest:${k}`, label, kind: 'part', evidence: 'choice', source: 'wright1999', pattern: 'stubble',
    ref: 'The terraces outside the wall were farmed, maize among their crops; level measured by the 2005 laser scan. Which stood in maize on 20 May 1520 and how far its harvest had got is a choice (data/sites/machu-picchu/harvest.json)' }]));
  // L: the designed ground at (x, z) (../llaqta/build.mjs, designed), or null beyond the plan.
  const colour = (x, z, L, blend) => {
    const base = terrain.albedoAt(x, z, NEAR.step, true);
    if (!L) return { albedo: base, id: id(roundKey) };
    const jit = 0.9 + 0.2 * noise(x * 1.7, z * 1.7, 7);
    let a, fid;
    if (L.hill) {
      // The hillside: its classes' shares here.
      // (The rock's edge is sharp: grass and scrub grow up to the outcrop.)
      // The sward goes over to the hillside's own cover (the land cover's
      // forest, grass or scrub, as the ground round the patch) away from the works.
      const own = smooth((L.works - P.hill.wild[0] + 1.5) / P.hill.wild[1]);
      const { bank, lane } = L.hill, rock = smooth((L.hill.rock - 0.3) / 0.4), grass = Math.max(0, 1 - rock - bank - lane), sum = grass + rock + bank + lane || 1;
      const lanes = lane > 0 ? scale3(grassy(x, z, 0.3, EARTH), jit) : [0, 0, 0];
      const green = mix3(sward(x, z), base, own), bushy = mix3(scrub(x, z), base, own);
      a = [0, 1, 2].map((c) => (grass * green[c] + bank * bushy[c] + rock * outcropColour(x, L.y, z)[c] + lane * lanes[c]) / sum);
      fid = rock > 0.5 ? id(outcropKey) : bank > 0.5 ? id(bankKey) : lane > 0.5 ? id(laneKey) : id(hillKey);
    } else if (L.plan?.ground === 'earth') {
      // Packed earth, grass along the wall feet.
      const feet = smooth((1.1 - L.masonry) / 0.7 + 0.25 * noise(x * 1.3, z * 1.3, 25));
      a = mix3(scale3(FILL, 0.92 + 0.16 * noise(x * 0.4, z * 0.4, 24)), scale3(SW, jit), feet);
      fid = id(laneKey);
    } else if (L.plan?.ground === 'slope') {
      // Open hillside inside a plan (between the quarry's boulders): grass and scrub.
      a = scrub(x, z);
    } else if (L.kind === KIND.LANE) {
      // Lanes and courts: trodden earth, swept, the grass worn away but
      // for a fringe along the walls.
      a = scale3(grassy(x, z, 0.3, EARTH), jit);
      if (L.masonry < 0.8) a = mix3(a, SW, 0.3 * (1 - L.masonry / 0.8));
      fid = id(laneKey);
    } else if (L.stair) {
      a = scale3(mix3(LC.bareSoil, P.albedo.granite, 0.4), 0.95 * jit);
      fid = id(entryOf(byKey.get(L.stair.key), { pattern: 'steps' })); // (one entry per key: the flights carry the pattern)
    } else if (L.kind === KIND.BANK) {
      // A step between faces where no wall stands (a strip of earth): grass and scrub.
      a = scrub(x, z);
      fid = id(bankKey);
    } else if (L.kind === KIND.PAD && L.pad) {
      // Round the houses: trodden earth, the grass worn away.
      a = scale3(grassy(x, z, 0.45, EARTH), jit);
      fid = id(padKey);
    } else if (L.kind === KIND.PAD) {
      a = scale3(grassy(x, z, L.plaza ? 0.92 : 0.88), jit);
      fid = L.plaza ? id(entryOf(byKey.get(L.plaza.key), SWARD)) : id(platformKey);
    } else if (L.use === 'field' || crops.get(L.plan?.key)) {
      // Stubble: earth flecked with straw; under standing maize the earth is
      // littered with dead leaves and shaded.
      a = (L.plan ? crops.get(L.plan.key) !== 'standing' : isCut(L.crop)) ? scale3(mix3(LC.bareSoil, STALK, 0.18 + 0.12 * noise(x * 0.8, z * 0.8, 8)), 0.62 * jit)
        : scale3(mix3(LC.bareSoil, STALK, 0.45 + 0.15 * noise(x * 0.8, z * 0.8, 8)), 0.6 * jit);
      // Weeds come up between the hills, where the ground was hoed last in summer.
      a = mix3(a, SW, 0.5 * smooth((noise(x * 0.22, z * 0.22, 28) * 0.65 + noise(x * 1.1, z * 1.1, 29) * 0.35 - 0.46) / 0.22));
      // Cured grass along the walls.
      if (L.masonry < 1.2) a = mix3(a, LAWN, 0.6 * (1 - L.masonry / 1.2));
      fid = id(fieldKey);
    } else {
      // Platforms and the treads inside the plazas: short grass worn thin.
      const plaza = padOf(x, z);
      a = scale3(grassy(x, z, plaza ? 0.92 : 0.88), jit);
      if (L.masonry < 1) a = mix3(a, SW, 0.4 * (1 - L.masonry));
      fid = plaza ? id(entryOf(plaza, SWARD)) : id(platformKey);
    }
    if (L.plan) fid = crops.has(L.plan.key) && L.kind === KIND.TREAD && !L.stair ? id(CROP[crops.get(L.plan.key)]) : id(planKeys.get(L.plan.key));
    // Where people walk the grass is gone, the earth trodden hard and a little pale.
    const way = L.stair || (L.hill && L.hill.rock > 0.3) ? 0 : wayAt(x, z);
    if (way > 0) {
      a = mix3(a, scale3(TROD, 0.94 + 0.12 * noise(x * 0.6, z * 0.6, 26)), way);
      if (way > 0.5) fid = id(wayKey);
    }
    return { albedo: mix3(base, a, blend), id: fid };
  };

  // The edits file: corrections to the network the rules cannot settle.
  const edits = loadEdits();
  for (const e of edits.list) console.log(`llaqta: edit ${e.id}: ${e.action}${e.target ? ` ${e.target}` : ''}${e.level != null ? ` at ${e.level} m` : ''}${e.class ? ` ${e.class}` : ''} (${e.evidence}: ${e.ref})`);
  const PL = P.plan;
  const T = buildLlaqta({
    terrain, area, walls, stairs, plans, colour, log: 'llaqta', net, edits,
    // The plazas are each one plane; every building's outline stands on a
    // level face or pad (its floor, for the buildings' stage: `floors`).
    plazas: plazas.filter((f) => !net.uneven.has(f.key)).map((f) => ({ key: f.key, ring: f.ring, y: net.pads.get(f.key)?.y })),
    claims: claims.map((f) => ({ key: f.key, ring: f.ring })),
    // Names on the source plan: the named outlines (their centroids).
    labels: [...plazas.filter((f) => !net.uneven.has(f.key)), ...claims].filter((f) => f.label && f.label !== 'Building').map((f) => ({
      name: f.label.replace(/\s*\(.*\)$/, ''), x: f.ring.reduce((s, p) => s + p.x, 0) / f.ring.length, z: f.ring.reduce((s, p) => s + p.z, 0) / f.ring.length })),
    P: {
      network: { straighten: PL.straighten, merge: PL.merge, oblique: PL.oblique, tread: PL.tread, between: PL.between, flight: PL.flight, close: PL.close[0], snap: PL.close[1], stub: PL.stub, face: PL.face },
      treads: { cut: P.ground.cut, depth: PL.treads, minOpen: PL.open, shut: PL.shut },
      faces: { natural: PL.hillside, slope: PL.slope, rock: PL.rock, measured: PL.measured, prior: PL.prior, flush: PL.wall, tie: [...PL.tie, PL.split[3]], riser: [P.walls.riser[0], P.walls.platformRiserMin], least: PL.stub },
      pads: { margin: P.ground.pad[0], gap: P.ground.pad[1], merge: P.ground.pad[2], scanMerge: P.ground.padMeasured, snap: PL.floor[0], share: PL.floor[1], fill: P.ground.padFill },
      walls: { min: PL.wall, batter: P.walls.batter, head: P.walls.top, plane: P.walls.plane, flush: P.walls.flush, houseBatter: HOUSE.wall.batter.outer, side: P.walls.side, minLength: PL.stub, free: PL.free, join: PL.join, cut: PL.cut, fill: PL.fill, ease: NET.ease },
      stairs: { riser: P.stairs.riser, gradient: P.stairs.gradient, width: P.stairs.width },
      split: { area: PL.split[0], minN: PL.split[1], spread: PL.split[2], step: PL.split[3], explain: PL.split[4], share: 0.15, least: 2, rounds: 2 },
      ground: { step: P.ground.step, patch: [28, 3], edge: 6, rockBlend: P.ground.rock, heap: P.hill.heap,
        hill: { weight: P.hill.weight, bounds: P.hill.bounds, slopes: P.hill.slopes, minRock: P.hill.minRock, unseen: P.hill.unseen, foot: P.hill.foot, hold: P.hill.hold, iterations: 600,
          outcrop: { cell: P.hill.outcrop.slice(0, 2), keep: P.hill.outcrop[2], riser: P.hill.outcrop[3], fallen: P.hill.fallen } } },
    },
  });

  // --- Masonry ---------------------------------------------------------------
  const granite = P.albedo.granite;
  const stone = (x, y, z, low) => {
    // Stretches of wall weathered a little darker or lighter (stone to stone
    // the stone maps vary, src/render/stones.js); soil splashed up the foot.
    const k = 0.92 + 0.16 * noise(x * 0.3 + y * 0.2, z * 0.3 - y * 0.15, 31);
    return scale3(granite, k * (0.84 + 0.16 * smooth((y - low) / 0.6)));
  };
  const masonry = collector();
  const WALLS = {
    step: entry('step-walls', 'Retaining wall where a terrace steps', 'inferred', 'astete2020',
      'Where two faces of the wall network meet at levels more than a step apart along a line no traced wall follows (a tread closed by a return or a back line, a lane before a platform), a retaining wall holds the step: the llaqta\'s terraces and platforms end in returns of masonry, not in slopes of earth (Astete, Tomo I pp. 315–316, 322: retaining walls built before the houses throughout the works)', { pattern: 'terrace' }),
    link: entry('link-walls', 'Retaining wall run on to the next wall', 'inferred', 'osm',
      'A traced wall that stops short of another (within 2.5 m) is run on to it along its direction, or joined to the corner both make, or returned to the nearest wall behind it: a gap in the trace, not in the masonry', { pattern: 'terrace' }),
    split: entry('step-lines', 'Retaining wall where the scan shows a step', 'inferred', 'cast2005',
      'Where the 2005 laser scan shows the ground of one face of the wall network on two levels at least half a metre apart along a straight line no traced wall follows, a wall is fitted along that line (one straight line per step)', { pattern: 'terrace' }),
    pad: entry('pad-walls', 'Retaining wall of a building platform', 'inferred', 'osm',
      'Holds the level platform under a traced building outline where the ground or the face before it lies lower', { pattern: 'terrace' }),
    cut: entry('cut-walls', 'Retaining wall of a platform cut into the slope', 'inferred', 'osm',
      'Holds the hillside behind a traced platform or terrace where it stands above the level before it', { pattern: 'terrace' }),
    return: entry('return-walls', 'Return wall where a terrace ends above the slope', 'inferred', 'cast2005',
      'Where a face of the plan ends along a line no traced wall follows and the 2005 laser scan sees the ground beyond it more than two metres lower, a retaining wall holds its end, as the llaqta\'s terraces and platforms end in returns of masonry (Astete, Tomo I pp. 315–316, 322), rather than a bank of loose fill steeper than it can stand', { pattern: 'terrace' }),
    rock: entry('rock-walls', 'Retaining wall founded on the rock', 'inferred', 'cast2005',
      'Where a face of the plan stands more than a metre above the bare rock beside it (the scan\'s lowest surface, steeper than fill can lie) along a line no traced wall follows, a wall founded on the rock holds its edge: the fill cannot bank down the rock face', { pattern: 'terrace' }),
  };
  for (const w of T.walls) {
    const f = w.tag && byKey.get(w.tag.key);
    const key = w.kind === 'plan' ? { ...(planWalls.get(w.tag.key) ?? planKeys.get(w.tag.key)), pattern: 'terrace' } : (w.kind === 'terrace' || w.kind === 'plaza') && f ? entryOf(f, { pattern: 'terrace' }) : WALLS[w.kind] ?? WALLS.step;
    masonry.add(w.geometry, (x, y, z) => stone(x, y, z, w.lowY), key);
  }
  for (const w of T.free) masonry.add(w.geometry, (x, y, z) => stone(x, y, z, -Infinity), planKeys.has(w.key) ? { ...planKeys.get(w.key), pattern: 'house' } : entryOf(byKey.get(w.key), { pattern: 'house' }));
  // Stair side walls: their own entry, coursed as the terrace walls (the
  // stair's key is taken by its ground and steps, which are not coursed).
  const sideKey = entry('stair-sides', 'Side wall of a stair', 'inferred', 'astete2020',
    'Each side of a stair a wall of the terraces\' coursed granite holds the flight against the treads it climbs past, run 0.3 m past each end and as high as the higher of the stair and the ground behind it; stairs and their walls were built with the terraces (Astete, Tomo I pp. 315–316, 322)', { pattern: 'terrace' });
  for (const w of T.sides) masonry.add(w.geometry, (x, y, z) => stone(x, y, z, -Infinity), sideKey);
  // The outcrops' jointed blocks (../llaqta/outcrop.mjs).
  if (T.outcrop) masonry.add(T.outcrop, (x, y, z) => outcropColour(x, y, z), outcropKey);
  // Rock gives way to a stair: where the scan is in shadow over a flight, the rock's surface is filled in across it.
  const offStairs = (g) => {
    const q = g.getAttribute('position'), box = new THREE.Box3().setFromBufferAttribute(q);
    let cut = false;
    const R = 1.5; // m: beside the flight the rock is cut back this far, three up to one across
    for (const st of T.stairs) {
      if (st.box.x1 + R < box.min.x || st.box.x0 - R > box.max.x || st.box.z1 + R < box.min.z || st.box.z0 - R > box.max.z) continue;
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i), z = q.getZ(i); if (x < st.box.x0 - R || x > st.box.x1 + R || z < st.box.z0 - R || z > st.box.z1 + R) continue;
        const c = st.line.closest(x, z), p = st.line.at(c.s), d = Math.max(0, Math.hypot(x - p.x, z - p.z) - st.w - st.sh); if (d > R) continue;
        const y = st.rampAt(c.s) - 0.4 + 3 * d; if (q.getY(i) > y) { q.setY(i, y); cut = true; }
      }
    }
    if (cut) g.computeVertexNormals();
    return g;
  };
  // A standing face the rain runs down: dark streaks hang from its head and thin out below, warm rock between them (photographs CT1, CT2).
  const stained = ({ axis }) => (x, y, z) => {
    const s = 4 * Math.atan2(z - axis[1], x - axis[0]), wide = noise(s * 1.1, y * 0.1, 64), run = smooth((wide * 0.7 + noise(s * 3.6, y * 0.25, 65) * 0.3 - 0.52) / 0.07) * smooth((noise(s * 0.9 + 9, y * 0.55, 66) - 0.22) / 0.2);
    const k = (1.08 + 0.2 * (noise(s * 0.6, y * 0.6, 67) - 0.5)) * (1 - 0.68 * run), c = outcropColour(x, y, z);
    return [c[0] * k * 1.08, c[1] * k, c[2] * k * (0.86 + 0.16 * run)];
  };
  // The plans' bare rock, as scanned.
  for (const p of plans) for (const r of p.rocks) masonry.add(offStairs(rockGeometry(r, { noise, groundAt: T.levelAt })), r.wrap ? stained(r.wrap) : (x, y, z) => outcropColour(x, y, z), planKeys.get(r.key));
  for (const p of plans) for (const b of p.boulders) for (const s of b.stones) masonry.add(offStairs(boulderGeometry(s, { noise, groundAt: T.levelAt })), (x, y, z) => outcropColour(x, y, z), planKeys.get(s.inferred ? `${b.key}*` : b.key));
  const flyingKey = entry('flying-steps', 'Steps of stones let into the terrace wall', 'inferred', 'bingham1913', 'Some of the terraces were climbed by a row of projecting stones in the face of the wall (Bingham 1913); here where neither the scan nor a photograph shows a way up; places and sizes chosen (links.flying in src/shared/params/sites/machu-picchu/terraces.js; data/sites/machu-picchu/links.json)', { pattern: 'boulder' });
  const [run, long, thick, out, tail] = P.links.flying;
  for (const p of plans) for (const l of p.flying) for (const g of flyingStones(l, { run, length: long, thick, out, tail }, { batter: Math.tan((P.walls.batter * Math.PI) / 180), noise })) masonry.add(g, (x, y, z) => stone(x, y, z, -Infinity), flyingKey);
  for (const s of T.steps) masonry.add(s.geometry, (x, y, z) => scale3(stone(x, y, z, -Infinity), 0.95), entryOf(byKey.get(s.key), { pattern: 'steps' }));
  const M = masonry.build();
  const wild = splitWild(T, P.hill.wild);

  return {
    // `holes`: the cells of the near mesh the patch replaces; `worked`: those of them the works (or their rocks) reach;
    // terrain v2 draws its own ground on the others, at this patch's heights (`groundAt`).
    holes: T.holes,
    worked: wild.worked,
    worksDist: T.worksDist,
    crops, wayAt, groundAt: T.levelAt,
    close: (others) => closing({ parts: [...others], stone, outcropColour }),
    // Each building claim's floor: claim key -> { y (m a.s.l.), pad (key of
    // the pad or face it shares), on ('tread', 'plaza', 'measured' or 'fitted'), claims (on it) }.
    floors: T.floors,
    plans,
    report: T.report,
    debug: T,
    parts: [
      { name: 'llaqta-ground', label: 'Terraces of Machu Picchu', article: ARTICLE, evidence: 'inferred',
        geometry: wild.works.geometry, albedo: wild.works.albedo, features: { keys, ids: wild.works.ids },
        collide: 'ground', footprint: P.ground.step * 0.4, bias: 0.05, surface: 'earth', sky: 0.5,
        smooth: { radius: 1.2, cos: 0.97, offset: 0.12 }, // the rays' noise, which reads as blotches on a floor under a roof
        sunTexture: { texel: 0.25, k: 2, up: 0.75 } },
      // The hillside the works leave, drawn as the near ground round the patch is (its surface, cover and colour).
      { name: 'llaqta-hillside', label: 'Hillside round the terraces', article: ARTICLE, evidence: 'measured',
        geometry: wild.hill.geometry, albedo: wild.hill.albedo, features: { keys, ids: wild.hill.ids }, cover: wild.hill.cover,
        collide: 'ground', footprint: P.ground.step * 0.4, bias: 0.05, surface: 'soil', sky: 0.5,
        smooth: { radius: 1.2, cos: 0.97, offset: 0.12 }, sunTexture: { texel: 0.5, k: 2 } },
      { name: 'llaqta-walls', label: 'Terrace walls of Machu Picchu', article: ARTICLE, evidence: 'sourced', ...M, surface: 'stone', collide: 'solid',
        footprint: 0.2, bias: 0.02, sky: 0.4, atlas: { texel: 0.15, k: 2 }, smooth: { radius: 3, vertical: 0.4 } },
    ],
  };
}

/**
 * The faces that close what the works, houses, monuments and channels leave
 * open to the air between them (../llaqta/close.mjs): the side of a flight
 * over lower ground, the foot of a platform's edge, a gap over a wall's head.
 */
function closing({ parts, stone, outcropColour }) {
  const seen = parts.filter((p) => !/fringe|timber|thatch|roofs|kantu|maize|wood|straw|cloth|yard|trapp|cords|poles|stubble|harvest|-water$/.test(p.name))
    .map((p) => ({ geometry: p.geometry, features: p.features, open: /^(llaqta-(ground|hillside|walls)|water-masonry)$/.test(p.name) }));
  const { geometry, rock, quads } = closeEdges(seen), n = rock.length, pos = geometry.getAttribute('position').array;
  const albedo = new Float32Array(n * 3), ids = new Uint16Array(n);
  for (let i = 0; i < n; i++) { const p = pos.subarray(i * 3, i * 3 + 3); albedo.set(rock[i] ? outcropColour(p[0], p[1], p[2]) : stone(p[0], p[1], p[2], -Infinity), i * 3); ids[i] = rock[i] ? 2 : 1; }
  const area = quads.reduce((s, q) => s + (q.end ? q.drop * Math.abs(q.b[1] - q.a[1]) : (q.a[1] - q.d[1]) * Math.hypot(q.b[0] - q.a[0], q.b[2] - q.a[2])), 0);
  console.log(`llaqta: closed ${quads.length} open edges, ${area.toFixed(0)} m² of masonry and rock`);
  const why = 'The scan and the plans give the levels on both sides of an edge; the face between them is drawn down from the edge to the ground or wall below, for nothing at the site stands on air';
  return { name: 'llaqta-closing', label: 'Faces between the works', article: ARTICLE, evidence: 'inferred', geometry, albedo,
    features: { keys: [null, entry('closing-walls', 'Side of a stair, platform or terrace', 'inferred', 'cast2005', why, { pattern: 'terrace' }), entry('closing-rock', 'Side of an outcrop', 'inferred', 'cast2005', why, { pattern: 'outcrop' })], ids },
    surface: 'stone', collide: false, footprint: 0.2, bias: 0.02, sky: 0.4, smooth: { radius: 1.5, vertical: 0.4 } };
}

// Terrain v2's ground, seen from afar, is a coarse ring's: on a steep slope metres below or above the works' own, so that
// a sight line can pass the works' edge and reach the ring where it is cut out for them. The hillside overlaps by RIM m.
const RIM = 6;
/**
 * The patch's ground in two: `works`, and `hill`, the hillside from `from`
 * metres (more or less, by a noise of a few metres) off any face, stair or
 * outcrop, with the near ground's cover. `worked`: the patch's holes less
 * the 7.5 m cells that are hillside throughout. For terrain v2, whose own
 * ground takes those cells, the hill keeps only what lies within RIM m of
 * the others.
 */
function splitWild(T, [from]) {
  const { geometry, albedo, ids } = T.ground, pos = geometry.attributes.position.array, nor = geometry.attributes.normal.array, index = geometry.index.array;
  const n = pos.length / 3, isWild = new Uint8Array(n), C = NEAR.step;
  const cellKey = (x, z) => `${Math.floor((x - NEAR.x0) / C)},${Math.floor((z - NEAR.z0) / C)}`;
  const worked = new Set();
  for (let v = 0; v < n; v++) {
    const x = pos[v * 3], z = pos[v * 3 + 2], L = T.designed(x, z);
    isWild[v] = !L || (L.hill && L.hill.rock < 0.4 && L.works > from * (0.75 + 0.7 * noise(x * 0.21, z * 0.21, 61))) ? 1 : 0;
    if (!isWild[v]) worked.add(cellKey(x, z));
  }
  const nearWorked = (x, z) => [-RIM, 0, RIM].some((a) => [-RIM, 0, RIM].some((b) => worked.has(cellKey(x + a, z + b))));
  const lists = { works: [], hill: [] };
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t], index[t + 1], index[t + 2]];
    if (!tri.every((v) => isWild[v])) lists.works.push(...tri);
    else if (!TERRAIN_V2 || tri.some((v) => nearWorked(pos[v * 3], pos[v * 3 + 2]))) lists.hill.push(...tri);
  }
  const coverAt = nearCover();
  const part = (list, withCover) => {
    const to = new Map(), P2 = [], N2 = [], A2 = [], I2 = [], cover = [];
    const idx = list.map((v) => {
      if (!to.has(v)) {
        to.set(v, to.size);
        for (let c = 0; c < 3; c++) { P2.push(pos[v * 3 + c]); N2.push(nor[v * 3 + c]); A2.push(albedo[v * 3 + c]); }
        I2.push(ids[v]);
        if (withCover) { const [, ...rest] = coverAt(pos[v * 3], pos[v * 3 + 2]); cover.push(nor[v * 3 + 1], ...rest); }
      }
      return to.get(v);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P2), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N2), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    return { geometry: g, albedo: new Float32Array(A2), ids: Uint16Array.from(I2), cover: new Float32Array(cover) };
  };
  const cells = [];
  for (const h of T.holes) for (let x = h.x0; x < h.x1 - 1e-6; x += C) if (worked.has(cellKey(x + C / 2, h.z0 + C / 2))) cells.push({ x0: x, x1: x + C, z0: h.z0, z1: h.z1 });
  console.log(`llaqta: ${lists.hill.length / 3} of ${index.length / 3} ground triangles left to the hillside; the works reach ${cells.length} of ${T.holes.reduce((s, h) => s + Math.round((h.x1 - h.x0) / C), 0)} cells of the patch`);
  return { works: part(lists.works, false), hill: part(lists.hill, true), worked: cells };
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
