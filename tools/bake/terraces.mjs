// A general builder for terraced ground: many traced retaining walls (each a
// polyline with its terrace on the left), stairs and level pads, over a
// hillside given by the terrain's ground. Machu Picchu's llaqta uses it
// (./parts/llaqta.mjs); the Pumatallis (./parts/pumatallis.mjs) predates it
// and keeps its own flight frame, but shares the ground patch (./patch.mjs),
// the stone shapes (./temple/stone.mjs) and the helpers below.
//
// 1. Walls. Traced ways that meet end to start are joined; short gaps to a
//    neighbouring wall are closed. Each joined line is cut into runs: level
//    runs (terrace walls, along the contours) hold one tread level at their
//    top; runs that climb the fall line (side walls) hold different levels
//    either side and take the higher at their top.
// 2. Treads. A point of the ground belongs to the tread above the nearest
//    terrace wall that it lies above (on the wall's left, within the wall's
//    extent) and can see (no other wall between). Points below a wall with no
//    tread under them are its apron, at the hillside's level.
// 3. Levels. One level per terrace wall, fitted by least squares to the
//    hillside (the ground model) over the tread above it, with treads that
//    meet without a wall between them levelled together, the walls whose
//    treads lie in a plaza tied to one level, field risers drawn towards
//    P.riserAim and platform risers towards P.platformRiserSoft, and every
//    riser held within its range: at least the floor for its use, at most
//    the wall's maximum or P.slopeCap times the hillside's fall over the
//    tread below (so a flight on a gentle slope gets low walls): by
//    penalties first, then exactly by a pass up the walls from the lowest.
// 4. Ground. A grid of designed levels; plazas as one plane each; every
//    claimed building outline on a level pad (a tread's or plaza's level,
//    or set into the hillside; neighbours share one) with retaining walls
//    where the ground before it lies lower (also where it meets a lower pad
//    or lane away from its outline) and cut walls where the ground behind
//    stands higher; lanes and courts the works enclose levelled across
//    between the floors beside them; inside a wall's buried body the
//    step between its two levels; stairs as ramps that climb at the walls
//    and keep landings on the treads; where two designed levels meet
//    without masonry (a wall that ends), the step is relaxed into a bank,
//    but the ground within P.foot of a wall's face stays level.
//    The grid becomes a patch cut into the near terrain mesh (./patch.mjs),
//    which banks the designed ground into the hillside.
// 5. Masonry. Terrace walls and pad walls as a battered face with a stone
//    head, the rest of their thickness buried; side walls and stair walls as
//    straight-sided walls between the two levels; stairs as blocks of one
//    step each.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inRing, ringDistance } from './features.mjs';
import { groundPatch } from './patch.mjs';
import { NEAR } from './parts/terrain.mjs';
import { prism } from './temple/stone.mjs';

// --- Helpers shared by the terrace parts ----------------------------------------
export const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix3 = (a, b, t) => [0, 1, 2].map((k) => lerp(a[k], b[k], t));
export const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
/** A seeded generator of numbers in [0, 1). */
export function random(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Smooth value noise in [0, 1] over the plane. */
export function noise(a, b, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(a), j = Math.floor(b), fa = a - i, fb = b - j;
  const sa = fa * fa * (3 - 2 * fa), sb = fb * fb * (3 - 2 * fb);
  return lerp(lerp(h(i, j), h(i + 1, j), sa), lerp(h(i, j + 1), h(i + 1, j + 1), sa), sb);
}
/** A string's hash in [0, 1). */
export const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

// --- Lines --------------------------------------------------------------------
/**
 * A polyline in the plane with arc length s and a signed offset o, positive
 * to its left (x east, z south: left of travel seen from above).
 */
export class Line {
  constructor(points, keys = null) {
    // Drop repeated points.
    const p = [];
    for (const q of points) if (!p.length || Math.hypot(q.x - p.at(-1).x, q.z - p.at(-1).z) > 0.05) p.push({ x: q.x, z: q.z });
    this.p = p;
    // keys[i]: what segment i stands for (the traced feature).
    this.keys = keys ?? p.slice(1).map(() => null);
    const n = p.length - 1;
    this.d = []; this.n = []; this.L = []; this.S = [0];
    for (let i = 0; i < n; i++) {
      const dx = p[i + 1].x - p[i].x, dz = p[i + 1].z - p[i].z, L = Math.hypot(dx, dz);
      this.d.push({ x: dx / L, z: dz / L }); this.n.push({ x: dz / L, z: -dx / L }); this.L.push(L); this.S.push(this.S[i] + L);
    }
    this.length = this.S[n];
    // Miter vectors at the vertices: an offset o along them stays on the offset lines of both segments.
    this.M = p.map((_, i) => {
      if (i === 0) return this.n[0];
      if (i === n) return this.n[n - 1];
      const a = this.n[i - 1], b = this.n[i];
      let mx = a.x + b.x, mz = a.z + b.z;
      const l = Math.hypot(mx, mz);
      if (l < 1e-6) return a;
      mx /= l; mz /= l;
      const c = Math.max(0.5, mx * b.x + mz * b.z);
      return { x: mx / c, z: mz / c };
    });
    this.box = { x0: Math.min(...p.map((q) => q.x)), x1: Math.max(...p.map((q) => q.x)), z0: Math.min(...p.map((q) => q.z)), z1: Math.max(...p.map((q) => q.z)) };
  }
  /** Arc lengths of the inner vertices. */
  get breaks() { return this.S.slice(1, -1); }
  seg(s) {
    let i = 0;
    while (i < this.L.length - 1 && s > this.S[i + 1]) i++;
    return i;
  }
  /** The point at arc length s, offset o to the left (along the miters at the vertices). */
  at(s, o = 0) {
    const i = this.seg(s), t = Math.min(1, Math.max(0, (s - this.S[i]) / this.L[i]));
    const a = this.p[i], b = this.p[i + 1], ma = this.M[i], mb = this.M[i + 1];
    return { x: lerp(a.x, b.x, t) + o * lerp(ma.x, mb.x, t), z: lerp(a.z, b.z, t) + o * lerp(ma.z, mb.z, t) };
  }
  /** The segment index and the key it stands for at arc length s. */
  keyAt(s) { return this.keys[this.seg(s)]; }
  /**
   * Nearest point: { d (distance), o (signed offset, + left), s (arc length,
   * clamped), over (how far beyond an end, 0 within) }.
   */
  closest(x, z) {
    let best = null;
    for (let i = 0; i < this.L.length; i++) {
      const a = this.p[i], d = this.d[i];
      const u = (x - a.x) * d.x + (z - a.z) * d.z;
      const t = Math.min(this.L[i], Math.max(0, u));
      const qx = a.x + d.x * t, qz = a.z + d.z * t, dist = Math.hypot(x - qx, z - qz);
      if (!best || dist < best.d - 1e-9) best = { d: dist, i, t, u };
    }
    const { i, t, u } = best, n = this.L.length;
    let o, over = 0;
    if (i === 0 && u < 0) { over = -u; o = (x - this.p[0].x) * this.n[0].x + (z - this.p[0].z) * this.n[0].z; }
    else if (i === n - 1 && u > this.L[i]) { over = u - this.L[i]; const a = this.p[i]; o = (x - a.x) * this.n[i].x + (z - a.z) * this.n[i].z; }
    else if (t > 1e-6 && t < this.L[i] - 1e-6) o = (x - this.p[i].x) * this.n[i].x + (z - this.p[i].z) * this.n[i].z;
    else {
      // At an inner vertex: the side from the mean of the two segments' normals.
      const k = t <= 1e-6 ? i : i + 1, v = this.p[k];
      const a = this.n[Math.max(0, k - 1)], b = this.n[Math.min(n - 1, k)];
      const sgn = Math.sign((x - v.x) * (a.x + b.x) + (z - v.z) * (a.z + b.z)) || 1;
      o = sgn * best.d;
    }
    return { d: best.d, o, s: this.S[i] + t, over };
  }
}

/** Whether segments ab and cd cross (strictly inside both). */
function crosses(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
  if (d1 * d2 >= 0) return false;
  const d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx), d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
  return d3 * d4 < 0;
}

/** The bounding box of a ring. */
function ringBox(ring) {
  return { x0: Math.min(...ring.map((q) => q.x)), x1: Math.max(...ring.map((q) => q.x)), z0: Math.min(...ring.map((q) => q.z)), z1: Math.max(...ring.map((q) => q.z)) };
}

/** A ring's vertices moved out by d along the mitred normals (for convex outlines; mitres capped at 2d). */
function grow(ring, d) {
  const n = ring.length;
  let A = 0;
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; A += a.x * b.z - b.x * a.z; }
  const sg = A > 0 ? 1 : -1; // outward normal of edge (dx, dz): sg · (dz, −dx)
  const nrm = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (sg * (b.z - a.z)) / l, z: (-sg * (b.x - a.x)) / l }; };
  return ring.map((q, i) => {
    const p = ring[(i + n - 1) % n], r = ring[(i + 1) % n], u = nrm(p, q), v = nrm(q, r);
    let mx = u.x + v.x, mz = u.z + v.z;
    const l = Math.hypot(mx, mz);
    if (l < 1e-6) return { x: q.x + u.x * d, z: q.z + u.z * d };
    mx /= l; mz /= l;
    const c = Math.max(0.5, mx * u.x + mz * u.z);
    return { x: q.x + (mx * d) / c, z: q.z + (mz * d) / c };
  });
}

/** The convex hull of points (monotone chain). */
function hull(points) {
  const p = points.slice().sort((a, b) => a.x - b.x || a.z - b.z);
  const cross = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), q) <= 0) lower.pop(); lower.push(q); }
  for (const q of p.reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** A grid of line segments for neighbourhood queries. */
class SegmentIndex {
  constructor(cell = 8) { this.cell = cell; this.map = new Map(); }
  add(item, a, b) {
    const c = this.cell;
    for (let i = Math.floor(Math.min(a.x, b.x) / c); i <= Math.floor(Math.max(a.x, b.x) / c); i++) {
      for (let j = Math.floor(Math.min(a.z, b.z) / c); j <= Math.floor(Math.max(a.z, b.z) / c); j++) {
        const k = `${i},${j}`;
        if (!this.map.has(k)) this.map.set(k, []);
        this.map.get(k).push({ item, a, b });
      }
    }
  }
  /** Entries in cells meeting the box. */
  query(x0, z0, x1, z1) {
    const c = this.cell, out = new Set();
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const l = this.map.get(`${i},${j}`);
        if (l) for (const e of l) out.add(e);
      }
    }
    return out;
  }
}

// Ground kinds in the designed grid.
export const KIND = { NONE: 0, TREAD: 1, APRON: 2, PAD: 3, WALL: 4, SIDE: 5, STAIR: 6, BANK: 7, LANDING: 8, LANE: 9 };

/**
 * Builds the terraced ground and its masonry.
 * @param o.terrain loadTerrain() (its `ground` is the hillside)
 * @param o.walls [{ key, points: [{x, z}], use }] retaining walls, terrace on the left
 * @param o.stairs [{ key, points, width }] stair centre lines
 * @param o.pads [{ key, ring }] plazas: each one plane
 * @param o.claims [{ key, ring }] building outlines: each on a level pad
 * @param o.area ring [{x, z}]: the worked ground; outside it the hillside stays
 * @param o.P { step, head, body, batter (°), riser: [min, max], fieldRiserMax, cut, side,
 *   riserAim, riserAimWeight, platformRiserSoft, slopeCap, capMin,
 *   pad: { margin, gap, merge, body, cut }, stair: { riser, gradient, width } }
 * @param o.colour (x, z, L, blend) => { albedo, id } for the ground patch, L the
 *   designed point ({ y, kind, wall, use, stair, pad }) or null
 * @param o.log prefix for the console report
 * @returns {{ holes, ground: { geometry, albedo, ids }, walls: [...], sides: [...], steps: [...],
 *   padWalls: [...], pads: [{ key, ring, y, plaza, members, on }],
 *   floors: Map<claim key, { y, pad, on, claims }>, levelAt, designed, runs, riserInfo, report }}
 */
export function buildTerraces({ terrain, walls, stairs = [], pads = [], claims = [], area, P, colour, log = 'terraces', hill = null, measured = null }) {
  const t0 = Date.now();
  const N = hill ?? ((x, z) => terrain.ground.heightAt(x, z));
  const MW = measured?.walls ?? new Map(), MC = measured?.claims ?? new Map(), MP = measured?.pads ?? new Map();
  const TAN_B = Math.tan((P.batter * Math.PI) / 180);
  const S = P.step;
  const MAX_TREAD = 30, MIN_TREAD = 3, APRON = 2.5, EXT = 0.4, GAP = 2.5, FRONT = 0.9;
  const SH = P.side / 2;

  // --- 1. Walls: join, close gaps, cut into runs ------------------------------
  const lines = walls.map((w) => ({ pts: w.points.map((q) => ({ x: q.x, z: q.z })), keys: w.points.slice(1).map(() => w.key), use: [w.use], key: w.key }));
  // Join a line whose end meets another's start.
  for (let changed = true; changed;) {
    changed = false;
    for (const a of lines) {
      if (a.dead) continue;
      const e = a.pts.at(-1);
      const b = lines.find((o) => o !== a && !o.dead && Math.hypot(o.pts[0].x - e.x, o.pts[0].z - e.z) < 0.3);
      if (!b || b.pts.at(-1) === a.pts[0]) continue;
      a.pts.push(...b.pts.slice(1)); a.keys.push(...b.keys); a.use.push(...b.use);
      b.dead = true; changed = true;
    }
  }
  const joined = lines.filter((l) => !l.dead);
  // Close short gaps: an end within GAP of another wall runs on to it if that
  // continues its direction roughly (within 60°).
  {
    const shapes = joined.map((l) => new Line(l.pts));
    joined.forEach((l, li) => {
      for (const end of [0, 1]) {
        const pts = l.pts, e = end ? pts.at(-1) : pts[0], f = end ? pts.at(-2) : pts[1];
        const dl = Math.hypot(e.x - f.x, e.z - f.z), dir = { x: (e.x - f.x) / dl, z: (e.z - f.z) / dl };
        let best = null;
        shapes.forEach((sh, k) => {
          if (k === li) return;
          const c = sh.closest(e.x, e.z);
          if (c.d < 1e-3 || c.d > GAP) return;
          const q = sh.at(c.s), v = { x: (q.x - e.x) / c.d, z: (q.z - e.z) / c.d };
          if (v.x * dir.x + v.z * dir.z < 0.5) return;
          if (!best || c.d < best.d) best = { d: c.d, q };
        });
        if (!best) continue;
        if (end) { pts.push(best.q); l.keys.push(l.keys.at(-1)); } else { pts.unshift(best.q); l.keys.unshift(l.keys[0]); }
      }
    });
  }
  // Runs: segments that hold a terrace (along the contours) or climb the
  // fall line between terraces (side walls). A coarse elevation model cannot
  // tell them apart on a small hill, so a segment is a side wall where it
  // crosses the walls round it (most of the wall length within 12 m runs at
  // more than 60° to it) and the hillside climbs along it.
  const grad = (x, z) => [(N(x + 6, z) - N(x - 6, z)) / 12, (N(x, z + 6) - N(x, z - 6)) / 12];
  const segs = new SegmentIndex(12);
  const shapes = joined.map((l) => new Line(l.pts, l.keys));
  shapes.forEach((line, li) => line.L.forEach((L, i) => segs.add({ li, d: line.d[i], L }, line.p[i], line.p[i + 1])));
  const crossing = (li, a, b, d) => {
    const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    let along = 0, across = 0;
    const seen = new Set();
    for (const e of segs.query(m.x - 12, m.z - 12, m.x + 12, m.z + 12)) {
      if (e.item.li === li || seen.has(e.item)) continue;
      seen.add(e.item);
      const ex = e.b.x - e.a.x, ez = e.b.z - e.a.z, l2 = ex * ex + ez * ez || 1;
      const t = Math.min(1, Math.max(0, ((m.x - e.a.x) * ex + (m.z - e.a.z) * ez) / l2));
      if (Math.hypot(m.x - e.a.x - ex * t, m.z - e.a.z - ez * t) > 12) continue;
      const c = Math.abs(e.item.d.x * d.x + e.item.d.z * d.z);
      if (c < 0.5) across += e.item.L; else along += e.item.L;
    }
    return across > 1.5 * along && across > 6;
  };
  const runs = [];
  joined.forEach((l, li) => {
    const line = shapes[li];
    if (!line.L.length) return;
    const cls = line.L.map((L, i) => {
      const a = line.p[i], b = line.p[i + 1], [gx, gz] = grad((a.x + b.x) / 2, (a.z + b.z) / 2);
      const g = Math.hypot(gx, gz), along = Math.abs(gx * line.d[i].x + gz * line.d[i].z);
      return crossing(li, a, b, line.d[i]) && along > 0.5 * g ? 'side' : 'terrace';
    });
    // Runs shorter than 3 m take their neighbours' class.
    for (let pass = 0; pass < 2; pass++) {
      let i = 0;
      while (i < cls.length) {
        let j = i; let len = 0;
        while (j < cls.length && cls[j] === cls[i]) { len += line.L[j]; j++; }
        if (len < 3 && (i > 0 || j < cls.length)) for (let k = i; k < j; k++) cls[k] = i > 0 ? cls[i - 1] : cls[j];
        i = j;
      }
    }
    const use = l.use.filter((u) => u === 'field').length > l.use.length / 2 ? 'field' : 'platform';
    let i = 0;
    while (i < cls.length) {
      let j = i;
      while (j < cls.length && cls[j] === cls[i]) j++;
      const pts = line.p.slice(i, j + 1);
      const run = { kind: cls[i], line: new Line(pts, line.keys.slice(i, j)), use, key: line.keys[i] };
      // A short return up the slope at a wall's end holds no levels of its own: the ground banks round it.
      if (run.kind !== 'side' || run.line.length >= 4) runs.push(run);
      i = j;
    }
  });
  // Measured walls (measured.profile: the scan's levels either side at
  // stations along the line). A wall whose tread steps along its length
  // (platforms along a slope, which OpenStreetMap often draws as one way) is
  // cut into pieces of one level each, with a straight-sided cross wall at
  // each cut running back across the tread to the next wall; each piece takes
  // the scan's tread level and riser as data for the solve. Walls the
  // profile cannot read fall back to the per-feature levels (measured.walls).
  if (measured?.profile) {
    const MS = measured.split ?? { min: 6, field: 1.5, platform: 1.0, penalty: 6, coverage: 0.3, stations: 5 };
    const q = (a, f) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(f * b.length))]; };
    const slice = (L, s0, s1) => {
      const pts = [L.at(s0)], keys = [];
      for (let i = 1; i < L.p.length - 1; i++) if (L.S[i] > s0 + 0.05 && L.S[i] < s1 - 0.05) { pts.push(L.p[i]); keys.push(L.keys[i - 1]); }
      pts.push(L.at(s1)); keys.push(L.keyAt((s0 + s1) / 2));
      while (keys.length < pts.length - 1) keys.push(keys.at(-1));
      return new Line(pts, keys.slice(0, pts.length - 1));
    };
    const info = (st, len) => {
      if (st.length < MS.stations || st.length < MS.coverage * len) return null;
      const up = st.map((x) => x.upper), rs = st.map((x) => x.upper - x.lower);
      return { upper: q(up, 0.5), p10: q(up, 0.1), p90: q(up, 0.9), riser: q(rs, 0.5), r10: q(rs, 0.1), r90: q(rs, 0.9), n: st.length, cover: st.length / Math.max(1, len) };
    };
    // How far the next traced terrace wall stands behind and before a
    // wall at each station (at most 6 m): the profile reads no further, so
    // on a flight of narrow terraces each wall reads its own treads.
    const near = new SegmentIndex(8);
    for (const r of runs) if (r.kind === 'terrace') for (let i = 0; i < r.line.L.length; i++) near.add(r, r.line.p[i], r.line.p[i + 1]);
    const hitAlong = (r, p, d, max) => {
      let best = max;
      const ex = p.x + d.x * max, ez = p.z + d.z * max;
      for (const e of near.query(Math.min(p.x, ex), Math.min(p.z, ez), Math.max(p.x, ex), Math.max(p.z, ez))) {
        if (e.item === r) continue;
        const sx = e.b.x - e.a.x, sz = e.b.z - e.a.z, den = d.x * sz - d.z * sx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((e.a.x - p.x) * sz - (e.a.z - p.z) * sx) / den, u = ((e.a.x - p.x) * d.z - (e.a.z - p.z) * d.x) / den;
        if (t > 0.3 && t < best && u >= 0 && u <= 1) best = t;
      }
      return best;
    };
    const boundOf = (r) => (s) => {
      const i = r.line.seg(s), nn = r.line.n[i], p = r.line.at(s);
      return { up: hitAlong(r, p, nn, MS.bound ?? 6), down: hitAlong(r, p, { x: -nn.x, z: -nn.z }, MS.bound ?? 6) };
    };
    const out = [];
    for (const r of runs) {
      if (r.kind !== 'terrace') { out.push(r); continue; }
      const st = measured.profile(r.line, { bound: boundOf(r), near: MS.near ?? 1 });
      // Pieces by dynamic programming: least absolute deviation from each
      // piece's median plus a penalty per cut, pieces at least MS.min long.
      let cuts = [];
      if (r.line.length >= 2 * MS.min && st.length >= 2 * MS.stations) {
        const n = st.length, best = new Float64Array(n + 1).fill(Infinity), from = new Int32Array(n + 1).fill(-1);
        best[0] = 0;
        const cost = (a, b) => { const v = st.slice(a, b).map((x) => x.upper), m = q(v, 0.5); return v.reduce((c, x) => c + Math.abs(x - m), 0); };
        for (let b = 1; b <= n; b++) for (let a = 0; a < b; a++) {
          if (!Number.isFinite(best[a])) continue;
          if (!(a === 0 && b === n) && st[b - 1].s - st[a].s + 1 < MS.min) continue;
          const c = best[a] + cost(a, b) + (a > 0 ? MS.penalty : 0);
          if (c < best[b]) { best[b] = c; from[b] = a; }
        }
        const bounds = [];
        for (let b = n; b > 0; b = from[b]) { if (from[b] < 0) { bounds.length = 0; break; } bounds.unshift(from[b]); }
        // Neighbouring pieces closer than the step that warrants a cut merge.
        const step = r.use === 'field' ? MS.field : MS.platform;
        let pieces = bounds.map((a, i) => [a, i + 1 < bounds.length ? bounds[i + 1] : n]);
        for (let changed = true; changed && pieces.length > 1;) {
          changed = false;
          for (let i = 0; i + 1 < pieces.length; i++) {
            const m0 = q(st.slice(...pieces[i]).map((x) => x.upper), 0.5), m1 = q(st.slice(...pieces[i + 1]).map((x) => x.upper), 0.5);
            if (Math.abs(m0 - m1) < step) { pieces.splice(i, 2, [pieces[i][0], pieces[i + 1][1]]); changed = true; break; }
          }
        }
        cuts = pieces.slice(1).map(([a]) => (st[a - 1].s + st[a].s) / 2);
      }
      // A stretch at either end that the scan does not see is a piece of its
      // own, left to the hillside and its neighbours rather than given the
      // seen part's level.
      if (st.length >= MS.stations) {
        const a = st[0].s - 0.5, b = st.at(-1).s + 0.5;
        if (a >= MS.min && b - a >= MS.min) cuts.unshift(a);
        if (r.line.length - b >= MS.min && b - a >= MS.min) cuts.push(b);
      }
      const ends = [0, ...cuts, r.line.length];
      for (let i = 0; i + 1 < ends.length; i++) {
        const s0 = ends[i], s1 = ends[i + 1];
        const line = cuts.length ? slice(r.line, s0, s1) : r.line;
        const piece = cuts.length ? { kind: 'terrace', line, use: r.use, key: line.keys[0], parent: r } : r;
        const mine = st.filter((x) => x.s >= s0 && x.s < s1);
        const m = info(mine.map((x) => ({ ...x })), s1 - s0);
        if (m) piece.prof = m;
        else if (cuts.length && !mine.length) piece.unseen = true;
        out.push(piece);
      }
      // Cross walls at the cuts, back across the tread to the next wall (at most 12 m).
      for (const c of cuts) {
        const a = r.line.at(c), i = r.line.seg(c), nn = r.line.n[i];
        let depth = 12;
        for (let o = 1; o <= 12; o += 0.5) {
          const qx = a.x + nn.x * o, qz = a.z + nn.z * o;
          if (runs.some((o2) => o2 !== r && qx > o2.line.box.x0 - 1 && qx < o2.line.box.x1 + 1 && qz > o2.line.box.z0 - 1 && qz < o2.line.box.z1 + 1 && o2.line.closest(qx, qz).d < 0.6)) { depth = o; break; }
        }
        // (From just behind the wall's face: its front end stands under the
        // head, and the ground before the face keeps the lower tread's level.)
        out.push({ kind: 'side', line: new Line([{ x: a.x + nn.x * 0.05, z: a.z + nn.z * 0.05 }, { x: a.x + nn.x * depth, z: a.z + nn.z * depth }], [r.line.keyAt(c)]), use: r.use, key: r.line.keyAt(c), cut: true });
      }
    }
    runs.length = 0; runs.push(...out);
  }
  runs.forEach((r, i) => { r.i = i; });
  // Each measured run's data: its profile, else the per-feature levels of
  // the traced walls it stands for, weighted by the share of each wall's
  // length in the run.
  {
    const weight = measured?.weight ?? (() => 0);
    const total = new Map();
    for (const w of walls) { let l = 0; for (let i = 1; i < w.points.length; i++) l += Math.hypot(w.points[i].x - w.points[i - 1].x, w.points[i].z - w.points[i - 1].z); total.set(w.key, (total.get(w.key) ?? 0) + l); }
    for (const r of runs) {
      if (r.kind !== 'terrace') continue;
      if (r.prof) {
        const p = r.prof, k = Math.min(1, p.n / 10);
        r.m = { upper: p.upper, w: k * weight(p.p10, p.p90), riser: p.riser, wr: k * weight(p.r10, p.r90), lower: p.upper - p.riser, riserHi: p.r90, n: p.n };
        continue;
      }
      if (!MW.size || r.unseen) continue;
      const per = new Map();
      r.line.L.forEach((L, i) => { const k = r.line.keys[i]; if (MW.has(k)) per.set(k, (per.get(k) ?? 0) + L); });
      let wu = 0, su = 0, wr = 0, sr = 0, hi = 0, lower = 0;
      for (const [k, L] of per) {
        const m = MW.get(k), f = Math.min(1, L / (total.get(k) || L));
        if (f * (total.get(k) ?? L) < 2) continue;
        wu += f * m.w; su += f * m.w * m.upper;
        if (m.riser != null) { wr += f * m.wr; sr += f * m.wr * m.riser; hi = Math.max(hi, m.riserHi ?? m.riser); lower += f * m.wr * (m.upper - m.riser); }
      }
      if (wu > 0) r.m = { upper: su / wu, w: wu, riser: wr > 0 ? sr / wr : null, wr, lower: wr > 0 ? lower / wr : null, riserHi: hi };
    }
  }
  const riserMax = (i) => Math.max(runs[i].use === 'field' ? P.fieldRiserMax : P.riser[1], runs[i].m?.riserHi ? runs[i].m.riserHi + 0.5 : 0);
  const terraces = runs.filter((r) => r.kind === 'terrace');
  const index = new SegmentIndex(8);
  for (const r of runs) for (let i = 0; i < r.line.L.length; i++) index.add(r, r.line.p[i], r.line.p[i + 1]);
  const stairLines = stairs.map((s) => ({ ...s, line: new Line(s.points), width: s.width }));

  // --- 2. The designed grid -----------------------------------------------------
  const snapDown = (v, o) => o + Math.floor((v - o) / NEAR.step) * NEAR.step;
  const ax = area.map((q) => q.x), az = area.map((q) => q.z);
  const G = { x0: snapDown(Math.min(...ax) - 45, NEAR.x0), z0: snapDown(Math.min(...az) - 45, NEAR.z0) };
  G.nx = Math.ceil((Math.max(...ax) + 45 - G.x0) / S) + 1;
  G.nz = Math.ceil((Math.max(...az) + 45 - G.z0) / S) + 1;
  const NN = G.nx * G.nz;
  const X = (i) => G.x0 + i * S, Z = (j) => G.z0 + j * S;
  const nodeAt = (x, z) => {
    const i = Math.round((x - G.x0) / S), j = Math.round((z - G.z0) / S);
    return i < 0 || j < 0 || i >= G.nx || j >= G.nz ? -1 : j * G.nx + i;
  };
  const inArea = new Uint8Array(NN);
  {
    const box = { x0: Math.min(...ax) - 12, x1: Math.max(...ax) + 12, z0: Math.min(...az) - 12, z1: Math.max(...az) + 12 };
    for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) {
      const x = X(i), z = Z(j);
      if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue;
      if (inRing(area, x, z) || ringDistance(area, x, z) < 12) inArea[j * G.nx + i] = 1;
    }
  }
  // Per node: the tread's wall (run index), its offset, a second wall bounding
  // the same tread, the apron's wall.
  const up = new Int32Array(NN).fill(-1), upO = new Float32Array(NN), up2 = new Int32Array(NN).fill(-1), up2O = new Float32Array(NN);
  const low = new Int32Array(NN).fill(-1), lowS = new Float32Array(NN), lowO = new Float32Array(NN), nat = new Float32Array(NN);
  // below: the node lies in front of a terrace wall (within 8 m), so a tread there runs back to that wall.
  const below = new Uint8Array(NN), belowR = new Int32Array(NN).fill(-1);
  const visible = (x, z, q, r) => {
    for (const e of index.query(Math.min(x, q.x), Math.min(z, q.z), Math.max(x, q.x), Math.max(z, q.z))) {
      if (e.item === r) continue;
      if (crosses(x, z, q.x, q.z, e.a.x, e.a.z, e.b.x, e.b.z)) return false;
    }
    return true;
  };
  for (let j = 0; j < G.nz; j++) {
    for (let i = 0; i < G.nx; i++) {
      const k = j * G.nx + i;
      if (!inArea[k]) continue;
      const x = X(i), z = Z(j);
      nat[k] = N(x, z);
      const seen = new Set();
      const cands = [], lows = [];
      for (const e of index.query(x - MAX_TREAD, z - MAX_TREAD, x + MAX_TREAD, z + MAX_TREAD)) {
        const r = e.item;
        if (seen.has(r) || r.kind !== 'terrace') continue;
        seen.add(r);
        const c = r.line.closest(x, z);
        if (c.over > EXT || c.d > MAX_TREAD) continue;
        if (c.o > 0) cands.push({ r, c });
        else if (-c.o <= 8) lows.push({ r, c });
      }
      cands.sort((a, b) => a.c.o - b.c.o);
      let n1 = null, n2 = null;
      for (const cd of cands) {
        if (n1 && cd.c.o > n1.c.o + 8) break;
        if (!visible(x, z, cd.r.line.at(cd.c.s), cd.r)) continue;
        if (!n1) n1 = cd; else { n2 = cd; break; }
      }
      if (n1) { up[k] = n1.r.i; upO[k] = n1.c.o; }
      if (n2) { up2[k] = n2.r.i; up2O[k] = n2.c.o; }
      lows.sort((a, b) => b.c.o - a.c.o);
      const l = lows.find((cd) => visible(x, z, cd.r.line.at(cd.c.s), cd.r));
      if (l) { below[k] = 1; belowR[k] = l.r.i; if (!n1 && -l.c.o <= APRON) { low[k] = l.r.i; lowS[k] = l.c.s; lowO[k] = l.c.o; } }
    }
  }
  const t1 = Date.now();

  // --- 3. Levels ----------------------------------------------------------------
  const n = runs.length;
  const D = new Float64Array(n), C = new Float64Array(n);
  const pairs = new Map(); // `${a},${b}` -> { a, b, w, kind: 'eq' | 'riser' }
  const addPair = (a, b, kind, w = 1) => { const key = `${a},${b},${kind}`; const p = pairs.get(key) ?? { a, b, kind, w: 0 }; p.w += w; pairs.set(key, p); return p; };
  // Plazas are one plane: the walls whose treads lie in a plaza are levelled
  // together, and the plaza's open ground counts towards their fit.
  const inPlaza = new Int16Array(NN).fill(-1);
  const planes = pads.map((pad, pi) => {
    const box = ringBox(pad.ring);
    for (let j = Math.max(0, Math.floor((box.z0 - G.z0) / S)); j <= Math.min(G.nz - 1, Math.ceil((box.z1 - G.z0) / S)); j++) {
      for (let i = Math.max(0, Math.floor((box.x0 - G.x0) / S)); i <= Math.min(G.nx - 1, Math.ceil((box.x1 - G.x0) / S)); i++) {
        if (inArea[j * G.nx + i] && inRing(pad.ring, X(i), Z(j))) inPlaza[j * G.nx + i] = pi;
      }
    }
    return { pad, runs: new Map(), lead: -1 };
  });
  const sampled = new Float64Array(n);
  for (let j = 0; j < G.nz; j += 3) for (let i = 0; i < G.nx; i += 3) {
    const k = j * G.nx + i;
    if (up[k] < 0 || upO[k] > 10) continue;
    sampled[up[k]]++;
    if (inPlaza[k] >= 0) { const m = planes[inPlaza[k]].runs; m.set(up[k], (m.get(up[k]) ?? 0) + 1); }
  }
  const tiedTo = new Int16Array(n).fill(-1);
  for (const [pi, pl] of planes.entries()) {
    // A wall belongs to the plaza when most of its tread lies in it.
    let mine = [...pl.runs].filter(([r, c]) => c >= 4 && c >= 0.5 * sampled[r]).sort((a, b) => b[1] - a[1]).map(([r]) => r);
    // On a measured plaza, a measured wall whose tread stands a step above
    // the plaza's level is a terrace within it (the Main Plaza's raised
    // edges), its tread left out of the plane.
    const mp = MP.get(pl.pad.key);
    pl.apart = new Set(mp ? mine.filter((r) => runs[r].m && Math.abs(runs[r].m.upper - mp.y) > (measured?.split?.platform ?? 1)) : []);
    mine = mine.filter((r) => !pl.apart.has(r));
    pl.lead = mine.length ? mine[0] : -1;
    for (const r of mine) if (tiedTo[r] < 0) tiedTo[r] = pi;
  }
  for (let j = 0; j < G.nz; j += 3) for (let i = 0; i < G.nx; i += 3) {
    const k = j * G.nx + i;
    if (up[k] >= 0 && hill && upO[k] < 1) continue; // the wall's foot and head, where the scan's line may lie
    if (up[k] < 0 || upO[k] > 10) {
      // Open ground of a plaza: data for the plaza's walls.
      if (inPlaza[k] >= 0 && planes[inPlaza[k]].lead >= 0) { const r = planes[inPlaza[k]].lead; D[r] += nat[k]; C[r]++; }
      continue;
    }
    D[up[k]] += nat[k]; C[up[k]]++;
    if (up2[k] >= 0 && up2O[k] < upO[k] + 6) addPair(up[k], up2[k], 'eq');
  }
  // A weak prior on each wall: the hillside 2 m above its line.
  const prior = new Float64Array(n);
  const foot = new Float64Array(n), footN = new Float64Array(n);
  for (const r of terraces) {
    let s0 = 0, c0 = 0;
    for (let s = 0.5; s < r.line.length; s += 2) {
      const q = r.line.at(s, 2); s0 += N(q.x, q.z); c0++;
      // The tread below: the node in front of the wall's foot.
      const f = r.line.at(s, -FRONT - 0.6), k = nodeAt(f.x, f.z);
      if (k < 0) continue;
      if (up[k] >= 0 && up[k] !== r.i) {
        const p = addPair(r.i, up[k], 'riser');
        // The tread below (from its wall to this one) and the hillside's fall across this wall.
        const qa = r.line.at(s, 12), qb = r.line.at(s, -12);
        p.depth = (p.depth ?? 0) + upO[k] + FRONT + 0.6;
        p.fall = (p.fall ?? 0) + Math.max(0, (N(qa.x, qa.z) - N(qb.x, qb.z)) / 24);
      } else { foot[r.i] += N(f.x, f.z); footN[r.i]++; }
    }
    prior[r.i] = c0 ? s0 / c0 : N(r.line.p[0].x, r.line.p[0].z);
  }
  // Measured floors (measured.claims) and plaza levels (measured.pads): data
  // on the wall whose tread holds most of the outline.
  const extra = [];
  if (MC.size || MP.size) {
    for (const c of claims) {
      const m = MC.get(c.key);
      if (!m) continue;
      const count = new Map();
      let all = 0;
      const box = ringBox(c.ring);
      for (let j = Math.max(0, Math.floor((box.z0 - G.z0) / S)); j <= Math.min(G.nz - 1, Math.ceil((box.z1 - G.z0) / S)); j++) {
        for (let i = Math.max(0, Math.floor((box.x0 - G.x0) / S)); i <= Math.min(G.nx - 1, Math.ceil((box.x1 - G.x0) / S)); i++) {
          const k = j * G.nx + i;
          if (!inArea[k] || !inRing(c.ring, X(i), Z(j))) continue;
          all++;
          if (up[k] >= 0 && upO[k] <= 10) count.set(up[k], (count.get(up[k]) ?? 0) + 1);
        }
      }
      const best = [...count].sort((a, b) => b[1] - a[1])[0];
      // (Not where the wall is measured and the floor stands a step off its
      // tread: a platform further back that no traced wall separates.)
      const rm = best && runs[best[0]].m;
      if (best && best[1] >= 0.5 * all && !(rm && Math.abs(rm.upper - m.y) > (measured?.split?.platform ?? 1))) extra.push({ r: best[0], y: m.y, w: m.w, key: c.key });
    }
    planes.forEach((pl) => { const m = MP.get(pl.pad.key); if (m && pl.lead >= 0) extra.push({ r: pl.lead, y: m.y, w: m.w, key: pl.pad.key }); });
  }
  const T = new Float64Array(n);
  {
    const W_DATA = 1, W_PRIOR = 0.5, W_EQ = 1, W_PEN = 1e5, W_TIE = 1e4, W_AIM = P.riserAimWeight ?? 0, W_HI = 60;
    const loOf = (r) => (runs[r].use === 'field' ? P.riser[0] : P.platformRiserMin);
    const active = new Map(); // constraint key -> { a, b (or -1: foot), target }
    // Walls with a riser between them are never levelled together.
    const stepped = new Set();
    for (const p of pairs.values()) if (p.kind === 'riser') { stepped.add(`${p.a},${p.b}`); stepped.add(`${p.b},${p.a}`); }
    // Each riser's range: its use's least height, and at most its use's
    // greatest, or the hillside's fall over the tread below times
    // P.slopeCap (the 30 m model smooths the ground it falls over), whichever
    // is less, so a narrow tread does not carry a cliff; the rest of the rise
    // goes to the other risers of the flight or to the bank above it.
    // Field walls aim at P.riserAim where that range allows.
    for (const p of pairs.values()) {
      if (p.kind !== 'riser') continue;
      const depth = p.depth / p.w, fall = Math.min(1, p.fall / p.w);
      p.lo = loOf(p.a);
      p.hi = Math.max(p.lo, Math.min(riserMax(p.a), Math.max(P.capMin ?? 0, (P.slopeCap ?? Infinity) * depth * fall)));
      // A measured wall needs neither the cap nor the aimed heights: its
      // riser is held to what the scan shows (in the solve below).
      if (runs[p.a].m) { p.lo = Math.min(p.lo, 0.3); p.hi = Infinity; p.aim = null; p.soft = null; p.measured = true; continue; }
      // Over a tread deeper than 12 m (walls missing from the trace) the cap
      // would hold one wall to another across the gap and sink or float it;
      // there the bank at the wall's foot takes what its face cannot.
      if (depth > 12) p.hi = Infinity;
      p.aim = runs[p.a].use === 'field' && P.riserAim ? Math.max(p.lo, Math.min(p.hi, P.riserAim)) : null;
      // Platforms: below P.platformRiserSoft the ground and that height share the say.
      p.soft = runs[p.a].use !== 'field' && P.platformRiserSoft ? Math.max(p.lo, Math.min(p.hi, P.platformRiserSoft)) : null;
    }
    const riserW = new Float64Array(n);
    for (const p of pairs.values()) if (p.kind === 'riser' && p.w >= 2) riserW[p.a] += p.w;
    const ties = [];
    for (let r = 0; r < n; r++) {
      const pl = tiedTo[r] >= 0 ? planes[tiedTo[r]] : null;
      if (pl && pl.lead !== r && !stepped.has(`${r},${pl.lead}`)) ties.push([r, pl.lead]);
    }
    const solve = () => {
      const A = Array.from({ length: n }, () => new Float64Array(n)), rhs = new Float64Array(n);
      const mw = new Float64Array(n);
      for (let r = 0; r < n; r++) mw[r] = runs[r].m?.w ?? 0;
      for (const e of extra) mw[e.r] += e.w;
      for (let r = 0; r < n; r++) {
        if (runs[r].kind !== 'terrace') { A[r][r] = 1; rhs[r] = 0; continue; }
        // The hillside behind a wall the scan measures (or over a measured
        // plaza or floor) is only a prior: it holds further terraces and
        // floors no traced wall separates, so its say is held to a share of
        // the measurements'.
        const m = runs[r].m;
        const wd = mw[r] > 0 ? Math.min(W_DATA * C[r], (measured?.hillShare ?? 0.2) * mw[r]) : W_DATA * C[r], wp = W_PRIOR * (1 + 0.05 * runs[r].line.length);
        A[r][r] += wd + wp; rhs[r] += (C[r] ? wd * D[r] / C[r] : 0) + wp * prior[r];
        // The scan's level of the tread at the wall.
        if (m) { A[r][r] += m.w; rhs[r] += m.w * m.upper; }
      }
      for (const e of extra) { A[e.r][e.r] += e.w; rhs[e.r] += e.w * e.y; }
      const addDiff = (a, b, w, target) => { // w (T_a − T_b − target)²
        A[a][a] += w; A[b][b] += w; A[a][b] -= w; A[b][a] -= w; rhs[a] += w * target; rhs[b] -= w * target;
      };
      for (const p of pairs.values()) {
        // Two walls over one tread share its level; where either is
        // measured, the tie counts no more than the hillside does.
        if (p.kind === 'eq' && !stepped.has(`${p.a},${p.b}`)) {
          const cap = Math.max(mw[p.a], mw[p.b]) > 0 ? (measured?.hillShare ?? 0.2) * Math.max(mw[p.a], mw[p.b]) : Infinity;
          addDiff(p.a, p.b, Math.min(W_EQ * p.w, cap), 0);
        }
        if (p.kind === 'riser' && p.aim !== null && p.w >= 2) addDiff(p.a, p.b, W_AIM * p.w, p.aim);
        // A measured riser holds the tread below at the scan's level under
        // the wall, by the share of the wall's length over that tread.
        // (Not where the tread below has its own measured level a step off
        // the scan's foot: the ground before the wall is then another
        // surface, a plaza or lane, and the two measured treads stand.)
        if (p.kind === 'riser' && p.measured && runs[p.a].m.riser != null && p.w >= 2
          && !(runs[p.b].m && Math.abs(runs[p.a].m.lower - runs[p.b].m.upper) > (measured?.split?.platform ?? 1))) addDiff(p.a, p.b, runs[p.a].m.wr * p.w / riserW[p.a], runs[p.a].m.riser);
      }
      for (const [a, b] of ties) addDiff(a, b, W_TIE, 0);
      for (const c of active.values()) {
        if (c.b < 0) { A[c.a][c.a] += c.w; rhs[c.a] += c.w * c.target; } else addDiff(c.a, c.b, c.w, c.target);
      }
      // Gaussian elimination with partial pivoting.
      const x = new Float64Array(n);
      for (let col = 0; col < n; col++) {
        let piv = col;
        for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
        [A[col], A[piv]] = [A[piv], A[col]]; [rhs[col], rhs[piv]] = [rhs[piv], rhs[col]];
        const d = A[col][col] || 1e-9;
        for (let r = col + 1; r < n; r++) {
          const f = A[r][col] / d;
          if (!f) continue;
          for (let c = col; c < n; c++) A[r][c] -= f * A[col][c];
          rhs[r] -= f * rhs[col];
        }
      }
      for (let r = n - 1; r >= 0; r--) { let s = rhs[r]; for (let c = r + 1; c < n; c++) s -= A[r][c] * x[c]; x[r] = s / (A[r][r] || 1e-9); }
      return x;
    };
    let x = solve();
    for (let it = 0; it < 40; it++) {
      let added = 0;
      for (const p of pairs.values()) {
        if (p.kind !== 'riser') continue;
        if (p.w < 2) continue;
        const d = x[p.a] - x[p.b], hi = p.hi, lo = p.lo, key = `r${p.a},${p.b}`;
        // (The soft floor first: the hard one only where the soft one cannot hold the riser.
        // The greatest height holds weakly, about as much as the fit to a few
        // metres of tread: held hard, a cap passed down a flight lifts its
        // lower walls off the hillside; the pass below and the banks at the
        // walls' feet keep the faces within it.)
        if (p.soft !== null && d < p.soft - 0.05 && !active.has(key)) { active.set(key, { a: p.a, b: p.b, w: W_AIM * p.w, target: p.soft }); added++; }
        else if (d < lo - 0.05 && active.get(key)?.target !== lo) { active.set(key, { a: p.a, b: p.b, w: W_PEN * p.w, target: lo }); added++; }
        else if (d > hi + 0.05 && active.get(key)?.target !== hi) { active.set(key, { a: p.a, b: p.b, w: W_HI * p.w, target: hi }); added++; }
      }
      for (const r of terraces) {
        if (!footN[r.i] || r.m) continue;
        const f = foot[r.i] / footN[r.i], key = `f${r.i}`;
        // A wall with no tread below stands at least 1 m above the hillside at its foot (weakly: the risers come first).
        if (x[r.i] - f < 1 - 0.05 && !active.has(key)) { active.set(key, { a: r.i, b: -1, w: 20 * footN[r.i], target: f + 1 }); added++; }
      }
      if (!added) break;
      x = solve();
    }
    // The penalties hold the risers as equalities once active, which cannot all
    // hold where walls see each other's treads round a loop: a last pass up
    // the walls, from those with no tread below them, sets each within its
    // range of the walls below it. Where those ranges disagree (a long wall
    // over treads at different levels), the wall takes the level nearest to
    // all of them, weighted by the length of wall over each tread.
    // A plaza's walls move as one: its lead wall stands for them.
    const unit = new Map(ties.map(([a, b]) => [a, b]));
    const U = (r) => unit.get(r) ?? r;
    const belowOf = new Map(), aboveOf = new Map();
    for (const p of pairs.values()) {
      if (p.kind !== 'riser' || p.w < 2) continue;
      const a = U(p.a), b = U(p.b);
      if (a === b) continue;
      if (!belowOf.has(a)) belowOf.set(a, []);
      belowOf.get(a).push({ b, w: p.w, lo: p.lo, hi: p.hi });
      if (!aboveOf.has(b)) aboveOf.set(b, []);
      aboveOf.get(b).push(a);
    }
    const waiting = new Map(), queue = [];
    for (const r of terraces) {
      if (U(r.i) !== r.i) continue;
      const c = belowOf.get(r.i)?.length ?? 0; waiting.set(r.i, c); if (!c) queue.push(r.i);
    }
    while (queue.length) {
      const a = queue.shift();
      const bs = belowOf.get(a) ?? [];
      // A measured wall keeps its solved level: the scan, not the ranges, holds it.
      if (bs.length && !runs[a].m) {
        const least = Math.max(...bs.map(({ b, lo }) => x[b] + lo)), most = Math.min(...bs.map(({ b, hi }) => x[b] + hi));
        if (least <= most) x[a] = Math.max(least, Math.min(x[a], most));
        else {
          // A wall buried below a tread in front of it costs more than one standing over its cap.
          const cost = (y) => bs.reduce((c, { b, w, lo, hi }) => c + w * (4 * Math.max(0, x[b] + lo - y) + Math.max(0, y - x[b] - hi)), 0);
          const ends = bs.flatMap(({ b, lo, hi }) => [x[b] + lo, x[b] + hi]);
          x[a] = ends.reduce((best, y) => (cost(y) < cost(best) - 1e-9 ? y : best), ends[0]);
        }
      }
      for (const u of aboveOf.get(a) ?? []) { const c = waiting.get(u) - 1; waiting.set(u, c); if (!c) queue.push(u); }
    }
    for (const [a, b] of ties) x[a] = x[b];
    T.set(x);
  }
  for (const r of terraces) r.T = T[r.i];
  const riserOf = new Map(), riserInfo = [];
  for (const p of pairs.values()) {
    if (p.kind !== 'riser' || p.w < 2) continue;
    riserOf.set(`${p.a},${p.b}`, T[p.a] - T[p.b]);
    riserInfo.push({ a: p.a, b: p.b, h: T[p.a] - T[p.b], depth: p.depth / p.w, fall: p.fall / p.w, lo: p.lo, hi: p.hi, aim: p.aim });
  }
  const risers = [...riserOf.values()];
  const t2 = Date.now();

  // --- 4. Designed levels -------------------------------------------------------
  const lev = new Float32Array(NN).fill(NaN), kind = new Uint8Array(NN), owner = new Int32Array(NN).fill(-1);
  for (let k = 0; k < NN; k++) {
    if (!inArea[k]) continue;
    if (up[k] >= 0) {
      const r = up[k];
      let y = T[r];
      // Two walls of one tread that came out a little apart: blend across it.
      if (up2[k] >= 0 && Math.abs(T[up2[k]] - y) < 1) {
        const w = Math.exp(-(up2O[k] - upO[k]) / 2);
        y = (y + w * T[up2[k]]) / (1 + w);
      }
      if (upO[k] > MIN_TREAD && !below[k] && Math.abs(nat[k] - y) > P.cut) continue;
      // Before another wall, a tread runs back to it only at a level that
      // wall can stand over (no deeper than its greatest riser below its
      // top, nor above it): else the node lies on that wall's own lower
      // ground, which this tread does not reach (a tread 15 m off its wall
      // sank a strip of the southern group 11 m into the hill).
      if (below[k] && upO[k] > MIN_TREAD && Math.abs(nat[k] - y) > P.cut) {
        const b = belowR[k];
        if (T[b] - y > riserMax(b) + 0.5 || y > T[b] + 0.5) continue;
      }
      lev[k] = y; kind[k] = KIND.TREAD; owner[k] = r;
    } else if (low[k] >= 0) {
      // In front of a wall with no tread below it: the hillside, no deeper
      // than the wall's greatest face (P.apron, else its greatest riser);
      // below that the ground banks down to the hillside. The first P.foot
      // metres before the face are level across, at the hillside's height
      // at the strip's outer edge: a walk along the wall's foot, so that the
      // face shows down to it rather than into a slope.
      const r = low[k];
      const q = -lowO[k] < (P.foot ?? 0) ? runs[r].line.at(lowS[k], -P.foot) : null;
      const g = q ? N(q.x, q.z) : nat[k];
      // A measured wall: the ground before it no higher than the scan's level
      // under it, its face as tall as the scan shows.
      const m = runs[r].m;
      if (m) lev[k] = Math.max(Math.min(g, m.lower ?? g, T[r] - 0.3), T[r] - riserMax(r));
      else lev[k] = Math.max(Math.min(g, T[r] - 1), T[r] - Math.min(P.apron ?? Infinity, riserMax(r)));
      kind[k] = KIND.APRON; owner[k] = r;
    }
  }
  // --- Pads: plazas and the buildings' platforms ----------------------------------
  // padOf[k]: the pad a node belongs to (index into padList), or -1.
  const padOf = new Int32Array(NN).fill(-1);
  // claimOf[k]: the pad whose building outline holds the node, or -1.
  const claimOf = new Int32Array(NN).fill(-1);
  const padList = [];
  // Retaining walls where a tread steps down without a traced wall.
  const stepWalls = [];
  const boxNodes = (ring, grow, fn) => {
    const box = ringBox(ring);
    for (let j = Math.max(0, Math.floor((box.z0 - grow - G.z0) / S)); j <= Math.min(G.nz - 1, Math.ceil((box.z1 + grow - G.z0) / S)); j++) {
      for (let i = Math.max(0, Math.floor((box.x0 - grow - G.x0) / S)); i <= Math.min(G.nx - 1, Math.ceil((box.x1 + grow - G.x0) / S)); i++) {
        const k = j * G.nx + i;
        if (inArea[k]) fn(k, X(i), Z(j));
      }
    }
  };
  // A level fitted to the ground round a ring's edge rather than under it,
  // and set into the slope: a metre of fill (a retaining wall downhill)
  // weighs P.pad.cut times a metre of cut (a bank uphill), so a pad on a
  // hillside sits low and its wall stays short.
  const setInto = (ring, y) => {
    const out = grow(ring, 0.75), L = new Line([...out, out[0]]), o = [];
    for (let s = 0; s < L.length; s += 1) {
      const q = L.at(s), k = nodeAt(q.x, q.z);
      o.push(k >= 0 && !Number.isNaN(lev[k]) && padOf[k] < 0 ? lev[k] : N(q.x, q.z));
    }
    const wf = P.pad?.cut ?? 3;
    for (let it = 0; o.length && it < 30; it++) {
      let s = 0, w = 0;
      for (const v of o) { const wi = v < y ? wf : 1; s += wi * v; w += wi; }
      y = s / w;
    }
    return y;
  };
  // Plazas: one plane over all but masonry, at the level of the walls whose
  // treads lie in it, or set into the ground where none does.
  planes.forEach((pl, pi) => {
    let y = NaN;
    if (pl.lead >= 0) y = T[pl.lead];
    else if (MP.has(pl.pad.key)) y = MP.get(pl.pad.key).y;
    else {
      let s = 0, c = 0;
      boxNodes(pl.pad.ring, 0, (k) => { if (inPlaza[k] === pi) { s += nat[k]; c++; } });
      if (c) y = setInto(pl.pad.ring, s / c);
    }
    if (Number.isNaN(y)) return;
    const id = padList.push({ key: pl.pad.key, ring: pl.pad.ring, y, plaza: true, members: [], rise: MP.has(pl.pad.key) ? (P.pad?.measuredRise ?? P.riser[1]) : P.riser[1] }) - 1;
    boxNodes(pl.pad.ring, 0, (k) => {
      if (inPlaza[k] !== pi) return;
      if (up[k] >= 0 && upO[k] <= 10 && pl.apart.has(up[k])) { inPlaza[k] = -1; return; }
      lev[k] = y; kind[k] = KIND.PAD; owner[k] = -1; padOf[k] = id;
    });
  });
  // Buildings: every claimed outline stands on a level pad, its outline
  // grown by P.pad.margin. A claim mostly on a tread or plaza takes its
  // level; one off the traced terraces takes the mean of the ground under it.
  // Claims less than P.pad.gap apart with no wall between them share one pad
  // (their convex hull) while their levels lie within P.pad.merge of each
  // other; a pad off the terraces that overlaps a tread within that of its
  // level takes the tread's level. Inside the claims the pad replaces
  // everything; round them it takes open ground, aprons, banks and treads
  // within 0.6 m of its level, so it never cuts across a terrace.
  const floors = new Map();
  const lanes = { area: 0 };
  if (claims.length) {
    const PD = { margin: 1.2, gap: 3, merge: 1, snap: 0.5, scanMerge: 0.4, ...P.pad };
    const C = claims.map((c, ci) => {
      const nodes = [];
      boxNodes(c.ring, 0, (k, x, z) => { if (inRing(c.ring, x, z)) nodes.push(k); });
      let natS = 0, natC = 0;
      const on = [];
      for (const k of nodes) {
        natS += nat[k]; natC++;
        if (kind[k] === KIND.TREAD || kind[k] === KIND.PAD) on.push(lev[k]);
      }
      on.sort((a, b) => a - b);
      let anchor = nodes.length && on.length >= 0.5 * nodes.length ? on[Math.floor(on.length / 2)] : null;
      let plaza = anchor !== null && nodes.some((k) => padOf[k] >= 0);
      // A measured floor stands, unless the tread or plaza it lies on is
      // within PD.snap of it (then the floor is flush with it).
      const m = MC.get(c.key);
      let fromScan = false;
      if (m && (anchor === null || Math.abs(anchor - m.y) > PD.snap)) { anchor = m.y; plaza = false; fromScan = true; }
      const level = anchor ?? (natC ? natS / natC : N(c.ring[0].x, c.ring[0].z));
      const cx = c.ring.reduce((s, q) => s + q.x, 0) / c.ring.length, cz = c.ring.reduce((s, q) => s + q.z, 0) / c.ring.length;
      return { ...c, ci, nodes, anchor, plaza, fromScan, wScan: m?.w ?? 0, level, area: Math.max(1, nodes.length) * S * S, centre: { x: cx, z: cz }, grown: grow(c.ring, PD.margin) };
    });
    // Groups by union-find, nearest levels first.
    const parent = C.map((_, i) => i), find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const G2 = C.map((c) => ({ lo: c.level, hi: c.level, anchor: c.anchor }));
    const blocked = (a, b) => {
      for (const e of index.query(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))) {
        if (crosses(a.x, a.z, b.x, b.z, e.a.x, e.a.z, e.b.x, e.b.z)) return true;
      }
      return false;
    };
    const cand = [];
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j];
      if (Math.abs(a.centre.x - b.centre.x) > 40 || Math.abs(a.centre.z - b.centre.z) > 40) continue;
      const gap = Math.min(...a.ring.map((q) => (inRing(b.ring, q.x, q.z) ? 0 : ringDistance(b.ring, q.x, q.z))), ...b.ring.map((q) => (inRing(a.ring, q.x, q.z) ? 0 : ringDistance(a.ring, q.x, q.z))));
      if (gap > PD.gap || blocked(a.centre, b.centre)) continue;
      cand.push({ i, j, d: Math.abs(a.level - b.level) });
    }
    cand.sort((p, q) => p.d - q.d);
    for (const { i, j } of cand) {
      const a = find(i), b = find(j);
      if (a === b) continue;
      const A = G2[a], B = G2[b];
      // Two anchored floors share a pad only at one level; measured ones
      // within PD.scanMerge (the scan's scatter over a ruined floor) do.
      if (A.anchor !== null && B.anchor !== null && Math.abs(A.anchor - B.anchor) > (C[i].fromScan || C[j].fromScan ? PD.scanMerge : 0.05)) continue;
      if (Math.max(A.hi, B.hi) - Math.min(A.lo, B.lo) > PD.merge) continue;
      parent[b] = a;
      G2[a] = { lo: Math.min(A.lo, B.lo), hi: Math.max(A.hi, B.hi), anchor: A.anchor ?? B.anchor };
    }
    const groups = new Map();
    C.forEach((c, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(c); });
    const ordered = [...groups.values()].sort((a, b) => b.reduce((s, c) => s + c.area, 0) - a.reduce((s, c) => s + c.area, 0));
    // The walk round each building (its margin) belongs to its own pad: a
    // neighbouring pad's outline (a convex hull) may reach over it, but
    // stops at its edge, so no building stands against another pad's ground
    // and the step between the two lies on the smaller pad's edge, where its
    // walls are built. Where two margins meet, the nearer building's.
    const reserved = new Int32Array(NN).fill(-1), resD = new Float32Array(NN).fill(Infinity);
    ordered.forEach((members, g) => {
      for (const c of members) boxNodes(c.grown, 0, (k, x, z) => {
        if (!inRing(c.grown, x, z)) return;
        const d = inRing(c.ring, x, z) ? 0 : ringDistance(c.ring, x, z);
        if (d < resD[k]) { resD[k] = d; reserved[k] = g; }
      });
    });
    for (const [g, members] of ordered.entries()) {
      const ring = hull(members.flatMap((c) => c.grown));
      const anchored = members.find((c) => c.anchor !== null);
      let y = anchored ? anchored.anchor : members.reduce((s, c) => s + c.level * c.area, 0) / members.reduce((s, c) => s + c.area, 0);
      let on = anchored ? (anchored.plaza ? 'plaza' : 'tread') : 'fitted';
      // Measured floors on one pad: their mean, weighted by the scan's weight and the floor's area.
      const scanned = members.filter((c) => c.fromScan);
      if (scanned.length && !members.some((c) => c.anchor !== null && !c.fromScan)) {
        y = scanned.reduce((s, c) => s + c.anchor * c.wScan * c.area, 0) / scanned.reduce((s, c) => s + c.wScan * c.area, 0);
        on = 'measured';
      }
      if (!anchored) {
        y = setInto(ring, y);
        // Off the terraces: a tread the pad overlaps, within the merge range, gives its level.
        const bins = new Map();
        boxNodes(ring, 0, (k, x, z) => {
          if ((kind[k] === KIND.TREAD || kind[k] === KIND.PAD) && Math.abs(lev[k] - y) < PD.merge && inRing(ring, x, z)) {
            const b = Math.round(lev[k] * 10); bins.set(b, (bins.get(b) ?? 0) + 1);
          }
        });
        let best = null;
        for (const [b, c] of bins) if (c >= 8 && (!best || c > best[1])) best = [b, c];
        if (best) {
          // The level itself, not the bin's: the tread nodes' median in the bin.
          const vals = [];
          boxNodes(ring, 0, (k, x, z) => { if ((kind[k] === KIND.TREAD || kind[k] === KIND.PAD) && Math.round(lev[k] * 10) === best[0] && inRing(ring, x, z)) vals.push(lev[k]); });
          vals.sort((p, q) => p - q);
          y = vals[Math.floor(vals.length / 2)]; on = 'tread';
        }
      }
      const key = members.length > 1 ? `pad:${members[0].key}+${members.length - 1}` : `pad:${members[0].key}`;
      const id = padList.push({ key, ring, y, plaza: false, members: members.map((c) => c.key), on, rise: on === 'measured' ? (P.pad?.measuredRise ?? P.riser[1]) : P.riser[1] }) - 1;
      const own = new Set(members.flatMap((c) => c.nodes));
      boxNodes(ring, 0, (k, x, z) => {
        if (!own.has(k)) {
          if (!inRing(ring, x, z) || padOf[k] >= 0 || (reserved[k] >= 0 && reserved[k] !== g)) return;
          const open = kind[k] === KIND.NONE || kind[k] === KIND.APRON || kind[k] === KIND.BANK;
          if (!open && !(kind[k] === KIND.TREAD && Math.abs(lev[k] - y) < 0.6)) return;
        }
        lev[k] = y; kind[k] = KIND.PAD; owner[k] = -1; padOf[k] = id;
        if (own.has(k)) claimOf[k] = id;
      });
      for (const c of members) floors.set(c.key, { y, pad: key, on, claims: members.length });
    }
  }
  // --- Lanes and courts: open ground enclosed by the works ----------------------------
  // Open ground narrower than twice P.lane between treads and platforms (a
  // morphological closing of the designed floor: lanes, the gaps between
  // neighbouring platforms, corners), or than twice P.court between the
  // buildings' platforms (the open ground among the groups of houses), is
  // not hillside but part of the works.
  // It is levelled across, between the floors on either side of it, so
  // that the platforms round it stand on their walls (built below, where
  // the ground before or behind a pad's edge differs from it) instead of
  // meeting a slope of the surface model halfway up. Steps between lane
  // levels are eased into ramps with the banks below. Wider open ground
  // stays hillside, banked to the works at its edges.
  if (P.lane) {
    const isFloor = (k) => kind[k] === KIND.TREAD || kind[k] === KIND.PAD || kind[k] === KIND.APRON;
    const DD = S * Math.SQRT2;
    const dist = (src) => {
      const d = new Float32Array(NN).fill(1e9);
      for (let k = 0; k < NN; k++) if (src(k)) d[k] = 0;
      for (const fwd of [true, false]) {
        for (let jj = 0; jj < G.nz; jj++) {
          const j = fwd ? jj : G.nz - 1 - jj;
          for (let ii = 0; ii < G.nx; ii++) {
            const i = fwd ? ii : G.nx - 1 - ii, k = j * G.nx + i, sg = fwd ? -1 : 1;
            for (const [a, b, w] of [[sg, 0, S], [0, sg, S], [sg, sg, DD], [-sg, sg, DD]]) {
              const i2 = i + a, j2 = j + b;
              if (i2 < 0 || j2 < 0 || i2 >= G.nx || j2 >= G.nz) continue;
              const q = j2 * G.nx + i2;
              if (d[q] + w < d[k]) d[k] = d[q] + w;
            }
          }
        }
      }
      return d;
    };
    // Closings: of all the floor, P.lane; of the buildings' platforms, P.court.
    const closed = (src, r) => { const near = dist(src); const far = dist((k) => !inArea[k] || near[k] > r); return (k) => far[k] > r; };
    const inLane = closed(isFloor, P.lane);
    const inCourt = P.court ? closed((k) => kind[k] === KIND.PAD, P.court) : () => false;
    const gap = [];
    for (let k = 0; k < NN; k++) if (inArea[k] && Number.isNaN(lev[k]) && (inLane(k) || inCourt(k))) gap.push(k);
    // The level across the gap: from each node, rays in 16 directions to
    // the first floor they meet through open ground (within twice the
    // closing radius); across the opposite pair that spans the gap most
    // narrowly, the hillside at its middle, held between the two floors. A
    // lane is level across and follows the hillside along its length, never
    // above the higher or below the lower of the floors beside it: the
    // higher stands on its retaining wall over the lane, the lane on a cut
    // wall of the lower, each holding part of the step.
    const isGap = new Uint8Array(NN);
    for (const k of gap) isGap[k] = 1;
    const reach = 2 * Math.max(P.lane, P.court ?? 0);
    const dirs = Array.from({ length: 16 }, (_, a) => [Math.cos((a * Math.PI) / 8), Math.sin((a * Math.PI) / 8)]);
    const L = new Float32Array(NN).fill(Infinity);
    const hitD = new Float32Array(16), hitY = new Float32Array(16);
    for (const k of gap) {
      const i = k % G.nx, j = (k - i) / G.nx;
      for (let a = 0; a < 16; a++) {
        hitD[a] = Infinity;
        for (let t = S; t <= reach; t += S) {
          const ii = Math.round(i + (dirs[a][0] * t) / S), jj = Math.round(j + (dirs[a][1] * t) / S);
          if (ii < 0 || jj < 0 || ii >= G.nx || jj >= G.nz) break;
          const q = jj * G.nx + ii;
          if (isGap[q]) continue;
          if (isFloor(q)) { hitD[a] = t; hitY[a] = lev[q]; }
          break;
        }
      }
      let best = Infinity;
      for (let a = 0; a < 8; a++) {
        const d = hitD[a] + hitD[a + 8];
        if (!(d < best)) continue;
        best = d;
        // The hillside at the middle of the span, held between the two floors.
        const m = (hitD[a] - hitD[a + 8]) / 2, x = X(i) + dirs[a][0] * m, z = Z(j) + dirs[a][1] * m;
        L[k] = Math.min(Math.max(N(x, z), Math.min(hitY[a], hitY[a + 8])), Math.max(hitY[a], hitY[a + 8]));
      }
      if (best === Infinity) {
        // No pair spans it (a corner): the hillside, held between the nearest floors.
        let dmin = Infinity, lo = Infinity, hi = -Infinity;
        for (let a = 0; a < 16; a++) dmin = Math.min(dmin, hitD[a]);
        for (let a = 0; a < 16; a++) if (hitD[a] <= dmin + 2) { lo = Math.min(lo, hitY[a]); hi = Math.max(hi, hitY[a]); }
        if (lo < Infinity) L[k] = Math.min(Math.max(nat[k], lo), hi);
      }
    }
    // Where the narrowest span turns from one pair of floors to another the
    // level can jump from node to node: two passes of a median over the
    // lane's 3 × 3 neighbourhood take out lone nodes.
    for (let it = 0; it < 2; it++) {
      const prev = L.slice();
      for (const k of gap) {
        if (!Number.isFinite(prev[k])) continue;
        const v = [];
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = k + a + b * G.nx; if (isGap[q] && Number.isFinite(prev[q])) v.push(prev[q]); }
        v.sort((p, q) => p - q);
        L[k] = v[v.length >> 1];
      }
    }
    let n = 0;
    // A lane is not dug deeper than P.laneCut into the hillside: deeper, the
    // ground stays hillside, held by the cut walls of the floors beside it.
    for (const k of gap) if (Number.isFinite(L[k]) && nat[k] - L[k] <= (P.laneCut ?? Infinity)) { lev[k] = L[k]; kind[k] = KIND.LANE; owner[k] = -1; n++; }
    lanes.area = n * S * S;
  }
  // Inside a terrace wall's body: its front half takes the level before it,
  // its back half the tread's.
  const base = lev.slice();
  const levelNear = (x, z) => { const k = nodeAt(x, z); return k >= 0 && !Number.isNaN(base[k]) ? base[k] : N(x, z); };
  const walk = (r, oMin, oMax, fn) => {
    const L = r.line;
    const pad = Math.max(Math.abs(oMin), Math.abs(oMax)) + S;
    const j0 = Math.max(0, Math.floor((L.box.z0 - pad - G.z0) / S)), j1 = Math.min(G.nz - 1, Math.ceil((L.box.z1 + pad - G.z0) / S));
    const i0 = Math.max(0, Math.floor((L.box.x0 - pad - G.x0) / S)), i1 = Math.min(G.nx - 1, Math.ceil((L.box.x1 + pad - G.x0) / S));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * G.nx + i;
      if (!inArea[k]) continue;
      const c = L.closest(X(i), Z(j));
      if (c.over > EXT || c.o < oMin || c.o > oMax) continue;
      fn(k, c);
    }
  };
  for (const r of terraces) {
    walk(r, -0.3, P.body, (k, c) => {
      if (kind[k] === KIND.SIDE) return;
      if (c.o < P.body / 2) {
        const q = r.line.at(c.s, -FRONT);
        lev[k] = Math.max(Math.min(levelNear(q.x, q.z), T[r.i] - 0.3), T[r.i] - riserMax(r.i) - 0.3);
      } else lev[k] = T[r.i];
      kind[k] = KIND.WALL; owner[k] = r.i; padOf[k] = -1;
    });
  }
  // A wall whose level stands more than its greatest height over the ground
  // before it shows no more than that height: the rest lies in an earth bank
  // before its foot, falling at about 40° (as the ground patch's banks) onto
  // the tread or apron below. A level berm P.foot wide runs along the foot
  // first, so that the face stands on level ground and the bank falls away
  // from it rather than leaning on the stone.
  // The bank lies on the wall's own apron or the tread directly below it,
  // never across the next wall down.
  {
    const FALL = Math.tan((40 * Math.PI) / 180);
    const under = new Map();
    for (const p of pairs.values()) if (p.kind === 'riser') { if (!under.has(p.a)) under.set(p.a, new Set()); under.get(p.a).add(p.b); }
    for (const r of terraces) {
      // A wall the scan measures shows its face down to the ground before it.
      if (r.m) continue;
      const foot = T[r.i] - riserMax(r.i) - 0.3, reach = 20, mine = under.get(r.i) ?? new Set();
      walk(r, -0.3 - reach, -0.3, (k, c) => {
        if (Number.isNaN(lev[k]) || padOf[k] >= 0) return;
        if (kind[k] !== KIND.TREAD && kind[k] !== KIND.APRON && kind[k] !== KIND.BANK) return;
        if (owner[k] !== r.i && !mine.has(owner[k])) return;
        const y = foot - Math.max(0, -c.o - 0.3 - (P.foot ?? 0)) * FALL;
        if (lev[k] < y) { lev[k] = y; kind[k] = KIND.BANK; }
      });
    }
  }
  // Side walls: each half takes the level beside it where that is designed;
  // against the open hillside the wall's top stays at the tread's level and
  // the hillside banks to it.
  const designedNear = (x, z) => { const k = nodeAt(x, z); return k >= 0 && !Number.isNaN(base[k]) ? base[k] : null; };
  for (const r of runs) {
    if (r.kind !== 'side') continue;
    walk(r, -SH, SH, (k, c) => {
      // A cross wall at a cut leaves the terrace wall's own body alone
      // where it holds the level before the face (its front half): taking
      // the treads' levels there, the ground stood as a wedge of earth
      // before the face.
      if (r.cut && c.s < P.body / 2) return;
      const sg = Math.sign(c.o || 1), q = r.line.at(c.s, sg * (SH + 0.5)), p = r.line.at(c.s, -sg * (SH + 0.5));
      const y = designedNear(q.x, q.z) ?? designedNear(p.x, p.z);
      lev[k] = y ?? N(q.x, q.z); kind[k] = KIND.SIDE; owner[k] = r.i; padOf[k] = -1;
    });
  }
  // Pads' retaining walls: along a pad's edge, where the ground before it
  // lies more than 0.3 m below the pad, except where a traced wall or a stair
  // already holds it. Their bodies lie inside the pad's margin, the front
  // half at the level before them, as for the terrace walls.
  {
    const PB = P.pad?.body ?? 0.9;
    const nearWall = (x, z) => {
      for (const e of index.query(x - 2, z - 2, x + 2, z + 2)) {
        const ex = e.b.x - e.a.x, ez = e.b.z - e.a.z, l2 = ex * ex + ez * ez || 1;
        const t = Math.min(1, Math.max(0, ((x - e.a.x) * ex + (z - e.a.z) * ez) / l2));
        if (Math.hypot(x - e.a.x - ex * t, z - e.a.z - ez * t) < 1.8) return true;
      }
      return false;
    };
    const nearStair = (x, z) => stairLines.some((st) => { const c = st.line.closest(x, z); return c.over <= 0.3 && Math.abs(c.o) <= st.width / 2 + 2 * SH + 0.5; });
    padList.forEach((pd, id) => {
      // The ring with the pad on its left (x east, z south).
      let ring = pd.ring.slice();
      let A = 0;
      for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; A += a.x * b.z - b.x * a.z; }
      if (A > 0) ring = ring.reverse();
      const L = new Line([...ring, ring[0]]);
      const before = (s) => {
        const q = L.at(s, -FRONT), k = nodeAt(q.x, q.z);
        return k >= 0 && !Number.isNaN(lev[k]) && padOf[k] !== id ? lev[k] : N(q.x, q.z);
      };
      const mine = (s) => { const q = L.at(s, PB + 0.3), k = nodeAt(q.x, q.z); return k >= 0 && padOf[k] === id; };
      const spans = [];
      let cur = null;
      for (let s = 0; s <= L.length + 1e-6; s += 0.25) {
        const q = L.at(Math.min(s, L.length));
        if (!mine(s) || nearWall(q.x, q.z) || nearStair(q.x, q.z) || pd.y - before(s) <= 0.3) continue;
        // Gaps under a metre (one node of a lane at the pad's level, where
        // the lane's span turns) are closed.
        if (!cur || s - cur[1] > (P.foot ? 1.0 : 0.5)) spans.push((cur = [s, s]));
        cur[1] = Math.min(s, L.length);
      }
      pd.edge = { line: L, spans: spans.filter(([a, b]) => b - a >= 1) };
      // Its tallest face, for the report.
      pd.edge.rise = Math.max(0, ...pd.edge.spans.flatMap(([a, b]) => { const r = []; for (let s = a; s <= b; s += 0.5) r.push(pd.y - before(s)); return r; }));
      if (!pd.edge.spans.length) return;
      // Before a wall that faces the open hillside, a level walk P.foot wide
      // at the hillside's height at its outer edge: the face shows down to
      // it, and the slope falls away beyond.
      if (P.foot) {
        walk({ line: L }, -0.3 - P.foot, -0.3, (k, c) => {
          if (!Number.isNaN(lev[k]) || !pd.edge.spans.some(([a, b]) => c.s >= a - 0.1 && c.s <= b + 0.1)) return;
          const q = L.at(c.s, -0.3 - P.foot);
          lev[k] = Math.max(Math.min(N(q.x, q.z), pd.y - 0.3), pd.y - (pd.rise ?? P.riser[1]) - 0.3); kind[k] = KIND.LANE; owner[k] = -1;
        });
      }
      walk({ line: L }, -0.3, PB, (k, c) => {
        if (kind[k] === KIND.WALL || kind[k] === KIND.SIDE || (claimOf[k] >= 0 && claimOf[k] !== id)) return;
        if (!pd.edge.spans.some(([a, b]) => c.s >= a - 0.1 && c.s <= b + 0.1)) return;
        if (c.o < PB / 2) lev[k] = Math.max(Math.min(before(c.s), pd.y - 0.3), pd.y - (pd.rise ?? P.riser[1]) - 0.3);
        else lev[k] = pd.y;
        kind[k] = KIND.WALL; owner[k] = -1; padOf[k] = id;
      });
      // As for the terrace walls: no face higher than a platform wall's
      // greatest height, the rest in a bank at its foot.
      const foot = pd.y - (pd.rise ?? P.riser[1]) - 0.3, FALL = Math.tan((40 * Math.PI) / 180);
      if (pd.on !== 'measured') walk({ line: L }, -20.3, -0.3, (k, c) => {
        if (Number.isNaN(lev[k]) || padOf[k] >= 0 || claimOf[k] >= 0) return;
        if (kind[k] !== KIND.TREAD && kind[k] !== KIND.APRON && kind[k] !== KIND.BANK) return;
        if (!pd.edge.spans.some(([a, b]) => c.s >= a - 0.1 && c.s <= b + 0.1)) return;
        const y = foot - Math.max(0, -c.o - 0.3 - (P.foot ?? 0)) * FALL;
        if (lev[k] < y) { lev[k] = y; kind[k] = KIND.BANK; }
      });
    });
    // Cut walls: where a pad is cut into the slope and the ground behind its
    // edge stands more than P.pad.cutWall above it, a retaining wall holds
    // the hillside, its face on the pad's edge and its body behind it, its
    // top level with the ground behind in runs of at most 3 m (no higher
    // than the greatest riser). Without it the cut is a grid-wide cliff.
    const CUT = P.pad?.cutWall ?? 0.5;
    padList.forEach((pd, id) => {
      let ring = pd.ring.slice();
      let A = 0;
      for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; A += a.x * b.z - b.x * a.z; }
      if (A < 0) ring = ring.reverse(); // the pad on the right, the hillside on the left
      const L = new Line([...ring, ring[0]]);
      const behind = (s) => {
        const q = L.at(s, PB + 0.4), k = nodeAt(q.x, q.z);
        return k >= 0 && !Number.isNaN(lev[k]) && padOf[k] !== id ? lev[k] : N(q.x, q.z);
      };
      const mine = (s) => { const q = L.at(s, -0.6), k = nodeAt(q.x, q.z); return k >= 0 && padOf[k] === id; };
      const spans = [];
      let cur = null;
      for (let s = 0; s <= L.length + 1e-6; s += 0.25) {
        const q = L.at(Math.min(s, L.length));
        if (!mine(s) || nearWall(q.x, q.z) || nearStair(q.x, q.z) || behind(s) - pd.y <= CUT) continue;
        if (!cur || s - cur[1] > 0.5) spans.push((cur = [s, s]));
        cur[1] = Math.min(s, L.length);
      }
      const segs = [];
      for (const [a, b] of spans.filter(([a, b]) => b - a >= 1)) {
        const n = Math.ceil((b - a) / 3);
        for (let i = 0; i < n; i++) {
          const s0 = a + ((b - a) * i) / n, s1 = a + ((b - a) * (i + 1)) / n;
          let top = -Infinity;
          for (let s = s0; s <= s1 + 1e-6; s += 0.25) top = Math.max(top, behind(s));
          segs.push([s0, s1, Math.min(top, pd.y + (pd.rise ?? P.riser[1]))]);
        }
      }
      if (!segs.length) return;
      pd.cut = { line: L, segs, rise: Math.max(...segs.map((g) => g[2] - pd.y)) };
      walk({ line: L }, -0.3, PB, (k, c) => {
        if (kind[k] === KIND.WALL || kind[k] === KIND.SIDE || kind[k] === KIND.STAIR || kind[k] === KIND.LANDING) return;
        if ((padOf[k] >= 0 && padOf[k] !== id) || (claimOf[k] >= 0 && claimOf[k] !== id)) return;
        const g = segs.find(([a, b]) => c.s >= a - 0.1 && c.s <= b + 0.1);
        if (!g) return;
        lev[k] = c.o < PB / 2 ? pd.y : g[2];
        kind[k] = KIND.WALL; owner[k] = -1; padOf[k] = id;
      });
    });
    // Steps where a pad meets lower ground away from its outline (houses
    // back to back on different levels, a pad cut short by its neighbour's
    // margin, a lane or tread against it): the boundary between the nodes
    // becomes a retaining wall as at the pad's edge, its face on the lower
    // side. Without it the step smears into a steep bank of earth.
    // So, where P.stepWall is set, does a step of more than that between
    // two treads, or a tread and the lower ground before it, where no
    // traced wall stands (beyond a wall's end, where the next terrace
    // carries on at its own level): a retaining wall holds it, as the
    // Inca terraces end in returns rather than earth slopes.
    if (P.foot) {
      const floorK = (k) => kind[k] === KIND.PAD || kind[k] === KIND.TREAD || kind[k] === KIND.APRON || kind[k] === KIND.LANE || kind[k] === KIND.BANK;
      const lowerK = (k) => kind[k] === KIND.PAD || kind[k] === KIND.TREAD || kind[k] === KIND.APRON || kind[k] === KIND.LANE || kind[k] === KIND.LANDING;
      const groups = new Map();
      // Lanes and courts, each its own group: the connected lane nodes.
      const laneOf = new Int32Array(G.nx * G.nz).fill(-1);
      if (P.stepWall) {
        let n = 0;
        for (let k0 = 0; k0 < laneOf.length; k0++) {
          if (kind[k0] !== KIND.LANE || laneOf[k0] >= 0) continue;
          const stack = [k0];
          laneOf[k0] = n;
          while (stack.length) {
            const k = stack.pop(), i = k % G.nx;
            for (const q of [i > 0 ? k - 1 : -1, i < G.nx - 1 ? k + 1 : -1, k - G.nx, k + G.nx]) {
              if (q < 0 || q >= laneOf.length || laneOf[q] >= 0 || kind[q] !== KIND.LANE) continue;
              laneOf[q] = n; stack.push(q);
            }
          }
          n++;
        }
      }
      for (let j = 1; j < G.nz - 1; j++) for (let i = 1; i < G.nx - 1; i++) {
        const k = j * G.nx + i;
        const isPad = padOf[k] >= 0 && kind[k] === KIND.PAD, isTread = P.stepWall && kind[k] === KIND.TREAD && owner[k] >= 0 && padOf[k] < 0;
        const isLane = P.stepWall && kind[k] === KIND.LANE && padOf[k] < 0;
        if (!isPad && !isTread && !isLane) continue;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const q = k + di + dj * G.nx;
          if (!inArea[q] || Number.isNaN(lev[q])) continue;
          if (isPad && (!floorK(q) || padOf[q] === padOf[k] || lev[k] - lev[q] <= 0.3)) continue;
          if (isTread && (!lowerK(q) || (kind[q] === KIND.TREAD && owner[q] === owner[k]) || lev[k] - lev[q] <= P.stepWall)) continue;
          if (isLane && (!lowerK(q) || kind[q] === KIND.LANE || lev[k] - lev[q] <= P.stepWall)) continue;
          const g = isPad ? `${padOf[k]}` : isLane ? `l${laneOf[k]}` : `t${owner[k]}`;
          if (!groups.has(g)) groups.set(g, []);
          groups.get(g).push({ x: X(i) + (di * S) / 2, z: Z(j) + (dj * S) / 2, ux: -di, uz: -dj, hi: lev[k] });
        }
      }
      // Douglas–Peucker on an ordered chain.
      const simplify = (pts, tol) => {
        if (pts.length < 3) return pts;
        const a = pts[0], b = pts.at(-1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9;
        let worst = -1, wd = 0;
        for (let i = 1; i < pts.length - 1; i++) {
          const d = Math.abs((b.x - a.x) * (a.z - pts[i].z) - (a.x - pts[i].x) * (b.z - a.z)) / l;
          if (d > wd) { wd = d; worst = i; }
        }
        if (wd <= tol) return [a, b];
        return simplify(pts.slice(0, worst + 1), tol).slice(0, -1).concat(simplify(pts.slice(worst), tol));
      };
      for (const [g, pts] of groups) {
        // A tread's step: its run, level and the test for its own nodes.
        const lane = g[0] === 'l' ? +g.slice(1) : -1, tr = g[0] === 't' ? +g.slice(1) : -1;
        const id = tr >= 0 || lane >= 0 ? -1 : +g, pd = tr >= 0 || lane >= 0 ? null : padList[id];
        const own = (k) => (lane >= 0 ? laneOf[k] === lane : tr >= 0 ? kind[k] === KIND.TREAD && owner[k] === tr : padOf[k] === id);
        // Order the boundary points into chains (neighbours within 0.8 m).
        const left = new Set(pts.keys());
        const near = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
        while (left.size) {
          // Start from an end: the point with the fewest neighbours.
          let start = -1, fewest = Infinity;
          for (const i of left) {
            let n = 0;
            for (const j of left) if (j !== i && near(pts[i], pts[j]) < 0.8) n++;
            if (n < fewest) { fewest = n; start = i; }
          }
          const chain = [pts[start]];
          left.delete(start);
          for (;;) {
            let best = -1, bd = 0.8;
            for (const j of left) { const d = near(chain.at(-1), pts[j]); if (d < bd) { bd = d; best = j; } }
            if (best < 0) break;
            chain.push(pts[best]); left.delete(best);
          }
          // A lane's level can change along its edge: one wall per level.
          const pieces = [[chain[0]]];
          for (let i = 1; i < chain.length; i++) {
            if (Math.abs(chain[i].hi - chain[i - 1].hi) > 0.25) pieces.push([]);
            pieces.at(-1).push(chain[i]);
          }
          for (const chain of pieces) {
          const line = simplify(chain, 0.3);
          if (line.length < 2) continue;
          let L = new Line(line);
          if (L.length < (pd ? 1 : 0.9)) continue;
          // The pad on the left.
          let side = 0;
          for (const p of chain) side += L.closest(p.x + p.ux * 0.2, p.z + p.uz * 0.2).o;
          if (side < 0) L = new Line(line.slice().reverse());
          const his = chain.map((p) => p.hi).sort((p, q) => p - q), top = pd ? pd.y : his[his.length >> 1];
          const lowAt = (s) => {
            let y = Infinity;
            for (const o of [-0.25, -0.6]) {
              const q = L.at(s, o), k = nodeAt(q.x, q.z);
              if (k >= 0 && !Number.isNaN(lev[k]) && !own(k) && kind[k] !== KIND.WALL) y = Math.min(y, lev[k]);
            }
            return Number.isFinite(y) ? Math.min(y, top - 0.3) : top - 0.3;
          };
          const lows = [];
          for (let s = 0; s <= L.length; s += 0.25) lows.push(lowAt(s));
          const low = (s) => lows[Math.min(lows.length - 1, Math.max(0, Math.round(s / 0.25)))];
          walk({ line: L }, -0.3, PB, (k, c) => {
            if (kind[k] === KIND.WALL || kind[k] === KIND.SIDE || kind[k] === KIND.STAIR || kind[k] === KIND.LANDING) return;
            if (c.o >= 0 && !own(k)) return;
            if (!pd && (padOf[k] >= 0 || claimOf[k] >= 0)) return;
            lev[k] = c.o < PB / 2 ? low(c.s) : top;
            kind[k] = KIND.WALL; owner[k] = -1; padOf[k] = id;
          });
          if (pd) (pd.steps ??= []).push({ line: L, low });
          else stepWalls.push({ line: L, low, top, run: lane >= 0 ? null : runs[tr], key: lane >= 0 ? null : runs[tr].key });
          }
        }
      }
    }
  }
  // --- Stairs: landings on the treads, flights at the walls ----------------------
  const withWalls = lev.slice();
  const levelOf = (x, z) => { const k = nodeAt(x, z); return k >= 0 && !Number.isNaN(withWalls[k]) ? withWalls[k] : N(x, z); };
  const DS = 0.25;
  for (const st of stairLines) {
    const L = st.line, m = Math.max(2, Math.ceil(L.length / DS));
    const ds = L.length / m;
    let target = Array.from({ length: m + 1 }, (_, i) => { const q = L.at(i * ds); return levelOf(q.x, q.z); });
    // A stair given `smooth` (m) follows the ground's running mean: over
    // open hillside, not its bumps.
    if (st.smooth) {
      const h = Math.max(1, Math.round(st.smooth / 2 / ds)), src = target.slice();
      target = target.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - h); j <= Math.min(m, i + h); j++) { s += src[j]; c++; } return s / c; });
    }
    // Beyond the ends, the ground the stair arrives on.
    const qa = L.at(0, 0), qb = L.at(L.length);
    const da = L.d[0], db = L.d.at(-1);
    const yA = levelOf(qa.x - da.x * 0.8, qa.z - da.z * 0.8), yB = levelOf(qb.x + db.x * 0.8, qb.z + db.z * 0.8);
    target[0] = (target[0] + yA) / 2; target[m] = (target[m] + yB) / 2;
    // Held to the steepest gradient both ways and averaged, so that each climb
    // is centred on its wall and the stair follows the ground between.
    const g = P.stair.gradient * ds;
    const fwd = target.slice(), bwd = target.slice();
    for (let i = 1; i <= m; i++) fwd[i] = Math.min(fwd[i - 1] + g, Math.max(fwd[i - 1] - g, fwd[i]));
    for (let i = m - 1; i >= 0; i--) bwd[i] = Math.min(bwd[i + 1] + g, Math.max(bwd[i + 1] - g, bwd[i]));
    const ramp = fwd.map((v, i) => (v + bwd[i]) / 2);
    st.ds = ds; st.ramp = ramp;
    st.rampAt = (s) => { const f = Math.min(m, Math.max(0, s / ds)), i = Math.min(m - 1, Math.floor(f)); return lerp(ramp[i], ramp[i + 1], f - i); };
    st.slopeAt = (s) => { const i = Math.min(m - 1, Math.max(0, Math.floor(s / ds))); return Math.abs(ramp[i + 1] - ramp[i]) / ds; };
    const w = st.width / 2;
    st.band = (x, z) => { const c = L.closest(x, z); return c.over <= 0.3 && Math.abs(c.o) <= w + 2 * SH ? c : null; };
    walk({ line: L }, -(w + 2 * SH), w + 2 * SH, (k, c) => {
      if (c.over > 0.3) return;
      const y = st.rampAt(c.s), flight = st.slopeAt(c.s) > 0.02;
      if (Math.abs(c.o) <= w) { lev[k] = flight ? y - 0.3 : y; kind[k] = flight ? KIND.STAIR : KIND.LANDING; }
      else if (Math.abs(c.o) < w + SH) { lev[k] = flight ? y - 0.3 : y; kind[k] = KIND.SIDE; }
      else {
        const q = L.at(c.s, Math.sign(c.o) * (w + 2 * SH + 0.5));
        lev[k] = levelOf(q.x, q.z); kind[k] = KIND.SIDE;
      }
      owner[k] = -2 - stairLines.indexOf(st); padOf[k] = -1;
    });
  }

  // --- Where masonry stands -------------------------------------------------------
  // A terrace wall stops where the tread behind gives way to a bank (the
  // hillside dips below it) rather than stand free; a side wall stands only
  // where it holds a tread or platform on one side; neither crosses a stair.
  // Elsewhere their bands are let down with the banks, or they would stand
  // as ridges of ground.
  const inStair = (x, z) => stairLines.some((st) => st.band(x, z));
  {
    const yAt = (x, z) => { const k = nodeAt(x, z); return k >= 0 && !Number.isNaN(lev[k]) ? lev[k] : N(x, z); };
    const kindAt = (x, z) => { const k = nodeAt(x, z); return k >= 0 && !Number.isNaN(lev[k]) ? kind[k] : KIND.NONE; };
    const spansOf = (L, ok, bridge, min) => {
      const spans = [];
      let cur = null;
      for (let s = 0; s <= L.length + 1e-6; s += 0.25) {
        const q = L.at(Math.min(s, L.length));
        if (inStair(q.x, q.z) || !ok(Math.min(s, L.length))) continue;
        if (!cur || s - cur[1] > bridge) spans.push((cur = [s, s]));
        cur[1] = Math.min(s, L.length);
      }
      return spans.filter(([a, b]) => b - a >= min);
    };
    for (const r of runs) {
      const L = r.line;
      if (r.kind === 'terrace') r.spans = spansOf(L, (s) => { const q = L.at(s, P.body + 0.4); return yAt(q.x, q.z) > T[r.i] - 0.4; }, 0.25, 0.6);
      // (Sampled clear of the wall's own band, which the grid draws a little
      // wide; gaps under a metre are bridged.)
      else r.spans = spansOf(L, (s) => [1, -1].some((sg) => { const q = L.at(s, sg * (SH + 1)), k = kindAt(q.x, q.z); return k !== KIND.NONE && k !== KIND.BANK && k !== KIND.SIDE; }), 1, 1.5);
      walk(r, r.kind === 'terrace' ? -0.3 : -SH, r.kind === 'terrace' ? P.body : SH, (k, c) => {
        if (owner[k] !== r.i || (kind[k] !== KIND.WALL && kind[k] !== KIND.SIDE)) return;
        if (!r.spans.some(([a, b]) => c.s >= a - 0.3 && c.s <= b + 0.3)) kind[k] = KIND.BANK;
      });
    }
  }

  // --- Relax steps that no masonry holds (wall ends) into banks -------------------
  const lev0 = lev.slice(), kind0 = kind.slice();
  {
    // Pads stay level: the ground beside them gives way instead. So does the
    // ground at the foot of standing masonry: the strip before a terrace or
    // pad wall's face (P.foot) keeps its level, so that an eased step never
    // runs up a wall's face, and the easing averages ground with ground,
    // not with the levels inside walls.
    const soft = (k) => kind[k] === KIND.TREAD || kind[k] === KIND.BANK || kind[k] === KIND.LANE;
    const held = (k) => soft(k) || kind[k] === KIND.PAD;
    const masonry = (k) => kind[k] === KIND.WALL || kind[k] === KIND.SIDE || kind[k] === KIND.STAIR;
    const free = new Uint8Array(NN), pinned = new Uint8Array(NN);
    if (P.foot) {
      for (const r of terraces) walk(r, -0.3 - P.foot, -0.3, (k, c) => { if (r.spans.some(([a, b]) => c.s >= a && c.s <= b) && soft(k)) pinned[k] = 1; });
      for (const pd of padList) {
        for (const st of pd.steps ?? []) walk({ line: st.line }, -0.3 - P.foot, -0.3, (k) => { if (soft(k)) pinned[k] = 1; });
      }
      for (const st of stepWalls) walk({ line: st.line }, -0.3 - P.foot, -0.3, (k) => { if (soft(k)) pinned[k] = 1; });
      for (const pd of padList) {
        if (!pd.edge?.spans.length) continue;
        walk({ line: pd.edge.line }, -0.3 - P.foot, -0.3, (k, c) => { if (pd.edge.spans.some(([a, b]) => c.s >= a && c.s <= b) && soft(k)) pinned[k] = 1; });
      }
    }
    const nb = (k) => { const i = k % G.nx, j = (k - i) / G.nx, out = []; if (i > 0) out.push(k - 1); if (i < G.nx - 1) out.push(k + 1); if (j > 0) out.push(k - G.nx); if (j < G.nz - 1) out.push(k + G.nx); return out; };
    if (P.foot) {
      // Ground level with a platform beside it, where no wall stands between
      // them, stays so for P.foot: easing it would leave the platform's
      // unwalled edge standing over it.
      let ring = [];
      for (let k = 0; k < NN; k++) if (soft(k) && nb(k).some((q) => kind[q] === KIND.PAD && Math.abs(lev[q] - lev[k]) < 0.05)) { pinned[k] = 1; ring.push(k); }
      for (let r = 1; r < Math.round(P.foot / S); r++) {
        const next = [];
        for (const k of ring) for (const q of nb(k)) if (!pinned[q] && soft(q) && Math.abs(lev[q] - lev[k]) < 0.05) { pinned[q] = 1; next.push(q); }
        ring = next;
      }
    }
    const seeds = [];
    for (let k = 0; k < NN; k++) {
      if (!soft(k)) continue;
      for (const q of nb(k)) if (held(q) && Math.abs(lev[q] - lev[k]) > 0.35) { seeds.push(k); break; }
    }
    // Spread over 4 m of soft ground.
    let frontier = seeds; for (const k of seeds) free[k] = 1;
    for (let r = 0; r < Math.round(4 / S); r++) {
      const next = [];
      for (const k of frontier) for (const q of nb(k)) if (!free[q] && soft(q)) { free[q] = 1; next.push(q); }
      frontier = next;
    }
    const list = []; for (let k = 0; k < NN; k++) if (free[k] && !pinned[k]) list.push(k);
    for (let it = 0; it < 60; it++) {
      const prev = lev.slice();
      for (const k of list) {
        let s = 0, c = 0;
        for (const q of nb(k)) if (!Number.isNaN(prev[q]) && !(P.foot && masonry(q))) { s += prev[q]; c++; }
        if (c) lev[k] = s / c;
      }
    }
    for (const k of list) {
      let g = 0;
      for (const q of nb(k)) if (!Number.isNaN(lev[q])) g = Math.max(g, Math.abs(lev[q] - lev[k]) / S);
      if (g > 0.35) kind[k] = KIND.BANK;
    }
  }

  // Lone nodes standing over or sunk under all four neighbours (where a
  // wall's band, a lane and a platform's corner meet on the grid) would
  // show as spikes and pits of earth: they take the median round them.
  for (let it = 0; it < 3; it++) {
    const prev = lev.slice();
    for (let j = 1; j < G.nz - 1; j++) for (let i = 1; i < G.nx - 1; i++) {
      const k = j * G.nx + i;
      if (Number.isNaN(prev[k]) || kind[k] === KIND.STAIR || kind[k] === KIND.SIDE || kind[k] === KIND.LANDING) continue;
      let up = 0, down = 0, n = 0;
      for (const q of [k - 1, k + 1, k - G.nx, k + G.nx]) {
        if (Number.isNaN(prev[q])) continue;
        n++;
        if (prev[q] > prev[k] + 0.4) up++;
        if (prev[q] < prev[k] - 0.4) down++;
      }
      if (n < 3 || (up < n && down < n)) continue;
      const v = [];
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = k + a + b * G.nx; if ((a || b) && !Number.isNaN(prev[q])) v.push(prev[q]); }
      v.sort((p, q) => p - q);
      lev[k] = v[v.length >> 1];
    }
  }

  // Distance (m) to the nearest masonry (wall bodies and side walls), for the colours.
  const toMasonry = new Float32Array(NN).fill(1e9);
  {
    for (let k = 0; k < NN; k++) if (kind[k] === KIND.WALL || kind[k] === KIND.SIDE) toMasonry[k] = 0;
    const Dd = S * Math.SQRT2;
    const pass = (fwd) => {
      for (let jj = 0; jj < G.nz; jj++) {
        const j = fwd ? jj : G.nz - 1 - jj;
        for (let ii = 0; ii < G.nx; ii++) {
          const i = fwd ? ii : G.nx - 1 - ii, k = j * G.nx + i, d = fwd ? -1 : 1;
          for (const [a, b, w] of [[d, 0, S], [0, d, S], [d, d, Dd], [-d, d, Dd]]) {
            const i2 = i + a, j2 = j + b;
            if (i2 < 0 || j2 < 0 || i2 >= G.nx || j2 >= G.nz) continue;
            const q = j2 * G.nx + i2;
            if (toMasonry[q] + w < toMasonry[k]) toMasonry[k] = toMasonry[q] + w;
          }
        }
      }
    };
    pass(true); pass(false);
  }

  // --- 5. Ground patch -------------------------------------------------------------
  const designed = (x, z) => {
    const k = nodeAt(x, z);
    if (k < 0 || Number.isNaN(lev[k])) return null;
    const o = owner[k];
    return { y: lev[k], kind: kind[k], wall: o >= 0 ? runs[o] : null, use: o >= 0 ? runs[o].use : null, stair: o <= -2 ? stairLines[-2 - o] : null,
      pad: padOf[k] >= 0 ? padList[padOf[k]] : null, masonry: toMasonry[k] };
  };
  // The patch covers the worked area, less ground far (over P.patch[1] near
  // cells, default 2: 15 m) from anything designed. Its margin round the area
  // (P.patch[0], default 8 m) must leave the designed ground, which reaches
  // 12 m past the area, room for its banks and the patch's blend into the
  // near mesh (6 m), or the blend lifts the platforms at the edge.
  const [margin, cellReach] = P.patch ?? [8, 2];
  const cells = new Set();
  for (let k = 0; k < NN; k++) {
    if (Number.isNaN(lev[k])) continue;
    const x = X(k % G.nx), z = Z(Math.floor(k / G.nx));
    const ci = Math.floor((x - NEAR.x0) / NEAR.step), cj = Math.floor((z - NEAR.z0) / NEAR.step);
    for (let a = -cellReach; a <= cellReach; a++) for (let b = -cellReach; b <= cellReach; b++) cells.add(`${ci + a},${cj + b}`);
  }
  const skip = (x, z) => !cells.has(`${Math.floor((x - NEAR.x0) / NEAR.step)},${Math.floor((z - NEAR.z0) / NEAR.step)}`);
  const patch = groundPatch({ terrain, rings: [area], margin, step: S, edge: 6, designed, skip, natural: hill,
    rough: (x, z, L) => (L.kind === KIND.TREAD || L.kind === KIND.PAD ? 0.03 * (noise(x * 0.9, z * 0.9, 3) - 0.5) : 0), colour, relax: P.relax ?? 4 });
  const t3 = Date.now();

  // --- 6. Masonry --------------------------------------------------------------------
  const ground = (x, z) => { const L = designed(x, z); return L ? L.y : N(x, z); };
  // Terrace walls: a battered face, a stone head, the buried body's top.
  const wallMeshes = [];
  for (const r of terraces) {
    const L = r.line, Tr = T[r.i];
    for (const [s0, s1] of r.spans) {
      const lower = (s) => { const a = L.at(s, -FRONT - 0.3), b = L.at(s, -FRONT); return Math.min(ground(a.x, a.z), ground(b.x, b.z)); };
      const footOf = (s) => Math.max(Math.min(lower(s), Tr - 0.3), Tr - riserMax(r.i) - 0.3) - 0.45;
      const g = facade(L, s0, s1, { top: Tr + 0.04, foot: footOf, batter: TAN_B, head: P.head, body: P.body, step: 1.0, rise: 1.0 });
      wallMeshes.push({ geometry: g.geometry, strip: g.strip, run: r, key: r.line.keyAt((s0 + s1) / 2), lowY: lower((s0 + s1) / 2), T: Tr });
    }
  }
  // Side walls and stair walls: straight-sided, their top on the higher side.
  const sideMeshes = [];
  const sideWall = (line, o0, o1, s0, s1, levelA, levelB, key, run = null) => {
    const top = (s) => Math.max(levelA(s), levelB(s)) + 0.08, foot = (s) => Math.min(levelA(s), levelB(s)) - 0.5;
    const frame = (s, o, y) => { const q = line.at(s, o); return [q.x, y, q.z]; };
    const g = prism(s0, s1, { frame, foot, top, outer: () => o1, inner: () => o0, step: 1.0, rise: 1.0, breaks: line.breaks });
    sideMeshes.push({ geometry: g, key, run });
  };
  for (const r of runs) {
    if (r.kind !== 'side') continue;
    const L = r.line;
    // The level beside it: designed ground, or else the tread on the other side.
    const beside = (sg, s) => { const q = L.at(s, sg * (SH + 0.5)), D = designed(q.x, q.z); return D && D.kind !== KIND.BANK ? D.y : null; };
    const side = (sg) => (s) => beside(sg, s) ?? beside(-sg, s) ?? ground(L.at(s, sg * (SH + 0.5)).x, L.at(s, sg * (SH + 0.5)).z);
    for (const [s0, s1] of r.spans) sideWall(L, -SH, SH, s0, s1, side(1), side(-1), L.keyAt((s0 + s1) / 2), r);
  }
  // Pads' retaining walls: battered faces as the terrace walls'.
  const padWalls = [];
  for (const pd of padList) {
    const L = pd.edge?.line;
    for (const [s0, s1] of pd.edge?.spans ?? []) {
      const lower = (s) => { const a = L.at(s, -FRONT - 0.3), b = L.at(s, -FRONT); return Math.min(ground(a.x, a.z), ground(b.x, b.z)); };
      const g = facade(L, s0, s1, { top: pd.y + 0.04, foot: (s) => Math.max(Math.min(lower(s), pd.y - 0.3), pd.y - (pd.rise ?? P.riser[1]) - 0.3) - 0.45, batter: TAN_B, head: P.head, body: P.pad?.body ?? 0.9, step: 1.0, rise: 1.0 });
      padWalls.push({ geometry: g.geometry, strip: g.strip, pad: pd, key: pd.plaza ? pd.key : pd.members[0], lowY: lower((s0 + s1) / 2), T: pd.y });
    }
    for (const [s0, s1, top] of pd.cut?.segs ?? []) {
      const g = facade(pd.cut.line, s0, s1, { top: top + 0.04, foot: () => pd.y - 0.45, batter: TAN_B, head: P.head, body: P.pad?.body ?? 0.9, step: 1.0, rise: 1.0 });
      padWalls.push({ geometry: g.geometry, strip: g.strip, pad: pd, cut: true, key: pd.plaza ? pd.key : pd.members[0], lowY: pd.y, T: top });
    }
    for (const st of pd.steps ?? []) {
      const g = facade(st.line, 0, st.line.length, { top: pd.y + 0.04, foot: (s) => st.low(s) - 0.45, batter: TAN_B, head: P.head, body: P.pad?.body ?? 0.9, step: 1.0, rise: 1.0 });
      padWalls.push({ geometry: g.geometry, strip: g.strip, pad: pd, key: pd.plaza ? pd.key : pd.members[0], lowY: st.low(st.line.length / 2), T: pd.y });
    }
  }
  for (const st of stepWalls) {
    const g = facade(st.line, 0, st.line.length, { top: st.top + 0.04, foot: (s) => st.low(s) - 0.45, batter: TAN_B, head: P.head, body: P.pad?.body ?? 0.9, step: 1.0, rise: 1.0 });
    padWalls.push({ geometry: g.geometry, strip: g.strip, pad: null, step: true, run: st.run, key: st.key, lowY: st.low(st.line.length / 2), T: st.top });
  }
  const stepMeshes = [];
  for (const st of stairLines) {
    const L = st.line, w = st.width / 2;
    for (const sg of [-1, 1]) {
      const outside = (s) => { const q = L.at(s, sg * (w + 2 * SH + 0.5)); return levelOf(q.x, q.z); };
      sideWall(L, sg > 0 ? w : -(w + 2 * SH), sg > 0 ? w + 2 * SH : -w, 0, L.length, (s) => st.rampAt(s), outside, st.key);
    }
    // Flights: where the ramp climbs or falls, one block a step, each at the
    // ramp's level rounded to a whole number of risers.
    const m = st.ramp.length - 1, R = P.stair.riser, y0 = st.ramp[0];
    const frame = (s, o, yy) => { const p = L.at(s, o); return [p.x, yy, p.z]; };
    let cur = null;
    const emit = () => {
      if (!cur || cur.s1 - cur.s0 < 0.05) return;
      const top = y0 + cur.n * R;
      stepMeshes.push({ key: st.key, geometry: prism(Math.max(0, cur.s0 - 0.02), Math.min(L.length, cur.s1 + 0.02), { frame, foot: () => top - R - 0.5, top: () => top,
        outer: () => w + 0.05, inner: () => -w - 0.05, step: 2, rise: 2, breaks: L.breaks }) });
    };
    for (let i = 0; i < m; i++) {
      const flight = Math.abs(st.ramp[i + 1] - st.ramp[i]) / st.ds > 0.02;
      const n = Math.round(((st.ramp[i] + st.ramp[i + 1]) / 2 - y0) / R);
      if (!flight) { emit(); cur = null; continue; }
      if (cur && cur.n === n) cur.s1 = (i + 1) * st.ds;
      else { emit(); cur = { n, s0: i * st.ds, s1: (i + 1) * st.ds }; }
    }
    emit();
  }
  const t4 = Date.now();

  const counts = {}; for (let k = 0; k < NN; k++) if (!Number.isNaN(lev[k])) counts[kind[k]] = (counts[kind[k]] ?? 0) + 1;
  const names = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [v, k.toLowerCase()]));
  const sorted = risers.slice().sort((a, b) => a - b);
  const report = `${log}: ${walls.length} walls joined into ${joined.length} lines, ${terraces.length} terrace runs and ${runs.length - terraces.length} side runs; `
    + `${stairLines.length} stairs; levels ${Math.min(...terraces.map((r) => r.T)).toFixed(1)}–${Math.max(...terraces.map((r) => r.T)).toFixed(1)} m, `
    + `risers ${sorted.length ? `${sorted[0].toFixed(1)}–${sorted.at(-1).toFixed(1)} m (median ${sorted[Math.floor(sorted.length / 2)].toFixed(1)})` : 'none'}; `
    + `ground ${Object.entries(counts).map(([k, c]) => `${names[k]} ${(c * S * S / 1e4).toFixed(2)} ha`).join(', ')}; `
    + `${floors.size} claims on ${padList.filter((p) => !p.plaza).length} pads (${['tread', 'plaza', 'fitted', 'measured'].map((o) => `${[...floors.values()].filter((f) => f.on === o).length} ${o}`).join(', ')}), `
    + `${stepWalls.length} step walls, ${padWalls.length - stepWalls.length} pad walls (${padWalls.filter((w) => w.cut).length} on cuts, to ${Math.max(0, ...padList.map((p) => p.cut?.rise ?? 0)).toFixed(1)} m); plazas ${padList.filter((p) => p.plaza).map((p) => `${p.key.split(':').at(-1)} ${p.y.toFixed(2)}`).join(', ')}; `
    + `${((t1 - t0) / 1e3).toFixed(1)} s assigning, ${((t2 - t1) / 1e3).toFixed(1)} s fitting, ${((t3 - t2) / 1e3).toFixed(1)} s ground, ${((t4 - t3) / 1e3).toFixed(1)} s masonry`;
  console.log(report);
  return { holes: patch.holes, ground: patch, walls: wallMeshes, sides: sideMeshes, steps: stepMeshes, padWalls, pads: padList, floors, designed, levelAt: ground, runs, stairs: stairLines,
    risers: riserOf, riserInfo, report, grid: { ...G, step: S, lev, kind, owner, nat, lev0, kind0, padOf } };
}

/**
 * A terrace wall's visible stone along line L between s0 and s1: the face
 * battered back from the foot (foot(s)) to the head at `top`, the head
 * `head` m wide, end faces; and apart (`strip`) the top of the buried body
 * (`body` m back, 6 cm under the head), soil-covered fill that shows only
 * where the ground grid's step dips behind the head. Each span between the
 * line's corners keeps its own vertices, so its faces stay flat for the sun atlas.
 * @returns {{ geometry, strip }} indexed BufferGeometries with normals
 */
export function facade(L, s0, s1, { top, foot, batter, head, body, step = 1, rise = 1 }) {
  const cuts = [s0, ...L.breaks.filter((b) => b > s0 + 0.05 && b < s1 - 0.05), s1];
  const parts = [], strips = [];
  const P3 = (s, o, y) => { const q = L.at(s, o); return [q.x, y, q.z]; };
  // o: positive towards the tread (left).
  const quadGrid = (cols, rows, at, outward) => {
    const pos = [], idx = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) pos.push(...at(i, j));
    for (let j = 0; j + 1 < rows; j++) for (let i = 0; i + 1 < cols; i++) {
      const a = j * cols + i;
      idx.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // Turn it to face `outward` (a direction or a function of the normal).
    const nn = g.attributes.normal.array;
    let dot = 0;
    for (let k = 0; k < nn.length; k += 3) dot += nn[k] * outward[0] + nn[k + 1] * outward[1] + nn[k + 2] * outward[2];
    if (dot < 0) {
      const ix = g.index.array;
      for (let t = 0; t < ix.length; t += 3) { const s = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = s; }
      g.computeVertexNormals();
    }
    return g;
  };
  for (let c = 0; c + 1 < cuts.length; c++) {
    const a = cuts[c], b = cuts[c + 1];
    const ns = Math.max(1, Math.ceil((b - a) / step));
    const Ss = Array.from({ length: ns + 1 }, (_, i) => a + ((b - a) * i) / ns);
    const ny = Math.max(1, Math.ceil(Math.max(...Ss.map((s) => top - foot(s))) / rise));
    const mid = L.at((a + b) / 2), mo = L.at((a + b) / 2, -1);
    const out = [mo.x - mid.x, 0.25, mo.z - mid.z];
    // The face: offset −(top − y)·batter (towards the lower side) at height y.
    parts.push(quadGrid(Ss.length, ny + 1, (i, j) => { const s = Ss[i], y = foot(s) + ((top - foot(s)) * j) / ny; return P3(s, -(top - y) * batter, y); }, out));
    // The head.
    parts.push(quadGrid(Ss.length, 3, (i, j) => P3(Ss[i], (head * j) / 2, top), [0, 1, 0]));
    // The buried body's top.
    const nb = Math.max(1, Math.ceil((b - a) / 1.5));
    strips.push(quadGrid(nb + 1, 2, (i, j) => P3(a + ((b - a) * i) / nb, head + (body - head) * j, top - 0.06), [0, 1, 0]));
  }
  // Ends: from the face to the back of the head, foot to top.
  for (const [s, sg] of [[s0, -1], [s1, 1]]) {
    const ny = Math.max(1, Math.ceil((top - foot(s)) / rise));
    const d = L.at(Math.min(L.length, s + 0.01 * sg)), q = L.at(s);
    parts.push(quadGrid(2, ny + 1, (i, j) => { const y = foot(s) + ((top - foot(s)) * j) / ny; return P3(s, i ? head : -(top - y) * batter, y); }, [(d.x - q.x) * sg, 0, (d.z - q.z) * sg]));
  }
  return { geometry: mergeGeometries(parts), strip: mergeGeometries(strips) };
}
