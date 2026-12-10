// Fetches OpenStreetMap waterways (rivers, streams, canals, drains) over the
// active site's whole terrain tile (BAKE_SITE) into
// data/sites/<site>/osm/waterways.json, in the format of
// data/sites/ollantaytambo/osm/town.json. Uses the main OSM API's map call
// (a tile is within its area and node limits); the raw response (~8 MB) is
// cached in data/raw/<site>/.
// For a region (BAKE_SITE=<region>) the box is its corridor's (regionBox),
// beyond the map call's limits: it is asked for in pieces of at most 0.1°,
// whose ways are merged, into data/regions/<region>/osm/waterways.json.
// OSM data © OpenStreetMap contributors, ODbL 1.0.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { IS_REGION, regionBox, SITE, sceneToLonLat, SITE_DATA } from '../src/shared/config.js';

const half = SITE.extent / 2 + 100;
const box = IS_REGION ? regionBox(SITE) : { x0: -half, x1: half, z0: -half, z1: half };
const sw = sceneToLonLat(box.x0, box.z1), ne = sceneToLonLat(box.x1, box.z0);
// West, south, east, north.
const BBOX = [sw.lon, sw.lat, ne.lon, ne.lat].map((v) => Math.round(v * 1e4) / 1e4);
const nLon = Math.ceil((BBOX[2] - BBOX[0]) / 0.1), nLat = Math.ceil((BBOX[3] - BBOX[1]) / 0.1);

mkdirSync(`data/raw/${SITE.id}`, { recursive: true });
const nodes = new Map();
const found = new Map();
for (let i = 0; i < nLon; i++) {
  for (let j = 0; j < nLat; j++) {
    const piece = nLon * nLat === 1 ? BBOX : [
      BBOX[0] + ((BBOX[2] - BBOX[0]) * i) / nLon, BBOX[1] + ((BBOX[3] - BBOX[1]) * j) / nLat,
      BBOX[0] + ((BBOX[2] - BBOX[0]) * (i + 1)) / nLon, BBOX[1] + ((BBOX[3] - BBOX[1]) * (j + 1)) / nLat,
    ].map((v) => Math.round(v * 1e4) / 1e4);
    const URL = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${piece.join(',')}`;
    const RAW = nLon * nLat > 1 ? `data/raw/${SITE.id}/osm-tile-${i}-${j}.json` : `data/raw/${SITE.id}/osm-tile.json`;
    if (!existsSync(RAW)) {
      console.log(`GET ${URL}`);
      // curl honours HTTPS_PROXY; Node's fetch does not by default.
      const r = spawnSync('curl', ['-sSf', '-m', '300', '--retry', '2', '-A', 'tawantinsuyu-model/0.1', '-o', RAW, URL], { stdio: 'inherit' });
      if (r.status !== 0) throw new Error('OSM API request failed');
    }
    const data = JSON.parse(readFileSync(RAW, 'utf8'));
    for (const e of data.elements) {
      if (e.type === 'node') nodes.set(e.id, e);
      else if (e.type === 'way' && e.tags?.waterway) found.set(e.id, e);
    }
  }
}
const round = (v) => Math.round(v * 1e7) / 1e7;
const ways = [...found.values()]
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
