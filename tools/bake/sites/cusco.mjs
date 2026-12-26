// Cusco's parts: Saqsaywaman on the ground of its open laser survey
// (../parts/saqsaywaman.mjs, data/sites/cusco/README.md), Qorikancha, the
// streets and squares of the centre, and round them the districts, rivers and
// fields, laid out as the villages are (tools/cusco/outskirts.mjs). The
// scene's origin is Haukaypata.

import { SITE } from '../../../src/shared/config.js';
import { LANDCOVER, TOWN, values } from '../../../src/shared/params/index.js';
import { configureTerrain, groundCover, loadTerrain, NEAR, nearCover, nearHeightAt, terrainImages, terrainParts } from '../parts/terrain.mjs';
import { benchRoads, onRoad } from '../parts/inca-roads.mjs';
import { roadStrip } from '../road-strip.mjs';
import { outside, PLAN, saqsaywamanParts, surveyedGround, surveyedHeights, toScene } from '../parts/saqsaywaman.mjs';
import { aroundQorikancha, qorikanchaCell, qorikanchaParts } from '../parts/qorikancha.mjs';
import { evenCity, paintPlots, streams } from '../cusco-ground.mjs';
import { inStreets, seam, streetParts } from '../parts/cusco-streets.mjs';
import { villageParts, villagePaths } from '../parts/villages.mjs';
import { loadVillages, toLine, villageClear } from '../village/plan.mjs';
import { vegetationParts } from '../parts/vegetation.mjs';

/** The esplanade, the walls and the hill behind them, Suchuna's works: boxes. */
const WORKS = [[372, 440, 806, 712], [400, 262, 815, 540], [660, 700, 870, 965], [690, 950, 960, 1190]].map(([a, b, c, d]) => { const p = toScene(a, b), q = toScene(c, d); return { x0: p[0], x1: q[0], z0: p[1], z1: q[1] }; });

/** Where no tree or shrub stands: the esplanade, the walls and the hill behind them, Suchuna's works. */
function kept() {
  return (x, z) => aroundQorikancha(x, z) || inStreets(x, z, 10) || WORKS.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
}

/** { parts, spawn }: the site's parts with their groups and levels of detail. */
export function siteParts({ LOD, only = null }) {
  const villages = only === 'outskirts' ? [] : loadVillages();
  configureTerrain({ heights: (h, meta) => surveyedHeights(evenCity(h, meta), meta), paint: paintPlots(SITE.extent / 2), shape: surveyedGround, keep: () => [{ out: outside }], clear: ((works, road, village) => (x, z) => works(x, z) || road(x, z) || village(x, z))(kept(), onRoad(), villageClear(villages)) });
  if (only === 'ground') return { nat: loadTerrain().ground.heightAt };
  // The road from Chinchero down to the esplanade, on the ground as it is drawn.
  const t = loadTerrain(), span = (t.meta.size - 1) * t.meta.spacing;
  const isNear = (x, z) => x > NEAR.x0 && x < NEAR.x1 && z > NEAR.z0 && z < NEAR.z1, drawn = (x, z) => (isNear(x, z) ? nearHeightAt(x, z) : t.hf.heightAt(x, z));
  const roads = benchRoads({ ground: drawn, LOD, name: 'road', planOnly: only === 'plan' || only === 'outskirts',
    tiles: [{ x0: t.meta.originX, x1: t.meta.originX + span, z0: t.meta.originZ, z1: t.meta.originZ + span }] });
  if (only && !['outskirts', 'villages'].includes(only)) return { roads };
  const saqsa = saqsaywamanParts();
  const qori = qorikanchaParts({ rim: seam((x, z) => inStreets(x, z) && !qorikanchaCell(x, z)) }), streets = streetParts({ other: qorikanchaCell });
  const works = [...saqsa.holes, ...qori.holes, ...streets.holes];
  if (only === 'outskirts') return { holes: works }; // (tools/cusco/outskirts.mjs)
  // The districts, rivers and villages round the city (data/regions/chinchero/villages/cusco-*.json).
  const LAND = { size: 1000, far: 1500, error: 1, lod: [{ far: 4000, error: 3 }, { far: 12000, error: 8 }], own: true }, soil = nearCover(), roadLines = roads.lines.map((l) => l.points.map((p) => [p.x, p.z]));
  const settled = villages.flatMap((v) => villageParts(v, { base: drawn, normalAt: (x, z) => (isNear(x, z) && t.ground.touches(x, z) ? t.ground.normalAt(x, z) : t.normalAt(x, z)),
    coverAt: (x, z) => (isNear(x, z) ? soil(x, z) : groundCover(t.hf, x, z, t.normalAt(x, z)[1], t.classAt)), albedoAt: (x, z) => t.albedoAt(x, z, NEAR.step, true), pitch: (x, z) => (isNear(x, z) ? NEAR.step : t.meta.spacing), block: LAND, roads: () => Infinity }));
  if (only === 'villages') return { parts: settled };
  const drawnBy = villages.flatMap((v) => v.ground.flatMap((g) => (g.rects ? g.rects.map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1 })) : [g])));
  const terrain = terrainParts({ holes: [...works, ...drawnBy], label: 'Valley floor and slopes', article: 'terrain-model' });
  const homes = villages.flatMap((v) => [...v.houses.map((h) => h.at), ...v.buildings.map((b) => b.c)]);
  // On the esplanade before the first wall, looking along its teeth.
  const [x, z] = toScene(516, 545), [ax, az] = PLAN.walls.find((w) => w.id === 'zigzag-1').points[24];
  return {
    parts: [
      ...terrain.map((p) => ({ ...p, tile: p.name === 'terrain-near' ? 250 : 1000, group: 'terrain', lod: p.name === 'terrain-near' ? LOD.ground : LOD.ground,
        block: p.name === 'terrain-near' ? LAND : { size: 4000, far: 3000, error: 2.5, lod: [{ far: 7000, error: 5 }, { far: 16000, error: 12 }], own: true } })),
      ...saqsa.parts.map((p) => ({ tile: 50, lod: LOD.town, ...p, group: 'town' })),
      ...qori.parts.map((p) => ({ tile: 50, lod: LOD.town, ...p, group: 'town' })),
      ...streets.parts.map((p) => ({ tile: 50, lod: p.group === 'life' ? LOD.life : p.trees ? LOD.vegetation : LOD.town, group: 'town', ...p })),
      ...settled.map((p) => ({ tile: 100, ...p, lod: p.collide === 'ground' && p.join ? LOD.ground : p.thin ? null : p.trees ? LOD.vegetation : LOD.town })),
      // (Larger tiles than elsewhere: seen from over the city a hundred short ones cost a draw each and hold hardly a triangle.)
      ...roads.parts.map((p) => ({ ...p, tile: 300 })),
      ...roadStrip(roads.lines, undefined, villages.flatMap((v) => (v.paths ?? []).map((w) => ({ points: w.line.map(([x, z]) => ({ x, z })), hw: w.width / 2, verge: 0.6, step: 12, entry: villagePaths(v), tread: values(TOWN).albedo.earth }))).concat(streams().map((s) => ({ points: s.line.map(([x, z]) => ({ x, z })), hw: s.width / 2, verge: 1.4, step: 16, tread: values(LANDCOVER).albedo.water, entry: { key: `stream:${s.name}`, label: s.name, kind: 'water', pattern: 'river', evidence: 'inferred', source: 'osm', article: 'districts-of-cusco', ref: 'The course is that of the stream on the map (© OpenStreetMap contributors, ODbL), joined by eye where it runs under the city today' } }))), 0),
      ...vegetationParts({ block: { size: 2000, far: 2000, error: 1.5 }, lod: LOD.vegetation, houses: (x, z) => Math.min(...homes.map((c) => Math.hypot(c[0] - x, c[1] - z)), ...WORKS.map((b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)))),
        road: (x, z) => Math.min(...roads.lines.map((l) => toLine(l.points.map((p) => [p.x, p.z]), x, z))) }).map((p) => (p.name === 'vegetation-ways' ? { ...p, tile: 250 } : p)),
    ],
    spawn: { x, z, yaw: Math.atan2(-(ax - x), -(az - z)) },
    ground: terrainImages(),
  };
}
