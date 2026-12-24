// Ollantaytambo's parts, in the order they are built (the bake's part
// fields are documented in tools/bake.mjs). The terrain loads the edited
// ground (data/sites/ollantaytambo/features/README.md); the surveyed
// structures and the claims-aware typology stand on it.

import { CUT, configureTerrain, loadTerrain, NEAR, nearHeightAt, terrainImages, terrainParts } from '../parts/terrain.mjs';
import { loadFeatures } from '../features.mjs';
import { benchRoads, ROAD_LAYER } from '../parts/inca-roads.mjs';
import { ROADS, values } from '../../../src/shared/params/index.js';
import { meshed, raised, river, riverClear, riverParts } from '../river.mjs';
import { drape, gridLocator } from '../drape.mjs';
import { esplanade } from '../esplanade.mjs';
import { loadGrid } from '../town/grid.mjs';
import { quadDistance } from '../vegetation/place.mjs';
import { surveyedParts } from '../parts/surveyed.mjs';
import { townParts } from '../parts/town.mjs';
import { templeParts } from '../parts/temple.mjs';
import { waterParts } from '../parts/water.mjs';
import { pumatallisParts } from '../parts/pumatallis.mjs';
import { storehouseParts } from '../parts/storehouses.mjs';
import { lifePart } from '../parts/life.mjs';
import { vegetationPart } from '../parts/vegetation.mjs';

/** The street grid's x/z bounds, widened by `margin` m. */
function townBounds(margin) {
  const pts = loadGrid().blocks.flatMap((b) => b.corners);
  return { x0: Math.min(...pts.map((p) => p.x)) - margin, x1: Math.max(...pts.map((p) => p.x)) + margin,
    z0: Math.min(...pts.map((p) => p.z)) - margin, z1: Math.max(...pts.map((p) => p.z)) + margin };
}

/** Within 12 m of the street grid's outline, where no tree or shrub stands. */
function inTown() {
  const grid = loadGrid();
  const outline = [
    grid.blocks.find((b) => b.row === 0 && b.col === 0).corners[0],
    grid.blocks.find((b) => b.row === 0 && b.col === 2).corners[1],
    grid.blocks.find((b) => b.row === 5 && b.col === 2).corners[2],
    grid.blocks.find((b) => b.row === 5 && b.col === 0).corners[3],
  ];
  return (x, z) => quadDistance(outline, { x, z }) < 12;
}

/** Within `m` of an Inca road's line (features/inca-roads.geojson), where no tree or shrub stands. */
function onRoad(m = 2.6) {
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

/** Beyond the near terrain, a strip draped on the 30 m ground under the road, for the eye far off (../drape.mjs). */
function roadStrip(lines, urubamba) {
  const t = loadTerrain(), n = t.n, R = values(ROADS), M = 30;
  const strip = drape({
    lines: lines.map((l) => ({ points: l.points, hw: R.bench.width / 2, verge: R.verge, entry: { key: l.key }, tread: l.tread })),
    grid: { x0: t.meta.originX, z0: t.meta.originZ, s: t.meta.spacing, heightAt: (x, z) => t.hf.heightAt(x, z) + urubamba.lift(x, z),
      locate: ((at) => (x, z) => (x > NEAR.x0 - M && x < NEAR.x1 + M && z > NEAR.z0 - M && z < NEAR.z1 + M ? null : at(x, z)))(gridLocator(t.hf, (c, r) => (c >= 0 && r >= 0 && c < n && r < n ? r * n + c : -1))) },
    vertexAlbedo: t.albedo, vertexNormal: t.normals, lift: 0.03, step: 4,
  });
  if (!strip) return [];
  return [{ name: 'road-drape', label: 'Inca roads', article: 'inca-trail', evidence: 'inferred', geometry: strip.geometry, albedo: strip.albedo, features: { keys: strip.features.keys.map((k) => k.key), ids: strip.features.ids },
    collide: false, footprint: 0, decal: true, across: strip.across, copyLight: { part: 'terrain', ...strip.copyLight }, group: 'terrain', tile: 1000 }];
}

/** { parts, spawn }: the site's parts with their groups and levels of detail. */
export function siteParts({ LOD, only = null }) {
  // The ground: the esplanade's levels and terraces, no sub-grid relief
  // within 30 m of the street grid, no plants in the town.
  // The Urubamba's channel is cut first (../river.mjs).
  let urubamba = null;
  configureTerrain({ shape: (g) => { if (only === 'base') return g; urubamba = river(g.heightAt); return esplanade(raised(g, [urubamba])); }, river: () => urubamba,
    keep: () => [townBounds(30), { out: (x, z) => (urubamba ? urubamba.clear(x, z) : Infinity) - 3 }],
    clear: ((town, road) => (x, z) => town(x, z) || road(x, z) || riverClear(urubamba)(x, z) < 0)(inTown(), onRoad()) });
  if (only === 'base') return { nat: (x, z) => loadTerrain().hf.heightAt(x, z) }; // (tools/river-levels.mjs)
  if (only === 'ground') return { nat: loadTerrain().ground.heightAt };
  // The road over the bridge and down the left bank, on the ground as it is drawn.
  const t = loadTerrain(), span = (t.meta.size - 1) * t.meta.spacing;
  const drawn = (x, z) => (x > NEAR.x0 && x < NEAR.x1 && z > NEAR.z0 && z < NEAR.z1 ? nearHeightAt(x, z) : t.hf.heightAt(x, z) + urubamba.lift(x, z));
  const roads = benchRoads({ ground: drawn, LOD, name: 'road', planOnly: only === 'plan',
    tiles: [{ x0: t.meta.originX, x1: t.meta.originX + span, z0: t.meta.originZ, z1: t.meta.originZ + span }] });
  if (only) return { roads };
  const anchors = [];
  const surveyed = surveyedParts({ anchors });
  const town = townParts({ anchors });
  const temple = templeParts();
  const water = waterParts();
  const pumatallis = pumatallisParts();
  // The town ground's extent (its hole in the near terrain), which the
  // storehouse patch must not overlap except where the path takes it over.
  const townHole = (() => {
    const m = loadTerrain().meta, h = town.hole;
    return { x0: m.originX + h.col0 * m.spacing, x1: m.originX + h.col1 * m.spacing, z0: m.originZ + h.row0 * m.spacing, z1: m.originZ + h.row1 * m.spacing };
  })();
  const storehouses = storehouseParts({ townHole });
  anchors.push(...town.anchors);
  // The life layer seats people in the 09:00 sun: it tests the town's walls and roofs for shade.
  // Work outside the town (the Temple works, the harvest) is placed by its
  // part and drawn by the life layer with the town's people.
  const crews = [...temple.crew, ...(pumatallis.crew ?? [])];
  const life = lifePart(anchors, town.ground, [...town.parts, ...surveyed].map((p) => p.geometry), crews);
  const terrain = terrainParts({ hole: town.hole, holes: [...temple.holes, ...water.holes, ...pumatallis.holes, ...storehouses.holes],
    article: 'landscape-of-ollantaytambo' });
  const parts = [
    ...terrain.map((p) => ({ ...p, tile: p.name === 'terrain-near' ? 250 : 1000, block: p.name === 'terrain-near' ? { size: 1000, far: 1500, error: 1, lod: [{ far: 4000, error: 3 }] } : { size: 4000, far: 3000, error: 2.5, lod: [{ far: 7000, error: 6 }], step: [0.1, 0.1, 0.1], own: true }, lod: LOD.ground, group: 'terrain' })),
    ...town.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...surveyed.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...temple.parts.map((p) => (p.group === 'life' ? { ...p, lod: LOD.life } : { tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...water.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    // The stubble is near detail, with the life layer.
    ...pumatallis.parts.map((p) => (p.group === 'life' ? { ...p, lod: LOD.life } : { tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...storehouses.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...roads.parts,
    ...riverParts(urubamba, { groundAt: ((far) => (x, z) => (x > NEAR.x0 && x < NEAR.x1 && z > NEAR.z0 && z < NEAR.z1 ? drawn(x, z) : far(x, z)))(meshed(drawn, t.meta.originX, t.meta.originZ, t.meta.spacing / CUT)), albedoAt: (x, z) => t.albedoAt(x, z, t.meta.spacing / CUT, true), keepOut: (x, z, r) => roads.spans.some((f) => f.points.some((p) => Math.hypot(p.x - x, p.z - z) < 5 + r)) }).map((p) => ({ tile: 200, group: 'roads', lod: LOD.town, ...p })),
    ...roadStrip(roads.lines, urubamba),
    { ...vegetationPart(), group: 'vegetation', block: { size: 2000, far: 2000, error: 1.5 }, lod: LOD.vegetation },
    ...(life ? [{ ...life, group: 'life', lod: LOD.life }] : []),
  ];
  return { parts, spawn: town.spawn, ground: terrainImages() };
}
