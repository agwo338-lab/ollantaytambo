// Cusco's parts. Built so far: Saqsaywaman, on the ground of its open laser
// survey (../parts/saqsaywaman.mjs, data/sites/cusco/README.md). The scene's
// origin is Haukaypata, so that the city can follow in the same frame.

import { configureTerrain, loadTerrain, NEAR, nearHeightAt, terrainImages, terrainParts } from '../parts/terrain.mjs';
import { benchRoads, onRoad } from '../parts/inca-roads.mjs';
import { roadStrip } from '../road-strip.mjs';
import { outside, PLAN, saqsaywamanParts, surveyedGround, surveyedHeights, toScene } from '../parts/saqsaywaman.mjs';
import { aroundQolqampata } from '../parts/qolqampata.mjs';
import { aroundQorikancha, qorikanchaCell, qorikanchaParts } from '../parts/qorikancha.mjs';
import { inStreets, seam, streetParts } from '../parts/cusco-streets.mjs';
import { distantCity } from '../parts/cusco-distant.mjs';
import { toLine } from '../village/plan.mjs';
import { vegetationParts } from '../parts/vegetation.mjs';

/** The esplanade, the walls and the hill behind them, Suchuna's works: boxes. */
const WORKS = [[372, 440, 806, 712], [400, 262, 815, 540], [660, 700, 870, 965], [690, 950, 960, 1190]].map(([a, b, c, d]) => { const p = toScene(a, b), q = toScene(c, d); return { x0: p[0], x1: q[0], z0: p[1], z1: q[1] }; });

/** Where no tree or shrub stands: the esplanade, the walls and the hill behind them, Suchuna's works. */
function kept() {
  return (x, z) => aroundQorikancha(x, z) || inStreets(x, z, 10) || WORKS.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
}

/** { parts, spawn }: the site's parts with their groups and levels of detail. */
export function siteParts({ LOD, only = null }) {
  configureTerrain({ heights: surveyedHeights, shape: surveyedGround, keep: () => [{ out: outside }], clear: ((works, road) => (x, z) => works(x, z) || road(x, z))(kept(), onRoad()) });
  if (only === 'ground') return { nat: loadTerrain().ground.heightAt };
  // The road from Chinchero down to the esplanade, on the ground as it is drawn.
  const t = loadTerrain(), span = (t.meta.size - 1) * t.meta.spacing;
  const roads = benchRoads({ ground: (x, z) => (x > NEAR.x0 && x < NEAR.x1 && z > NEAR.z0 && z < NEAR.z1 ? nearHeightAt(x, z) : t.hf.heightAt(x, z)), LOD, name: 'road', planOnly: only === 'plan',
    tiles: [{ x0: t.meta.originX, x1: t.meta.originX + span, z0: t.meta.originZ, z1: t.meta.originZ + span }] });
  if (only) return { roads };
  const saqsa = saqsaywamanParts();
  const qori = qorikanchaParts({ rim: seam((x, z) => inStreets(x, z) && !qorikanchaCell(x, z)) }), streets = streetParts({ other: qorikanchaCell });
  const terrain = terrainParts({ holes: [...saqsa.holes, ...qori.holes, ...streets.holes], label: 'Valley floor and slopes', article: 'terrain-model' });
  // On the esplanade before the first wall, looking along its teeth.
  const [x, z] = toScene(516, 545), [ax, az] = PLAN.walls.find((w) => w.id === 'zigzag-1').points[24];
  return {
    parts: [
      ...terrain.map((p) => ({ ...p, tile: p.name === 'terrain-near' ? 250 : 1000, group: 'terrain', lod: p.name === 'terrain-near' ? LOD.ground : LOD.ground,
        block: p.name === 'terrain-near' ? { size: 1000, far: 1500, error: 1, lod: [{ far: 4000, error: 3 }, { far: 12000, error: 8 }], own: true } : { size: 4000, far: 3000, error: 2.5, lod: [{ far: 7000, error: 5 }, { far: 16000, error: 12 }], own: true } })),
      ...saqsa.parts.map((p) => ({ tile: 50, lod: LOD.town, ...p, group: 'town' })),
      ...qori.parts.map((p) => ({ tile: 50, lod: LOD.town, ...p, group: 'town' })),
      ...streets.parts.map((p) => ({ tile: 50, lod: LOD.town, ...p, group: 'town' })),
      ...distantCity((x, z) => aroundQolqampata(x, z) || aroundQorikancha(x, z) || inStreets(x, z, 12)).map((p) => ({ ...p, group: 'town', lod: LOD.town })),
      ...roads.parts, ...roadStrip(roads.lines),
      ...vegetationParts({ block: { size: 2000, far: 2000, error: 1.5 }, lod: LOD.vegetation, houses: (x, z) => Math.min(...WORKS.map((b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)))),
        road: (x, z) => Math.min(...roads.lines.map((l) => toLine(l.points.map((p) => [p.x, p.z]), x, z))) }),
    ],
    spawn: { x, z, yaw: Math.atan2(-(ax - x), -(az - z)) },
    ground: terrainImages(),
  };
}
