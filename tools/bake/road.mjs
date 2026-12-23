// Inca roads built in full on a site's near terrain (7.5 m): the Inca Trail
// from where it enters Machu Picchu's near mesh to Intipunku and down to the
// llaqta, the Inca bridge road and the Huayna Picchu stair
// (./sites/machu-picchu.mjs; parameters src/shared/params/roads.js).
//
// Each road follows its traced line (smoothed in plan) on a profile of
// flights: knots about ROADS.flight apart and at every sharp turn, each
// piece between two knots at one gradient, held to the road's steepest.
// A piece gentler than ROADS.ramp is a paved slope; a steeper one a stair
// of even steps of about ROADS.riser, its treads as deep as the gradient
// makes them; a sharp turn takes a level landing. The road keeps its
// uphill edge at the hillside's level, so it is built up on the downhill
// side rather than cut in (Fejos 1944): where the hill falls away more
// than ROADS.wall.drop below the tread a battered retaining wall holds the
// edge, elsewhere an earth fill. A gully is crossed as a contouring road
// crosses one: the line bends a little way up into it and the profile steps
// down to its floor, its wall held to ROADS.crossing.wall, a culvert in the
// wall at the floor; where the ground still falls away on both sides both
// are walled, a culvert under at the lowest ground. On the uphill side, a
// shoulder of trodden earth and a bank cut up to the hillside, steep where
// the near terrain is rock (the granite cut down, Fejos). Stairs carry a
// stone drain channel along their uphill edge; steps on rock are cut in it.
// The Inca bridge road's log crossing is level, over a stone-faced slot.
//
// The ground is a patch (./patch.mjs) that replaces the near mesh's cells
// along the road: the designed levels where the road defines them, banks
// to the hillside, the near mesh's height and normal at its border. The
// paving, steps, drain beds and walls are separate geometry seated on it.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MP_MASONRY } from '../../src/shared/params/sites/machu-picchu/masonry.js';
import { ROADS, TOWN, MP_TERRACES, values } from '../../src/shared/params/index.js';
import { S_UNIT } from '../../src/shared/masonry.js';
import { groundPatch } from './patch.mjs';
import { prism } from './temple/stone.mjs';
import { hash, mix3, scale3, smooth } from './terraces.mjs';
import { NEAR } from './parts/terrain.mjs';

const RD = values(ROADS);
const R = RD.riser;
const WALL = RD.wall.thickness, BATTER = RD.wall.batter, DROP = RD.wall.drop, WALL_MAX = RD.wall.max;
const CAUSEWAY = DROP + 0.8;
const CROSS_WALL = RD.crossing.wall, CROSS_BEND = RD.crossing.bend, CROSS_FILL = RD.crossing.fill;
// The log crossing: the slot under it runs SLOT m under the road at each
// end, inside the stone that holds the ends (a step in the ground patch
// smears over one 0.75 m cell diagonal), and the landing over it LAND_GAP m
// past the gap each side.
const SLOT = 1.1, LAND_GAP = 0.6;
const DRAIN = RD.drain;
const SHOULDER = RD.shoulder;
const REACH = 5; // m beyond the tread's edge within which the road shapes the ground
const BANK = 2.5; // m over which a bank makes up its height (half that in rock)
const LANDING = 1; // m: half a landing at a sharp turn
const TURN = 40; // degrees of turn within 3 m that make a corner
const CHUNK = 20; // segments evaluated together (hairpins: each leg on its own)
// The profile's tube (m above and below the hillside at the tread's uphill
// half), and how far it widens over a dip or a crest no wider than 2·DIP m.
const BAND_UP = 1.0, BAND_DOWN = RD.cut.band, DIP = 8, DIP_MAX = 4, CREST_MAX = 3;
const GRANITE = values(MP_TERRACES).albedo.granite;
const EARTH = values(TOWN).albedo.earth;
const TIMBER = [0.11, 0.075, 0.045];
// The stone maps' tile along a wall and up it (src/render/stones.js): the
// stones' coordinates start again only a whole tile away.
const [TILE_S, TILE_V] = values(MP_MASONRY).map.size;
const FAR = 65535, U = (m) => Math.min(FAR, Math.max(0, Math.round(m / S_UNIT)));
const BORE = 1.6; // m beside a tunnel's floor that its rock hides
const VERGE = 1; // m: a cell of the ground's finest heights
const HEAP = 1.42; // m: the diagonal of the ground's finest cell
const TOP = 0.03; // m: the surface over the road's level

const lerp = (a, b, t) => a + (b - a) * t;

/** Resampled every `step` m and smoothed (ends held): [{x, z, key}]. */
function centreline(points, step, passes) {
  const out = [{ ...points[0] }];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(l / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n, key: (k < n ? a : b).key });
  }
  let q = out;
  for (let p = 0; p < passes; p++) {
    q = q.map((v, i) => (i === 0 || i === q.length - 1 ? v : { ...v, x: (q[i - 1].x + 2 * v.x + q[i + 1].x) / 4, z: (q[i - 1].z + 2 * v.z + q[i + 1].z) / 4 }));
  }
  return q;
}

/** A road along `pts` with half width hw: plan lookups (s along, d across, left positive). */
function makeRoad(name, pts, hw) {
  const n = pts.length;
  const S = new Float64Array(n);
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  const L = S[n - 1];
  // Left normals at the vertices, averaged over ±2 m so the edges do not kink.
  const N = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 2)], b = pts[Math.min(n - 1, i + 2)];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: -(b.z - a.z) / l, z: (b.x - a.x) / l };
  });
  const seg = (s) => {
    const c = Math.min(L, Math.max(0, s));
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= c) lo = m; else hi = m; }
    return { i: lo, t: (c - S[lo]) / Math.max(1e-9, S[lo + 1] - S[lo]) };
  };
  const xz = (s, o = 0) => {
    const { i, t } = seg(s);
    const a = pts[i], b = pts[i + 1];
    const nx = lerp(N[i].x, N[i + 1].x, t), nz = lerp(N[i].z, N[i + 1].z, t), nl = Math.hypot(nx, nz) || 1;
    const over = s < 0 ? s : s > L ? s - L : 0;
    const e = s < 0 ? [pts[0], pts[1]] : [pts[n - 2], pts[n - 1]];
    const el = Math.hypot(e[1].x - e[0].x, e[1].z - e[0].z) || 1;
    return { x: lerp(a.x, b.x, t) + (nx / nl) * o + ((e[1].x - e[0].x) / el) * over, z: lerp(a.z, b.z, t) + (nz / nl) * o + ((e[1].z - e[0].z) / el) * over };
  };
  // Segments in a grid of cells, each listed in every cell within reach of it.
  const CELL = 6, reach = hw + REACH + WALL + 1.5;
  const grid = new Map();
  const ck = (i, j) => i * 1000003 + j;
  for (let i = 0; i + 1 < n; i++) {
    const a = pts[i], b = pts[i + 1];
    const i0 = Math.floor((Math.min(a.x, b.x) - reach) / CELL), i1 = Math.floor((Math.max(a.x, b.x) + reach) / CELL);
    const j0 = Math.floor((Math.min(a.z, b.z) - reach) / CELL), j1 = Math.floor((Math.max(a.z, b.z) + reach) / CELL);
    for (let ii = i0; ii <= i1; ii++) for (let jj = j0; jj <= j1; jj++) { const k = ck(ii, jj); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  }
  /** Per chunk of the road near (x, z): its nearest point { s, d, dist } (ends run on straight). */
  const locals = (x, z) => {
    const list = grid.get(ck(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return [];
    const best = new Map();
    for (const i of list) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = S[i + 1] - S[i];
      if (l < 1e-9) continue;
      const u = ((x - a.x) * dx + (z - a.z) * dz) / (l * l);
      const tc = Math.min(1, Math.max(0, u));
      const dist = Math.hypot(x - a.x - dx * tc, z - a.z - dz * tc);
      const c = Math.floor(i / CHUNK);
      const prev = best.get(c);
      if (prev && prev.dist <= dist) continue;
      const head = i === 0 && u < 0, tail = i + 2 === n && u > 1;
      const s = head ? u * l : tail ? L + (u - 1) * l : S[i] + tc * l;
      // Across the road: the offset from the segment, or, past a vertex
      // (outside a turn), the distance to it, so a hairpin's apex is round.
      const perp = (-dz * (x - a.x) + dx * (z - a.z)) / l;
      best.set(c, { dist, s, d: head || tail || (u >= 0 && u <= 1) ? perp : (perp < 0 ? -1 : 1) * dist });
    }
    return [...best.values()];
  };
  return { name, pts, S, L, hw, xz, locals, seg, key: (s) => pts[seg(s).i].key };
}

/**
 * Pulls `y` taut between `lo` and `hi` (arrays over evenly spaced
 * stations), the first value held and the last unless `holdEnd` is false,
 * no step between stations steeper than `dmax`: a string through a tube.
 * Relaxed coarse to fine, so a long dip settles in a few hundred sweeps.
 */
function taut(y, lo, hi, dmax = Infinity, { holdEnd = true } = {}) {
  const n = y.length - 1;
  const clamp = (k, v) => Math.min(hi[k], Math.max(lo[k], v));
  if (!holdEnd) y[n] = clamp(n, y[n]);
  for (const st of [64, 16, 4, 1]) {
    if (st > 1 && st * 4 > n) continue;
    const idx = [];
    for (let k = 0; k < n; k += st) idx.push(k);
    idx.push(n);
    for (let it = 0; it < 600; it++) {
      for (let i = 1; i < idx.length; i++) {
        if (i === idx.length - 1 && holdEnd) break;
        const k = idx[i], a = idx[i - 1], b = idx[i + 1];
        const v = b === undefined ? y[a] : y[a] + ((y[b] - y[a]) * (k - a)) / (b - a);
        const g = dmax * (k - a);
        y[k] = clamp(k, Math.min(y[a] + g, Math.max(y[a] - g, v)));
      }
    }
    for (let i = 0; i + 1 < idx.length; i++) {
      const a = idx[i], b = idx[i + 1];
      for (let k = a + 1; k < b; k++) y[k] = clamp(k, y[a] + ((y[b] - y[a]) * (k - a)) / (b - a));
    }
  }
}

/**
 * Moves a traced line across the slope, by up to `W` m, onto the line the
 * road would take on this ground. A line traced from tracks and imagery
 * lies metres off the elevation model's slopes, tens of metres under
 * forest; on a 60° slope 10 m across is 17 m up or down, and the line read
 * as it stands would climb and fall across every spur and gully. The
 * road's profile is first drawn as a taut string through a tube: within
 * SNAP_BAND of the hillside under the traced line, widened over dips and
 * crests up to `span` long (where the line strays into a ravine or over
 * a spur), and within the heights the ground offers W m either side. Then
 * the line moves to where the ground stands at the string, the shift
 * smoothed and let in from nothing at the ends that are held and where
 * one feature of the line gives way to the next.
 */
const SNAP_BAND = 6;
function snap(pts, nat, hw, shift, gmax, { holdEnd = true, span = 120 } = {}) {
  const road = makeRoad('snap', pts, hw);
  const ns = Math.max(2, Math.ceil(road.L)), L = road.L, d = L / ns;
  // How far each feature's line may move: a number, or one per feature key.
  const W = typeof shift === 'function' ? shift : () => shift;
  const Wk = Array.from({ length: ns + 1 }, (_, k) => W(road.key((L * k) / ns)));
  const Wmax = Math.max(...Wk);
  const offsets = [];
  for (let o = -Wmax; o <= Wmax + 1e-6; o += 0.5) offsets.push(o);
  const H = [], lo = [], hi = [];
  for (let k = 0; k <= ns; k++) {
    const s = (L * k) / ns;
    const row = offsets.map((o) => (Math.abs(o) > Wk[k] + 1e-6 ? NaN : nat(road.xz(s, o).x, road.xz(s, o).z)));
    H.push(row);
    const live = row.filter((v) => !Number.isNaN(v));
    lo.push(Math.min(...live) + 0.3); hi.push(Math.max(...live) - 0.3);
  }
  const mid = H.map((row) => row[offsets.length >> 1]);
  const w = Math.round(span / 2 / d);
  const win = (arr, f) => arr.map((_, k) => { let v = arr[k]; for (let j = Math.max(0, k - w); j <= Math.min(ns, k + w); j++) v = f(v, arr[j]); return v; });
  const closed = win(win(mid, Math.max), Math.min), opened = win(win(mid, Math.min), Math.max);
  for (let k = 0; k <= ns; k++) {
    lo[k] = Math.max(lo[k], Math.min(mid[k] - SNAP_BAND, opened[k]));
    hi[k] = Math.min(hi[k], Math.max(mid[k] + SNAP_BAND, closed[k]));
    if (hi[k] < lo[k]) lo[k] = hi[k] = Math.min(Math.max(mid[k], lo[k]), hi[k]);
  }
  const y = mid.slice();
  taut(y, lo, hi, d * gmax, { holdEnd });
  // The offset where the ground stands at the string, nearest the last one.
  const off = new Float64Array(ns + 1);
  let prev = 0;
  for (let k = 0; k <= ns; k++) {
    let best = prev, bd = Infinity;
    const row = H[k];
    for (let j = 0; j + 1 < offsets.length; j++) {
      const a = row[j] - y[k], b = row[j + 1] - y[k];
      if (!(a * b <= 0)) continue;
      const o = offsets[j] + (a === b ? 0 : (a / (a - b)) * 0.5);
      const dd = Math.abs(o - prev) + 0.25 * Math.abs(o);
      if (dd < bd) { bd = dd; best = o; }
    }
    off[k] = best; prev = best;
  }
  // Smoothed over ±20 m (twice), let in over the first (and last) 25 m.
  const box = (arr) => Array.from(arr, (_, k) => { let a = 0, c = 0; for (let j = Math.max(0, k - 20); j <= Math.min(ns, k + 20); j++) { a += arr[j]; c++; } return a / c; });
  const sm = box(box(off));
  // Held where the line passes from one feature to the next (a gate or a
  // waystation the traced line marks), as at its ends.
  const holds = [];
  for (let k = 1; k <= ns; k++) if (road.key((L * k) / ns) !== road.key((L * (k - 1)) / ns)) holds.push((L * k) / ns);
  const out = [];
  let moved = 0;
  for (let k = 0; k <= ns; k++) {
    const s = (L * k) / ns;
    let held = holdEnd ? Math.min(s, L - s) : s;
    for (const h of holds) held = Math.min(held, Math.abs(s - h));
    const ramp = smooth(held / 25);
    const q = road.xz(s, sm[k] * ramp);
    // Where the offset line folds back on itself (inside a bend sharper
    // than the shift), the points that run backwards are dropped.
    const last = out[out.length - 1];
    if (last) {
      const a = road.xz(s - 1), b = road.xz(s + 1), tx = b.x - a.x, tz = b.z - a.z;
      const dx = q.x - last.x, dz = q.z - last.z;
      if (dx * tx + dz * tz <= 0.3 * Math.hypot(dx, dz) * Math.hypot(tx, tz)) continue;
    }
    moved = Math.max(moved, Math.abs(sm[k] * ramp));
    out.push({ x: q.x, z: q.z, key: road.key(s) });
  }
  out.moved = moved;
  out.debug = { lo, hi, mid, y, off: Array.from(off), sm };
  return out;
}

/**
 * Where road r, on its profile, would stand more than CROSS_FILL above the
 * hill at its uphill edge or hold a wall of more than CROSS_WALL (a gully
 * it bridges), the line moves uphill, up into the gully, to where the
 * ground meets both, at most CROSS_BEND; tapered out either side, held at
 * the ends, at `holds` and in `keep(s)`. Returns the new points
 * ({x, z, key}, with .moved) or null where nothing needs to move.
 */
function intoGullies(r, nat, { holds = [], keep = () => false, fill: crossFill = CROSS_FILL, wall: crossWall = CROSS_WALL, bend: crossBend = CROSS_BEND } = {}) {
  const { level, upAt } = r.profile, L = r.L, hw = r.hw, ns = Math.max(2, Math.ceil(L));
  const at = (q) => nat(q.x, q.z);
  const need = new Float64Array(ns + 1);
  let any = false;
  for (let k = 0; k <= ns; k++) {
    // With a spanning crossing the line is judged by where the road would
    // run (rim to rim), not by its profile, which already steps down.
    const s = (L * k) / ns, y = (r.profile.contour ?? level)(s), up = upAt(s);
    if (keep(s)) continue;
    const ok = (o) => y - at(r.xz(s, up * (o + hw * 0.6))) <= crossFill && y - at(r.xz(s, up * (o - hw - WALL - 0.9))) <= crossWall;
    if (ok(0)) continue;
    for (let o = 0.5; o <= crossBend; o += 0.5) if (ok(o)) { need[k] = o; any = true; break; }
  }
  if (!any) return null;
  // Over the whole crossing (a maximum over ±4 m), then eased in and out
  // over about ±10 m: a re-entrant bend, not a kink.
  const wide = need.map((_, k) => { let v = 0; for (let j = Math.max(0, k - 4); j <= Math.min(ns, k + 4); j++) v = Math.max(v, need[j]); return v; });
  const box = (arr, w) => Array.from(arr, (_, k) => { let a = 0, c = 0; for (let j = Math.max(0, k - w); j <= Math.min(ns, k + w); j++) { a += arr[j]; c++; } return a / c; });
  const d = box(box(wide, 5), 5);
  const out = [];
  let moved = 0;
  for (let k = 0; k <= ns; k++) {
    const s = (L * k) / ns;
    let held = Math.min(s, L - s);
    for (const h of holds) held = Math.min(held, Math.abs(s - h));
    const o = d[k] * smooth(held / 15) * (keep(s) ? 0 : 1);
    const q = r.xz(s, upAt(s) * o);
    const last = out[out.length - 1];
    if (last) {
      const a = r.xz(s - 1), b = r.xz(s + 1), tx = b.x - a.x, tz = b.z - a.z, dx = q.x - last.x, dz = q.z - last.z;
      if (dx * tx + dz * tz <= 0.3 * Math.hypot(dx, dz) * Math.hypot(tx, tz)) continue;
    }
    moved = Math.max(moved, o);
    out.push({ x: q.x, z: q.z, key: r.key(s) });
  }
  out.moved = moved;
  return moved > 0.25 ? out : null;
}

/**
 * The profile: knots every ~flight and at sharp turns (with a level landing
 * either side), levels from the hillside at the uphill edge, smoothed, each
 * piece held to gmax. Returns { level(s), tread(s), pieces, risers }.
 */
function profileOf(road, nat, { gmax, flight = RD.flight, y0 = null, y1 = null, dip = DIP, landing: LAND = LANDING, wallMax = WALL_MAX, openEnd = false, gap = null, crossing = null, bench = false, tunnel = false }) {
  const crossWall = crossing?.wall ?? CROSS_WALL, crossFill = crossing?.fill ?? CROSS_FILL;
  const { L, hw } = road;
  // Which side is uphill, from the hill across the road, smoothed over ±6 m.
  const ns = Math.max(2, Math.ceil(L));
  const cross = [];
  for (let k = 0; k <= ns; k++) {
    const s = (L * k) / ns, a = road.xz(s, hw + 1.5), b = road.xz(s, -hw - 1.5);
    cross.push(nat(a.x, a.z) - nat(b.x, b.z));
  }
  const upArr = cross.map((_, k) => { let a = 0; for (let j = Math.max(0, k - 6); j <= Math.min(ns, k + 6); j++) a += cross[j]; return a >= 0 ? 1 : -1; });
  const upAt = (s) => upArr[Math.min(ns, Math.max(0, Math.round((s / L) * ns)))];
  // Through the rock (../../src/shared/params/roads.js, tunnel): the eastern
  // (last) half at its measured slope, the flight before it takes the rest.
  if (tunnel) {
    const T = RD.tunnel, m = Math.max(L * 0.4, L - T.length / 2), ym = y1 - (L - m) * Math.tan((T.east * Math.PI) / 180);
    return fromPieces([{ s0: 0, s1: m, y0, y1: ym, type: 'stair' }, { s0: m, s1: L, y0: ym, y1, type: 'ramp' }], L, { upAt, corners: [], dips: [], hollows: [], contour: null });
  }
  // The hillside at the tread's uphill edge, averaged over ±2 m: the road is
  // built up from there, not cut in (Fejos 1944, p. 54). On ground it cannot
  // shape (`bench`), the highest under its whole width.
  const raw = [];
  const water = bench ? (road.streams ?? []) : [];
  const highest = (s) => { let y = -Infinity; for (let o = -1; o <= 1.01; o += 0.25) { const q = road.xz(s, o * (hw + WALL)); y = Math.max(y, nat(q.x, q.z)); } return y; };
  for (let k = 0; k <= ns; k++) {
    const s = (L * k) / ns, q = road.xz(s, upArr[k] * hw * 0.9);
    raw.push(bench ? highest(s) + Math.max(0, ...water.map((w) => RD.bench.lift * (1 - smooth((Math.abs(w - s) - 1.5) / 6)))) : nat(q.x, q.z));
  }
  const target = bench ? raw.map((_, k) => Math.max(...raw.slice(Math.max(0, k - 1), k + 2))) : raw.map((_, k) => { let a = 0, c = 0; for (let j = Math.max(0, k - 2); j <= Math.min(ns, k + 2); j++) { a += raw[j]; c++; } return a / c; });
  // The line the road takes: a taut string through a tube round the
  // hillside, so the gradient stays steady wherever the ground allows. The
  // tube lets the tread stand up to BAND_UP above the hillside (built up on
  // its wall) and BAND_DOWN below it (cut in), and further across a narrow
  // dip (a gully, crossed on a causeway) or through a narrow crest (cut
  // down), found by closing and opening the hillside's profile.
  const win = (arr, w, f) => arr.map((_, k) => { let v = arr[k]; for (let j = Math.max(0, k - w); j <= Math.min(arr.length - 1, k + w); j++) v = f(v, arr[j]); return v; });
  const closed = win(win(target, dip, Math.max), dip, Math.min), opened = win(win(target, dip, Math.min), dip, Math.max);
  // No higher than a wall of WALL_MAX can hold: the hill beyond the
  // downhill edge, where a wall would stand, bounds the tube from above.
  // (Where the wall's battered face meets the ground, as buildRoads seats it.)
  const foot = target.map((_, k) => Math.min(...[0.3, 0.9].map((o) => { const q = road.xz((L * k) / ns, -upArr[k] * (hw + WALL + o)); return nat(q.x, q.z); })));
  // In a dip of the hillside (a gully the road crosses) the wall is held
  // lower, and the fill over the floor too: the road steps down into it.
  const dipAt = (k) => closed[k] - target[k] > 1;
  const y3 = (k) => target[k] + DIP_MAX / 2;
  const upper = target.map((y, k) => Math.min(foot[k] + Math.min(wallMax, dipAt(k) ? crossWall : WALL_MAX) - 0.5, y + (dipAt(k) ? crossFill + 1 : DIP_MAX), Math.max(y + BAND_UP, closed[k] + 0.3)));
  const lower = target.map((y, k) => (bench ? y : Math.min(upper[k], Math.max(y - CREST_MAX, Math.min(y - BAND_DOWN, opened[k] - 0.3)))));
  if (bench) for (let k = 0; k <= ns; k++) upper[k] = Math.max(lower[k], Math.min(y3(k), closed[k] + 0.3, foot[k] + wallMax));
  const string = target.slice();
  if (y0 !== null) string[0] = y0;
  if (y1 !== null) string[ns] = y1;
  taut(string, lower, upper);
  const targetAt = (s) => { const f = Math.min(ns, Math.max(0, (s / L) * ns)), k = Math.min(ns - 1, Math.floor(f)); return lerp(string[k], string[k + 1], f - k); };
  // A crossing that spans (`crossing.span`): the line the road would take
  // rim to rim over every dip, which decides how far it bends into a gully;
  // and no knot at a dip's floor, so the profile does not step down to it.
  let contour = null;
  if (crossing?.span) {
    const c = target.slice();
    if (y0 !== null) c[0] = y0;
    if (y1 !== null) c[ns] = y1;
    taut(c, lower, target.map((y, k) => Math.max(upper[k], y + BAND_UP, closed[k] + 0.3)));
    contour = (s) => { const f = Math.min(ns, Math.max(0, (s / L) * ns)), k = Math.min(ns - 1, Math.floor(f)); return lerp(c[k], c[k + 1], f - k); };
  }

  // Corners: where the heading turns more than TURN within ±3 m.
  const heading = (s) => { const a = road.xz(s - 1.5), b = road.xz(s + 1.5); return Math.atan2(b.x - a.x, b.z - a.z); };
  const corners = [];
  for (let s = 4; s < L - 4; s += 1) {
    let dh = Math.abs(heading(s + 1.5) - heading(s - 1.5));
    if (dh > Math.PI) dh = 2 * Math.PI - dh;
    if (dh * 180 / Math.PI > TURN && (!corners.length || s - corners[corners.length - 1] > 2 * LAND + 3)) corners.push(s);
  }
  // Knots: the ends, each corner's landing, the lowest point of each dip
  // the road crosses (so a flight steps down to the gully's floor rather
  // than spanning it), and evenly between.
  const dips = [];
  for (let k = 0; k <= ns; k++) {
    if (!dipAt(k)) continue;
    let low = true;
    for (let j = Math.max(0, k - 6); j <= Math.min(ns, k + 6) && low; j++) if (string[j] < string[k] || (string[j] === string[k] && j < k)) low = false;
    const s = (L * k) / ns;
    if (low && s > 3 && s < L - 3 && !corners.some((c) => Math.abs(s - c) < LAND + 3)) dips.push(s);
  }
  // The log crossing is level, its logs and the road's ends either side at
  // one height: a landing over the gap and a little past it.
  const nearGap = (s) => gap && s > gap.s0 - LAND_GAP - 3 && s < gap.s1 + LAND_GAP + 3;
  const fixed = [{ s: 0 }, { s: L }, ...(contour ? [] : dips).filter((s) => !nearGap(s)).map((s) => ({ s }))];
  for (const c of corners) if (!nearGap(c)) fixed.push({ s: c - LAND, landing: true }, { s: c + LAND });
  if (gap) fixed.push({ s: Math.max(0, gap.s0 - LAND_GAP), landing: true }, { s: Math.min(L, gap.s1 + LAND_GAP) });
  fixed.sort((a, b) => a.s - b.s);
  const S = [], landing = [];
  for (let i = 0; i + 1 < fixed.length; i++) {
    const a = fixed[i].s, b = fixed[i + 1].s;
    if (b - a < 0.5) continue;
    const isLanding = !!fixed[i].landing; // between c - LANDING and c + LANDING
    const m = isLanding ? 1 : Math.max(1, Math.round((b - a) / flight));
    for (let k = 0; k < m; k++) { S.push(a + ((b - a) * k) / m); landing.push(isLanding); }
  }
  S.push(L); landing.push(false);
  const K = S.length - 1;
  const Y = S.map((s) => targetAt(s));
  if (y0 !== null) Y[0] = y0;
  if (y1 !== null) Y[K] = y1;
  // The log crossing's landing at the mean of the string at its ends: built
  // up on the lower side as much as it is cut in on the higher.
  const pinned = S.map((s) => !!gap && s > gap.s0 - LAND_GAP - 1e-6 && s < gap.s1 + LAND_GAP + 1e-6);
  if (gap) { const ym = (targetAt(gap.s0 - LAND_GAP) + targetAt(Math.min(L, gap.s1 + LAND_GAP))) / 2; S.forEach((_, k) => { if (pinned[k]) Y[k] = ym; }); }
  // Hold each piece to gmax (landings level), several passes.
  for (let pass = 0; pass < 12; pass++) {
    for (let k = 1; k < K; k++) {
      if (pinned[k]) continue;
      const ga = landing[k - 1] ? 0 : gmax, gb = landing[k] ? 0 : gmax;
      const lo = Math.max(Y[k - 1] - ga * (S[k] - S[k - 1]), openEnd && k === K - 1 ? -Infinity : Y[k + 1] - gb * (S[k + 1] - S[k]));
      const hi = Math.min(Y[k - 1] + ga * (S[k] - S[k - 1]), Y[k + 1] + gb * (S[k + 1] - S[k]));
      Y[k] = lo <= hi ? Math.min(hi, Math.max(lo, Y[k])) : (lo + hi) / 2;
    }
    // A road that ends on a face steeper than it can climb (`openEnd`)
    // stops below the ground there, cut into it, rather than lifting the
    // flights before it.
    if (openEnd) { const g = landing[K - 1] ? 0 : gmax; Y[K] = Math.min(Y[K], Y[K - 1] + g * (S[K] - S[K - 1])); }
  }
  // On ground it cannot shape, no flight dips under it between its ends.
  if (bench) for (let pass = 0; pass < 6; pass++) for (let k = 0; k < K; k++) {
    let short = 0;
    for (let s = S[k]; s <= S[k + 1]; s += 0.5) short = Math.max(short, raw[Math.min(ns, Math.round((s / L) * ns))] - lerp(Y[k], Y[k + 1], (s - S[k]) / (S[k + 1] - S[k])));
    if (short > 0.01) { Y[k] += short; Y[k + 1] += short; }
  }
  const pieces = [];
  const risers = []; // { s, y0, y1 }: the tread level before and after
  for (let k = 0; k < K; k++) {
    const dS = S[k + 1] - S[k], dY = Y[k + 1] - Y[k], g = dY / dS;
    let type = 'ramp', nr = 0;
    if (landing[k]) type = 'landing';
    else if (Math.abs(g) > RD.ramp) { nr = Math.max(1, Math.round(Math.abs(dY) / R)); type = 'stair'; }
    const piece = { s0: S[k], s1: S[k + 1], y0: Y[k], y1: Y[k + 1], type, risers: [] };
    for (let j = 0; j < nr; j++) {
      const r = { s: S[k] + ((j + 0.5) * dS) / nr, y0: Y[k] + (j * dY) / nr, y1: Y[k] + ((j + 1) * dY) / nr };
      piece.risers.push(r); risers.push(r);
    }
    pieces.push(piece);
  }
  const pieceAt = (s) => { const c = Math.min(L, Math.max(0, s)); let lo = 0, hi = pieces.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (pieces[m].s0 <= c) lo = m; else hi = m - 1; } return pieces[lo]; };
  const level = (s) => { const p = pieceAt(s), c = Math.min(L, Math.max(0, s)); return lerp(p.y0, p.y1, (c - p.s0) / (p.s1 - p.s0)); };
  const tread = (s) => {
    const p = pieceAt(s);
    if (p.type !== 'stair') return level(s);
    let y = p.y0;
    for (const r of p.risers) { if (r.s <= s) y = r.y1; else break; }
    return y;
  };
  // The gullies it crosses: the lowest places of the hillside in each dip.
  const hollows = [];
  for (let k = 3; k < ns - 3; k++) {
    if (closed[k] - target[k] < 0.8) continue;
    let low = true;
    for (let j = Math.max(0, k - 8); j <= Math.min(ns, k + 8) && low; j++) if (target[j] < target[k] || (target[j] === target[k] && j < k)) low = false;
    if (low) hollows.push((L * k) / ns);
  }
  road.debug = { target, upper, lower, string, S, Y, foot };
  return { level, tread, pieces, pieceAt, risers, upAt, corners, dips, hollows, contour };
}

/** A profile from its pieces ({ s0, s1, y0, y1, type }), the flights in whole risers. */
function fromPieces(pieces, L, rest) {
  for (const p of pieces) {
    const n = p.type === 'stair' ? Math.max(1, Math.round(Math.abs(p.y1 - p.y0) / R)) : 0;
    p.risers = Array.from({ length: n }, (_, j) => ({ s: lerp(p.s0, p.s1, (j + 0.5) / n), y0: lerp(p.y0, p.y1, j / n), y1: lerp(p.y0, p.y1, (j + 1) / n) }));
  }
  const pieceAt = (s) => pieces.find((p) => s < p.s1) ?? pieces.at(-1);
  const level = (s) => { const p = pieceAt(s), c = Math.min(L, Math.max(0, s)); return lerp(p.y0, p.y1, (c - p.s0) / (p.s1 - p.s0)); };
  const tread = (s) => { const p = pieceAt(s); let y = p.y0; if (p.type !== 'stair') return level(s); for (const r of p.risers) { if (r.s <= s) y = r.y1; else break; } return y; };
  return { level, tread, pieces, pieceAt, risers: pieces.flatMap((p) => p.risers), ...rest };
}

/**
 * Plans the roads on the hillside `nat(x, z)`.
 * roads: [{ name, points: [{x, z, key}], hw, gmax, passes?, gap?: s from the end of the log crossing's centre, facing?: [m before, m after] the gap whose facing and logs the site builds, rockAt(x, z) }]
 * Returns { roads, designed(x, z), rings, near(x, z, m) }.
 */
export function planRoads({ roads: specs, nat, rockAt = () => 0 }) {
  const roads = [];
  /** The planned road whose tread (x, z) lies on or within `m` of, and where along it. */
  const onRoad = (p, m) => {
    for (const r of roads) for (const q of r.locals(p.x, p.z)) if (q.s >= 0 && q.s <= r.L && Math.abs(q.d) < r.hw + m) return { r, s: q.s };
    return null;
  };
  for (const sp0 of specs) {
    const sp = { ...sp0 };
    let pts = centreline(sp.points, 1, sp.passes ?? 4);
    // A branch begins at the edge of the road it leaves, at that road's level.
    // A tunnel runs from the end of one road to the end of another, at their levels.
    if (sp.tunnel) for (const [end, p] of [['y0', pts[0]], ['y1', pts.at(-1)]]) {
      const [q] = roads.flatMap((r) => [0, r.L].map((s) => ({ r, s, d: Math.hypot(r.xz(s).x - p.x, r.xz(s).z - p.z) }))).sort((a, b) => a.d - b.d);
      if (!(q?.d < 2)) throw new Error(`${sp.name}: no road ends at its mouth (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
      sp[end] = q.r.profile.level(q.s);
    }
    if (!sp.tunnel) for (const end of ['y0', 'y1']) {
      if (end === 'y1') pts.reverse();
      let join = null, last = null, before = null;
      while (pts.length > 4) { const j = onRoad(pts[0], 0.1); if (!j) break; join = j; before = last; last = pts.shift(); }
      if (join) {
        sp[end] = join.r.profile.level(join.s);
        // From within the edge, not from the first whole metre past it: far
        // enough that a branch leaving askew has no gap at its outer corner.
        const inside = -Math.min(0.45, join.r.hw - 0.1);
        const at = (t) => ({ ...pts[0], x: lerp(last.x, pts[0].x, t), z: lerp(last.z, pts[0].z, t) });
        if (before && !onRoad(last, inside)) { pts.unshift(last); last = before; }
        let t0 = 0, t1 = 1;
        for (let k = 0; k < 8; k++) { const t = (t0 + t1) / 2; if (onRoad(at(t), inside)) t0 = t; else t1 = t; }
        const q = at(t0);
        if (Math.hypot(q.x - pts[0].x, q.z - pts[0].z) < 0.3) pts[0] = q; else pts.unshift(q);
      }
      if (end === 'y1') pts.reverse();
    }
    let moved = 0;
    if (sp.shift) { pts = snap(pts, nat, sp.hw, sp.shift, sp.gmax, { holdEnd: !sp.freeEnd, span: sp.span }); moved = pts.moved; const dbg = pts.debug; pts = centreline(pts, 1, 6); pts.snapDebug = dbg; }
    const gapOf = (L) => (sp.gap ? { s0: L - sp.gap - RD.gap / 2, s1: L - sp.gap + RD.gap / 2 } : null);
    const ends = (p, y) => (typeof y === 'function' ? y(p) : y ?? null);
    const build = (p) => { const r = makeRoad(sp.name, p, sp.hw); r.streams = (sp.streams ?? []).map((q) => r.locals(q.x, q.z).sort((a, b) => a.dist - b.dist)[0]?.s).filter((s) => s !== undefined); r.profile = profileOf(r, nat, { gmax: sp.gmax, dip: sp.dip, landing: sp.landing, wallMax: sp.wallMax, openEnd: sp.openEnd, gap: gapOf(r.L), crossing: sp.crossing, bench: sp.bench, tunnel: !!sp.tunnel, y0: ends(p[0], sp.y0), y1: ends(p[p.length - 1], sp.y1) }); return r; };
    let road = build(pts);
    // Gully crossings: the line bends up into each gully it would bridge,
    // and the profile is found again on the new line.
    let bent = 0;
    if (sp.crossings) {
      for (let round = 0; round < 3; round++) {
        const holds = [];
        for (let s = 1; s <= road.L; s += 1) if (road.key(s) !== road.key(s - 1)) holds.push(s);
        const gapAt = sp.gap ? road.L - sp.gap : null;
        const q = intoGullies(road, nat, { holds, keep: (s) => gapAt !== null && Math.abs(s - gapAt) < RD.gap / 2 + 10, ...(sp.crossing ?? {}) });
        if (!q) break;
        bent = Math.max(bent, q.moved);
        road = build(centreline(q, 1, 2));
      }
    }
    road.spec = sp;
    road.paved = (s) => sp.paved?.(road.key(s)) ?? true;
    road.moved = moved;
    road.bent = bent;
    road.snapDebug = pts.snapDebug;
    road.gap = gapOf(road.L);
    const inGap = (s) => road.gap && s > road.gap.s0 && s < road.gap.s1;
    road.inGap = inGap;
    // Under the logs a slot GAP_DROP m deep, level, open downhill where the
    // hill falls below its floor; its ends and uphill side faced in stone
    // (buildRoads), which hide the steps in the ground.
    road.slot = road.gap ? { s0: road.gap.s0 - SLOT, s1: road.gap.s1 + SLOT, floor: road.profile.level((road.gap.s0 + road.gap.s1) / 2) - RD.gapDrop } : null;
    // Walls, per side (1 left, -1 right), every 0.5 m: where the hill beyond
    // the edge falls more than DROP below the level on the downhill side, or
    // more than CAUSEWAY on the uphill side.
    const { level, upAt } = road.profile;
    const n = Math.max(1, Math.ceil(road.L / 0.5));
    const need = { 1: [], '-1': [] };
    for (let k = 0; k <= n; k++) {
      const s = (road.L * k) / n, y = level(s), up = upAt(s);
      for (const sgn of [1, -1]) {
        const q = road.xz(s, sgn * (road.hw + WALL + 0.6));
        // The facing either side of the log crossing is walled on its downhill
        // side for 2.5 m: the abutments the logs rest on.
        // (Where the site builds the facing itself, `facing` m before and after the gap, no wall of the road's.)
        const own = road.gap && sp.facing && sgn !== up && s > road.gap.s0 - sp.facing[0] && s < road.gap.s1 + sp.facing[1];
        const abut = road.gap && sgn !== up && !inGap(s) && Math.min(Math.abs(s - road.gap.s0), Math.abs(s - road.gap.s1)) < 2.5;
        need[sgn].push(!inGap(s) && !own && (abut || nat(q.x, q.z) < y - (sgn === up ? CAUSEWAY : DROP)));
      }
    }
    const clean = (arr, val, min) => {
      for (let i = 0; i <= n;) {
        if (arr[i] !== val) { i++; continue; }
        let j = i; while (j <= n && arr[j] === val) j++;
        if ((j - i) * (road.L / n) < min && i > 0 && j <= n) for (let k = i; k < j; k++) arr[k] = !val;
        i = j;
      }
    };
    road.walls = {};
    for (const sgn of [1, -1]) {
      clean(need[sgn], false, 1.5); clean(need[sgn], true, 1.5);
      const arr = need[sgn];
      road.walls[sgn] = (s) => arr[Math.min(n, Math.max(0, Math.round((s / road.L) * n)))];
    }
    if (sp.tunnel) { road.walls = { 1: () => false, '-1': () => false }; }
    road.rock = (s) => { if (sp.tunnel) return 1; const q = road.xz(s); return rockAt(q.x, q.z); };
    roads.push(road);
  }

  /**
   * The designed ground at (x, z), or null away from the roads: { y, kind }
   * with kind 'tread' (under the paving and steps), 'shoulder', 'wall'
   * (under a wall), 'gap' or 'bank' (cut or fill, or the hillside beside
   * the road), and for banks `cut` (m cut down) and `rock`.
   */
  const designed = (x, z) => {
    let tread = -Infinity, shoulder = -Infinity, verge = -Infinity, wallY = -Infinity, gapY = Infinity, cutY = Infinity, fillY = -Infinity, bore = Infinity, near = false, rock = 0;
    for (const r of roads) {
      const { level, tread: tr, upAt, pieceAt } = r.profile;
      const stairs = (s) => pieceAt(s).type === 'stair';
      for (const q of r.locals(x, z)) {
        if (q.s < -0.4 || q.s > r.L + 0.4) continue;
        const ad = Math.abs(q.d);
        if (ad > r.hw + REACH + WALL) continue;
        const s = Math.min(r.L, Math.max(0, q.s));
        near = true;
        const y = level(s), sgn = q.d > 0 ? 1 : -1, up = upAt(s) === sgn;
        // Under a tunnel's floor and walls the ground lies below the floor: the rock (./road-tunnel.mjs) stands over it.
        if (r.spec.tunnel) { if (q.s >= 0 && q.s <= r.L && ad <= r.hw + BORE) bore = Math.min(bore, nat(x, z), tr(s) - R - 0.15); continue; }
        // The slot under the log crossing: a level floor, open downhill where
        // the hill falls below it; its stone faces stand over the steps.
        if (r.slot && q.s > r.slot.s0 && q.s < r.slot.s1 && !(up && ad > r.hw + SLOT + 0.1)) {
          gapY = Math.min(gapY, Math.min(nat(x, z), r.slot.floor));
          continue;
        }
        const walled = r.walls[sgn](s);
        // (Beside a wall the ground under the paving stays down as well: between a node of it at the road's level and
        // the next one out on the hillside, the ground's triangles would stand as heaped earth in the wall's face.)
        if (ad <= r.hw && !(walled && ad > r.hw + WALL - HEAP)) {
          tread = Math.max(tread, stairs(s) ? tr(s) - R - 0.06 : y - 0.06);
          continue;
        }
        // Under a wall the ground falls to the hillside at once: the wall's
        // body hides the step, and no slope of earth stands in its face.
        if (walled && ad <= r.hw + WALL) { wallY = Math.max(wallY, Math.min(y - 0.06, nat(x, z) - 0.35)); continue; }
        // (On the uphill side the ground stays at the road's level for a cell of it beyond the paving: between a node
        // under the paving and the next one up a steep bank, its triangles would cut over the paving in saw teeth.)
        const sh = walled ? 0 : up ? Math.max(SHOULDER, VERGE) : 0.3;
        const beside = y - (stairs(s) ? R / 2 + 0.02 : 0.02); // beside a flight, under its lower treads
        if (ad <= r.hw + (up ? SHOULDER : 0.3) && !walled) { shoulder = Math.max(shoulder, beside); continue; }
        if (ad <= r.hw + sh) { verge = Math.max(verge, beside); continue; }
        // Banks: a cut face from the shoulder's edge up to the hillside, a
        // fill from the tread's edge down to it. Each takes the hill's own
        // slope plus the height it makes up, spread over BANK m (less in
        // rock), so it meets the hill within a few metres however steep the
        // hill is, and no steeper than its cut or fill slope where the hill
        // lies gentler.
        const t = ad - r.hw - (walled ? WALL : sh);
        const rk = rockAt(x, z), h = nat(x, z);
        const e = r.xz(s, sgn * (r.hw + (walled ? WALL : sh))), he = nat(e.x, e.z);
        const fade = Math.max(0, 1 - t / (rk > 0.5 ? BANK / 2 : BANK));
        const cut = rk > 0.5 ? RD.cut.rock : RD.cut.earth;
        const cy = Math.max(y + t * cut, h - Math.max(0, he - y) * fade);
        if (cy < cutY) { cutY = cy; rock = rk; }
        if (!walled) fillY = Math.max(fillY, Math.min(y - 0.02 - t * RD.fill, h + Math.max(0, y - he) * fade));
      }
    }
    if (!near) return null;
    if (gapY < Infinity && tread === -Infinity) return { y: Math.min(gapY, nat(x, z)), kind: 'gap' };
    if (tread > -Infinity) return { y: tread, kind: 'tread' };
    if (bore < Infinity) return { y: bore, kind: 'bank', cut: Math.max(0, nat(x, z) - bore), fill: 0, rock: 1 };
    if (wallY > -Infinity) return { y: wallY, kind: 'wall' };
    if (shoulder > -Infinity) return { y: shoulder, kind: 'shoulder' };
    const h = nat(x, z);
    if (verge > -Infinity) return { y: verge, kind: 'bank', cut: Math.max(0, h - verge), fill: Math.max(0, verge - h), rock };
    const y = Math.max(fillY, Math.min(h, cutY));
    return { y, kind: 'bank', cut: Math.max(0, h - y), fill: Math.max(0, y - h), rock };
  };

  /** Rings round each road, in pieces of about 40 m (scene x/z), for the ground patch. */
  const rings = [];
  for (const r of roads) {
    const o = r.hw + REACH + WALL;
    for (let a = -1; a < r.L + 1; a += 40) {
      const b = Math.min(r.L + 1, a + 41), left = [], right = [];
      for (let s = a; s <= b + 1e-6; s += Math.min(2, (b - a) / 2)) { left.push(r.xz(s, o)); right.push(r.xz(s, -o)); }
      rings.push([...left, ...right.reverse()]);
    }
  }

  /** Within `m` of a road's tread or walls. */
  const near = (x, z, m = 1) => roads.some((r) => r.locals(x, z).some((q) => q.s > -m && q.s < r.L + m && Math.abs(q.d) < r.hw + WALL + m));
  return { roads, designed, rings, near };
}

/** Stations from s0 to s1 at most 4 m apart. */
const chords = (s0, s1) => { const n = Math.max(1, Math.ceil((s1 - s0) / 4)); return Array.from({ length: n + 1 }, (_, k) => s0 + ((s1 - s0) * k) / n); };

/**
 * A frame for prism() along road r's side sgn through stations S, straight
 * between them: offsets run along each chord's normal and along the mitre
 * at the joints, so each length between two stations is one plane.
 * Returns k => frame(s, o, y) for the length from S[k] to S[k + 1], with
 * `.outward(k)`: that length's outward horizontal direction.
 */
function chordFrame(r, sgn, S) {
  const C = S.map((s) => r.xz(s));
  const N = C.slice(0, -1).map((c, k) => { const dx = C[k + 1].x - c.x, dz = C[k + 1].z - c.z, l = Math.hypot(dx, dz) || 1; return { x: -dz / l, z: dx / l }; });
  const M = C.map((_, k) => {
    const a = N[Math.max(0, k - 1)], b = N[Math.min(N.length - 1, k)], d = 1 + a.x * b.x + a.z * b.z;
    return { x: (a.x + b.x) / Math.max(0.3, d), z: (a.z + b.z) / Math.max(0.3, d) };
  });
  const f = (k) => (s, o, y) => {
    const t = (s - S[k]) / (S[k + 1] - S[k]), oo = sgn * o;
    return [lerp(C[k].x + M[k].x * oo, C[k + 1].x + M[k + 1].x * oo, t), y, lerp(C[k].z + M[k].z * oo, C[k + 1].z + M[k + 1].z * oo, t)];
  };
  f.outward = (k) => ({ x: sgn * N[k].x, z: sgn * N[k].z });
  return f;
}

/**
 * Gives a wall length's faces one normal each: the battered outer face
 * (n ∝ (outward, batter)) and the vertical inner face. The face twists a
 * little where the top climbs along it; averaged normals would follow the
 * twist and turn the masonry pattern's frame (bakedMaterial.js), which
 * smears it across the face.
 */
function flatFaces(g, out, batter) {
  const n = g.attributes.normal.array, l = Math.hypot(1, batter);
  for (let i = 0; i < n.length; i += 3) {
    const h = Math.hypot(n[i], n[i + 2]);
    if (h < 0.3) continue; // top and foot
    const d = (n[i] * out.x + n[i + 2] * out.z) / h;
    if (d > 0.8) { n[i] = out.x / l; n[i + 1] = batter / l; n[i + 2] = out.z / l; }
    else if (d < -0.8) { n[i] = -out.x; n[i + 1] = 0; n[i + 2] = -out.z; }
  }
  return g;
}

/**
 * The built roads seated on the ground as built (`ground(x, z)`; `nat`: the
 * hillside before the roads): { paving, walls: meshes with their stonework's
 * coordinates (RoadMesh), timber: [{ g, colour, entry }] }.
 * `entry(kind, key)` names each piece's feature entry: 'tread', 'riser',
 * 'rockStep', 'drain', 'wall', 'culvert', 'cliff', 'logs'. rand() in 0..1.
 */
export function buildRoads(plan, { ground, nat, rand, entry }) {
  const P = new RoadMesh(), W = new RoadMesh(), timber = [];
  for (const r of plan.roads) {
    const { level, tread, pieces, upAt } = r.profile, hw = r.hw;
    const key = (s) => r.key(s), paved = r.paved;
    const at = (s, o, y) => { const q = r.xz(s, o); return [q.x, y, q.z]; };
    const heading = (s) => { const a = r.xz(s - 0.4), b = r.xz(s + 0.4), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
    /** Unit normal of the side sgn at s, leaning back by `lean`. */
    const side = (s, sgn, lean = 0) => { const h = heading(s), l = Math.hypot(1, lean); return [(-h.z * sgn) / l, lean / l, (h.x * sgn) / l]; };
    const turnOf = (a, b) => { const u = heading(a), v = heading(b); return Math.abs(Math.atan2(u.x * v.z - u.z * v.x, u.x * v.x + u.z * v.z)); };
    /** Stations from a to b: every 2 m, closer where the road turns. */
    const stations = (a, b, most = 2) => {
      let turn = 0;
      const m = Math.max(1, Math.ceil(b - a));
      for (let k = 0; k < m; k++) turn += turnOf(a + ((b - a) * k) / m, a + ((b - a) * (k + 1)) / m);
      const n = Math.max(1, Math.ceil((b - a) / most), Math.ceil(turn / 0.22));
      return Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);
    };
    const footAt = (q) => Math.min(ground(q.x, q.z), nat(q.x, q.z));
    const granite = (k) => scale3(GRANITE, k);
    const surfaceEntry = (s) => entry('tread', key(s));

    // --- Runs of wall, and the pieces cut where one begins or ends ---------
    const n = Math.max(1, Math.ceil(r.L / 0.5)), runs = { 1: [], '-1': [] };
    for (const sgn of [1, -1]) {
      let start = null;
      for (let k = 0; k <= n + 1; k++) {
        const s = (r.L * Math.min(k, n)) / n, on = k <= n && r.walls[sgn](s);
        if (on && start === null) start = s;
        if (!on && start !== null) {
          const a = Math.max(0, start - 0.25), b = Math.min(r.L, (r.L * Math.min(k - 1, n)) / n + 0.25);
          start = null;
          if (b - a >= 0.8) runs[sgn].push([a, b]);
        }
      }
    }
    const walled = (s, sgn) => runs[sgn].some(([a, b]) => s > a && s < b);
    const bounds = [...runs[1], ...runs[-1]].flat();
    if (r.gap) bounds.push(r.gap.s0, r.gap.s1);

    for (const p of pieces) {
      const cuts = [p.s0, ...bounds.filter((b) => b > p.s0 + 0.05 && b < p.s1 - 0.05).sort((a, b) => a - b), p.s1];
      for (let c = 0; c + 1 < cuts.length; c++) {
        const a = cuts[c], b = cuts[c + 1], mid = (a + b) / 2;
        if (b - a < 0.02 || r.inGap(mid)) continue;
        const wl = { 1: walled(mid, 1), '-1': walled(mid, -1) };
        if (p.type === 'stair') { stair(p, a, b, wl); continue; }

        // --- A paved or trodden stretch --------------------------------------
        const id = P.id(surfaceEntry(mid)), u0 = Math.floor(a / TILE_S) * TILE_S;
        const S = stations(a, b);
        let prev = null;
        for (const s of S) {
          const h = heading(s), e = 0.5, g = (level(Math.min(b, s + e)) - level(Math.max(a, s - e))) / (Math.min(b, s + e) - Math.max(a, s - e));
          const nl = Math.hypot(g, 1), nrm = [(-g * h.x) / nl, 1 / nl, (-g * h.z) / nl], y = level(s) + TOP;
          const row = [1, 0, -1].map((k) => {
            const q = hash(`${Math.round(s * 7)},${k},${r.name}`), o = k * (hw + (k && !wl[k] && s > a && s < b ? 0.14 * (q - 0.6) : 0));
            // Worn paler along the middle, where feet fall; greener and darker to the edges.
            const col = paved(s) ? (k ? [0.9, 0.93, 0.84] : [1.05, 1.05, 1.03]).map((f, j) => GRANITE[j] * f * (0.9 + 0.14 * q))
              : (k ? [0.8, 0.86, 0.72] : [1.02, 1.0, 0.97]).map((f, j) => EARTH[j] * f * (0.92 + 0.14 * q));
            return P.vert(at(s, o, y), nrm, col, id, [U(s - u0), U(o + hw + 1), U(k ? 0 : hw), FAR]);
          });
          if (prev) { P.quad(prev[0], prev[1], row[1], row[0]); P.quad(prev[1], prev[2], row[2], row[1]); }
          prev = row;
        }
        for (const sgn of [1, -1]) if (!wl[sgn] && !r.spec.tunnel) kerb(S, sgn, (s) => level(s) + TOP, mid);
      }
    }

    // --- The edge of an unwalled side: a row of set stones down into the ground.
    function kerb(S, sgn, top, mid) {
      const id = W.id(entry('wall', key(mid))), shade = 0.8 + 0.15 * rand();
      const u0 = Math.ceil(S[S.length - 1] / TILE_S + 1) * TILE_S;
      const T = S.map((s, k) => {
        const edge = k > 0 && k < S.length - 1 ? 0.14 * (hash(`${Math.round(s * 7)},${sgn},${r.name}`) - 0.6) : 0;
        const y = top(s), q = r.xz(s, sgn * (hw + 0.12));
        return { s, o: sgn * (hw + edge), y, foot: Math.min(y - 0.22, ground(q.x, q.z) - 0.12) };
      });
      const v0 = Math.floor(Math.min(...T.map((t) => t.foot)) / TILE_V) * TILE_V;
      let prev = null;
      for (const { s, o, y, foot } of T) {
        const nn = side(s, sgn), row = [y, foot].map((yy) => W.vert(at(s, o, yy), nn, granite(shade), id, [U(sgn > 0 ? u0 - s : s - u0 + 4 * TILE_S), Math.min(1599, Math.round((yy - v0) * 100)), FAR, FAR]));
        if (prev) W.quad(prev[0], prev[1], row[1], row[0]);
        prev = row;
      }
    }

    // --- A flight ------------------------------------------------------------
    // Each step a tread and the riser at its nosing, blocks across the road
    // whose ends show on the wall's face; a deep tread is a row of blocks at
    // the nosing and paving (or earth) behind it. The nosings lie a few
    // centimetres askew. On the uphill side a drain with a kerb, where the
    // ground stands at the road.
    function stair(p, a, b, wl) {
      const up = upAt((a + b) / 2), asc = p.y1 >= p.y0;
      const drain = !wl[up] && !r.spec.bench && !r.spec.tunnel;
      const R0 = p.risers.map((q) => q.s).filter((q) => q > a + 0.01 && q < b - 0.01);
      const cuts = [a, ...R0, b];
      const edge = {};
      for (const sgn of [1, -1]) edge[sgn] = wl[sgn] ? hw + WALL + 0.015 : sgn === up && drain ? hw - DRAIN : hw;
      const askew = cuts.map((s, k) => {
        if (k === 0 || k === cuts.length - 1) return { 1: 0, '-1': 0 };
        const m = 0.12 * Math.min(s - cuts[k - 1], cuts[k + 1] - s, 0.7);
        return { 1: m * (2 * rand() - 1), '-1': m * (2 * rand() - 1) };
      });
      const line = (k, y, d = 0) => [1, -1].map((sgn) => at(cuts[k] + askew[k][sgn] + d, sgn * edge[sgn], y));
      const w = edge[1] + edge[-1];
      for (let k = 0; k + 1 < cuts.length; k++) {
        const u = cuts[k], v = cuts[k + 1], mid = (u + v) / 2, y = tread(mid) + TOP, depth = v - u, h = heading(mid);
        const rocky = r.rock(mid) > 0.5, shade = 0.86 + 0.22 * rand(), off = 20 + 200 * rand();
        const step = P.id(entry(r.spec.tunnel ? 'tread' : rocky ? 'rockStep' : 'riser', key(mid)));
        const col = granite((rocky ? 0.82 : 1) * shade), jit = () => 0.012 * (rand() - 0.5);
        // From the nosing back: at the riser of the lower side.
        const nose = asc ? k : k + 1, back = asc ? k + 1 : k, sg = asc ? 1 : -1;
        const hasNose = nose > 0 && nose < cuts.length - 1, hasBack = back > 0 && back < cuts.length - 1;
        const row = depth > 0.75 && hasNose ? 0.36 + 0.06 * rand() : depth; // the nosing's blocks
        const y1 = y + jit(), y2 = y + jit(), up3 = [0, 1, 0];
        if (hasNose || depth <= 0.75) {
          const A = line(nose, y1), B = row < depth ? line(nose, y2, sg * row) : line(back, y2);
          const inner = (d) => U(1 + (hasBack || row < depth ? (row < depth ? 0.6 : Math.max(0, depth - d)) : 1));
          const q = [...A.map((c, i) => P.vert(c, up3, col, step, [U(off + i * w), 0, inner(0), FAR])),
            ...B.map((c, i) => P.vert(c, up3, col, step, [U(off + i * w), U(row), inner(row), FAR]))];
          P.quad(q[0], q[1], q[3], q[2]);
        }
        if (row < depth || (!hasNose && depth > 0.75)) {
          // Behind it, the road's own surface.
          const id = P.id(surfaceEntry(mid)), u0 = Math.floor(u / TILE_S) * TILE_S, from = hasNose ? row : 0;
          const base = paved(mid) ? GRANITE : EARTH, c0 = 0.88 + 0.16 * rand();
          const A = line(nose, y2 - 0.01, sg * from), B = line(back, y2 - 0.01);
          const sA = cuts[nose] + sg * from, sB = cuts[back];
          const q = [[A, sA, 1], [B, sB, 0.8]].flatMap(([C, s, f]) => C.map((c, i) => P.vert(c, up3, scale3(base, c0 * f), id, [U(s - u0), U((i ? -edge[-1] : edge[1]) + hw + 1), U(0.35), FAR])));
          P.quad(q[0], q[1], q[3], q[2]);
        }
        if (hasNose) {
          // The riser under the nosing, down to the tread below.
          const low = tread(cuts[nose] - sg * 0.02) + TOP, nn = [-sg * h.x, 0, -sg * h.z], rise = y1 - low;
          const A = line(nose, y1), B = line(nose, low - 0.03);
          const q = [...A.map((c, i) => P.vert(c, nn, col, step, [U(off + i * w), 0, U(1 + rise), FAR])),
            ...B.map((c, i) => P.vert(c, nn, col, step, [U(off + i * w), U(rise + 0.03), U(1), FAR]))];
          P.quad(q[0], q[1], q[3], q[2]);
        }
        // The blocks' ends.
        for (const sgn of [1, -1]) {
          const low = Math.min(level(u), level(v));
          const ends = [k, k + 1].map((j) => ({ j, s: cuts[j] + askew[j][sgn] }));
          const g0 = Math.min(...ends.map(({ s }) => { const q = r.xz(s, sgn * (edge[sgn] + 0.1)); return ground(q.x, q.z); }));
          const foot = wl[sgn] ? low - R / 2 - 0.12 : sgn === up && drain ? low - R - 0.12 : Math.min(low - R - 0.1, g0 - 0.12);
          const nn = side(mid, sgn), d = Math.abs(y - foot);
          const q = [[y1, 0], [foot, d]].flatMap(([yy, t]) => ends.map(({ s }, i) => P.vert(at(s, sgn * edge[sgn], yy), nn, scale3(col, 0.92), step, [U(off + 30 + i * depth), U(t), U(2), FAR])));
          P.quad(q[0], q[1], q[3], q[2]);
        }
      }
      if (drain) {
        const id = P.id(entry('drain', key((a + b) / 2))), S = stations(a, b);
        let prev = null;
        for (const s of S) {
          const g = (p.y1 - p.y0) / (p.s1 - p.s0), h = heading(s), nl = Math.hypot(g, 1), nrm = [(-g * h.x) / nl, 1 / nl, (-g * h.z) / nl];
          const bed = level(s) - R / 2 - 0.1, top = level(s) + 0.03, inw = side(s, -up), c = granite(0.62), k = granite(0.86);
          const f = (v) => [U(s - Math.floor(a / TILE_S) * TILE_S), U(v), FAR, FAR];
          const rowV = [P.vert(at(s, up * (hw - DRAIN - 0.03), bed), nrm, c, id, f(1)), P.vert(at(s, up * hw, bed), nrm, c, id, f(1.2)),
            P.vert(at(s, up * hw, bed - 0.02), inw, k, id, f(1.2)), P.vert(at(s, up * hw, top), inw, k, id, f(1.5)),
            P.vert(at(s, up * hw, top), nrm, k, id, f(1.5)), P.vert(at(s, up * (hw + 0.16), top), nrm, k, id, f(1.7)),
            P.vert(at(s, up * (hw + 0.16), top), side(s, up), k, id, f(1.7)), P.vert(at(s, up * (hw + 0.16), top - 0.25), side(s, up), k, id, f(2))];
          if (prev) for (const i of [0, 2, 4, 6]) P.quad(prev[i], prev[i + 1], rowV[i + 1], rowV[i]);
          prev = rowV;
        }
      }
    }

    // --- Retaining walls -------------------------------------------------------
    // Dry stone, nearly upright (ROADS.wall.batter), its head level with the
    // road and part of its width; its stones' coordinates run along the road
    // and from level to level of the map, so that its courses lie level.
    let maxH = 0, maxS = 0, wallLen = 0;
    const footOf = (s, sgn) => Math.min(footAt(r.xz(s, sgn * (hw + WALL + 0.3))), footAt(r.xz(s, sgn * (hw + WALL + 0.9)))) - 0.35;
    const wallTop = (s, stairs) => level(s) + (stairs ? -R / 2 - 0.02 : TOP);
    for (const sgn of [1, -1]) for (const [s0, s1] of runs[sgn]) {
      wallLen += s1 - s0;
      const id = W.id(entry('wall', key((s0 + s1) / 2))), shade = 0.8 + 0.12 * rand();
      const colour = (k) => granite(shade * (0.95 + 0.1 * hash(`${k},${r.name}${sgn}`)));
      const face = (s, y, top) => at(s, sgn * (hw + WALL + (top - y) * BATTER), y);
      const parts = pieces.filter((p) => p.s1 > s0 + 0.01 && p.s0 < s1 - 0.01);
      for (const p of parts) {
        const a = Math.max(p.s0, s0), b = Math.min(p.s1, s1), stairs = p.type === 'stair';
        if (r.inGap((a + b) / 2)) continue;
        const S = stations(a, b);
        const T = S.map((s) => ({ s, top: wallTop(s, stairs), foot: Math.min(footOf(s, sgn), wallTop(s, stairs) - 0.4) }));
        for (const t of T) { const h = t.top - t.foot - 0.35; if (h > maxH) { maxH = h; maxS = t.s; } }
        const u0 = Math.ceil(b / TILE_S) * TILE_S, rows = Math.max(1, Math.min(4, Math.ceil(Math.max(...T.map((t) => t.top - t.foot)) / 2.2)));
        // Chunks whose heights fit the coordinate's range (16 m).
        let from = 0;
        while (from < T.length - 1) {
          let to = from + 1, lo = Math.min(T[from].foot, T[to].foot), hi = Math.max(T[from].top, T[to].top);
          while (to + 1 < T.length) {
            const l2 = Math.min(lo, T[to + 1].foot), h2 = Math.max(hi, T[to + 1].top);
            if (h2 - Math.floor(l2 / TILE_V) * TILE_V > 15.9) break;
            lo = l2; hi = h2; to++;
          }
          const v0 = Math.floor(lo / TILE_V) * TILE_V;
          let prev = null;
          for (let k = from; k <= to; k++) {
            const { s, top, foot } = T[k], nn = side(s, sgn, BATTER);
            const row = Array.from({ length: rows + 1 }, (_, j) => {
              const y = top + ((foot - top) * j) / rows;
              return W.vert(face(s, y, top), nn, colour(`${Math.round(s)},${j}`), id, [U(sgn > 0 ? u0 - s : s - Math.floor(a / TILE_S) * TILE_S), Math.min(1599, Math.max(0, Math.round((y - v0) * 100))), FAR, FAR]);
            });
            if (prev) for (let j = 0; j < rows; j++) W.quad(prev[j], prev[j + 1], row[j + 1], row[j]);
            prev = row;
          }
          from = to;
        }
        // Its head, beside a stretch without steps (a flight's treads run over it).
        if (!stairs) {
          let prev = null;
          for (const t of T) {
            const row = [hw - 0.01, hw + WALL].map((o) => W.vert(at(t.s, sgn * o, t.top), [0, 1, 0], colour(`h${Math.round(t.s)}`), id, [FAR >> 1, 0, FAR, FAR]));
            if (prev) W.quad(prev[0], prev[1], row[1], row[0]);
            prev = row;
          }
        }
      }
      // Its ends.
      for (const [s, sg] of [[s0, -1], [s1, 1]]) {
        const p = r.profile.pieceAt(Math.min(r.L, Math.max(0, s - sg * 0.05))), top = wallTop(s, p.type === 'stair'), foot = Math.min(footOf(s, sgn), top - 0.4), h = heading(s), nn = [sg * h.x, 0, sg * h.z];
        const v0 = Math.floor(foot / TILE_V) * TILE_V, c = colour(`e${s}`);
        const q = [[hw - 0.3, top], [hw + WALL, top], [hw + WALL + (top - foot) * BATTER, foot], [hw - 0.3, foot]].map(([o, y]) => W.vert(at(s, sgn * o, y), nn, c, id, [U(5 + o), Math.min(1599, Math.round((y - v0) * 100)), FAR, FAR]));
        W.quad(...q);
      }
    }
    r.stats = { maxWall: maxH, maxWallAt: maxS, wallLength: wallLen };

    // --- Culverts ----------------------------------------------------------------
    // Where both sides are walled (a causeway over a hollow or gully), at the
    // lowest ground; where the road crosses a gully on one wall, at the
    // gully's floor in that wall: a mouth between two jambs under a lintel.
    let run = null;
    const culverts = [];
    for (let s = 0.5; s <= r.L - 0.25; s += 0.25) {
      if (s <= r.L - 0.5 && r.walls[1](s) && r.walls[-1](s) && !r.inGap(s)) {
        const a = r.xz(s, hw + WALL + 0.6), b = r.xz(s, -(hw + WALL + 0.6)), low = Math.min(ground(a.x, a.z), ground(b.x, b.z));
        if (!run || low < run.low) run = { s, low, start: run?.start ?? s };
      } else if (run) { if (s - run.start > 1.5) culverts.push({ s: run.s, sides: [1, -1] }); run = null; }
    }
    // The gullies the road crosses: the hillside's own lowest places along it.
    for (const ds of [...r.streams, ...r.profile.hollows]) {
      const dn = -upAt(ds);
      if (r.walls[dn](ds) && !culverts.some((c) => Math.abs(c.s - ds) < 8)) culverts.push({ s: ds, sides: r.walls[-dn](ds) ? [1, -1] : [dn] });
    }
    let mouths = 0;
    for (const { s, sides } of culverts) for (const sgn of sides) {
      const p = r.profile.pieceAt(s), top = wallTop(s, p.type === 'stair');
      const y0 = footOf(s, sgn) + 0.37, y1 = y0 + 0.42, o = (y) => hw + WALL + (top - y) * BATTER;
      if (y1 + 0.2 > top - 0.05) continue;
      mouths++;
      const id = W.id(entry('culvert', key(s))), nn = side(s, sgn, BATTER);
      const box = (a, b, lo, hi, proud, c) => {
        // A block set in the face: its front, and the sides and top that stand before it.
        const f = [[a, hi], [b, hi], [b, lo], [a, lo]].map(([t, y]) => at(t, sgn * (o(y) + proud), y)), g = [[a, hi], [b, hi], [b, lo], [a, lo]].map(([t, y]) => at(t, sgn * (o(y) - 0.05), y));
        const fc = (i) => [U(10 + (i === 1 || i === 2 ? b - a : 0)), Math.round((i > 1 ? 0 : hi - lo) * 100), FAR, FAR];
        W.quad(...f.map((q, i) => W.vert(q, nn, c, id, fc(i))));
        if (proud < 0.03) return;
        const h = heading(s), caps = [[0, 1, [0, 1, 0]], [1, 2, [h.x, 0, h.z]], [3, 0, [-h.x, 0, -h.z]]];
        for (const [i, j, m] of caps) W.quad(...[f[i], f[j], g[j], g[i]].map((q) => W.vert(q, m, c, id, fc(0))));
      };
      box(s - 0.2, s + 0.2, y0, y1, 0.02, [0.012, 0.011, 0.01]);
      box(s - 0.42, s - 0.2, y0 - 0.3, y1, 0.05, granite(0.88));
      box(s + 0.2, s + 0.42, y0 - 0.3, y1, 0.05, granite(0.94));
      box(s - 0.5, s + 0.5, y1, y1 + 0.2, 0.08, granite(1));
    }
    r.stats.culverts = mouths;

    // --- The log crossing ----------------------------------------------------------
    if (r.gap && !r.spec.facing) {
      const y = level((r.gap.s0 + r.gap.s1) / 2), up = upAt((r.gap.s0 + r.gap.s1) / 2), foot = () => r.slot.floor - 0.4;
      const frame = (s, o, yy) => { const q = r.xz(s, o); return [q.x, yy, q.z]; };
      // The facing's ends, across the road and its wall, under the tread
      // back to past the slot's end; and the rock face on the uphill side,
      // standing a little above the road.
      const ends = [[r.slot.s0 - 1.1, r.gap.s0], [r.gap.s1, Math.min(r.L + 1.5, r.slot.s1 + 1.1)]];
      for (const [a, b] of ends) {
        const S = chords(a, b), f = chordFrame(r, up, S);
        // Under the landing just below its paving; beyond, below the steps.
        const top = (s) => (s > r.gap.s0 - LAND_GAP - 0.01 && s < r.gap.s1 + LAND_GAP + 0.01 ? y - 0.06 : tread(s) - R - 0.13);
        for (let k = 0; k + 1 < S.length; k++) W.solid(prism(S[k], S[k + 1], { frame: f(k), foot, top, outer: () => r.hw + SLOT + 0.6, inner: () => -(r.hw + WALL + 0.3), step: 1, rise: 1.6 }), granite(0.84), entry('wall', key(a)));
      }
      {
        const S = chords(r.gap.s0 - 0.05, r.gap.s1 + 0.05), f = chordFrame(r, up, S);
        // Its top with the bank behind it, up to 2 m above the road.
        const top = (s) => { const q = r.xz(s, up * (r.hw + SLOT + 0.3)); return Math.max(y + 0.05, Math.min(y + 2, ground(q.x, q.z))); };
        for (let k = 0; k + 1 < S.length; k++) W.solid(flatFaces(prism(S[k], S[k + 1], { frame: f(k), foot, top, outer: () => r.hw + SLOT + 1.3, inner: () => r.hw + 0.05, step: 1, rise: 1.2 }), f.outward(k), 0), granite(0.8), entry('cliff', key(r.gap.s0)));
      }
      for (const o of [-0.35, 0, 0.35].slice(0, r.hw > 0.5 ? 3 : 2)) {
        const g = prism(r.gap.s0 - 0.7, r.gap.s1 + 0.7, { frame, foot: () => y - 0.26, top: () => y - 0.01, outer: () => o + 0.13, inner: () => o - 0.13, step: 1e9, rise: 1 });
        timber.push({ g, colour: scale3(TIMBER, 0.85 + 0.3 * rand()), entry: entry('logs', key(r.gap.s0)) });
      }
    }
  }
  return { paving: P, walls: W, timber };
}

/**
 * A mesh whose vertices carry their stonework's own coordinates (`facing`,
 * tools/bake.mjs; ./masonry.mjs has the same coordinates for walls it finds
 * itself): four 16-bit numbers a vertex, for walls the metres along (over
 * S_UNIT) and up (cm), for steps as ./masonry.mjs's stepCoords, for the
 * road's surface the metres along, across and to its edge.
 */
export class RoadMesh {
  constructor() { this.pos = []; this.nor = []; this.alb = []; this.ids = []; this.fac = []; this.idx = []; this.keys = [null]; this.byKey = new Map(); }
  id(entry) { if (!this.byKey.has(entry.key)) { this.byKey.set(entry.key, this.keys.length); this.keys.push(entry); } return this.byKey.get(entry.key); }
  vert(p, n, c, id, f) { this.pos.push(...p); this.nor.push(...n); this.alb.push(...c); this.ids.push(id); this.fac.push(...f); return this.ids.length - 1; }
  /** The triangle turned to face its vertices' normals; none where it has no area. */
  tri(a, b, c) {
    const { pos: P, nor: N } = this, e = (i, j, k) => P[j * 3 + k] - P[i * 3 + k];
    const nx = e(a, b, 1) * e(a, c, 2) - e(a, b, 2) * e(a, c, 1), ny = e(a, b, 2) * e(a, c, 0) - e(a, b, 0) * e(a, c, 2), nz = e(a, b, 0) * e(a, c, 1) - e(a, b, 1) * e(a, c, 0);
    if (Math.hypot(nx, ny, nz) < 1e-7) return;
    if (nx * N[a * 3] + ny * N[a * 3 + 1] + nz * N[a * 3 + 2] >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /** A solid's faces as they are, their stones laid along each face from the scene's axes. */
  solid(g, colour, entry) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, base = this.ids.length, id = this.id(entry);
    let lo = Infinity;
    for (let i = 1; i < p.length; i += 3) lo = Math.min(lo, p[i]);
    lo = Math.floor(lo / TILE_V) * TILE_V;
    for (let i = 0; i < p.length; i += 3) {
      const h = Math.hypot(n[i], n[i + 2]) || 1, u = (-n[i + 2] * (p[i] - p[0]) + n[i] * (p[i + 2] - p[2])) / h;
      this.vert([p[i], p[i + 1], p[i + 2]], [n[i], n[i + 1], n[i + 2]], colour, id, [U(u + 48), Math.min(1599, Math.max(0, Math.round((p[i + 1] - lo) * 100))), FAR, FAR]);
    }
    const I = g.index ? g.index.array : Array.from({ length: p.length / 3 }, (_, i) => i);
    for (const i of I) this.idx.push(base + i);
  }
  /** { geometry, albedo, features, facing }, or null if empty. */
  part() {
    if (!this.idx.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    return { geometry, albedo: new Float32Array(this.alb), features: { keys: this.keys, ids: Uint16Array.from(this.ids) }, facing: Uint16Array.from(this.fac) };
  }
}

/**
 * Collects pieces into one geometry with albedo and feature ids; a piece
 * with `side` takes that entry on its faces that are not level (the risers
 * and ends of a step).
 */
export function gather(items) {
  const keys = [null], index = new Map([['', 0]]);
  const id = (k) => { const s = k === null ? '' : k.key; if (!index.has(s)) { index.set(s, keys.length); keys.push(k); } return index.get(s); };
  if (!items.length) return null;
  const geometry = mergeGeometries(items.map(({ g }) => {
    const c = new THREE.BufferGeometry();
    c.setAttribute('position', g.attributes.position);
    c.setAttribute('normal', g.attributes.normal);
    if (g.index) c.setIndex(g.index);
    else c.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    return c;
  }));
  const n = geometry.attributes.position.count, p = geometry.attributes.position.array, nor = geometry.attributes.normal.array;
  const albedo = new Float32Array(n * 3), ids = new Uint16Array(n);
  let o = 0;
  for (const it of items) {
    const m = it.g.attributes.position.count, main = id(it.entry), side = it.side ? id(it.side) : main;
    for (let i = o; i < o + m; i++) {
      albedo.set(typeof it.colour === 'function' ? it.colour(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], i - o) : it.colour, i * 3);
      ids[i] = nor[i * 3 + 1] > 0.7 ? main : side;
    }
    o += m;
  }
  return { geometry, albedo, features: { keys, ids } };
}

/**
 * The ground patch for the roads (./patch.mjs): rings and designed levels
 * from the plan; `skip(x, z)` for cells another mesh covers.
 */
/**
 * The colour of the road's ground at (x, z) where the plan designs it (L,
 * plan.designed) over the terrain's own albedo (`base`), weighted by w: {
 * albedo, id } with id 0 hillside, 1 tread or shoulder, 2 bank, 3 gap.
 */
export function roadColour(base, x, z, L, w = 1) {
  if (!L) return { albedo: base, id: 0 };
  const jit = 0.9 + 0.2 * hash(`${Math.round(x * 2)},${Math.round(z * 2)}`);
  if (L.kind === 'tread' || L.kind === 'wall') return { albedo: mix3(base, scale3(EARTH, 0.8 * jit), w), id: 1 };
  // The notch under the log crossing: broken granite.
  if (L.kind === 'gap') return { albedo: mix3(base, scale3(GRANITE, 0.6 * jit), w), id: 3 };
  if (L.kind === 'shoulder') return { albedo: mix3(base, scale3(EARTH, 0.9 * jit), 0.75 * w), id: 1 };
  // Banks: the hillside's own cover, kept clear and worn where cut deep,
  // grassed over where filled.
  const cut = smooth(L.cut / 1.2) * (L.rock > 0.5 ? 0.12 : 0.3), fill = smooth(L.fill / 0.8) * 0.1;
  return { albedo: mix3(base, scale3(EARTH, 0.75 * jit), (cut + fill) * w), id: L.cut > 0.1 || L.fill > 0.1 ? 2 : 0 };
}

export function roadGround(plan, { terrain, nat, skip, entries }) {
  const colour = (x, z, L, w) => roadColour(terrain.albedoAt(x, z, NEAR.step, true), x, z, L, w);
  const patch = groundPatch({ terrain, rings: plan.rings, margin: 4, step: 0.75, edge: 3.5, designed: plan.designed, natural: nat, colour, skip, relax: 3 });
  return { ...patch, features: { keys: entries, ids: patch.ids } };
}
