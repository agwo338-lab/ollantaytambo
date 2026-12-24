// Machu Picchu's parts (the bake's part fields are documented in
// tools/bake.mjs): the Copernicus surface of the ridge, the peaks (raised to
// their recorded summits) and the Urubamba gorge, with a 7.5 m mesh over the
// ridge and the river loop (the site's `near`, src/shared/config.js),
// coloured by the cloud-forest reading of modern land cover
// (src/shared/params/sites/machu-picchu/landcover.js); and the llaqta's
// terraces, platforms, plazas and stairs (../parts/llaqta.mjs) on a ground
// patch cut into it; and the buildings on the outlines OpenStreetMap traces,
// each on its pad (../parts/llaqta-houses.mjs); and the Inca roads that reach
// it, the Inca Trail over Intipunku, the Inca bridge road and the Huayna
// Picchu stair (../parts/inca-roads.mjs); and the temples of the sacred core
// (../parts/llaqta-monuments.mjs); and the spring's canal, the fountains and
// the drains (../parts/llaqta-water.mjs). Life is the next stage
// (research/machu-picchu/2026-12-10-build-scope.md).

import { existsSync, readFileSync } from 'node:fs';
import { bakeDir, lonLatToScene, SITE, SITE_DATA, TERRAIN_V2 } from '../../../src/shared/config.js';
import { MP_LEVELS, MP_TERRAIN, ROADS, values } from '../../../src/shared/params/index.js';
import { inRing } from '../features.mjs';
import { HeightField } from '../../../src/shared/heightfield.js';
import { decodeGreyPng } from '../png.mjs';
import { loadMeasured } from '../measured.mjs';
import { llaqtaParts } from '../parts/llaqta.mjs';
import { llaqtaHouses } from '../parts/llaqta-houses.mjs';
import { llaqtaMonuments } from '../parts/llaqta-monuments.mjs';
import { llaqtaHarvest } from '../parts/llaqta-harvest.mjs';
import { llaqtaTrappings } from '../parts/llaqta-trappings.mjs';
import { llaqtaYards } from '../parts/llaqta-yards.mjs';
import { llaqtaWorks } from '../parts/llaqta-works.mjs';
import { llaqtaWater } from '../parts/llaqta-water.mjs';
import { approachParts, gateOf } from '../parts/approaches.mjs';
import { incaRoadParts } from '../parts/inca-roads.mjs';
import { stopParts } from '../parts/stops.mjs';
import { cliff, ledgeBox, loadApproaches, openGround, outworks, pass } from '../approaches.mjs';
import { river, riverClear, riverParts } from '../river.mjs';
import { loadStops, stopEnds, stopGround, stopOpen, stopTop, stopWays } from '../stops.mjs';
import { configureTerrain, loadTerrain, terrainImages, terrainParts } from '../parts/terrain.mjs';

// The outline of the works: the archaeological site's in OpenStreetMap
// ("Ciudadela de Machu Picchu", way 157376572, 11.5 ha: the urban and
// agricultural sectors inside the outer walls) grown round the areas planned
// from the laser scan, some of which it cuts through (tools/cast/plan/estate.py).
function estateOutline() {
  const ring = JSON.parse(readFileSync(`${SITE_DATA}/estate.json`, 'utf8')).ring.map(([x, z]) => ({ x, z }));
  const box = {
    x0: Math.min(...ring.map((p) => p.x)), x1: Math.max(...ring.map((p) => p.x)),
    z0: Math.min(...ring.map((p) => p.z)), z1: Math.max(...ring.map((p) => p.z)),
  };
  // ringDistance's value, on typed arrays: the square root only of what may be nearest.
  const n = ring.length, S = new Float64Array(5 * n), SLOTS = 1 << 16, memo = new Float64Array(3 * SLOTS).fill(NaN);
  ring.forEach((b, i) => { const a = ring[(i + n - 1) % n], ex = b.x - a.x, ez = b.z - a.z; S.set([a.x, a.z, ex, ez, ex * ex + ez * ez || 1], 5 * i); });
  const distance = (x, z) => {
    let near = Infinity, best = Infinity;
    for (let k = 0; k < S.length; k += 5) {
      const ax = x - S[k], az = z - S[k + 1], ex = S[k + 2], ez = S[k + 3], t = Math.min(1, Math.max(0, (ax * ex + az * ez) / S[k + 4])), dx = ax - ex * t, dz = az - ez * t, q = dx * dx + dz * dz;
      if (q <= near * (1 + 1e-12)) { near = Math.min(near, q); best = Math.min(best, Math.hypot(dx, dz)); }
    }
    return best;
  };
  // How far a point lies outside the outline (0 inside; far off, no less than the distance from its box).
  const outside = (x, z) => {
    const d = Math.max(box.x0 - x, x - box.x1, box.z0 - z, z - box.z1);
    if (d > 250) return d;
    // (Asked for the same few points again and again, by the relief's height, slope and mask.)
    const h = (Math.imul(Math.round(x * 64), 73856093) ^ Math.imul(Math.round(z * 64), 19349663)) & (SLOTS - 1);
    if (memo[3 * h] === x && memo[3 * h + 1] === z) return memo[3 * h + 2];
    memo[3 * h] = x; memo[3 * h + 1] = z;
    return (memo[3 * h + 2] = inRing(ring, x, z) ? 0 : distance(x, z));
  };
  return { ring, box, outside };
}

const TERRAIN = values(MP_TERRAIN);
// Terrain v2 (BAKE_TERRAIN=v2): the ground as images (../terrain2/); loaded
// only for that bake, so the site's own bake does not read it.
const T2 = TERRAIN_V2 ? await import('../terrain2/index.mjs') : null;

// The 30 m surface model flattens the needle summits round the llaqta. Each
// summit is raised to its recorded height by a correction that falls off
// with the square of the distance, so ridges and saddles further out keep
// their measured heights (src/shared/params/sites/machu-picchu/terrain.js).
function raisePeaks(heights, meta) {
  const out = Float32Array.from(heights);
  const n = meta.size, s = meta.spacing, R = TERRAIN.peakRadius;
  const at = (x, z) => { // bilinear, as the HeightField reads it
    const fx = (x - meta.originX) / s, fz = (z - meta.originZ) / s;
    const c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r;
    const h = (rr, cc) => heights[rr * n + cc];
    return (h(r, c) * (1 - u) + h(r, c + 1) * u) * (1 - v) + (h(r + 1, c) * (1 - u) + h(r + 1, c + 1) * u) * v;
  };
  for (const [name, lon, lat, ele] of TERRAIN.peaks) {
    const p = lonLatToScene(lon, lat);
    const lift = ele - at(p.x, p.z);
    if (!(lift > 0)) continue;
    const c0 = Math.floor((p.x - R - meta.originX) / s), c1 = Math.ceil((p.x + R - meta.originX) / s);
    const r0 = Math.floor((p.z - R - meta.originZ) / s), r1 = Math.ceil((p.z + R - meta.originZ) / s);
    for (let r = Math.max(0, r0); r <= Math.min(n - 1, r1); r++) {
      for (let c = Math.max(0, c0); c <= Math.min(n - 1, c1); c++) {
        const d = Math.hypot(meta.originX + c * s - p.x, meta.originZ + r * s - p.z);
        if (d < R) out[r * n + c] += lift * (1 - d / R) ** 2;
      }
    }
    console.log(`Terrain: ${name} raised by ${lift.toFixed(0)} m to ${ele} m`);
  }
  return out;
}

// Huayna Picchu and Huchuy Picchu as the 2005 laser scan sees them
// (data/sites/machu-picchu/levels/cast-peaks.*, tools/cast/peaks.py; params
// MP_TERRAIN.scan). On a 5 m grid: the scan's surface where it sees one;
// elsewhere the surface model (`base`, the 30 m grid as raised) plus the
// scan's difference from it, spread smoothly from the cells it sees (a
// Laplace fill) and falling off with the distance from them over `reach`.
// Returns the corrected 30 m grid (each node on that surface) and
// `detail(x, z)`, the surface less the corrected grid's own triangles, which
// the ground adds where the scan reaches (`shape`), weighted to nothing in
// the llaqta's outline.
function scanPeaks(heights, meta, outside) {
  const dir = `${SITE_DATA}/levels`;
  if (!existsSync(`${dir}/cast-peaks.json`)) return null;
  const G = JSON.parse(readFileSync(`${dir}/cast-peaks.json`, 'utf8')).grid;
  const png = decodeGreyPng(readFileSync(`${dir}/${G.file}`));
  const S = TERRAIN.scan, R = G.res, pad = Math.ceil((3 * S.reach) / R);
  // The computing grid: the data's, padded so the fall-off ends inside it.
  const W = G.width + 2 * pad, H = G.height + 2 * pad, x0 = G.x0 - pad * R, z0 = G.z0 - pad * R;
  const base = new HeightField(heights, meta);
  const B = new Float64Array(W * H), D = new Float64Array(W * H), seen = new Uint8Array(W * H);
  let n = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    B[k] = base.heightAt(x0 + (i + 0.5) * R, z0 + (j + 0.5) * R);
    const di = i - pad, dj = j - pad;
    const v = di >= 0 && dj >= 0 && di < G.width && dj < G.height ? png.data[dj * G.width + di] : 0;
    if (v > 0) { D[k] = G.base + v / 100 - B[k]; seen[k] = 1; n++; }
  }
  // Laplace fill (successive over-relaxation), the border held at nothing.
  for (let it = 0; it < 1500; it++) {
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const k = j * W + i;
      if (!seen[k]) D[k] += 1.9 * ((D[k - 1] + D[k + 1] + D[k - W] + D[k + W]) / 4 - D[k]);
    }
  }
  // Distance from the seen cells (chamfer 3-4, in metres), then the surface.
  const dist = new Float64Array(W * H).fill(1e9);
  for (let k = 0; k < W * H; k++) if (seen[k]) dist[k] = 0;
  const relax = (k, q, w) => { if (dist[q] + w < dist[k]) dist[k] = dist[q] + w; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (i > 0) relax(k, k - 1, R); if (j > 0) relax(k, k - W, R);
    if (i > 0 && j > 0) relax(k, k - W - 1, R * Math.SQRT2); if (i < W - 1 && j > 0) relax(k, k - W + 1, R * Math.SQRT2);
  }
  for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
    const k = j * W + i;
    if (i < W - 1) relax(k, k + 1, R); if (j < H - 1) relax(k, k + W, R);
    if (i < W - 1 && j < H - 1) relax(k, k + W + 1, R * Math.SQRT2); if (i > 0 && j < H - 1) relax(k, k + W - 1, R * Math.SQRT2);
  }
  const F = new Float64Array(W * H);
  for (let k = 0; k < W * H; k++) F[k] = B[k] + D[k] * Math.exp(-((dist[k] / S.reach) ** 2));
  // Bilinear on the cell centres; null outside the grid.
  const surface = (x, z) => {
    const fx = (x - x0) / R - 0.5, fz = (z - z0) / R - 0.5;
    if (fx < 0 || fz < 0 || fx > W - 1.001 || fz > H - 1.001) return null;
    const c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r, k = r * W + c;
    return (F[k] * (1 - u) + F[k + 1] * u) * (1 - v) + (F[k + W] * (1 - u) + F[k + W + 1] * u) * v;
  };
  // Nothing inside the llaqta's outline, all of it S.margin beyond.
  const weight = (x, z) => {
    const d = outside(x, z);
    const t = Math.min(1, Math.max(0, d / S.margin));
    return t * t * (3 - 2 * t);
  };
  const out = Float32Array.from(heights);
  const nn = meta.size, s = meta.spacing;
  let top = -Infinity, at = null;
  for (let r = 0; r < nn; r++) for (let c = 0; c < nn; c++) {
    const x = meta.originX + c * s, z = meta.originZ + r * s, f = surface(x, z);
    if (f !== null) out[r * nn + c] += weight(x, z) * (f - out[r * nn + c]);
  }
  const corrected = new HeightField(out, meta);
  for (let k = 0; k < W * H; k++) if (seen[k] && F[k] > top) { top = F[k]; at = { x: x0 + ((k % W) + 0.5) * R, z: z0 + (Math.floor(k / W) + 0.5) * R }; }
  const detail = (x, z) => {
    const f = surface(x, z);
    if (f === null) return 0;
    const w = weight(x, z);
    return w > 0 ? w * (f - corrected.heightAt(x, z)) : 0;
  };
  // Where the scan's surface stands apart from the grid's triangles: the box
  // the fall-off reaches.
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (let k = 0; k < W * H; k++) if (dist[k] < 2.5 * S.reach) {
    const x = x0 + ((k % W) + 0.5) * R, z = z0 + (Math.floor(k / W) + 0.5) * R;
    bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z);
  }
  console.log(`Terrain: Huayna Picchu and Huchuy Picchu on the scan's surface (${n} cells of ${R} m; top ${top.toFixed(0)} m at x ${at.x.toFixed(0)}, z ${at.z.toFixed(0)})`);
  return { heights: out, detail, box: { x0: bx0, x1: bx1, z0: bz0, z1: bz1 } };
}

/** The ground `g` with lifts ({ box, lift }) added to it. */
function raised(g, lifts) {
  const within = ({ box: b }, x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
  const inside = (x, z) => lifts.some((l) => within(l, x, z));
  const heightAt = (x, z) => { let h = g.heightAt(x, z); for (const l of lifts) if (within(l, x, z)) h += l.lift(x, z); return h; };
  const normalAt = (x, z) => {
    if (!inside(x, z)) return g.normalAt(x, z);
    const e = 1.5;
    const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  };
  return { ...g, heightAt, normalAt, touches: (x, z) => g.touches(x, z) || inside(x, z) };
}

/**
 * { parts, spawn, llaqta }: the site's parts with their groups and levels of
 * detail; `llaqta` is the terrace builder's result (../parts/llaqta.mjs),
 * whose `floors` give each building claim's floor level for the buildings.
 * `only: 'ground'` stops at the ground (tools/road-route.mjs), `only: 'roads'`
 * once the roads are planned (tools/review/roads.mjs).
 */
export function siteParts({ LOD, only = null }) {
  const estate = estateOutline();
  const { box, outside } = estate;
  const measured = loadMeasured();
  // Terrain v2: the forest's ground (the surface model lowered under the
  // canopy) before the summits are raised, and relief over the whole tile.
  let forest = null, peaks = null, crags = [], urubamba = null;
  const stops = T2 ? loadStops() : [];
  const half = SITE.extent / 2 - 30;
  configureTerrain({
    // The summits raised, Huayna Picchu and Huchuy Picchu set on the laser
    // scan's surface; round the llaqta, the 30 m grid moved onto the scan's
    // ground (../measured.mjs, liftHeights), fading out beyond the outline,
    // so the hillside meets the measured works.
    heights: (h, meta) => {
      const base = T2 ? (forest = T2.forestCorrection(h, meta, outside)).heights : h;
      let raised = raisePeaks(base, meta);
      peaks = scanPeaks(raised, meta, outside);
      if (peaks) raised = peaks.heights;
      if (!measured) return raised;
      const { heights, nodes, max } = measured.liftHeights(raised, meta, estate.ring, { fade: values(MP_LEVELS).network.fade });
      console.log(`Terrain: moved onto the scan's ground round the llaqta (${nodes} nodes measured, up to ${max.toFixed(1)} m)`);
      return heights;
    },
    // The peaks' surface finer than the 30 m grid carries, and the cliff at the Inca Bridge and the pass of Intipunku, which it smooths away; the ground of the trail's stops.
    shape: (g) => {
      // The Urubamba's channel first (../river.mjs): the rest stands on the ground beside it.
      if (T2) { urubamba = river(g.heightAt, half + 30); g = raised(g, [urubamba]); }
      if (T2) crags = [cliff(loadApproaches().bridge.cliff, g.heightAt), pass(loadApproaches().intipunku, g.heightAt), ...stops.map((s) => stopGround(s, g.heightAt))];
      const lifts = [...(peaks ? [{ box: peaks.box, lift: peaks.detail }] : []), ...crags];
      return lifts.length ? raised(g, lifts) : g;
    },
    ...(T2 ? { reliefRegion: { x0: -half, x1: half, z0: -half, z1: half } } : {}),
    // The llaqta keeps the measured surface, free of sub-grid relief, for
    // the terraces and platforms to come; so does the ground 20 m round it,
    // and the peaks' surface where the scan sees it.
    keep: () => [{ out: outside }, ...(peaks ? [peaks.box] : []), ...(T2 ? [ledgeBox(loadApproaches().bridge.cliff), ...crags.slice(1).map((c) => c.box), { out: (x, z) => urubamba.at(x, z).d - 20 }] : [])],
    estate: (x, z) => x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1 && inRing(estate.ring, x, z),
  });
  if (only === 'ground') return { nat: loadTerrain().ground.heightAt, urubamba };
  const llaqta = llaqtaParts({ area: estate.ring });
  const houses = llaqtaHouses({ floors: llaqta.floors, designed: llaqta.debug.designed, groundAt: llaqta.groundAt, plans: llaqta.plans });
  // The temples, and what stood out of doors and has gone (../parts/llaqta-trappings.mjs).
  const monuments = [...llaqtaMonuments(), ...llaqtaTrappings({ groundAt: llaqta.groundAt, houses: houses.report.houses }), ...llaqtaWorks({ llaqta }), ...llaqtaHarvest({ llaqta }), ...llaqtaYards({ llaqta, houses: houses.report.houses })];
  // The Inca Trail, the Inca bridge road and the Huayna Picchu stair (../parts/inca-roads.mjs).
  if (T2) {
    const detail = SITE.terrain2.detail;
    const C = values(ROADS).causeway;
    const A = loadApproaches();
    const roads = incaRoadParts({ holes: llaqta.holes, LOD, planOnly: only === 'plan',
      v2: { crossing: { fill: C.fill, wall: C.wall, span: true }, dip: C.dip, gates: [gateOf(A.intipunku), ...stopEnds(stops)], facing: [A.bridge.facing.before, A.bridge.facing.after], ways: stopWays(stops) } });
    if (only === 'plan') return { roads, llaqta, urubamba };
    const water = llaqtaWater({ llaqta, LOD });
    const works = outworks({ road: roads.plan.roads.find((r) => r.gap), nat: roads.nat });
    const approaches = [...approachParts({ works, roads }), ...stopParts(stops)];
    if (only === 'roads') return { roads, llaqta, water, approaches };
    const stands = [...llaqta.parts, ...houses.parts, ...monuments];
    monuments.push(llaqta.close([...stands, ...water.parts, ...roads.parts]));
    const t2 = T2.terrain2Parts({ llaqta, roads: { ...withOutworks(withCanal(roads, water.terrace), works, stopTop(stops)), open: [...openGround(), ...stopOpen(stops)], crags: [...crags, urubamba], river: { clear: riverClear(urubamba) } }, detail, forest, keys: { half, estate: estate.ring, river: urubamba.key }, cacheDir: `baked/${bakeDir(SITE.id, true)}/cache` });
    const parts = [
      ...[...llaqta.parts, ...houses.parts, ...monuments].map((p) => (p.group === 'life' ? { ...p, lod: LOD.life } : { tile: 50, lod: LOD.town, ...p, group: 'town' })),
      ...water.parts.map((p) => ({ tile: 50, group: 'town', lod: LOD.town, ...p })),
      ...approaches.map((p) => ({ tile: 50, group: 'roads', lod: LOD.town, ...p })),
      ...roads.parts,
      ...riverParts(urubamba, { groundAt: roads.nat, keepOut: (x, z, r) => roads.spans.some((f) => f.points.some((p) => Math.hypot(p.x - x, p.z - z) < 4 + r)) }).map((p) => ({ tile: 100, group: 'roads', lod: LOD.town, ...p })),
      ...t2.parts,
    ];
    return { parts, spawn: spawnPoint(), llaqta, houses, roads, water, afterLight: t2.afterLight, t2 };
  }
  const roads = incaRoadParts({ holes: llaqta.holes, LOD });
  const water = llaqtaWater({ llaqta, LOD });
  monuments.push(llaqta.close([...llaqta.parts, ...houses.parts, ...monuments, ...water.parts, ...roads.parts]));
  const parts = [
    ...terrainParts({ holes: [...llaqta.holes, ...roads.holes], label: 'Ridge and gorge of Machu Picchu', article: 'machu-picchu' })
      .map((p) => ({ ...p, tile: p.name === 'terrain-near' ? 250 : 1000, lod: LOD.ground, group: 'terrain' })),
    ...[...llaqta.parts, ...houses.parts, ...monuments].map((p) => (p.group === 'life' ? { ...p, lod: LOD.life } : { tile: 50, lod: LOD.town, ...p, group: 'town' })),
    ...water.parts.map((p) => ({ tile: 50, group: 'town', lod: LOD.town, ...p })),
    ...roads.parts,
  ];
  return { parts, spawn: spawnPoint(), llaqta, houses, roads, water, ground: terrainImages() };
}

/** The roads' ground with that of the Inca Bridge and Intipunku (../approaches.mjs) over it, and what is laid over the ground at the trail's stops. */
const withOutworks = (roads, works, over) => ({ ...roads, top: (x, z) => works.top(x, z) ?? over(x, z), plan: { ...roads.plan, designed: (x, z) => works.designed(x, z, roads.plan.designed(x, z)) } });

/** The roads with the canal's terrace among them, for terrain v2's ground: its levels where no road's reach. */
function withCanal(roads, { plan }) {
  const own = (x, z) => { const L = plan.designed(x, z); return L ? { ...L, canal: true } : null; };
  return { ...roads,
    plan: { ...roads.plan, roads: [...roads.plan.roads, ...plan.roads], designed: (x, z) => roads.plan.designed(x, z) ?? own(x, z) },
    groundKeys: [...roads.groundKeys, { key: 'water:canal-bank', label: 'Hillside at the canal terrace', kind: 'part', evidence: 'inferred', source: 'wright2021', article: 'water-works-of-machu-picchu', ref: 'Cut and fill of the terrace that carries the canal' }],
  };
}

// On the slope just north of the Guardhouse, looking north-north-west over
// the llaqta to Huayna Picchu (OSM node 1696000048). (The terrace below the
// Guardhouse, OSM way 1591393591, where it stood before the level network,
// now stands level with the house, which blocks the view, beside the Inca
// Trail's last stair.)
function spawnPoint() {
  const at = lonLatToScene(-72.544712, -13.165180);
  const peak = lonLatToScene(-72.54599, -13.15666);
  return { x: at.x, z: at.z, yaw: Math.atan2(-(peak.x - at.x), -(peak.z - at.z)) };
}
