// Fetches OpenStreetMap features around the active site's core (BAKE_SITE)
// into data/sites/<site>/osm/<file>: streets, paths and steps, waterways,
// barriers (walls, retaining walls), buildings and ruins, land use and
// historic features, with node coordinates inlined. Uses the main OSM API's
// map call, which suits a small area.
// OSM data © OpenStreetMap contributors, ODbL 1.0.

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { SITE, SITE_DATA } from '../src/shared/config.js';

// West, south, east, north, and the file written.
const AREA = {
  // The town, Temple Hill and the river confluence.
  ollantaytambo: { bbox: [-72.2730, -13.2660, -72.2560, -13.2520], file: 'town.json' },
  // The llaqta and its terraces, Huayna Picchu, the Sun Gate and the Inca bridge.
  'machu-picchu': { bbox: [-72.5500, -13.1720, -72.5320, -13.1540], file: 'llaqta.json' },
  // Saqsaywaman, Suchuna and the slope down to San Cristóbal.
  cusco: { bbox: [-71.9900, -13.5150, -71.9740, -13.5020], file: 'saqsaywaman.json' },
}[SITE.id];
if (!AREA) throw new Error(`No OSM area chosen for ${SITE.id}`);
const BBOX = AREA.bbox;
const URL = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${BBOX.join(',')}`;

console.log(`GET ${URL}`);
// curl honours HTTPS_PROXY; Node's fetch does not by default.
const r = spawnSync('curl', ['-sSf', '-m', '120', '--retry', '2', '-A', 'tawantinsuyu-model/0.1', URL], {
  maxBuffer: 256 << 20,
});
if (r.status !== 0) throw new Error(`OSM API request failed: ${r.stderr}`);
const data = JSON.parse(r.stdout.toString());

const nodes = new Map();
for (const e of data.elements) if (e.type === 'node') nodes.set(e.id, e);

const keep = (t) => t && (t.highway || t.waterway || t.historic || t.barrier || t.leisure === 'park' ||
  t.natural === 'cliff' || t.natural === 'water' || t.building ||
  // For Machu Picchu: lawns over the terraces and plazas, ridges, peaks, named places.
  t.landuse || t.natural === 'ridge' || t.natural === 'peak' || t.natural === 'grassland' || t.tourism === 'attraction');
const round = (v) => Math.round(v * 1e7) / 1e7;

const ways = data.elements
  .filter((e) => e.type === 'way' && keep(e.tags))
  .map((w) => ({
    id: w.id,
    tags: w.tags,
    coords: w.nodes.map((id) => nodes.get(id)).filter(Boolean).map((n) => [round(n.lat), round(n.lon)]),
  }))
  .sort((a, b) => a.id - b.id);
const points = data.elements
  .filter((e) => e.type === 'node' && keep(e.tags))
  .map((n) => ({ id: n.id, tags: n.tags, coord: [round(n.lat), round(n.lon)] }))
  .sort((a, b) => a.id - b.id);

mkdirSync(`${SITE_DATA}/osm`, { recursive: true });
writeFileSync(`${SITE_DATA}/osm/${AREA.file}`, JSON.stringify({
  attribution: '© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright',
  retrieved: new Date().toISOString().slice(0, 10),
  bbox: BBOX,
  ways,
  points,
}) + '\n');
console.log(`Wrote ${ways.length} ways, ${points.length} tagged nodes`);
