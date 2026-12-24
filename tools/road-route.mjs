// Lays the Inca roads' lines on the model's own ground: for each route of
// data/regions/urubamba/roads/routes.json, the least-cost path for a road of
// the Inca kind near its guide (the line OpenStreetMap traces, or points read
// off it), and writes the layers the bake builds (features/inca-roads.geojson).
//
//   node tools/road-route.mjs machu-picchu|ollantaytambo|cusco|urubamba|chinchero   (each tile on its own ground)
//       [--only trail-east,trail-upper]   those routes alone, the others left as the layer has them
//
// A line traced from GPS tracks and imagery lies metres to tens of metres off
// the elevation model's slopes, more under forest; read as it stands it would
// climb and fall at every spur and gully. What the road is after is known
// (research/empire/2026-12-22-inca-road-principles.md): it follows the
// mountain's contour with moderate gradients, takes the steep in one flight of
// steps rather than in loops, keeps off sheer faces and wet ground. So the
// cost of a metre of road grows with its gradient, with the hillside's slope
// across it, in rivers without measure, and with its distance from the guide.
// Parameters: ROADS.route (src/shared/params/roads.js).
//
// A route's fields: `from` the traced features it follows, chained, or
// `points` a guide of its own; `via` points it must pass; `reach` the furthest
// it may stand from the guide and `hold` the distance at which that costs as
// much as the way itself (m); `held` the last metres left as traced; `joins`
// the route it ends on; `step` the grid (m)
// and `gradient` the weights of the gradient, where a route has its own; `keep` the guide unchanged; `properties` and `why`
// what the feature says of it.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { LOD } from './review/lib.mjs';

const TILE = process.argv[2], ONLY = process.argv[3] === '--only' ? process.argv[4].split(',') : null;
process.env.BAKE_SITE = TILE;
if (TILE === 'machu-picchu') process.env.BAKE_TERRAIN = 'v2'; else delete process.env.BAKE_TERRAIN;
const { IS_REGION, lonLatToScene, regionBox, sceneToLonLat, SITE, SITE_DATA } = await import('../src/shared/config.js');
const { ROADS, values } = await import('../src/shared/params/index.js');
const C = values(ROADS).route;
const DIR = 'data/regions/urubamba/roads';
const spec = JSON.parse(readFileSync(`${DIR}/routes.json`, 'utf8'));
const tracedFile = `${DIR}/traced-${TILE === 'urubamba' ? 'corridor' : TILE}.geojson`;
const traced = existsSync(tracedFile) ? JSON.parse(readFileSync(tracedFile, 'utf8')) : null;
// The bake reads the layer this writes; what an earlier run left must not stop it.
const OUT = `${SITE_DATA}/features/inca-roads.geojson`, before = existsSync(OUT) ? readFileSync(OUT) : null;
rmSync(OUT, { force: true });
process.on('exit', () => { if (before && !existsSync(OUT)) writeFileSync(OUT, before); });
const { nat } = (await import(IS_REGION ? './bake/corridor.mjs' : `./bake/sites/${TILE}.mjs`)).siteParts({ LOD, only: 'ground' });
const { river } = await import('./bake/river.mjs');
// The rivers' beds, which no road enters (none in Cusco's tile).
const channel = TILE === 'cusco' ? { clear: () => Infinity } : IS_REGION ? river(() => 0, regionBox(SITE)) : river(() => 0);
const rivers = JSON.parse(readFileSync(`${SITE_DATA}/osm/waterways.json`, 'utf8')).ways.filter((w) => w.tags.waterway === 'river')
  .map((w) => w.coords.map(([lat, lon]) => lonLatToScene(lon, lat)));

const xz = ([lon, lat]) => lonLatToScene(lon, lat);
const segDist = (p, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
};
const lineDist = (p, line) => { let d = Infinity; for (let i = 0; i + 1 < line.length; i++) d = Math.min(d, segDist(p, line[i], line[i + 1])); return d; };
const lengthOf = (line) => line.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - line[i].x, p.z - line[i].z), 0);

/** Binary heap of [key, value] by key. */
class Heap {
  constructor() { this.k = []; this.v = []; }
  push(k, v) {
    let i = this.k.length; this.k.push(k); this.v.push(v);
    while (i > 0) { const p = (i - 1) >> 1; if (this.k[p] <= k) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p; }
    this.k[i] = k; this.v[i] = v;
  }
  pop() {
    const k0 = this.k[0], v0 = this.v[0], k = this.k.pop(), v = this.v.pop(), n = this.k.length;
    if (n) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && this.k[c + 1] < this.k[c]) c++; if (this.k[c] >= k) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c; }
      this.k[i] = k; this.v[i] = v;
    }
    return [k0, v0];
  }
}

// The moves from a node: every direction within four nodes.
const MOVES = [];
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if ((i || j) && gcd(i, j) === 1 && Math.hypot(i, j) < 4.2) MOVES.push([i, j]);

/** The least-cost line from a to b near `guide`. */
function route(a, b, guide, { reach, hold, step = IS_REGION ? 12 : 6, gradient = C.gradient }) {
  const near = [a, ...guide, b];
  const x0 = Math.min(...near.map((p) => p.x)) - reach, x1 = Math.max(...near.map((p) => p.x)) + reach;
  const z0 = Math.min(...near.map((p) => p.z)) - reach, z1 = Math.max(...near.map((p) => p.z)) + reach;
  const W = Math.ceil((x1 - x0) / step) + 1, H = Math.ceil((z1 - z0) / step) + 1;
  // Distance from the guide at each node, by its segments' own boxes.
  const off = new Float32Array(W * H).fill(Infinity);
  for (let i = 0; i + 1 < near.length; i++) {
    const p = near[i], q = near[i + 1];
    const c0 = Math.max(0, Math.floor((Math.min(p.x, q.x) - reach - x0) / step)), c1 = Math.min(W - 1, Math.ceil((Math.max(p.x, q.x) + reach - x0) / step));
    const r0 = Math.max(0, Math.floor((Math.min(p.z, q.z) - reach - z0) / step)), r1 = Math.min(H - 1, Math.ceil((Math.max(p.z, q.z) + reach - z0) / step));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const k = r * W + c, d = segDist({ x: x0 + c * step, z: z0 + r * step }, p, q); if (d < off[k]) off[k] = d; }
  }
  const y = new Float64Array(W * H).fill(NaN), cost = new Float32Array(W * H).fill(NaN);
  const h = (k) => { if (Number.isNaN(y[k])) y[k] = nat(x0 + (k % W) * step, z0 + Math.floor(k / W) * step); return y[k]; };
  const wet = (x, z) => channel.clear(x, z) < C.bank || rivers.some((line) => line.some((p, i) => i > 0 && Math.abs(p.x - x) < 400 && Math.abs(p.z - z) < 400 && segDist({ x, z }, line[i - 1], p) < C.river));
  // The ground's own share of the cost at a node: slope across, water, distance from the guide.
  const at = (k) => {
    if (Number.isNaN(cost[k])) {
      if (off[k] > reach) cost[k] = Infinity;
      else {
        const x = x0 + (k % W) * step, z = z0 + Math.floor(k / W) * step, e = 6;
        const s = Math.hypot(nat(x + e, z) - nat(x - e, z), nat(x, z + e) - nat(x, z - e)) / (2 * e);
        cost[k] = 1 + C.slope[1] * Math.max(0, s - C.slope[0]) ** 2 + C.sheer[1] * Math.max(0, s - C.sheer[0]) ** 2 + (off[k] / hold) ** 2 + (wet(x, z) ? 1e3 : 0);
      }
    }
    return cost[k];
  };
  const node = (p) => Math.round((p.z - z0) / step) * W + Math.round((p.x - x0) / step);
  const s0 = node(a), s1 = node(b), best = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1);
  const heap = new Heap();
  best[s0] = 0; heap.push(0, s0);
  while (heap.k.length) {
    const [d, k] = heap.pop();
    if (d > best[k]) continue;
    if (k === s1) break;
    const c = k % W, r = (k / W) | 0, y0 = h(k);
    for (const [i, j] of MOVES) {
      const cc = c + i, rr = r + j;
      if (cc < 0 || rr < 0 || cc >= W || rr >= H) continue;
      const q = rr * W + cc, w = at(q);
      if (w === Infinity) continue;
      const l = Math.hypot(i, j) * step;
      // The ground between the two nodes: a long move over a gully or spur pays for both sides of it.
      const ym = l > 1.5 * step ? nat(x0 + (c + i / 2) * step, z0 + (r + j / 2) * step) : null, y1 = h(q);
      const g = ym === null ? Math.abs(y1 - y0) / l : (Math.abs(ym - y0) + Math.abs(y1 - ym)) / l;
      const v = d + l * ((w + at(k)) / 2 + gradient[0] * g * g + gradient[2] * Math.max(0, g - gradient[1]) ** 2);
      if (v < best[q]) { best[q] = v; from[q] = k; heap.push(v, q); }
    }
  }
  if (from[s1] < 0 && s1 !== s0) throw new Error('no way found');
  const out = [];
  for (let k = s1; k >= 0; k = from[k]) out.push({ x: x0 + (k % W) * step, z: z0 + Math.floor(k / W) * step });
  out.reverse();
  out[0] = a; out[out.length - 1] = b;
  return out;
}

/** Evenly spaced (d m) and smoothed over about ±reach m, ends held. */
function ease(line, d = 3, reach = 12) {
  const L = lengthOf(line), n = Math.max(2, Math.round(L / d));
  let pts = [], i = 0, s = 0;
  for (let k = 0; k <= n; k++) {
    const t = (L * k) / n;
    while (i + 2 < line.length && s + Math.hypot(line[i + 1].x - line[i].x, line[i + 1].z - line[i].z) < t) { s += Math.hypot(line[i + 1].x - line[i].x, line[i + 1].z - line[i].z); i++; }
    const l = Math.hypot(line[i + 1].x - line[i].x, line[i + 1].z - line[i].z) || 1, u = Math.min(1, (t - s) / l);
    pts.push({ x: line[i].x + (line[i + 1].x - line[i].x) * u, z: line[i].z + (line[i + 1].z - line[i].z) * u });
  }
  const passes = Math.round((reach / d) ** 2 / 2);
  for (let p = 0; p < passes; p++) pts = pts.map((v, k) => (k === 0 || k === n ? v : { x: (pts[k - 1].x + 2 * v.x + pts[k + 1].x) / 4, z: (pts[k - 1].z + 2 * v.z + pts[k + 1].z) / 4 }));
  return pts;
}

/** Fewer points, within `tol` m of the line. */
function thin(p, tol) {
  if (p.length < 3) return p;
  let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = segDist(p[i], p[0], p[p.length - 1]); if (d > far) { far = d; at = i; } }
  return far < tol ? [p[0], p[p.length - 1]] : [...thin(p.slice(0, at + 1), tol).slice(0, -1), ...thin(p.slice(at), tol)];
}

/** Climb, fall and steepest 20 m of a line on the ground. */
function measure(line) {
  const p = ease(line, 5, 0.1);
  let up = 0, down = 0, steep = 0;
  for (let i = 1; i < p.length; i++) { const d = nat(p[i].x, p[i].z) - nat(p[i - 1].x, p[i - 1].z); if (d > 0) up += d; else down -= d; }
  for (let i = 4; i < p.length; i++) steep = Math.max(steep, Math.abs(nat(p[i].x, p[i].z) - nat(p[i - 4].x, p[i - 4].z)) / 20);
  return `${lengthOf(line).toFixed(0)} m, +${up.toFixed(0)} / -${down.toFixed(0)} m, steepest ${steep.toFixed(2)}`;
}

/** The point of a line nearest p, and its index of the segment. */
function nearestOn(line, p) {
  let best = null;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const q = { x: a.x + t * dx, z: a.z + t * dz }, d = Math.hypot(p.x - q.x, p.z - q.z);
    if (!best || d < best.d) best = { d, i, q };
  }
  return best;
}
/** The line cut at its points nearest each of `at`, in order. */
function cut(line, at) {
  const out = [];
  let rest = line;
  for (const p of at) { const n = nearestOn(rest, p); out.push([...rest.slice(0, n.i + 1), n.q]); rest = [n.q, ...rest.slice(n.i + 1)]; }
  return [...out, rest].map((l) => l.filter((p, i) => i === 0 || Math.hypot(p.x - l[i - 1].x, p.z - l[i - 1].z) > 0.01));
}

const byId = new Map((traced?.features ?? []).map((f) => [f.properties.id, f]));
const lonlat = (line) => line.map((p) => { const { lon, lat } = sceneToLonLat(p.x, p.z); return [Math.round(lon * 1e7) / 1e7, Math.round(lat * 1e7) / 1e7]; });
const made = new Map(), roads = new Map(), added = [];
const old = ONLY ? new Map(JSON.parse(before).features.map((f) => [f.properties.id, f])) : null;
for (const r of spec.routes.filter((q) => q.tile === TILE)) {
  if (ONLY && !ONLY.includes(r.id)) { roads.set(r.id, (r.from ?? [r.id]).flatMap((id) => old.get(id)?.geometry.coordinates ?? []).map(xz)); continue; }
  const src = (r.from ?? []).map((id) => byId.get(id));
  let guide = (r.points ?? src.flatMap((f) => f.geometry.coordinates)).map(xz);
  // Its ends moved to where the model has them (`first`, `last`), the guide beyond them left out.
  const near = (p) => guide.reduce((m, q, i) => (Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(guide[m].x - p.x, guide[m].z - p.z) ? i : m), 0);
  if (r.last) { const p = xz(r.last); guide = [...guide.slice(0, near(p)), p]; }
  if (r.first) { const p = xz(r.first); guide = [p, ...guide.slice(near(p) + 1)]; }
  let line = guide;
  if (!r.keep) {
    // The last `held` metres before the end stay as traced.
    let end = guide.length - 1;
    for (let s = 0; r.held && end > 1 && s < r.held; end--) s += Math.hypot(guide[end].x - guide[end - 1].x, guide[end].z - guide[end - 1].z);
    const stops = [guide[0], ...(r.via ?? []).map(xz), r.joins ? nearestOn(roads.get(r.joins), guide[end]).q : guide[end]];
    const place = (p) => nearestOn(guide, p).i;
    line = [];
    for (let i = 0; i + 1 < stops.length; i++) {
      // Each leg follows the part of the guide between its two stops.
      const u = i === 0 ? 0 : place(stops[i]) + 1, v = i + 2 === stops.length ? end : place(stops[i + 1]);
      const leg = ease(route(stops[i], stops[i + 1], guide.slice(u, Math.max(u, v) + 1), r), 3, r.ease ?? 10);
      line.push(...(i ? leg.slice(1) : leg));
    }
    line = [...thin(line, 0.7), ...guide.slice(end + 1)];
  }
  roads.set(r.id, line);
  const moved = r.keep ? 0 : Math.max(...ease(line, 5, 0.1).map((p) => lineDist(p, guide)));
  // Cut again where one traced section gave way to the next.
  const pieces = src.length > 1 ? cut(line, src.slice(1).map((f) => xz(f.geometry.coordinates[0]))) : [line];
  pieces.forEach((l, i) => {
    const props = { kind: 'path', article: 'inca-trail', ...(src[i]?.properties ?? {}), id: src[i]?.properties.id ?? r.id, ...r.properties };
    props.attributes = { ...(src[i]?.properties.attributes ?? {}), ...(r.properties?.attributes ?? {}), ...(r.keep ? {} : { line: r.line, moved: Math.round(moved) }) };
    if (r.why) props.ref = `${props.ref}. ${r.why}`;
    const f = { type: 'Feature', geometry: { type: 'LineString', coordinates: lonlat(l) }, properties: props };
    if (src[i]) made.set(props.id, f); else added.push(f);
  });
  console.log(`${r.id}: guide ${measure(guide)}; road ${measure(line)}; at most ${moved.toFixed(0)} m from the guide`);
}
const layer = {
  type: 'FeatureCollection',
  layer: {
    title: spec.titles[TILE], source: 'osm', ref: 'Route relation 15703494 and the ways named in each feature (OpenStreetMap API, retrieved 2026-12-11, 2026-12-22 and 2026-12-24)',
    method: 'node tools/osm-roads.mjs, then node tools/road-route.mjs: the traced lines laid on the model\'s ground by data/regions/urubamba/roads/routes.json (least cost of gradient, slope across and distance from the traced line)',
    georeference: { transform: 'none', note: 'Lines follow the model\'s ground; `moved` gives the greatest distance from the traced line.' },
    notes: 'Derived from OpenStreetMap data, ODbL 1.0 (© OpenStreetMap contributors).',
  },
  features: ONLY ? [...added.filter((f) => !old.has(f.properties.id)), ...old.values()].map((f) => made.get(f.properties.id) ?? added.find((a) => a.properties.id === f.properties.id) ?? f) : [...added, ...(traced?.features ?? []).filter((f) => !spec.drop[f.properties.id]).map((f) => made.get(f.properties.id) ?? f)],
};
mkdirSync(`${SITE_DATA}/features`, { recursive: true });
writeFileSync(OUT, `${JSON.stringify(layer, null, 1)}\n`);
