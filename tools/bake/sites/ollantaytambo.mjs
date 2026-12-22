// Ollantaytambo's parts, in the order they are built (the bake's part
// fields are documented in tools/bake.mjs). The terrain loads the edited
// ground (data/sites/ollantaytambo/features/README.md); the surveyed
// structures and the claims-aware typology stand on it.

import { configureTerrain, loadTerrain, terrainImages, terrainParts } from '../parts/terrain.mjs';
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

/** { parts, spawn }: the site's parts with their groups and levels of detail. */
export function siteParts({ LOD, only = null }) {
  // The ground: the esplanade's levels and terraces, no sub-grid relief
  // within 30 m of the street grid, no plants in the town.
  configureTerrain({ shape: esplanade, keep: () => [townBounds(30)], clear: inTown() });
  if (only === 'ground') return { nat: loadTerrain().ground.heightAt };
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
  const parts = [
    ...terrainParts({ hole: town.hole, holes: [...temple.holes, ...water.holes, ...pumatallis.holes, ...storehouses.holes],
      article: 'landscape-of-ollantaytambo' }).map((p) => ({ ...p, tile: p.name === 'terrain-near' ? 250 : 1000, lod: LOD.ground, group: 'terrain' })),
    ...town.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...surveyed.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...temple.parts.map((p) => (p.group === 'life' ? { ...p, lod: LOD.life } : { tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...water.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    // The stubble is near detail, with the life layer.
    ...pumatallis.parts.map((p) => (p.group === 'life' ? { ...p, lod: LOD.life } : { tile: 50, ...p, group: 'town', lod: LOD.town })),
    ...storehouses.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
    { ...vegetationPart(), group: 'vegetation', lod: LOD.vegetation },
    ...(life ? [{ ...life, group: 'life', lod: LOD.life }] : []),
  ];
  return { parts, spawn: town.spawn, ground: terrainImages() };
}
