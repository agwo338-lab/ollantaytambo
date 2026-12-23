// The stops along the Inca Trail that a site's tile builds: the plans of
// data/regions/<region>/stops/*.json (schema in their README) that carry a
// `model` block, which sets a plan into the model: its level, the ground
// shaped under it (`pads`), what roofs it over and how far it is kept open.
// What stands on it: ./parts/stops.mjs.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { lonLatToScene, SITE } from '../../src/shared/config.js';
import { stopFiles } from './stop-files.mjs';
import { localFrame } from './water/shapes.mjs';

const VERSION = 4; // of the ground's code here, for the cache of terrain v2's tiles
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** The active site's stops: each plan with P([u, v]) → { x, z } of the scene, Y its level 0 and `key`, a hash of the plan. */
export const loadStops = () => stopFiles(SITE.id).map((file) => {
  const text = readFileSync(file, 'utf8'), plan = JSON.parse(text), o = plan.origin;
  const F = localFrame(lonLatToScene(o.lon, o.lat), o.bearing);
  return { ...plan, F, Y: plan.model.floor, P: ([u, v]) => F.xz(v, u), UV: (x, z) => { const q = F.uv(x, z); return [q.v, q.u]; },
    key: [VERSION, createHash('sha256').update(text).digest('hex').slice(0, 12)] };
});

/** A value given at compass bearings [[degrees, value], …] in ascending order, between them. */
function byBearing(T, b) {
  if (T.length === 1) return T[0][1];
  const i = T.findIndex(([a]) => a > b), [a1, v1] = i < 0 ? [T[0][0] + 360, T[0][1]] : T[i], [a0, v0] = i > 0 ? T[i - 1] : i < 0 ? T.at(-1) : [T.at(-1)[0] - 360, T.at(-1)[1]];
  return v0 + (v1 - v0) * smooth((b - a0) / (a1 - a0));
}

// Grass and shrubs, not rock, on what a stop's ground is raised or cut by, however steep: photographs show Runkurakay's
// spur green to its foot, and the forest up to Wiñay Wayna's walls.
const greenOf = (lift) => (x, z) => smooth((Math.abs(lift(x, z)) - 0.5) / 2);

/**
 * The ground of a stop. Each pad { c: [u, v], y, r, step, fade } is a level
 * disc at y (over the plan's 0) out to `r` m; past its edge the ground steps by
 * `step` m, behind or before a retaining wall, and gives way to the model's
 * hillside over `fade` m; r, step and fade by compass bearing.
 * @param base (x, z) → the model's hillside
 * @returns { box, lift(x, z), face(x, z) } as cliff() (./approaches.mjs)
 */
export function stopGround(stop, base) {
  if (stop.model.beds) return bedGround(stop, base);
  const EDGE = 0.75; // m over which the step rises
  const pads = stop.model.pads.map((p) => ({ ...p, at: stop.P(p.c), reach: Math.max(...p.r.map((q) => q[1])) + EDGE + Math.max(...p.fade.map((q) => q[1])) }));
  const box = { x0: Math.min(...pads.map((p) => p.at.x - p.reach)), x1: Math.max(...pads.map((p) => p.at.x + p.reach)), z0: Math.min(...pads.map((p) => p.at.z - p.reach)), z1: Math.max(...pads.map((p) => p.at.z + p.reach)) };
  const polar = (p, x, z) => { const dx = x - p.at.x, dz = z - p.at.z; return { d: Math.hypot(dx, dz), b: ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360 }; };
  const lift = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    const y0 = base(x, z);
    let y = y0;
    for (const p of pads) {
      const { d, b } = polar(p, x, z);
      if (d > p.reach) continue;
      const e = d - byBearing(p.r, b), w = 1 - smooth((e - EDGE) / byBearing(p.fade, b));
      if (w > 0) y += w * (stop.Y + p.y + byBearing(p.step, b) * smooth(e / EDGE) - y);
    }
    return y - y0;
  };
  return { box, lift, face: () => 0, green: greenOf(lift) };
}

const CELL = 1, SUNK = 0.4; // m: the beds' grid; how far the ground lies under the lowest floor about it
const inside = (ring, u, v) => { let k = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if ((b > v) !== (d > v) && u < ((c - a) * (v - b)) / (d - b) + a) k = !k; } return k; };
const toLine = (line, u, v) => { let m = Infinity; for (let i = 0; i + 1 < line.length; i++) { const [a, b] = line[i], du = line[i + 1][0] - a, dv = line[i + 1][1] - b, t = Math.max(0, Math.min(1, ((u - a) * du + (v - b) * dv) / (du * du + dv * dv || 1))); m = Math.min(m, Math.hypot(a + du * t - u, b + dv * t - v)); } return m; };

/** A stop's floors on a grid of plan metres: `floor` the level of the face at each node, `out` that of the ground just outside the walls; NaN elsewhere. */
function bedGrid(stop) {
  const { aprons, bays, fade } = stop.model.beds, faces = [...stop.floors, ...bays];
  const all = faces.flatMap((f) => f.outline), lo = (k) => Math.floor(Math.min(...all.map((p) => p[k])) - fade - 3), hi = (k) => Math.ceil(Math.max(...all.map((p) => p[k])) + fade + 3);
  const u0 = lo(0), v0 = lo(1), n = (hi(0) - u0) / CELL + 1, m = (hi(1) - v0) / CELL + 1;
  const floor = new Float64Array(n * m).fill(NaN), out = new Float64Array(n * m).fill(NaN);
  const cells = (ps, pad, fn) => {
    const U = ps.map((p) => p[0]), V = ps.map((p) => p[1]);
    for (let j = Math.max(0, Math.ceil((Math.min(...V) - pad - v0) / CELL)); j < m && v0 + j * CELL <= Math.max(...V) + pad; j++) for (let i = Math.max(0, Math.ceil((Math.min(...U) - pad - u0) / CELL)); i < n && u0 + i * CELL <= Math.max(...U) + pad; i++) fn(j * n + i, u0 + i * CELL, v0 + j * CELL);
  };
  for (const f of faces) cells(f.outline, 0, (k, u, v) => { if (inside(f.outline, u, v) && !(f.holes ?? []).some((h) => inside(h, u, v))) floor[k] = f.y; });
  for (const a of aprons) cells(a.line, a.w, (k, u, v) => { if (Number.isNaN(floor[k]) && toLine(a.line, u, v) <= a.w) out[k] = Number.isNaN(out[k]) ? a.y : Math.min(out[k], a.y); });
  return { u0, v0, n, m, floor, out, fade };
}

/**
 * The ground of a stop built in terraces: under its floors it lies below the
 * lowest of those about it (the treads and walls are built over it); outside
 * its walls it takes the level the plan gives there (`beds.aprons`), and
 * between that and the model's hillside, `beds.fade` m away, what it is raised
 * or cut by spreads evenly (Laplace's equation).
 */
function bedGround(stop, hill) {
  // The hillside with the plan's own finer ground (`beds.relief`) on it.
  const relief = reliefOf(stop), base = relief ? (x, z) => hill(x, z) + relief.at(x, z) : hill;
  const G = bedGrid(stop), { u0, v0, n, m, floor, out, fade } = G, D = new Float64Array(n * m), fixed = new Uint8Array(n * m), under = stop.frame === 'urubamba' ? 3.3 : 1.5, near = Math.ceil(Math.max(2.7, under) / CELL);
  // (`under`: how far in from a wall the ground keeps down to what is outside it: more than the ground's own triangles, 2.25 m on the corridor, reach across.)
  const at = (i, j) => { const p = stop.P([u0 + i * CELL, v0 + j * CELL]); return base(p.x, p.z); };
  const known = new Set();
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, within = !Number.isNaN(floor[k]);
    if (!within && Number.isNaN(out[k])) continue;
    let y = within ? floor[k] - SUNK : out[k];
    for (let b = -near; b <= near; b++) for (let a = -near; a <= near; a++) {
      const r = Math.hypot(a, b) * CELL, ii = i + a, jj = j + b;
      if (ii < 0 || jj < 0 || ii >= n || jj >= m) continue;
      const q = jj * n + ii;
      if (r <= 2.7 && within && !Number.isNaN(floor[q])) y = Math.min(y, floor[q] - SUNK);
      if (r <= (within ? under : 1.5) && !Number.isNaN(out[q])) y = Math.min(y, out[q] - (within ? 0.1 : 0));
    }
    D[k] = stop.Y + y - at(i, j); fixed[k] = 1; known.add(k);
  }
  // Nothing moves beyond the fade.
  const reach = Math.ceil(fade / CELL), near2 = new Uint8Array(n * m);
  for (const k of known) if (![k - 1, k + 1, k - n, k + n].every((q) => fixed[q])) { const i = k % n, j = (k - i) / n; for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) if (a * a + b * b < reach * reach && i + a > 0 && j + b > 0 && i + a < n - 1 && j + b < m - 1) near2[(j + b) * n + i + a] = 1; }
  const free = []; for (let k = 0; k < n * m; k++) if (near2[k] && !fixed[k]) free.push(k);
  for (let it = 0; it < 500; it++) for (const k of free) D[k] += 1.85 * ((D[k - 1] + D[k + 1] + D[k - n] + D[k + n]) / 4 - D[k]);
  const cs = [[u0, v0], [u0 + (n - 1) * CELL, v0], [u0, v0 + (m - 1) * CELL], [u0 + (n - 1) * CELL, v0 + (m - 1) * CELL]].map(stop.P);
  const box = { x0: Math.min(...cs.map((p) => p.x)), x1: Math.max(...cs.map((p) => p.x)), z0: Math.min(...cs.map((p) => p.z)), z1: Math.max(...cs.map((p) => p.z)) };
  const bed = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    const [u, v] = stop.UV(x, z), a = (u - u0) / CELL, b = (v - v0) / CELL, i = Math.floor(a), j = Math.floor(b);
    if (i < 0 || j < 0 || i >= n - 1 || j >= m - 1) return 0;
    const s = a - i, t = b - j, k = j * n + i;
    return (1 - t) * ((1 - s) * D[k] + s * D[k + 1]) + t * ((1 - s) * D[k + n] + s * D[k + n + 1]);
  };
  if (!relief) return { box, lift: bed, face: () => 0, green: greenOf(bed) };
  const r = relief.box, all = { x0: Math.min(box.x0, r.x0), x1: Math.max(box.x1, r.x1), z0: Math.min(box.z0, r.z0), z1: Math.max(box.z1, r.z1) };
  return { box: all, lift: (x, z) => bed(x, z) + relief.at(x, z), face: () => 0, green: greenOf(bed) };
}

/**
 * What a finer elevation model of a stop's hill differs by from the model's
 * ground (`beds.relief`: { u0, v0, s, n, m, dy }, metres on a grid of the plan,
 * 0 round its edge): { box, at(x, z) }, or null. The corridor's 45 m grid
 * rounds a spur like Willkaraqay's off by up to 33 m.
 */
function reliefOf(stop) {
  const R = stop.model.beds.relief;
  if (!R) return null;
  const cs = [[0, 0], [R.n - 1, 0], [0, R.m - 1], [R.n - 1, R.m - 1]].map(([i, j]) => stop.P([R.u0 + i * R.s, R.v0 + j * R.s]));
  const box = { x0: Math.min(...cs.map((p) => p.x)), x1: Math.max(...cs.map((p) => p.x)), z0: Math.min(...cs.map((p) => p.z)), z1: Math.max(...cs.map((p) => p.z)) };
  const node = (i, j) => R.dy[Math.min(R.m - 1, Math.max(0, j)) * R.n + Math.min(R.n - 1, Math.max(0, i))];
  // (Catmull-Rom: the grid is coarse, and its creases would show.)
  const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return { box, at: (x, z) => {
    const [u, v] = stop.UV(x, z), a = (u - R.u0) / R.s, b = (v - R.v0) / R.s;
    if (a < 0 || b < 0 || a > R.n - 1 || b > R.m - 1) return 0;
    const i = Math.min(R.n - 2, Math.floor(a)), j = Math.min(R.m - 2, Math.floor(b)), s = a - i, t = b - j;
    return cubic(...[-1, 0, 1, 2].map((q) => cubic(node(i - 1, j + q), node(i, j + q), node(i + 1, j + q), node(i + 2, j + q), s)), t);
  } };
}

/** The surface over the ground at (x, z) where a stop's roofs or floors lie on it, for the ground's light; null elsewhere. */
export const stopTop = (stops) => (x, z) => {
  for (const s of stops) {
    for (const r of s.model.roofs ?? []) { const c = s.P(r.c); if (Math.hypot(x - c.x, z - c.z) < r.r) return s.Y + r.y; }
    if (!s.model.beds) continue;
    const G = (s.bedGrid ??= bedGrid(s)), [u, v] = s.UV(x, z), i = Math.round((u - G.u0) / CELL), j = Math.round((v - G.v0) / CELL);
    if (i < 0 || j < 0 || i >= G.n || j >= G.m || Number.isNaN(G.floor[j * G.n + i])) continue;
    const b = s.buildings.find((q) => q.roof && inside(q.outline, u, v));
    return s.Y + (b ? b.floor + b.height + 3 : G.floor[j * G.n + i] + 0.1);
  }
  return null;
};

/** The ground kept open at the stops, for terrain v2 (roads.open). */
export const stopOpen = (stops) => stops.flatMap((s) => [
  ...(s.model.open ?? []),
  // No tree grows out of a rock that is built: one stood inside it, and showed black through its side.
  ...(s.rocks ?? []).map((k) => [...k.at, Math.max(...k.r) + 1]),
].map(([u, v, r]) => ({ ...s.P([u, v]), r, key: s.key })));

/** The stops' own ways, for the roads (./parts/inca-roads.mjs, v2.ways): each begins or ends on a road, or at the level it gives. */
/** The ends of the long-distance roads that stop at a stop's own roads, at its levels (`gates` of parts/inca-roads.mjs, without a gap of their own). */
export const stopEnds = (stops) => stops.flatMap((s) => (s.model?.ends ?? []).map((e) => { const p = { ...s.P(e.at), y: s.Y + e.y }; return { x: p.x, z: p.z, r: 0, ends: [p] }; }));

export const stopWays = (stops) => stops.flatMap((s) => (s.roads ?? []).filter((r) => r.line && s.model).map((r) => ({
  name: `${s.id}-${r.id}`, hw: r.width / 2, points: r.line.map(s.P), y0: r.y0 === undefined ? null : s.Y + r.y0, y1: r.y1 === undefined ? null : s.Y + r.y1,
  key: `stop:${s.id}:${r.id}`, label: `Way at ${s.name}`, evidence: r.evidence, source: r.source, ref: r.ref })));
