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
import { ROADS, TOWN, MP_TERRACES, values } from '../../src/shared/params/index.js';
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
const BAND_UP = 1.0, BAND_DOWN = 1.2, DIP = 8, DIP_MAX = 4, CREST_MAX = 3;
const GRANITE = values(MP_TERRACES).albedo.granite;
const EARTH = values(TOWN).albedo.earth;
const TIMBER = [0.11, 0.075, 0.045];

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
 * Where the hill along a traced line climbs steeper than `g` (a face drawn
 * steeper by the elevation model than the line's own turns can take), the
 * line is walked again up the face in legs across it at `g`, turning back
 * `half` m either side of the traced line: switchbacks, as the Inca built
 * on faces too steep for one flight. Elsewhere it keeps the traced line.
 */
function zigzag(pts, nat, { g, half = 7, spacing = 5 }) {
  // The traced line's own turns smoothed out (σ ≈ 7 m): the axis the legs
  // cross, each leg at most this far from the next along it.
  const axis = makeRoad('axis', centreline(pts, 1, 80), 0), L = axis.L;
  const at = (q) => nat(q.x, q.z);
  const climb = (s) => (at(axis.xz(s + 4)) - at(axis.xz(s - 4))) / 8;
  const grad = (x, z) => ({ x: (nat(x + 1, z) - nat(x - 1, z)) / 2, z: (nat(x, z + 1) - nat(x, z - 1)) / 2 });
  const STEP = 0.5;
  let p = axis.xz(0), s = 0, side = 1;
  const out = [{ x: p.x, z: p.z, key: axis.key(0) }];
  for (let guard = 0; guard < 40000 && s < L - 1; guard++) {
    const c = axis.xz(s), f = axis.xz(s + 1);
    const al = Math.hypot(f.x - c.x, f.z - c.z) || 1, ax = (f.x - c.x) / al, az = (f.z - c.z) / al;
    const nx = -az, nz = ax;
    const o = (p.x - c.x) * nx + (p.z - c.z) * nz;
    const sign = Math.sign(climb(s)) || 1;
    let dx = ax - nx * o * 0.3, dz = az - nz * o * 0.3;
    if (Math.abs(climb(s)) > g) {
      // Legs shorten towards the end, so the last comes back to the line,
      // and turn less across it, so they stay `spacing` apart.
      const reach = Math.max(1, Math.min(half, 0.6 * (L - s)));
      if (o * side > reach) side = -side;
      const thMax = Math.atan2(2 * reach, spacing);
      const G = grad(p.x, p.z);
      const dir = (th) => ({ x: Math.cos(th) * ax + side * Math.sin(th) * nx, z: Math.cos(th) * az + side * Math.sin(th) * nz });
      const over = (th) => { const u = dir(th); return sign * (G.x * u.x + G.z * u.z) - g; };
      let lo = 0, hi = thMax;
      if (over(hi) < 0) for (let it = 0; it < 30; it++) { const m = (lo + hi) / 2; if (over(m) > 0) lo = m; else hi = m; }
      ({ x: dx, z: dz } = dir(hi));
    }
    const l = Math.hypot(dx, dz) || 1;
    p = { x: p.x + (dx / l) * STEP, z: p.z + (dz / l) * STEP };
    // The axis station nearest the walker, searched a little either way.
    let best = s, bd = Infinity;
    for (let t = Math.max(0, s - 1); t <= Math.min(L, s + 2); t += 0.1) { const q = axis.xz(t), d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = t; } }
    s = Math.max(s, best);
    out.push({ x: p.x, z: p.z, key: axis.key(s) });
  }
  const e = pts[pts.length - 1];
  out.push({ x: e.x, z: e.z, key: e.key });
  return out;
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
function profileOf(road, nat, { gmax, flight = RD.flight, y0 = null, y1 = null, dip = DIP, landing: LAND = LANDING, wallMax = WALL_MAX, openEnd = false, gap = null, crossing = null }) {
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
  // The hillside at the uphill half of the tread, averaged over ±4 m.
  const raw = [];
  for (let k = 0; k <= ns; k++) {
    const s = (L * k) / ns, q = road.xz(s, upArr[k] * hw * 0.6);
    raw.push(nat(q.x, q.z));
  }
  const target = raw.map((_, k) => { let a = 0, c = 0; for (let j = Math.max(0, k - 2); j <= Math.min(ns, k + 2); j++) { a += raw[j]; c++; } return a / c; });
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
  const upper = target.map((y, k) => Math.min(foot[k] + Math.min(wallMax, dipAt(k) ? crossWall : WALL_MAX) - 0.5, y + (dipAt(k) ? crossFill + 1 : DIP_MAX), Math.max(y + BAND_UP, closed[k] + 0.3)));
  const lower = target.map((y, k) => Math.min(upper[k], Math.max(y - CREST_MAX, Math.min(y - BAND_DOWN, opened[k] - 0.3))));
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
  road.debug = { target, upper, lower, string, S, Y, foot };
  return { level, tread, pieces, pieceAt, risers, upAt, corners, dips, contour };
}

/**
 * Plans the roads on the hillside `nat(x, z)`.
 * roads: [{ name, points: [{x, z, key}], hw, gmax, passes?, gap?: s from the end of the log crossing's centre, rockAt(x, z) }]
 * Returns { roads, designed(x, z), rings, near(x, z, m) }.
 */
export function planRoads({ roads: specs, nat, rockAt = () => 0 }) {
  const roads = specs.map((sp) => {
    let pts = centreline(sp.points, 1, sp.passes ?? 4);
    let moved = 0;
    if (sp.zigzag) pts = centreline(zigzag(pts, nat, sp.zigzag), 1, 3);
    if (sp.shift) { pts = snap(pts, nat, sp.hw, sp.shift, sp.gmax, { holdEnd: !sp.freeEnd, span: sp.span }); moved = pts.moved; const dbg = pts.debug; pts = centreline(pts, 1, 6); pts.snapDebug = dbg; }
    const gapOf = (L) => (sp.gap ? { s0: L - sp.gap - RD.gap / 2, s1: L - sp.gap + RD.gap / 2 } : null);
    const build = (p) => { const r = makeRoad(sp.name, p, sp.hw); r.profile = profileOf(r, nat, { gmax: sp.gmax, dip: sp.dip, landing: sp.landing, wallMax: sp.wallMax, openEnd: sp.openEnd, gap: gapOf(r.L), crossing: sp.crossing }); return r; };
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
        const abut = road.gap && sgn !== up && !inGap(s) && Math.min(Math.abs(s - road.gap.s0), Math.abs(s - road.gap.s1)) < 2.5;
        need[sgn].push(!inGap(s) && (abut || nat(q.x, q.z) < y - (sgn === up ? CAUSEWAY : DROP)));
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
    road.rock = (s) => { const q = road.xz(s); return rockAt(q.x, q.z); };
    return road;
  });

  /**
   * The designed ground at (x, z), or null away from the roads: { y, kind }
   * with kind 'tread' (under the paving and steps), 'shoulder', 'wall'
   * (under a wall), 'gap' or 'bank' (cut or fill, or the hillside beside
   * the road), and for banks `cut` (m cut down) and `rock`.
   */
  const designed = (x, z) => {
    let tread = -Infinity, shoulder = -Infinity, wallY = -Infinity, gapY = Infinity, cutY = Infinity, fillY = -Infinity, near = false, rock = 0;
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
        // The slot under the log crossing: a level floor, open downhill where
        // the hill falls below it; its stone faces stand over the steps.
        if (r.slot && q.s > r.slot.s0 && q.s < r.slot.s1 && !(up && ad > r.hw + SLOT + 0.1)) {
          gapY = Math.min(gapY, Math.min(nat(x, z), r.slot.floor));
          continue;
        }
        if (ad <= r.hw) {
          tread = Math.max(tread, stairs(s) ? tr(s) - R - 0.06 : y - 0.04);
          continue;
        }
        const walled = r.walls[sgn](s);
        // Under a wall the ground falls to the hillside at once: the wall's
        // body hides the step, and no slope of earth stands in its face.
        if (walled && ad <= r.hw + WALL) { wallY = Math.max(wallY, Math.min(y - 0.06, nat(x, z) - 0.35)); continue; }
        const sh = walled ? 0 : up ? SHOULDER : 0.3;
        if (ad <= r.hw + sh) { shoulder = Math.max(shoulder, y - 0.02); continue; }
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
    if (wallY > -Infinity) return { y: wallY, kind: 'wall' };
    if (shoulder > -Infinity) return { y: shoulder, kind: 'shoulder' };
    const h = nat(x, z);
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
 * The built roads seated on the ground as built (`ground(x, z)`):
 * { paving: [{ g, colour, entry, side? }], walls: [...], timber: [...] }
 * where `entry(kind)` names each piece's feature entry: 'tread', 'riser',
 * 'rockStep', 'drain', 'wall', 'culvert', 'logs'. rand() in 0..1.
 */
export function buildRoads(plan, { ground, nat, rand, entry }) {
  const out = { paving: [], walls: [], timber: [] };
  for (const r of plan.roads) {
    const { level, tread, pieces, pieceAt, upAt } = r.profile;
    const hw = r.hw;
    const key = (s) => r.key(s);
    const frame = (sgn) => (s, o, y) => { const q = r.xz(s, sgn * o); return [q.x, y, q.z]; };
    const block = (sgn, s0, s1, o0, o1, foot, top, step = 1e9, rise = 1) => prism(s0, s1, {
      frame: (s, o, y) => frame(sgn)(s, (o0 + o1) / 2 + o, y), foot, top,
      outer: () => (o1 - o0) / 2, inner: () => -(o1 - o0) / 2, step, rise });
    const footAt = (q) => Math.min(ground(q.x, q.z), nat(q.x, q.z));
    const granite = (k) => scale3(GRANITE, k);

    // --- Treads -----------------------------------------------------------
    for (const p of pieces) {
      const spans = r.gap && p.s1 > r.gap.s0 && p.s0 < r.gap.s1 ? [[p.s0, Math.min(p.s1, r.gap.s0)], [Math.max(p.s0, r.gap.s1), p.s1]].filter(([u, v]) => v - u > 0.05) : [[p.s0, p.s1]];
      for (const [s0, s1] of spans) {
        if (p.type !== 'stair') {
          // A paved slope or landing: a strip across the tread, its edges turned down.
          // Worn paler along the middle, where feet fall, and greened toward
          // the edges, where moss and soil hold in the joints.
          const g = ribbon(r, s0, s1, level), across = g.userData.across;
          out.paving.push({ g, colour: (x, y, z, k) => {
            const c = scale3(GRANITE, 0.82 + 0.2 * hash(`${Math.round(x * 3)},${Math.round(z * 3)}`)), e = across[k];
            return [c[0] * (1.07 - 0.15 * e), c[1] * (1.07 - 0.12 * e), c[2] * (1.07 - 0.2 * e)];
          }, entry: entry('tread', key((s0 + s1) / 2)) });
          continue;
        }
        // A stair: one slab a tread, from riser to riser, its top paved and
        // its front the riser; on rock, cut in the rock. The uphill edge
        // leaves room for the drain.
        const up = upAt((s0 + s1) / 2);
        const cuts = [s0, ...p.risers.map((x) => x.s).filter((c) => c > s0 + 0.01 && c < s1 - 0.01), s1];
        // Where the ground beside the stair lies below its steps (a fill
        // bank), each step's stone goes down to it: the flight's side is
        // the steps' stepped ends, not their undersides.
        const side = (s) => Math.min(...[1, -1].map((g) => { const q = r.xz(s, g * (hw + 0.1)); return ground(q.x, q.z); })) - 0.15;
        for (let i = 0; i + 1 < cuts.length; i++) {
          const u = cuts[i], v = cuts[i + 1], y = tread((u + v) / 2);
          const rocky = r.rock((u + v) / 2) > 0.5;
          const sf = Math.min(side(u), side(v));
          const g = block(-up, u - 0.01, v + 0.01, -hw + DRAIN, hw, () => Math.min(y - R - 0.12, sf), () => y, v - u > 1.5 ? 0.75 : 1e9);
          const shade = 0.85 + 0.25 * rand();
          out.paving.push({ g, colour: granite(rocky ? 0.8 * shade : shade), entry: entry(rocky ? 'rockStep' : 'tread', key((u + v) / 2)), side: entry(rocky ? 'rockStep' : 'riser', key((u + v) / 2)) });
        }
        // The drain: a stone bed along the uphill edge, falling with the flight.
        out.paving.push({ g: block(up, s0, s1, hw - DRAIN, hw + 0.04, (s) => Math.min(level(s) - 0.35, side(s)), (s) => level(s) - 0.1, 0.5, 1), colour: granite(0.75), entry: entry('drain', key((s0 + s1) / 2)) });
      }
    }

    // --- Retaining walls ----------------------------------------------------
    // Along each side that needs one, battered, the top a little above the
    // road's level; thicker where high.
    const n = Math.max(1, Math.ceil(r.L / 0.5));
    let maxH = 0, maxS = 0, wallLen = 0;
    for (const sgn of [1, -1]) {
      let start = null;
      for (let k = 0; k <= n + 1; k++) {
        const s = (r.L * Math.min(k, n)) / n;
        const on = k <= n && r.walls[sgn](s);
        if (on && start === null) start = s;
        if ((!on || k > n) && start !== null) {
          const s0 = Math.max(0, start - 0.25), s1 = Math.min(r.L, (r.L * Math.min(k - 1, n)) / n + 0.25);
          start = null;
          if (s1 - s0 < 0.8) continue;
          const shade = 0.82 + 0.12 * rand();
          const foot = (s) => Math.min(footAt(r.xz(s, sgn * (hw + WALL + 0.3))), footAt(r.xz(s, sgn * (hw + WALL + 0.9)))) - 0.35;
          // The top at the tread's level; on a stair just below the lowest
          // tread of each step, so the steps stand proud of it and no lip of
          // it shades their treads.
          const top = (s) => level(s) + (pieceAt(s).type === 'stair' ? -R / 2 - 0.03 : 0.06);
          const extra = (s) => Math.min(0.6, 0.12 * Math.max(0, top(s) - foot(s) - 2));
          const face = (s, y) => hw + WALL + extra(s) + (top(s) - y) * BATTER;
          for (let s = s0; s < s1; s += 0.5) { const h = top(s) - foot(s) - 0.35; if (h > maxH) { maxH = h; maxS = s; } }
          wallLen += s1 - s0;
          // Set out in straight lengths of up to 4 m, mitred at the joints:
          // each length is one plane, the masonry pattern's frame (a face
          // bent along the curve would smear it).
          const S = chords(s0, s1), f = chordFrame(r, sgn, S);
          const g = mergeGeometries(S.slice(0, -1).map((a, k) => flatFaces(prism(a, S[k + 1], { frame: f(k), foot, top, outer: face, inner: () => hw - 0.08, step: 1, rise: 1.2 }), f.outward(k), BATTER)));
          out.walls.push({ g, colour: granite(shade * 0.92), entry: entry('wall', key((s0 + s1) / 2)) });
        }
      }
    }
    r.stats = { maxWall: maxH, maxWallAt: maxS, wallLength: wallLen };

    // --- Culverts -----------------------------------------------------------
    // Where both sides are walled (a causeway over a hollow or gully), at
    // the lowest ground: a dark mouth under a lintel in each face; where
    // the road steps down across a gully on one wall, at the gully's floor,
    // its mouth in that wall.
    let run = null;
    const culverts = [];
    for (let s = 0.5; s <= r.L - 0.5 + 0.25; s += 0.25) {
      const both = s <= r.L - 0.5 && r.walls[1](s) && r.walls[-1](s);
      if (both) {
        const a = r.xz(s, hw + WALL + 0.6), b = r.xz(s, -(hw + WALL + 0.6));
        const low = Math.min(ground(a.x, a.z), ground(b.x, b.z));
        if (!run || low < run.low) run = { s, low, start: run?.start ?? s };
      } else if (run) { if (s - run.start > 1.5) culverts.push(run.s); run = null; }
    }
    const mouths = culverts.map((cs) => ({ cs, sides: [1, -1] }));
    for (const ds of r.profile.dips) {
      const dn = -upAt(ds);
      if (r.walls[dn](ds) && !culverts.some((c) => Math.abs(c - ds) < 3)) { mouths.push({ cs: ds, sides: [dn] }); culverts.push(ds); }
    }
    for (const { cs, sides } of mouths) {
      for (const sgn of sides) {
        const q = r.xz(cs, sgn * (hw + WALL + 0.6)), y0 = footAt(q) + 0.37, y1 = y0 + 0.4;
        // The wall's face as built: its foot below the hill, thickened when tall.
        const top = level(cs) + 0.06, wf = Math.min(footAt(r.xz(cs, sgn * (hw + WALL + 0.3))), footAt(r.xz(cs, sgn * (hw + WALL + 0.9)))) - 0.35;
        const ex = Math.min(0.6, 0.12 * Math.max(0, top - wf - 2)), f = (y) => hw + WALL + ex + (top - y) * BATTER;
        if (y1 + 0.16 > top - 0.05) continue;
        out.walls.push({ g: block(sgn, cs - 0.2, cs + 0.2, f(y0) - 0.02, f(y0) + 0.03, () => y0, () => y1), colour: [0.012, 0.011, 0.01], entry: entry('culvert', key(cs)) });
        out.walls.push({ g: block(sgn, cs - 0.38, cs + 0.38, f(y1) - 0.1, f(y1) + 0.08, () => y1, () => y1 + 0.16), colour: granite(0.95), entry: entry('culvert', key(cs)) });
      }
    }
    r.stats.culverts = culverts.length;

    // --- The log crossing ---------------------------------------------------
    if (r.gap) {
      const y = level((r.gap.s0 + r.gap.s1) / 2), up = upAt((r.gap.s0 + r.gap.s1) / 2), foot = () => r.slot.floor - 0.4;
      // The facing's ends, across the road and its wall, under the tread
      // back to past the slot's end; and the rock face on the uphill side,
      // standing a little above the road.
      const ends = [[r.slot.s0 - 1.1, r.gap.s0], [r.gap.s1, Math.min(r.L + 1.5, r.slot.s1 + 1.1)]];
      for (const [a, b] of ends) {
        const S = chords(a, b), f = chordFrame(r, up, S);
        // Under the landing just below its paving; beyond, below the steps.
        const top = (s) => (s > r.gap.s0 - LAND_GAP - 0.01 && s < r.gap.s1 + LAND_GAP + 0.01 ? y - 0.06 : tread(s) - R - 0.13);
        const g = mergeGeometries(S.slice(0, -1).map((u, k) => prism(u, S[k + 1], { frame: f(k), foot, top, outer: () => r.hw + SLOT + 0.6, inner: () => -(r.hw + WALL + 0.3), step: 0.25, rise: 1.2 })));
        out.walls.push({ g, colour: granite(0.84), entry: entry('wall', key(a)) });
      }
      {
        const S = chords(r.gap.s0 - 0.05, r.gap.s1 + 0.05), f = chordFrame(r, up, S);
        // Its top with the bank behind it, up to 2 m above the road.
        const top = (s) => { const q = r.xz(s, up * (r.hw + SLOT + 0.3)); return Math.max(y + 0.05, Math.min(y + 2, ground(q.x, q.z))); };
        const g = mergeGeometries(S.slice(0, -1).map((u, k) => flatFaces(prism(u, S[k + 1], { frame: f(k), foot, top, outer: () => r.hw + SLOT + 1.3, inner: () => r.hw + 0.05, step: 1, rise: 1.2 }), f.outward(k), 0)));
        out.walls.push({ g, colour: granite(0.8), entry: entry('cliff', key(r.gap.s0)) });
      }
      for (const o of [-0.35, 0, 0.35].slice(0, r.hw > 0.5 ? 3 : 2)) {
        const g = prism(r.gap.s0 - 0.7, r.gap.s1 + 0.7, { frame: frame(1), foot: () => y - 0.26, top: () => y - 0.01, outer: () => o + 0.13, inner: () => o - 0.13, step: 1e9, rise: 1 });
        out.timber.push({ g, colour: scale3(TIMBER, 0.85 + 0.3 * rand()), entry: entry('logs', key(r.gap.s0)) });
      }
    }
  }
  return out;
}

/** A paved strip along a road from s0 to s1 at level(s) + 3 cm, its edges turned 12 cm down (own vertices). */
function ribbon(r, s0, s1, level) {
  const n = Math.max(1, Math.ceil((s1 - s0) / 0.75));
  const pos = [], idx = [];
  // Rows of vertices along the strip: the tread (three across), and each
  // edge's face (top and bottom).
  const rows = [[[-r.hw, 0], [0, 0], [r.hw, 0]], [[-r.hw, -0.12], [-r.hw, 0]], [[r.hw, 0], [r.hw, -0.12]]];
  const across = [];
  for (const row of rows) {
    const base = pos.length / 3, m = row.length;
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n, y = level(s) + 0.03;
      for (const [o, dy] of row) { const q = r.xz(s, o); pos.push(q.x, y + dy, q.z); across.push(Math.abs(o) / r.hw); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j + 1 < m; j++) {
      const a = base + i * m + j, b = a + 1, c = a + m, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // The tread faces up, the edges outwards: flip if the strip came out the other way.
  const nor = g.attributes.normal.array;
  if (nor[1] < 0) {
    const I = g.index.array;
    for (let t = 0; t < I.length; t += 3) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; }
    g.computeVertexNormals();
  }
  g.userData.across = across; // per vertex, |offset| / half-width
  return g;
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
