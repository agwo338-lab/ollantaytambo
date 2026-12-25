// Ollantaytambo's parts, in the order they are built (the bake's part
// fields are documented in tools/bake.mjs). The terrain loads the edited
// ground (data/sites/ollantaytambo/features/README.md); the surveyed
// structures and the claims-aware typology stand on it.

import { CUT, configureTerrain, groundCover, loadTerrain, NEAR, nearCover, nearHeightAt, terrainImages, terrainParts } from '../parts/terrain.mjs';
import { benchRoads, onRoad } from '../parts/inca-roads.mjs';
import { meshed, raised, river, riverClear, riverParts } from '../river.mjs';
import { roadStrip } from '../road-strip.mjs';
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
import { vegetationParts } from '../parts/vegetation.mjs';
import { villageParts } from '../parts/villages.mjs';
import { loadVillages, toLine, villageClear } from '../village/plan.mjs';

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

/** { parts, spawn }: the site's parts with their groups and levels of detail. */
export function siteParts({ LOD, only = null }) {
  // The ground: the esplanade's levels and terraces, no sub-grid relief
  // within 30 m of the street grid, no plants in the town.
  // The Urubamba's channel is cut first (../river.mjs).
  let urubamba = null;
  const villages = loadVillages();
  configureTerrain({ shape: (g) => { if (only === 'base') return g; urubamba = river(g.heightAt); return esplanade(raised(g, [urubamba])); }, river: () => urubamba,
    keep: () => [townBounds(30), { out: (x, z) => (urubamba ? urubamba.clear(x, z) : Infinity) - 3 }],
    clear: ((town, road, village) => (x, z) => town(x, z) || road(x, z) || village(x, z) || riverClear(urubamba)(x, z) < 0)(inTown(), onRoad(), villageClear(villages)) });
  if (only === 'base') return { nat: (x, z) => loadTerrain().hf.heightAt(x, z) }; // (tools/river-levels.mjs)
  if (only === 'ground') return { nat: loadTerrain().ground.heightAt };
  // The road over the bridge and down the left bank, on the ground as it is drawn.
  const t = loadTerrain(), span = (t.meta.size - 1) * t.meta.spacing;
  const drawn = (x, z) => (x > NEAR.x0 && x < NEAR.x1 && z > NEAR.z0 && z < NEAR.z1 ? nearHeightAt(x, z) : t.hf.heightAt(x, z) + urubamba.lift(x, z));
  const roads = benchRoads({ ground: drawn, LOD, name: 'road', planOnly: only === 'plan',
    tiles: [{ x0: t.meta.originX, x1: t.meta.originX + span, z0: t.meta.originZ, z1: t.meta.originZ + span }] });
  if (only && only !== 'villages') return { roads };
  // The villages of common people round the town (data/regions/urubamba/villages/).
  const isNear = (x, z) => x > NEAR.x0 && x < NEAR.x1 && z > NEAR.z0 && z < NEAR.z1, soil = nearCover();
  const normalAt = (x, z) => (isNear(x, z) && t.ground.touches(x, z) ? t.ground.normalAt(x, z) : t.normalAt(x, z));
  const LAND = { size: 1000, far: 1500, error: 1, lod: [{ far: 4000, error: 3 }, { far: 12000, error: 8 }], own: true };
  const roadLines = roads.lines.map((l) => l.points.map((p) => [p.x, p.z]));
  const settled = villages.map((v) => ({ v, parts: villageParts(v, { base: drawn, normalAt, coverAt: (x, z) => (isNear(x, z) ? soil(x, z) : groundCover(t.hf, x, z, t.normalAt(x, z)[1], t.classAt)),
    albedoAt: (x, z) => t.albedoAt(x, z, NEAR.step, true), pitch: (x, z) => (isNear(x, z) ? NEAR.step : t.meta.spacing), block: LAND, roads: (x, z) => Math.min(...roadLines.map((l) => toLine(l, x, z))) - 1.6 }) }));
  if (only === 'villages') return { parts: settled.flatMap((s) => s.parts) };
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
  const terrain = terrainParts({ hole: town.hole, holes: [...temple.holes, ...water.holes, ...pumatallis.holes, ...storehouses.holes, ...villages.flatMap((v) => v.ground)],
    article: 'landscape-of-ollantaytambo' });
  const parts = [
    ...terrain.map((p) => ({ ...p, tile: p.name === 'terrain-near' ? 250 : 1000, block: p.name === 'terrain-near' ? LAND : { size: 4000, far: 3000, error: 2.5, lod: [{ far: 7000, error: 6 }, { far: 16000, error: 12 }], step: [0.1, 0.1, 0.1], own: true }, lod: LOD.ground, group: 'terrain' })),
    ...town.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...surveyed.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...temple.parts.map((p) => (p.group === 'life' ? { ...p, lod: LOD.life } : { tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...water.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    // The stubble is near detail, with the life layer.
    ...pumatallis.parts.map((p) => (p.group === 'life' ? { ...p, lod: LOD.life } : { tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...storehouses.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...settled.flatMap((s) => s.parts).map((p) => (p.group === 'terrain' ? { ...p, lod: LOD.ground } : { tile: 50, ...p, group: 'town', lod: p.thin ? null : p.trees ? LOD.vegetation : LOD.town })),
    ...roads.parts,
    ...riverParts(urubamba, { groundAt: ((far) => (x, z) => (x > NEAR.x0 && x < NEAR.x1 && z > NEAR.z0 && z < NEAR.z1 ? drawn(x, z) : far(x, z)))(meshed(drawn, t.meta.originX, t.meta.originZ, t.meta.spacing / CUT)), albedoAt: (x, z) => t.albedoAt(x, z, t.meta.spacing / CUT, true), keepOut: (x, z, r) => roads.spans.some((f) => f.points.some((p) => Math.hypot(p.x - x, p.z - z) < 5 + r)) }).map((p) => ({ tile: 200, group: 'roads', lod: LOD.town, ...p })),
    ...roadStrip(roads.lines, urubamba.lift),
    ...vegetationParts({ block: { size: 2000, far: 2000, error: 1.5 }, lod: LOD.vegetation, road: (x, z) => Math.min(...roadLines.map((l) => toLine(l, x, z))),
      houses: (x, z) => Math.min(...villages.flatMap((v) => [...(v.houses ?? []), ...(v.buildings ?? [])]).map((h) => { const c = h.at ?? h.c; return Math.hypot(c[0] - x, c[1] - z); })) }),
    ...(life ? [{ ...life, group: 'life', lod: LOD.life }] : []),
  ];
  return { parts, spawn: town.spawn, ground: terrainImages() };
}
