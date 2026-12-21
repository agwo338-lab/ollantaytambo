// Machu Picchu's features moved from OpenStreetMap's positions onto the 2005
// scan's, once (2026-12-21). Until then the scan was moved onto the features
// by a shift per sector (registration.plan.regions in cast-levels.json,
// blended by inverse squared distance); here the same shift is taken off
// every traced coordinate instead, whole inside the site's outline and fading
// out over 80 m beyond it, and the scan stays where it was registered.
//   node tools/cast/plan/reframe.mjs [--write]
import { readFileSync, writeFileSync } from 'node:fs';
process.env.BAKE_SITE = 'machu-picchu';
const { lonLatToScene, sceneToLonLat } = await import('../../../src/shared/config.js');
const { inRing, ringDistance } = await import('../../bake/features.mjs');
const write = process.argv.includes('--write'), D = 'data/sites/machu-picchu';
const regions = JSON.parse(readFileSync(`${D}/levels/cast-levels.json`, 'utf8')).registration.plan.regions;
// (E, N boxes of tools/cast/register_cloud.py)
const BOX = { 'Sacred Rock and north plaza': [-60, 120, 30, 220], 'Main Plaza': [-10, 30, 60, 130], 'Intihuatana and western terraces': [-80, -20, 10, 70], 'Sacred Plaza and Principal Temple': [0, -60, 50, -10],
  'Eastern group (Three Doorways, Mortars)': [50, -10, 140, 150], 'Condor and Pisonay': [90, -60, 150, -10], 'Royal Residence and Torreon': [40, -120, 100, -60], 'Southern group and main gate': [20, -180, 90, -120],
  'Eastern agricultural terraces': [110, -170, 250, -50], 'Guardhouse and upper agricultural terraces': [60, -280, 200, -170] };
const S = Object.entries(BOX).filter(([k]) => regions[k]).map(([k, [E0, N0, E1, N1]]) => ({ x: (E0 + E1) / 2, z: -(N0 + N1) / 2, sx: regions[k].region_shift_m[0], sz: -regions[k].region_shift_m[1] }));
const way = JSON.parse(readFileSync(`${D}/osm/llaqta.json`, 'utf8')).ways.find((w) => w.id === 157376572);
const ring = way.coords.slice(0, -1).map(([lat, lon]) => lonLatToScene(lon, lat));
export function shift(x, z) {
  const d = inRing(ring, x, z) ? 0 : ringDistance(ring, x, z);
  if (d >= 80) return { x: 0, z: 0 };
  let sx = 0, sz = 0, sw = 0;
  for (const s of S) { const w = 1 / ((x - s.x) ** 2 + (z - s.z) ** 2 + 1600); sx += w * s.sx; sz += w * s.sz; sw += w; }
  const t = d / 80, k = (1 - t * t * (3 - 2 * t)) / sw;
  return { x: -sx * k, z: -sz * k };
}
const stat = [];
const move = ([lon, lat, ...r]) => {
  const p = lonLatToScene(lon, lat), s = shift(p.x, p.z), m = Math.hypot(s.x, s.z);
  if (m < 0.005) return [lon, lat, ...r];
  stat.push(m);
  const q = sceneToLonLat(p.x + s.x, p.z + s.z);
  return [+q.lon.toFixed(8), +q.lat.toFixed(8), ...r];
};
const deep = (c) => (typeof c[0] === 'number' ? move(c) : c.map(deep));
for (const f of ['llaqta-terraces.geojson', 'llaqta-buildings.geojson', 'llaqta-plazas.geojson', 'llaqta-cast.geojson', 'inca-roads.geojson', 'llaqta-edits.json']) {
  const file = `${D}/features/${f}`, text = readFileSync(file, 'utf8');
  // Only the coordinate arrays change: the file keeps its layout.
  const before = stat.length;
  const out = text.replace(/\[\s*(-72\.\d+)\s*,\s*(-13\.\d+)\s*\]/g, (m, lon, lat) => { const [a, b] = move([+lon, +lat]); return `[${a}, ${b}]`; });
  console.log(f, stat.length - before, 'points moved');
  if (write) writeFileSync(file, out);
}
stat.sort((a, b) => a - b);
console.log(`moved ${stat.length}: median ${stat[stat.length >> 1].toFixed(2)} m, 90 % ${stat[Math.floor(stat.length * 0.9)].toFixed(2)}, most ${stat.at(-1).toFixed(2)}`);
// Points in code: landmarks, the spawn, the Sacred Plaza's node.
for (const file of ['src/landmarks.js', 'tools/bake/sites/machu-picchu.mjs', 'src/shared/params/sites/machu-picchu/terraces.js']) {
  let t = readFileSync(file, 'utf8'), n = 0;
  t = t.replace(/lat: (-13\.16\d*), lon: (-72\.54\d*)/g, (m, lat, lon) => { const [a, b] = move([+lon, +lat]); if (a === +lon) return m; n++; return `lat: ${b.toFixed(6)}, lon: ${a.toFixed(6)}`; })
    .replace(/(lonLatToScene\()(-72\.54\d*), (-13\.16\d*)\)/g, (m, h, lon, lat) => { const [a, b] = move([+lon, +lat]); if (a === +lon) return m; n++; return `${h}${a.toFixed(6)}, ${b.toFixed(6)})`; })
    .replace(/\[(-72\.54\d*), (-13\.16\d*),/g, (m, lon, lat) => { const [a, b] = move([+lon, +lat]); if (a === +lon) return m; n++; return `[${a.toFixed(6)}, ${b.toFixed(6)},`; });
  console.log(file, n); if (write) writeFileSync(file, t);
}
// The photographs' poses and control points, in scene metres.
{
  const file = 'tools/review/views/machu-picchu-photos.json', V = JSON.parse(readFileSync(file, 'utf8')); let n = 0;
  for (const v of V.views) {
    if (!Number.isFinite(v.x)) continue;
    const s = shift(v.x, v.z); if (s.x || s.z) n++;
    v.x = +(v.x + s.x).toFixed(2); v.z = +(v.z + s.z).toFixed(2);
    for (const p of v.points ?? []) if (Array.isArray(p.at) && p.at.length >= 2) { const q = shift(p.at[0], p.at[1]); p.at[0] = +(p.at[0] + q.x).toFixed(2); p.at[1] = +(p.at[1] + q.z).toFixed(2); }
  }
  console.log('photo poses', n); if (write) writeFileSync(file, JSON.stringify(V, null, 1) + '\n');
}
