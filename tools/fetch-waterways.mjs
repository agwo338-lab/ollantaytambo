// Fetches OpenStreetMap waterways (rivers, streams, canals, drains) over the
// active site's whole terrain tile (BAKE_SITE) into
// data/sites/<site>/osm/waterways.json, in the format of
// data/sites/ollantaytambo/osm/town.json. Uses the main OSM API's map call
// (a tile is within its area and node limits); the raw response (~8 MB) is
// cached in data/raw/<site>/.
// OSM data © OpenStreetMap contributors, ODbL 1.0.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { SITE, sceneToLonLat, SITE_DATA } from '../src/shared/config.js';

const half = SITE.extent / 2 + 100;
const sw = sceneToLonLat(-half, half), ne = sceneToLonLat(half, -half);
// West, south, east, north.
const BBOX = [sw.lon, sw.lat, ne.lon, ne.lat].map((v) => Math.round(v * 1e4) / 1e4);
const URL = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${BBOX.join(',')}`;
const RAW = `data/raw/${SITE.id}/osm-tile.json`;

mkdirSync(`data/raw/${SITE.id}`, { recursive: true });
if (!existsSync(RAW)) {
  console.log(`GET ${URL}`);
  // curl honours HTTPS_PROXY; Node's fetch does not by default.
  const r = spawnSync('curl', ['-sSf', '-m', '300', '--retry', '2', '-A', 'tawantinsuyu-model/0.1', '-o', RAW, URL], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('OSM API request failed');
}
const data = JSON.parse(readFileSync(RAW, 'utf8'));

const nodes = new Map();
for (const e of data.elements) if (e.type === 'node') nodes.set(e.id, e);
const round = (v) => Math.round(v * 1e7) / 1e7;
const ways = data.elements
  .filter((e) => e.type === 'way' && e.tags?.waterway)
  .map((w) => ({
    id: w.id,
    tags: w.tags,
    coords: w.nodes.map((id) => nodes.get(id)).filter(Boolean).map((n) => [round(n.lat), round(n.lon)]),
  }))
  .sort((a, b) => a.id - b.id);

mkdirSync(`${SITE_DATA}/osm`, { recursive: true });
writeFileSync(`${SITE_DATA}/osm/waterways.json`, JSON.stringify({
  attribution: '© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright',
  retrieved: new Date().toISOString().slice(0, 10),
  bbox: BBOX,
  ways,
}) + '\n');
console.log(`Wrote ${ways.length} waterways`);
