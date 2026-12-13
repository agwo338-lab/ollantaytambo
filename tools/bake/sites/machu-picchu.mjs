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
// Picchu stair (../parts/inca-roads.mjs). The hanan core's temples,
// water works and life are the next stages
// (research/machu-picchu/2026-12-10-build-scope.md).

import { readFileSync } from 'node:fs';
import { bakeDir, lonLatToScene, SITE, SITE_DATA, TERRAIN_V2 } from '../../../src/shared/config.js';
import { MP_LEVELS, MP_TERRAIN, ROADS, values } from '../../../src/shared/params/index.js';
import { inRing } from '../features.mjs';
import { loadMeasured } from '../measured.mjs';
import { llaqtaParts } from '../parts/llaqta.mjs';
import { llaqtaHouses } from '../parts/llaqta-houses.mjs';
import { incaRoadParts } from '../parts/inca-roads.mjs';
import { configureTerrain, terrainParts } from '../parts/terrain.mjs';

// The outline of the archaeological site in OpenStreetMap ("Ciudadela de
// Machu Picchu", 11.5 ha: the urban and agricultural sectors inside the
// outer walls), from data/sites/machu-picchu/osm/llaqta.json.
const SITE_WAY = 157376572;

function estateOutline() {
  const osm = JSON.parse(readFileSync(`${SITE_DATA}/osm/llaqta.json`, 'utf8'));
  const way = osm.ways.find((w) => w.id === SITE_WAY);
  if (!way) throw new Error(`machu-picchu: OSM way ${SITE_WAY} (the site's outline) is missing from llaqta.json`);
  const ring = way.coords.map(([lat, lon]) => lonLatToScene(lon, lat));
  ring.pop(); // closed way: the last node repeats the first
  const box = {
    x0: Math.min(...ring.map((p) => p.x)), x1: Math.max(...ring.map((p) => p.x)),
    z0: Math.min(...ring.map((p) => p.z)), z1: Math.max(...ring.map((p) => p.z)),
  };
  return { ring, box };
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

/**
 * { parts, spawn, llaqta }: the site's parts with their groups and levels of
 * detail; `llaqta` is the terrace builder's result (../parts/llaqta.mjs),
 * whose `floors` give each building claim's floor level for the buildings.
 */
export function siteParts({ LOD }) {
  const estate = estateOutline();
  const { box } = estate;
  const keepBox = { x0: box.x0 - 20, x1: box.x1 + 20, z0: box.z0 - 20, z1: box.z1 + 20 };
  const measured = loadMeasured();
  // Terrain v2: the forest's ground (the surface model lowered under the
  // canopy) before the summits are raised, and relief over the whole tile.
  let forest = null;
  const half = SITE.extent / 2 - 30;
  configureTerrain({
    // The summits raised; round the llaqta, the 30 m grid moved onto the
    // laser scan's ground (../measured.mjs, liftHeights), fading out beyond
    // the outline, so the hillside meets the measured works.
    heights: (h, meta) => {
      const base = T2 ? (forest = T2.forestCorrection(h, meta, keepBox)).heights : h;
      const raised = raisePeaks(base, meta);
      if (!measured) return raised;
      const { heights, nodes, max } = measured.liftHeights(raised, meta, estate.ring, { fade: values(MP_LEVELS).network.fade });
      console.log(`Terrain: moved onto the scan's ground round the llaqta (${nodes} nodes measured, up to ${max.toFixed(1)} m)`);
      return heights;
    },
    ...(T2 ? { reliefRegion: { x0: -half, x1: half, z0: -half, z1: half } } : {}),
    // The llaqta keeps the measured surface, free of sub-grid relief, for
    // the terraces and platforms to come; so does the ground 20 m round it.
    keep: () => [{ x0: box.x0 - 20, x1: box.x1 + 20, z0: box.z0 - 20, z1: box.z1 + 20 }],
    estate: (x, z) => x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1 && inRing(estate.ring, x, z),
  });
  const llaqta = llaqtaParts({ area: estate.ring });
  const houses = llaqtaHouses({ floors: llaqta.floors, designed: llaqta.debug.designed, groundAt: llaqta.groundAt });
  // The Inca Trail, the Inca bridge road and the Huayna Picchu stair (../parts/inca-roads.mjs).
  if (T2) {
    const detail = SITE.terrain2.detail;
    const C = values(ROADS).causeway;
    const roads = incaRoadParts({ holes: llaqta.holes, LOD, v2: { box: detail, crossing: { fill: C.fill, wall: C.wall, span: true }, dip: C.dip } });
    const t2 = T2.terrain2Parts({ llaqta, roads, detail, forest, keys: { keepBox, half, estate: estate.ring }, cacheDir: `baked/${bakeDir(SITE.id, true)}/cache` });
    const parts = [
      ...[...llaqta.parts, ...houses.parts].map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
      ...roads.parts,
      ...t2.parts,
    ];
    return { parts, spawn: spawnPoint(), llaqta, houses, roads, afterLight: t2.afterLight, t2 };
  }
  const roads = incaRoadParts({ holes: llaqta.holes, LOD });
  const parts = [
    ...terrainParts({ holes: [...llaqta.holes, ...roads.holes], label: 'Ridge and gorge of Machu Picchu', article: 'machu-picchu' })
      .map((p) => ({ ...p, tile: 1000, group: 'terrain' })),
    ...[...llaqta.parts, ...houses.parts].map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...roads.parts,
  ];
  return { parts, spawn: spawnPoint(), llaqta, houses, roads };
}

// On the slope just north of the Guardhouse, looking north-north-west over
// the llaqta to Huayna Picchu (OSM node 1696000048). (The terrace below the
// Guardhouse, OSM way 1591393591, where it stood before the level network,
// now stands level with the house, which blocks the view, beside the Inca
// Trail's last stair.)
function spawnPoint() {
  const at = lonLatToScene(-72.54471, -13.16518);
  const peak = lonLatToScene(-72.54599, -13.15666);
  return { x: at.x, z: at.z, yaw: Math.atan2(-(peak.x - at.x), -(peak.z - at.z)) };
}
