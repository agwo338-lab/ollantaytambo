// Fetches OpenStreetMap waterways (rivers, streams, canals, drains) over the
// active site's whole terrain tile (BAKE_SITE) into
// data/sites/<site>/osm/waterways.json, in the format of
// data/sites/ollantaytambo/osm/town.json. Uses the main OSM API's map call
// (a tile is within its area and node limits); the raw response (~8 MB) is
// cached in data/raw/<site>/.
// For a region (BAKE_SITE=<region>) the box is its corridor's (regionBox),
// beyond the map call's limits: it is asked for in pieces of at most 0.1°,
// whose ways are merged, into data/regions/<region>/osm/waterways.json.
// There the lakes of 5 ha and more go into osm/lakes.json beside it (tools/bake/lakes.mjs).
// OSM data © OpenStreetMap contributors, ODbL 1.0.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { IS_REGION, lonLatToFrame, regionBox, SITE, sceneToLonLat, SITE_DATA } from '../src/shared/config.js';

const half = SITE.extent / 2 + 100;
const box = IS_REGION ? regionBox(SITE) : { x0: -half, x1: half, z0: -half, z1: half };
const sw = sceneToLonLat(box.x0, box.z1), ne = sceneToLonLat(box.x1, box.z0);
// West, south, east, north.
const BBOX = [sw.lon, sw.lat, ne.lon, ne.lat].map((v) => Math.round(v * 1e4) / 1e4);
const nLon = Math.ceil((BBOX[2] - BBOX[0]) / 0.1), nLat = Math.ceil((BBOX[3] - BBOX[1]) / 0.1);

mkdirSync(`data/raw/${SITE.id}`, { recursive: true });
const nodes = new Map();
const found = new Map(), all = new Map(), wholes = new Map();
/** Reads a box, in quarters where the call refuses it (a city's streets pass its limit of nodes). */
function read(piece, tag) {
  const URL = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${piece.join(',')}`, RAW = `data/raw/${SITE.id}/osm-tile${tag}.json`;
  if (!existsSync(RAW) && !existsSync(`${RAW}.split`)) {
    console.log(`GET ${URL}`);
    // curl honours HTTPS_PROXY; Node's fetch does not by default.
    const r = spawnSync('curl', ['-sS', '-m', '300', '--retry', '2', '-A', 'tawantinsuyu-model/0.1', '-o', RAW, '-w', '%{http_code}', URL], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
    if (r.stdout !== '200') rmSync(RAW, { force: true });
    if (r.stdout === '400' && piece[2] - piece[0] > 0.004) writeFileSync(`${RAW}.split`, '');
    else if (r.stdout !== '200') throw new Error(`OSM API request failed (${r.stdout})`);
  }
  if (!existsSync(RAW)) {
    const [w, s, e, n] = piece, x = Math.round(((w + e) / 2) * 1e4) / 1e4, y = Math.round(((s + n) / 2) * 1e4) / 1e4;
    [[w, s, x, y], [x, s, e, y], [w, y, x, n], [x, y, e, n]].forEach((q, k) => read(q, `${tag}-q${k}`));
    return;
  }
  for (const e of JSON.parse(readFileSync(RAW, 'utf8')).elements) {
    if (e.type === 'node') nodes.set(e.id, e);
    else if (e.type === 'way') { all.set(e.id, e); if (e.tags?.waterway) found.set(e.id, e); }
    else if (e.tags?.natural === 'water') wholes.set(e.id, e);
  }
}
for (let i = 0; i < nLon; i++) {
  for (let j = 0; j < nLat; j++) {
    const piece = nLon * nLat === 1 ? BBOX : [
      BBOX[0] + ((BBOX[2] - BBOX[0]) * i) / nLon, BBOX[1] + ((BBOX[3] - BBOX[1]) * j) / nLat,
      BBOX[0] + ((BBOX[2] - BBOX[0]) * (i + 1)) / nLon, BBOX[1] + ((BBOX[3] - BBOX[1]) * (j + 1)) / nLat,
    ].map((v) => Math.round(v * 1e4) / 1e4);
    read(piece, nLon * nLat > 1 ? `-${i}-${j}` : '');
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
if (IS_REGION) {
  const LEAST = 5e4, natural = (t) => t?.natural === 'water' && !['river', 'pond', 'moat', 'canal', 'basin'].includes(t.water);
  const outer = [...all.values()].filter((w) => natural(w.tags)).map((w) => [w, w.tags.name]);
  for (const r of wholes.values()) if (natural(r.tags)) for (const m of r.members) if (m.role === 'outer' && all.has(m.ref)) outer.push([all.get(m.ref), r.tags.name ?? all.get(m.ref).tags?.name]);
  const lakes = outer.flatMap(([w, name]) => {
    const ring = w.nodes.map((id) => nodes.get(id)).filter(Boolean), p = ring.map((n) => lonLatToFrame(SITE.origin, n.lon, n.lat));
    if (w.nodes[0] !== w.nodes.at(-1) || p.some((q) => q.x < box.x0 || q.x > box.x1 || q.z < box.z0 || q.z > box.z1)) return [];
    const area = Math.abs(p.reduce((s, q, i) => s + q.x * p[(i + 1) % p.length].z - q.z * p[(i + 1) % p.length].x, 0)) / 2;
    return area < LEAST ? [] : [{ id: w.id, ...(name ? { name } : {}), ring: ring.map((n) => [round(n.lat), round(n.lon)]) }];
  }).sort((a, b) => a.id - b.id);
  writeFileSync(`${SITE_DATA}/osm/lakes.json`, JSON.stringify({ attribution: '© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright', retrieved: new Date().toISOString().slice(0, 10), lakes }) + '\n');
  console.log(`Wrote ${lakes.length} lakes`);
}
