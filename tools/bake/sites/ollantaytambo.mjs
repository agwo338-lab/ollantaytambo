// Ollantaytambo's parts, in the order they are built (the bake's part
// fields are documented in tools/bake.mjs). The terrain loads the edited
// ground (data/sites/ollantaytambo/features/README.md); the surveyed
// structures and the claims-aware typology stand on it.

import { loadTerrain, terrainParts } from '../parts/terrain.mjs';
import { surveyedParts } from '../parts/surveyed.mjs';
import { townParts } from '../parts/town.mjs';
import { templeParts } from '../parts/temple.mjs';
import { waterParts } from '../parts/water.mjs';
import { pumatallisParts } from '../parts/pumatallis.mjs';
import { storehouseParts } from '../parts/storehouses.mjs';
import { lifePart } from '../parts/life.mjs';
import { vegetationPart } from '../parts/vegetation.mjs';

/** { parts, spawn }: the site's parts with their groups and levels of detail. */
export function siteParts({ LOD }) {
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
    ...terrainParts({ hole: town.hole, holes: [...temple.holes, ...water.holes, ...pumatallis.holes, ...storehouses.holes] }).map((p) => ({ ...p, tile: 1000, group: 'terrain' })),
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
  return { parts, spawn: town.spawn };
}
