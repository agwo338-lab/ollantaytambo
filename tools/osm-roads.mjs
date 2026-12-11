// Turns the OpenStreetMap extracts of the Inca roads into feature layers
// (`path` features, src/shared/features/schema.js):
// - data/sites/machu-picchu/features/inca-roads.geojson: the Inca Trail
//   inside Machu Picchu's tile, from Llulluchapampa to the city gate, the
//   Inca bridge path and the Huayna Picchu stair (data/sites/machu-picchu/osm/llaqta.json);
// - data/regions/urubamba/features/inca-roads.geojson: the trail outside the
//   members' tiles, from Km 82 and Km 88 to Llulluchapampa, on the corridor.
// The trail is the main, approach and alternative members of route relation
// 15703494 (tools/fetch-roads.mjs, data/regions/urubamba/osm/inca-trail.json),
// chained in order and cut into sections at the waystations; bridges (the
// modern footbridges over the rivers) are left out, the tunnel below
// Phuyupatamarka is its own feature. Evidence per section follows
// research/empire/2026-12-10-urubamba-inca-roads.md §2.1: the line OSM gives
// is the trek's; from Runkurakay to the llaqta the road is the Inca road
// Fejos described (1944, pp. 54-57); below Runkurakay the line alone.
// OSM data © OpenStreetMap contributors, ODbL 1.0.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { lonLatToFrame, memberTile, REGIONS, SITES, tileHalf } from '../src/shared/config.js';

const REGION = REGIONS.urubamba;
const MP = SITES['machu-picchu'];
const trail = JSON.parse(readFileSync('data/regions/urubamba/osm/inca-trail.json', 'utf8'));
const llaqta = JSON.parse(readFileSync('data/sites/machu-picchu/osm/llaqta.json', 'utf8'));

// Waystations the trail is cut at, in order from Km 82 (OSM: centroids of
// the site outlines, or the named node).
const STATIONS = [
  { name: 'Patallaqta', osm: 'way 157865854', lat: -13.231227, lon: -72.425032 },
  { name: 'the Warmiwañusca pass', osm: 'node 10278519440', node: 10278519440 },
  { name: 'Runkurakay', osm: 'way 474039357', lat: -13.228401, lon: -72.501455 },
  { name: 'Sayacmarca', osm: 'node 1112551949', lat: -13.227991, lon: -72.516989 },
  { name: 'Phuyupatamarka', osm: 'way 770646875', lat: -13.206222, lon: -72.531681 },
  { name: 'Wiñay Wayna', osm: 'way 153870610', lat: -13.192952, lon: -72.536558 },
  { name: 'Intipunku', osm: 'node 257715976', node: 257715976 },
];
// The OSM ways from the trail's end below the Guardhouse to the city gate
// (llaqta.json; footways and steps of the visitors' route along it).
const GATE_WAYS = [1161090053, 186934874, 629494418, 186934889, 629542954];
const BRIDGE_PATH = 96021921, BRIDGE_NODE = 2283176602, WAYNA_STAIR = 42871036;

const FEJOS = 'pp. 54–57: the Machu Picchu estate roads 1–2.5 m wide, paved with flat granite blocks, stairs part built and part cut in the rock, built up on the outer side by a retaining wall; line: OpenStreetMap route relation 15703494';
const OSM_ONLY = 'OpenStreetMap route relation 15703494 (main, approach and alternative members): the line of the trek; that it keeps the Inca road\'s line here is inferred from the waystations it passes';
const SECTIONS = [
  { to: 0, label: 'Inca road, Km 82 to Patallaqta', evidence: 'inferred', source: 'osm', ref: OSM_ONLY, surface: 'unknown' },
  { to: 1, label: 'Inca road, Patallaqta to the Warmiwañusca pass', evidence: 'inferred', source: 'osm', ref: OSM_ONLY, surface: 'unknown' },
  { to: 2, label: 'Inca road, Warmiwañusca pass to Runkurakay', evidence: 'inferred', source: 'osm', ref: OSM_ONLY, surface: 'unknown' },
  { to: 3, label: 'Inca road, Runkurakay to Sayacmarca', evidence: 'sourced', source: 'fejos1944', ref: FEJOS, surface: 'paved' },
  { to: 4, label: 'Inca road, Sayacmarca to Phuyupatamarka', evidence: 'sourced', source: 'fejos1944', ref: FEJOS, surface: 'paved' },
  { to: 5, label: 'Inca road, Phuyupatamarka to Wiñay Wayna', evidence: 'sourced', source: 'fejos1944', ref: FEJOS, surface: 'paved' },
  { to: 6, label: 'Inca road, Wiñay Wayna to Intipunku', evidence: 'sourced', source: 'fejos1944', ref: FEJOS, surface: 'paved' },
  { to: null, label: 'Inca road, Intipunku to Machu Picchu', evidence: 'sourced', source: 'fejos1944', ref: `${FEJOS}; the Intipunku road is the first of the ten roads that reach the llaqta (Bastante et al., temporada 2017, in Machupicchu. Investigaciones interdisciplinarias, Tomo II)`, surface: 'paved' },
];
const ARTICLE = 'inca-trail';

const nodeCoord = new Map([...trail.points, ...llaqta.points].map((p) => [p.id, p.coord]));
const mpXZ = ([lat, lon]) => lonLatToFrame(MP.origin, lon, lat);
const regionXZ = ([lat, lon]) => lonLatToFrame(REGION.origin, lon, lat);

/** Chains ways (each { coords, tags }) end to end in the given order, each turned to continue the last. */
function chain(ways) {
  let pts = []; // { c: [lat, lon], seg: tags of the way from this point on }
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  ways.forEach((w, k) => {
    let c = w.coords;
    if (k > 0) {
      const last = pts[pts.length - 1].c;
      // The first way's direction is known only once the second meets it.
      if (k === 1 && !same(c[0], last) && !same(c[c.length - 1], last)) {
        pts = pts.reverse().map((p, i, a) => ({ c: p.c, seg: a[Math.min(i + 1, a.length - 1)].seg }));
      }
      const end = pts[pts.length - 1].c;
      if (same(c[c.length - 1], end)) c = [...c].reverse();
      else if (!same(c[0], end)) throw new Error(`way ${w.id} does not continue the chain`);
      pts[pts.length - 1].seg = w.tags;
      c = c.slice(1);
    }
    for (const q of c) pts.push({ c: q, seg: w.tags });
  });
  return pts;
}

const byRole = (role) => trail.ways.filter((w) => w.role === role);
// The approach (Km 82, from the checkpoint to the river) runs into the main line's first way.
const approach = byRole('approach'), main = byRole('main'), alt = byRole('alternative');
const trunk = chain([...approach, ...main]);
const spur = chain(alt);

/** Index of the chain point nearest a station. */
const nearest = (pts, st) => {
  const c = st.node ? nodeCoord.get(st.node) : [st.lat, st.lon];
  const q = regionXZ(c);
  let best = 0, bd = Infinity;
  pts.forEach((p, i) => { const r = regionXZ(p.c), d = Math.hypot(r.x - q.x, r.z - q.z); if (d < bd) { bd = d; best = i; } });
  if (bd > 800) throw new Error(`station ${st.name} lies ${bd.toFixed(0)} m from the trail`);
  return best;
};
const cuts = STATIONS.map((st) => nearest(trunk, st));
for (let i = 1; i < cuts.length; i++) if (cuts[i] <= cuts[i - 1]) throw new Error(`stations out of order at ${STATIONS[i].name}`);

/** Lines of a stretch of chain, split where it leaves the ground (bridge, tunnel). */
function pieces(pts, a, b) {
  const out = [];
  let cur = null;
  for (let i = a; i <= b; i++) {
    const seg = i < b ? pts[i].seg : null;
    const off = seg && (seg.bridge || seg.tunnel);
    if (!cur) cur = { pts: [pts[i].c], structure: null };
    else cur.pts.push(pts[i].c);
    if (i === b) break;
    if (off) {
      if (cur.pts.length > 1) out.push(cur);
      // A tunnel is kept as a feature of its own; a bridge is left out.
      if (seg.tunnel) out.push({ pts: [pts[i].c, pts[i + 1].c], structure: 'tunnel' });
      cur = null;
    }
  }
  if (cur && cur.pts.length > 1) out.push(cur);
  return out;
}

const features = []; // { id, props, coords: [[lat, lon]] }
const add = (id, props, coords) => features.push({ id, props, coords });
SECTIONS.forEach((sec, k) => {
  const a = k === 0 ? 0 : cuts[k - 1], b = sec.to === null ? trunk.length - 1 : cuts[sec.to];
  pieces(trunk, a, b).forEach((p, j) => {
    const props = p.structure === 'tunnel'
      ? { label: 'Tunnel of the Inca road between Sayacmarca and Phuyupatamarka', evidence: 'sourced', source: 'fejos1944',
        ref: 'pp. 54–57: about 20 m through solid granite, its floor about 2 m wide, with eight monolithic steps; position: OpenStreetMap way 1262789911 (tunnel)', attributes: { structure: 'tunnel' } }
      : { label: sec.label, evidence: sec.evidence, source: sec.source, ref: sec.ref, attributes: { surface: sec.surface } };
    add(`trail-${k + 1}${String.fromCharCode(97 + j)}`, props, p.pts);
  });
});
pieces(spur, 0, spur.length - 1).forEach((p, j) => add(`trail-km88${String.fromCharCode(97 + j)}`,
  { label: 'Inca road, Km 88 to Patallaqta', evidence: 'inferred', source: 'osm', ref: OSM_ONLY, attributes: { surface: 'unknown' } }, p.pts));

// From the trail's end below the Guardhouse to the city gate.
const way = (id) => { const w = llaqta.ways.find((q) => q.id === id); if (!w) throw new Error(`way ${id} missing from llaqta.json`); return w; };
{
  const last = trunk[trunk.length - 1].c;
  const pts = chain([{ id: 0, coords: [last, last], tags: {} }, ...GATE_WAYS.map(way)]).map((p) => p.c);
  add('gate', { label: 'Inca road at the city gate of Machu Picchu', evidence: 'inferred', source: 'osm',
    ref: 'OpenStreetMap ways 1161090053, 186934874, 629494418, 186934889 and 629542954, from the trail\'s end to the city gate (node 874540069)', attributes: { surface: 'paved' } }, pts.slice(1));
}
{
  const w = way(BRIDGE_PATH), node = nodeCoord.get(BRIDGE_NODE);
  // From the llaqta to the bridge: the end nearer the bridge last.
  const d = (c) => Math.hypot(c[0] - node[0], c[1] - node[1]);
  const coords = d(w.coords[0]) < d(w.coords[w.coords.length - 1]) ? [...w.coords].reverse() : w.coords;
  add('inca-bridge', { label: 'Inca bridge road', evidence: 'sourced', source: 'wrightValencia2000',
    ref: 'Machupicchu. Investigaciones interdisciplinarias, Tomo I pp. 335–337, Figs. 1–3: a narrow branch road along the cliff of the fault face, built on a stone facing, with a gap crossed by movable logs; line: OpenStreetMap way 96021921 to the bridge (node 2283176602)',
    attributes: { surface: 'paved' } }, [...coords, node]);
}
{
  const w = way(WAYNA_STAIR);
  add('wayna-stair', { label: 'Stair up Huayna Picchu', evidence: 'inferred', source: 'osm',
    ref: 'OpenStreetMap way 42871036 (steps, 1 m wide); Inca in part: Valencia cleared the path in 1945, and how much of the stair is original is open',
    attributes: { surface: 'steps', width: 1 } }, w.coords);
}

// Clip to Machu Picchu's tile (its own frame) and to the corridor (outside every member's tile).
const H = tileHalf(MP);
const inMP = (c) => { const p = mpXZ(c); return Math.abs(p.x) <= H && Math.abs(p.z) <= H; };
const tiles = REGION.members.map((id) => memberTile(id, REGION));
const inTile = (c) => { const p = regionXZ(c); return tiles.some((t) => p.x >= t.x0 && p.x <= t.x1 && p.z >= t.z0 && p.z <= t.z1); };
/** Pieces of a line where test() holds, cut at the crossing (bisection in lat/lon). */
function clip(coords, test) {
  const out = [];
  let cur = null;
  const cross = (a, b) => {
    let lo = 0, hi = 1;
    const ta = test(a);
    for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (test([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]) === ta) lo = m; else hi = m; }
    const m = ta ? lo : hi;
    return [Math.round((a[0] + (b[0] - a[0]) * m) * 1e7) / 1e7, Math.round((a[1] + (b[1] - a[1]) * m) * 1e7) / 1e7];
  };
  coords.forEach((c, i) => {
    const t = test(c);
    if (i > 0 && t !== test(coords[i - 1])) {
      const x = cross(coords[i - 1], c);
      if (cur) { cur.push(x); out.push(cur); cur = null; } else cur = [x];
    }
    if (t) (cur ??= []).push(c);
  });
  if (cur && cur.length > 1) out.push(cur);
  return out.filter((l) => l.length > 1);
}

const layerOf = (title, method, list) => ({
  type: 'FeatureCollection',
  layer: {
    title, source: 'osm', ref: 'Route relation 15703494 and ways 96021921, 42871036 (OpenStreetMap API, retrieved ' + trail.retrieved + ')',
    method,
    georeference: { transform: 'none', note: 'OpenStreetMap lines, traced from GPS tracks and imagery; to about ±10 m against the elevation model.' },
    notes: 'Derived from OpenStreetMap data, ODbL 1.0 (© OpenStreetMap contributors).',
  },
  features: list.map((f) => ({
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: f.coords.map(([lat, lon]) => [lon, lat]) },
    properties: { id: f.id, kind: 'path', article: ARTICLE, ...f.props },
  })),
});
const METHOD = 'node tools/osm-roads.mjs: the relation\'s main, approach and alternative members chained in order (members without a role, the modern paths at the llaqta, left out), cut into sections at the waystations, without the bridges; clipped to the tile or corridor.';
const mp = [], corridor = [];
for (const f of features) {
  clip(f.coords, inMP).forEach((c, j, all) => mp.push({ ...f, id: all.length > 1 ? `${f.id}-${j + 1}` : f.id, coords: c }));
  clip(f.coords, (c) => !inTile(c)).forEach((c, j, all) => corridor.push({ ...f, id: all.length > 1 ? `${f.id}-${j + 1}` : f.id, coords: c }));
}
const write = (dir, layer) => { mkdirSync(dir, { recursive: true }); writeFileSync(`${dir}/inca-roads.geojson`, `${JSON.stringify(layer, null, 1)}\n`); };
write('data/sites/machu-picchu/features', layerOf('The Inca Trail, the Inca bridge road and the Huayna Picchu stair in Machu Picchu\'s tile', METHOD, mp));
write('data/regions/urubamba/features', layerOf('The Inca Trail on the Urubamba corridor', METHOD, corridor));
const km = (list) => (list.reduce((s, f) => s + f.coords.slice(1).reduce((a, c, i) => { const p = regionXZ(f.coords[i]), q = regionXZ(c); return a + Math.hypot(q.x - p.x, q.z - p.z); }, 0), 0) / 1000).toFixed(2);
console.log(`Machu Picchu: ${mp.length} features, ${km(mp)} km; corridor: ${corridor.length} features, ${km(corridor)} km`);
