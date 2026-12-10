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
//    meet without a wall between them levelled together and every riser (the
//    wall's level over the tread below it) held within the given range: by
//    penalties first, then exactly by a pass up the walls from the lowest.
// 4. Ground. A grid of designed levels; inside a wall's buried body the step
//    between its two levels; stairs as ramps that climb at the walls and keep
//    landings on the treads; level pads in claimed outlines; where two
//    designed levels meet without masonry (a wall that ends), the step is
//    relaxed into a bank. The grid becomes a patch cut into the near terrain
//    mesh (./patch.mjs), which banks the designed ground into the hillside.
// 5. Masonry. Terrace walls as a battered face with a stone head, the rest of
//    their thickness buried; side walls and stair walls as straight-sided
//    walls between the two levels; stairs as blocks of one step each.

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
export const KIND = { NONE: 0, TREAD: 1, APRON: 2, PAD: 3, WALL: 4, SIDE: 5, STAIR: 6, BANK: 7, LANDING: 8 };

/**
 * Builds the terraced ground and its masonry.
 * @param o.terrain loadTerrain() (its `ground` is the hillside)
 * @param o.walls [{ key, points: [{x, z}], use }] retaining walls, terrace on the left
 * @param o.stairs [{ key, points, width }] stair centre lines
 * @param o.pads [{ key, ring }] outlines whose ground is levelled where no tread lies
 * @param o.area ring [{x, z}]: the worked ground; outside it the hillside stays
 * @param o.P { step, head, body, batter (°), riser: [min, max], fieldRiserMax, cut, side,
 *   stair: { riser, gradient, width } }
 * @param o.colour (x, z, L, blend) => { albedo, id } for the ground patch, L the
 *   designed point ({ y, kind, wall, use, stair }) or null
 * @param o.log prefix for the console report
 * @returns {{ holes, ground: { geometry, albedo, ids }, walls: [...], sides: [...], steps: [...], levelAt, designed, runs, report }}
 */
export function buildTerraces({ terrain, walls, stairs = [], pads = [], area, P, colour, log = 'terraces' }) {
  const t0 = Date.now();
  const N = (x, z) => terrain.ground.heightAt(x, z);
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
  runs.forEach((r, i) => { r.i = i; });
  const riserMax = (i) => (runs[i].use === 'field' ? P.fieldRiserMax : P.riser[1]);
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
  const low = new Int32Array(NN).fill(-1), nat = new Float32Array(NN);
  // below: the node lies in front of a terrace wall (within 8 m), so a tread there runs back to that wall.
  const below = new Uint8Array(NN);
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
      if (l) { below[k] = 1; if (!n1 && -l.c.o <= APRON) low[k] = l.r.i; }
    }
  }
  const t1 = Date.now();

  // --- 3. Levels ----------------------------------------------------------------
  const n = runs.length;
  const D = new Float64Array(n), C = new Float64Array(n);
  const pairs = new Map(); // `${a},${b}` -> { a, b, w, kind: 'eq' | 'riser' }
  const addPair = (a, b, kind, w = 1) => { const key = `${a},${b},${kind}`; const p = pairs.get(key) ?? { a, b, kind, w: 0 }; p.w += w; pairs.set(key, p); };
  for (let j = 0; j < G.nz; j += 3) for (let i = 0; i < G.nx; i += 3) {
    const k = j * G.nx + i;
    if (up[k] < 0 || upO[k] > 10) continue;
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
      if (up[k] >= 0 && up[k] !== r.i) addPair(r.i, up[k], 'riser');
      else { foot[r.i] += N(f.x, f.z); footN[r.i]++; }
    }
    prior[r.i] = c0 ? s0 / c0 : N(r.line.p[0].x, r.line.p[0].z);
  }
  const T = new Float64Array(n);
  {
    const W_DATA = 1, W_PRIOR = 0.5, W_EQ = 1, W_PEN = 1e5;
    const loOf = (r) => (runs[r].use === 'field' ? P.riser[0] : P.platformRiserMin);
    const hiOf = riserMax;
    const active = new Map(); // constraint key -> { a, b (or -1: foot), target }
    // Walls with a riser between them are never levelled together.
    const stepped = new Set();
    for (const p of pairs.values()) if (p.kind === 'riser') { stepped.add(`${p.a},${p.b}`); stepped.add(`${p.b},${p.a}`); }
    const solve = () => {
      const A = Array.from({ length: n }, () => new Float64Array(n)), rhs = new Float64Array(n);
      for (let r = 0; r < n; r++) {
        if (runs[r].kind !== 'terrace') { A[r][r] = 1; rhs[r] = 0; continue; }
        const wd = W_DATA * C[r], wp = W_PRIOR * (1 + 0.05 * runs[r].line.length);
        A[r][r] += wd + wp; rhs[r] += W_DATA * D[r] + wp * prior[r];
      }
      const addDiff = (a, b, w, target) => { // w (T_a − T_b − target)²
        A[a][a] += w; A[b][b] += w; A[a][b] -= w; A[b][a] -= w; rhs[a] += w * target; rhs[b] -= w * target;
      };
      for (const p of pairs.values()) if (p.kind === 'eq' && !stepped.has(`${p.a},${p.b}`)) addDiff(p.a, p.b, W_EQ * p.w, 0);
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
        const d = x[p.a] - x[p.b], hi = hiOf(p.a), lo = loOf(p.a), key = `r${p.a},${p.b}`;
        if (d < lo - 0.05 && active.get(key)?.target !== lo) { active.set(key, { a: p.a, b: p.b, w: W_PEN * p.w, target: lo }); added++; }
        else if (d > hi + 0.05 && active.get(key)?.target !== hi) { active.set(key, { a: p.a, b: p.b, w: W_PEN * p.w, target: hi }); added++; }
      }
      for (const r of terraces) {
        if (!footN[r.i]) continue;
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
    const belowOf = new Map(), aboveOf = new Map();
    for (const p of pairs.values()) {
      if (p.kind !== 'riser' || p.w < 2) continue;
      if (!belowOf.has(p.a)) belowOf.set(p.a, []);
      belowOf.get(p.a).push({ b: p.b, w: p.w });
      if (!aboveOf.has(p.b)) aboveOf.set(p.b, []);
      aboveOf.get(p.b).push(p.a);
    }
    const waiting = new Map(), queue = [];
    for (const r of terraces) { const c = belowOf.get(r.i)?.length ?? 0; waiting.set(r.i, c); if (!c) queue.push(r.i); }
    while (queue.length) {
      const a = queue.shift();
      const bs = belowOf.get(a) ?? [];
      if (bs.length) {
        const least = Math.max(...bs.map(({ b }) => x[b] + loOf(a))), most = Math.min(...bs.map(({ b }) => x[b] + hiOf(a)));
        if (least <= most) x[a] = Math.max(least, Math.min(x[a], most));
        else {
          const cost = (y) => bs.reduce((c, { b, w }) => c + w * Math.max(0, x[b] + loOf(a) - y, y - x[b] - hiOf(a)), 0);
          const ends = bs.flatMap(({ b }) => [x[b] + loOf(a), x[b] + hiOf(a)]);
          x[a] = ends.reduce((best, y) => (cost(y) < cost(best) - 1e-9 ? y : best), ends[0]);
        }
      }
      for (const u of aboveOf.get(a) ?? []) { const c = waiting.get(u) - 1; waiting.set(u, c); if (!c) queue.push(u); }
    }
    T.set(x);
  }
  for (const r of terraces) r.T = T[r.i];
  const riserOf = new Map();
  for (const p of pairs.values()) if (p.kind === 'riser' && p.w >= 2) riserOf.set(`${p.a},${p.b}`, T[p.a] - T[p.b]);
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
      lev[k] = y; kind[k] = KIND.TREAD; owner[k] = r;
    } else if (low[k] >= 0) {
      // In front of a wall with no tread below it: the hillside, no deeper
      // than the wall's greatest face (P.apron, else its greatest riser);
      // below that the ground banks down to the hillside.
      const r = low[k];
      lev[k] = Math.max(Math.min(nat[k], T[r] - 1), T[r] - Math.min(P.apron ?? Infinity, riserMax(r))); kind[k] = KIND.APRON; owner[k] = r;
    }
  }
  // Pads: claimed outlines level where no tread or apron lies.
  for (const pad of pads) {
    const box = { x0: Math.min(...pad.ring.map((q) => q.x)), x1: Math.max(...pad.ring.map((q) => q.x)), z0: Math.min(...pad.ring.map((q) => q.z)), z1: Math.max(...pad.ring.map((q) => q.z)) };
    const nodes = [];
    for (let z = box.z0 - 0.6; z <= box.z1 + 0.6; z += S) for (let x = box.x0 - 0.6; x <= box.x1 + 0.6; x += S) {
      const k = nodeAt(x, z);
      if (k < 0 || !inArea[k] || kind[k] !== KIND.NONE) continue;
      if (!(inRing(pad.ring, X(k % G.nx), Z(Math.floor(k / G.nx))) || ringDistance(pad.ring, X(k % G.nx), Z(Math.floor(k / G.nx))) < 0.6)) continue;
      nodes.push(k);
    }
    // Only the open ground: slivers left between treads and aprons (under
    // 3 m across, by an opening of the node set) stay hillside, or they
    // would stand up as ridges at the pad's level.
    const R = Math.round(1.5 / S), inSet = new Set(nodes);
    const all = (k, set) => { const i = k % G.nx, j = Math.floor(k / G.nx); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R && !set.has((j + b) * G.nx + i + a)) return false; return true; };
    const core = new Set(nodes.filter((k) => all(k, inSet)));
    const any = (k) => { const i = k % G.nx, j = Math.floor(k / G.nx); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R && core.has((j + b) * G.nx + i + a)) return true; return false; };
    // A pad is one open ground: its largest connected piece.
    const opened = new Set(nodes.filter(any)), seen = new Set();
    let open = [];
    for (const k0 of opened) {
      if (seen.has(k0)) continue;
      const piece = [k0]; seen.add(k0);
      for (let q = 0; q < piece.length; q++) {
        const k = piece[q];
        for (const m of [k - 1, k + 1, k - G.nx, k + G.nx]) if (opened.has(m) && !seen.has(m)) { seen.add(m); piece.push(m); }
      }
      if (piece.length > open.length) open = piece;
    }
    if (!open.length) continue;
    const y = open.reduce((s, k) => s + nat[k], 0) / open.length;
    for (const k of open) { lev[k] = y; kind[k] = KIND.PAD; owner[k] = -1; }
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
        lev[k] = Math.min(levelNear(q.x, q.z), T[r.i] - 0.3);
      } else lev[k] = T[r.i];
      kind[k] = KIND.WALL; owner[k] = r.i;
    });
  }
  // Side walls: each half takes the level beside it where that is designed;
  // against the open hillside the wall's top stays at the tread's level and
  // the hillside banks to it.
  const designedNear = (x, z) => { const k = nodeAt(x, z); return k >= 0 && !Number.isNaN(base[k]) ? base[k] : null; };
  for (const r of runs) {
    if (r.kind !== 'side') continue;
    walk(r, -SH, SH, (k, c) => {
      const sg = Math.sign(c.o || 1), q = r.line.at(c.s, sg * (SH + 0.5)), p = r.line.at(c.s, -sg * (SH + 0.5));
      const y = designedNear(q.x, q.z) ?? designedNear(p.x, p.z);
      lev[k] = y ?? N(q.x, q.z); kind[k] = KIND.SIDE; owner[k] = r.i;
    });
  }
  // --- Stairs: landings on the treads, flights at the walls ----------------------
  const withWalls = lev.slice();
  const levelOf = (x, z) => { const k = nodeAt(x, z); return k >= 0 && !Number.isNaN(withWalls[k]) ? withWalls[k] : N(x, z); };
  const DS = 0.25;
  for (const st of stairLines) {
    const L = st.line, m = Math.max(2, Math.ceil(L.length / DS));
    const ds = L.length / m;
    let target = Array.from({ length: m + 1 }, (_, i) => { const q = L.at(i * ds); return levelOf(q.x, q.z); });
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
      owner[k] = -2 - stairLines.indexOf(st);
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
  {
    const soft = (k) => kind[k] === KIND.TREAD || kind[k] === KIND.PAD || kind[k] === KIND.BANK;
    const free = new Uint8Array(NN);
    const nb = (k) => { const i = k % G.nx, j = (k - i) / G.nx, out = []; if (i > 0) out.push(k - 1); if (i < G.nx - 1) out.push(k + 1); if (j > 0) out.push(k - G.nx); if (j < G.nz - 1) out.push(k + G.nx); return out; };
    const seeds = [];
    for (let k = 0; k < NN; k++) {
      if (!soft(k)) continue;
      for (const q of nb(k)) if (soft(q) && Math.abs(lev[q] - lev[k]) > 0.35) { seeds.push(k); break; }
    }
    // Spread over 4 m of soft ground.
    let frontier = seeds; for (const k of seeds) free[k] = 1;
    for (let r = 0; r < Math.round(4 / S); r++) {
      const next = [];
      for (const k of frontier) for (const q of nb(k)) if (!free[q] && soft(q)) { free[q] = 1; next.push(q); }
      frontier = next;
    }
    const list = []; for (let k = 0; k < NN; k++) if (free[k]) list.push(k);
    for (let it = 0; it < 60; it++) {
      const prev = lev.slice();
      for (const k of list) {
        let s = 0, c = 0;
        for (const q of nb(k)) if (!Number.isNaN(prev[q])) { s += prev[q]; c++; }
        if (c) lev[k] = s / c;
      }
    }
    for (const k of list) {
      let g = 0;
      for (const q of nb(k)) if (!Number.isNaN(lev[q])) g = Math.max(g, Math.abs(lev[q] - lev[k]) / S);
      if (g > 0.35) kind[k] = KIND.BANK;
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
    return { y: lev[k], kind: kind[k], wall: o >= 0 ? runs[o] : null, use: o >= 0 ? runs[o].use : null, stair: o <= -2 ? stairLines[-2 - o] : null, masonry: toMasonry[k] };
  };
  // The patch covers the worked area, less ground far (over 15 m) from anything designed.
  const cells = new Set();
  for (let k = 0; k < NN; k++) {
    if (Number.isNaN(lev[k])) continue;
    const x = X(k % G.nx), z = Z(Math.floor(k / G.nx));
    const ci = Math.floor((x - NEAR.x0) / NEAR.step), cj = Math.floor((z - NEAR.z0) / NEAR.step);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) cells.add(`${ci + a},${cj + b}`);
  }
  const skip = (x, z) => !cells.has(`${Math.floor((x - NEAR.x0) / NEAR.step)},${Math.floor((z - NEAR.z0) / NEAR.step)}`);
  const patch = groundPatch({ terrain, rings: [area], margin: 8, step: S, edge: 6, designed, skip,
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
    + `${((t1 - t0) / 1e3).toFixed(1)} s assigning, ${((t2 - t1) / 1e3).toFixed(1)} s fitting, ${((t3 - t2) / 1e3).toFixed(1)} s ground, ${((t4 - t3) / 1e3).toFixed(1)} s masonry`;
  console.log(report);
  return { holes: patch.holes, ground: patch, walls: wallMeshes, sides: sideMeshes, steps: stepMeshes, designed, levelAt: ground, runs, stairs: stairLines, risers: riserOf, report,
    grid: { ...G, step: S, lev, kind } };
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
