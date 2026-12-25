// The ground of a village: the platforms its houses are cut into the slope on,
// its courts, terraces and reservoirs, each a level polygon, let into the
// model's hillside with sharp steps, and the dry-stone walls that hold the
// steps. A patch of the host's mesh (whole cells of it) is left out and drawn
// here instead: its border has the host's own vertices, so the two meet
// without a crack; inside, two rows of points either side of every edge of a
// level keep the step (./delaunay.mjs).

import * as THREE from 'three';
import { noise } from '../terraces.mjs';
import { delaunay } from './delaunay.mjs';

const GAP = 0.05, CLEAR = 1.15; // m: half the width of a step; how near a point of the open ground may come to an edge

export function inRing(ring, x, z) {
  let k = false, d = ring[ring.length - 1];
  for (let i = 0; i < ring.length; i++) { const b = ring[i]; if (b[1] > z !== d[1] > z && x < ((d[0] - b[0]) * (z - b[1])) / (d[1] - b[1]) + b[0]) k = !k; d = b; }
  return k;
}
const area = (ring) => ring.reduce((s, [a, b], i) => { const [c, d] = ring[(i + 1) % ring.length]; return s + a * d - c * b; }, 0) / 2;
const box = (ring, m = 0) => ({ x0: Math.min(...ring.map((p) => p[0])) - m, x1: Math.max(...ring.map((p) => p[0])) + m, z0: Math.min(...ring.map((p) => p[1])) - m, z1: Math.max(...ring.map((p) => p[1])) + m });

/** The points of a line, no further apart than `step`, its own corners kept. */
export function walk(line, step, closed = false) {
  const out = [];
  for (let i = 0; i + (closed ? 0 : 1) < line.length; i++) {
    const a = line[i], b = line[(i + 1) % line.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  if (!closed) out.push(line.at(-1));
  return out;
}

/**
 * A patch made of several boxes (`rects`: [x0, z0, x1, z1] of whole cells of
 * the host's mesh, `pitch` m wide): { border: its outer vertices [x, z] at the
 * host's, holds(x, z), clear(x, z, m): inside, m from the rim and out of the way
 * of its edges, onRim(x, z) }.
 */
export function pieced({ rects }, pitch) {
  const id = (i, j) => (i + 32768) * 65536 + j + 32768, cells = new Set(), rim = new Map(), border = new Map();
  for (const [x0, z0, x1, z1] of rects) for (let i = Math.round(x0 / pitch); i < Math.round(x1 / pitch); i++) for (let j = Math.round(z0 / pitch); j < Math.round(z1 / pitch); j++) cells.add(id(i, j));
  for (const k of cells) {
    const i = Math.floor(k / 65536) - 32768, j = (k % 65536) - 32768;
    for (const [a, b, c, d, n] of [[i, j, i + 1, j, id(i, j - 1)], [i, j + 1, i + 1, j + 1, id(i, j + 1)], [i, j, i, j + 1, id(i - 1, j)], [i + 1, j, i + 1, j + 1, id(i + 1, j)]]) {
      if (cells.has(n)) continue;
      for (const q of [k, n]) { if (!rim.has(q)) rim.set(q, []); rim.get(q).push([a * pitch, b * pitch, c * pitch, d * pitch]); }
      border.set(id(a, b), [a * pitch, b * pitch]); border.set(id(c, d), [c * pitch, d * pitch]);
    }
  }
  const cell = (x, z) => [Math.floor(x / pitch), Math.floor(z / pitch)], holds = (x, z) => cells.has(id(...cell(x, z)));
  const edges = (x, z) => { const [i, j] = cell(x, z), out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(...(rim.get(id(i + a, j + b)) ?? [])); return out; };
  // A point nearer to an edge of the rim than half a circle over it would break it up.
  const clear = (x, z, m) => holds(x, z) && edges(x, z).every(([a, b, c, d]) => { const t = ((x - a) * (c - a) + (z - b) * (d - b)) / pitch, off = Math.abs(((x - a) * (d - b) - (z - b) * (c - a)) / pitch); return t < 0 || t > pitch ? true : off > m && off * off > t * (pitch - t) * 0.98; });
  const onRim = (x, z) => edges(x, z).some(([a, b, c, d]) => x > a - 0.05 && x < c + 0.05 && z > b - 0.05 && z < d + 0.05);
  return { border: [...border.values()], holds, clear, onRim };
}

/** The middle of the hillside's levels over an outline. */
export function levelOf(outline, base) {
  const b = box(outline), hs = walk(outline, 2, true).map(([x, z]) => base(x, z)), s = Math.max(1.5, Math.min(b.x1 - b.x0, b.z1 - b.z0) / 5);
  for (let x = b.x0; x < b.x1; x += s) for (let z = b.z0; z < b.z1; z += s) if (inRing(outline, x, z)) hs.push(base(x, z));
  return hs.reduce((p, q) => p + q, 0) / hs.length;
}

/** Things by the 8 m cells they reach: near(x, z) → those of the cell. */
function buckets(items, boxOf, size = 8) {
  const m = new Map(), none = [];
  for (const q of items) { const b = boxOf(q); for (let i = Math.floor(b.x0 / size); i <= Math.floor(b.x1 / size); i++) for (let j = Math.floor(b.z0 / size); j <= Math.floor(b.z1 / size); j++) { const k = `${i},${j}`; if (!m.has(k)) m.set(k, []); m.get(k).push(q); } }
  return (x, z) => m.get(`${Math.floor(x / size)},${Math.floor(z / size)}`) ?? none;
}

/** (x, z) → the first of the levels that holds it, or null. Each 4 m cell keeps those whose edge crosses it, up to the first that covers it whole. */
function picker(levels, size = 4) {
  const m = new Map();
  for (const l of levels) {
    const b = box(l.outline), edge = new Set(), W = 1 << 16, id = (i, j) => (i + 32768) * W + (j + 32768);
    for (const [x, z] of walk(l.outline, size / 8, true)) for (const [u, v] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) edge.add(id(Math.floor((x + u) / size), Math.floor((z + v) / size)));
    for (let i = Math.floor(b.x0 / size); i <= Math.floor(b.x1 / size); i++) for (let j = Math.floor(b.z0 / size); j <= Math.floor(b.z1 / size); j++) {
      const k = id(i, j), cut = edge.has(k);
      if (!cut && !inRing(l.outline, (i + 0.5) * size, (j + 0.5) * size)) continue;
      if (!m.has(k)) m.set(k, { cut: [], whole: null });
      const c = m.get(k);
      if (c.whole) continue;
      if (cut) c.cut.push(l); else c.whole = l;
    }
  }
  return (x, z) => { const c = m.get((Math.floor(x / size) + 32768) * 65536 + Math.floor(z / size) + 32768); if (!c) return null; for (const l of c.cut) if (inRing(l.outline, x, z)) return l; return c.whole; };
}

/**
 * @param o.base (x, z) → the host's ground as it is drawn
 * @param o.levels [{ outline: [[x, z], …], y, … }]: where two overlap the first counts
 * @param o.ways [{ line, width, … }]: paths worn into the ground
 */
export function villageGround({ base, levels, ways }) {
  const pick = picker(levels), segs = ways.flatMap((w) => w.line.slice(1).map((b, i) => ({ w, a: w.line[i], b })));
  const nearWay = buckets(segs, ({ w, a, b }) => box([a, b], w.width / 2 + 2));
  const levelAt = pick;
  /** How far a path's edge strays from its line, by the side it lies on. */
  const wander = (x, z, side) => 0.55 * (noise(x * 0.55 + (side > 0 ? 9 : 0), z * 0.55, 72) - 0.5);
  /** The built ground. */
  const heightAt = (x, z) => levelAt(x, z)?.y ?? base(x, z);
  /** The nearest path: { d (m outside its edge, negative on it), w }. */
  const wayAt = (x, z) => { let best = { d: Infinity }; for (const { w, a, b } of nearWay(x, z)) { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))), px = a[0] + t * u, pz = a[1] + t * v, side = (pz - z) * -u + (px - x) * v > 0 ? 1 : -1, d = Math.hypot(px - x, pz - z) - w.width / 2 - side * wander(px, pz, side); if (d < best.d) best = { d, w }; } return best; };

  const nearEdge = buckets(levels.flatMap((l) => l.outline.map((a, i) => [a, l.outline[(i + 1) % l.outline.length]])), (e) => box(e, 1));
  /** m to the nearest edge of a level, those over 1 m off left out. */
  const edgeAt = (x, z) => { let d = Infinity; for (const [a, b] of nearEdge(x, z)) { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(a[0] + t * u - x, a[1] + t * v - z)); } return d; };

  /** The mesh of one patch { x0, x1, z0, z1 }; border [[x, z, y], …]; pitch: the host's own spacing. { points [x, y, z], levels (or null) a point, tris } */
  function mesh(patch, border, pitch) {
    const P = [], seen = new Map(), key = (x, z) => `${Math.floor(x / CLEAR)},${Math.floor(z / CLEAR)}`, inside = (x, z, m = 0.3) => (patch.clear ? patch.clear(x, z, m) : x > patch.x0 + m && x < patch.x1 - m && z > patch.z0 + m && z < patch.z1 - m);
    const closest = (x, z) => { let d = Infinity; const i = Math.floor(x / CLEAR), j = Math.floor(z / CLEAR); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const q of seen.get(`${a},${b}`) ?? []) d = Math.min(d, Math.hypot(q[0] - x, q[1] - z)); return d; };
    const add = (x, z, least, y) => { if (closest(x, z) < least) return; const l = y === undefined ? levelAt(x, z) : null, q = [x, z, y ?? l?.y ?? base(x, z), l], k = key(x, z); P.push(q); if (!seen.has(k)) seen.set(k, []); seen.get(k).push(q); };
    for (const [x, z, y] of border) add(x, z, 0.01, y);
    for (const l of levels) {
      const ring = l.outline, s = Math.sign(area(ring)), n = ring.length;
      // Corners stand on the bisector, so that both rows keep the outline's shape.
      const normal = (i) => { const [a, b] = [ring[i], ring[(i + 1) % n]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(s * (b[1] - a[1])) / d, (-s * (b[0] - a[0])) / d]; };
      for (let i = 0; i < n; i++) {
        const p = normal((i + n - 1) % n), q = normal(i), m = [p[0] + q[0], p[1] + q[1]], k = 2 / Math.max(0.5, m[0] ** 2 + m[1] ** 2), [a, b] = [ring[i], ring[(i + 1) % n]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.max(1, Math.ceil(len / 1));
        // Both rows, but where the edge lies under another level.
        const put = (x, z, u) => { if (levelAt(x - u[0] * 0.07, z - u[1] * 0.07) !== l) return; for (const o of [GAP, -GAP]) if (inside(x + u[0] * o, z + u[1] * o)) add(x + u[0] * o, z + u[1] * o, GAP * 0.9); };
        put(a[0], a[1], [m[0] * k, m[1] * k]);
        for (let e = 1; e < c; e++) put(a[0] + ((b[0] - a[0]) * e) / c, a[1] + ((b[1] - a[1]) * e) / c, q);
      }
    }
    for (const w of ways) for (const o of [w.width / 2, -w.width / 2, w.width / 2 + 0.8, -w.width / 2 - 0.8]) {
      const line = walk(w.line, 0.9);
      line.forEach((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = o + wander(p[0], p[1], o), x = p[0] - ((b[1] - a[1]) / d) * e, z = p[1] + ((b[0] - a[0]) / d) * e; if (inside(x, z) && edgeAt(x, z) > 0.52) add(x, z, 0.35); }); // (nearer by, one would break the edge's two rows)
    }
    // The open ground: finer about the steps and paths.
    const edges = buckets([...levels.map((l) => box(l.outline, 6)), ...segs.map(({ a, b }) => box([a, b], 4))], (b) => b), s = pitch / 4;
    for (let j = 1; patch.z0 + j * s < patch.z1 - 0.1; j++) for (let i = 1; patch.x0 + i * s < patch.x1 - 0.1; i++) {
      const x = patch.x0 + i * s, z = patch.z0 + j * s, whole = i % 4 === 0 && j % 4 === 0, half = i % 2 === 0 && j % 2 === 0;
      if (patch.clear && !patch.clear(x, z, 0.3)) continue;
      if (whole || (half && edges(x, z).some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1))) add(x, z, CLEAR);
    }
    const T = delaunay(P.map(([x, z]) => [x, z])), tris = [];
    for (let i = 0; i < T.length; i += 3) if (!patch.holds || patch.holds(...[0, 1].map((k) => (P[T[i]][k] + P[T[i + 1]][k] + P[T[i + 2]][k]) / 3))) tris.push([T[i], T[i + 2], T[i + 1]]); // (z runs south: turned to face up)
    return { points: P.map(([x, z, y]) => [x, y, z]), levels: P.map((p) => p[3]), tris };
  }

  /**
   * The walls that hold the steps: along every edge of a level where its ground
   * and that outside differ by more than `least`, a dry-stone wall on the higher
   * side, its face on the edge, leaning back.
   * @param skip (level, x, z) → true where a house's own wall holds it
   * @returns [{ level, quads: [[four points], out], step }]
   */
  function revetments({ least = 0.3, thick = 0.42, lean = 0.1, skip = () => false }) {
    const out = [], done = new Set();
    for (const l of levels) {
      const line = walk(l.outline, 1.3, true), n = line.length, s = Math.sign(area(l.outline)), quads = [];
      let most = 0;
      const sides = line.map((p, i) => {
        const a = line[(i + n - 1) % n], b = line[(i + 1) % n], N = (v, w) => { const d = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1; return [(s * (w[1] - v[1])) / d, (-s * (w[0] - v[0])) / d]; }, e = N(a, p), f = N(p, b), m = [e[0] + f[0], e[1] + f[1]], k = 2 / Math.max(0.5, m[0] ** 2 + m[1] ** 2), u = [m[0] * k, m[1] * k]; // (on the bisector, as the ground's own step)
        return { p, u, in: heightAt(p[0] - u[0] * 0.14, p[1] - u[1] * 0.14), out: heightAt(p[0] + u[0] * 0.14, p[1] + u[1] * 0.14) };
      });
      const stands = sides.map((a, i) => {
        const b = sides[(i + 1) % n], m = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2], u = [a.u[0] + b.u[0], a.u[1] + b.u[1]], k = 0.07, hi = heightAt(m[0] - u[0] * k, m[1] - u[1] * k), lo = heightAt(m[0] + u[0] * k, m[1] + u[1] * k), step = hi - lo;
        const id = `${Math.round(m[0] * 2)},${Math.round(m[1] * 2)}`;
        if (Math.abs(step) < least || done.has(id) || levelAt(m[0] - u[0] * k, m[1] - u[1] * k) !== l || skip(l, m[0], m[1])) return 0; // (an edge under another level's ground is none)
        done.add(id); most = Math.max(most, Math.abs(step));
        return Math.sign(step);
      });
      const at = (q, way) => {
        // way 1: the level stands above what is outside, so the face looks out; -1: it is cut into the slope.
        const hi = Math.max(way > 0 ? q.in : q.out, Math.min(q.in, q.out)), lo = Math.min(way > 0 ? q.out : q.in, hi), top = hi + 0.06 + 0.14 * noise(q.p[0] * 1.1, q.p[1] * 1.1, 71), h = top - lo, f = [q.u[0] * way, q.u[1] * way];
        const P = (o, y) => [q.p[0] - f[0] * o, y, q.p[1] - f[1] * o], face = -GAP - 0.06; // (its head stands clear of the step in the ground, its foot further out)
        return { foot: P(face - lean * h, lo - 0.3), head: P(face, top), back: P(face + thick, top - 0.03), heel: P(face + thick + 0.05, hi - 0.25), base: P(face + thick, lo - 0.3), f };
      };
      stands.forEach((way, i) => {
        if (!way) return;
        // Its open ends run on a little, into what they meet.
        const [p, q] = [sides[i], sides[(i + 1) % n]], d = Math.hypot(q.p[0] - p.p[0], q.p[1] - p.p[1]) || 1, on = (e, t) => ({ ...e, p: [e.p[0] + ((q.p[0] - p.p[0]) / d) * t, e.p[1] + ((q.p[1] - p.p[1]) / d) * t] });
        const A = at(stands[(i + n - 1) % n] === way ? p : on(p, -0.16), way), B = at(stands[(i + 1) % n] === way ? q : on(q, 0.16), way), f = [A.f[0] + B.f[0], 0, A.f[1] + B.f[1]];
        quads.push([[A.foot, B.foot, B.head, A.head], f], [[A.head, B.head, B.back, A.back], [0, 1, 0]], [[A.back, B.back, B.heel, A.heel], f.map((v) => -v)]);
        const along = [B.foot[0] - A.foot[0], 0, B.foot[2] - A.foot[2]];
        if (stands[(i + n - 1) % n] !== way) quads.push([[A.foot, A.head, A.back, A.base], along.map((v) => -v)]);
        if (stands[(i + 1) % n] !== way) quads.push([[B.foot, B.head, B.back, B.base], along]);
      });
      if (quads.length) out.push({ level: l, quads, step: most });
    }
    return out;
  }
  return { base, heightAt, levelAt, wayAt, mesh, revetments };
}

/** Four-cornered faces [[corners], the way each looks] as one geometry, each with its own corners. */
export function sheets(quads) {
  const pos = [], idx = [];
  for (const [q, f] of quads) {
    const [a, b, c, d] = q, u = [0, 1, 2].map((k) => c[k] - a[k]), v = [0, 1, 2].map((k) => (d ?? b)[k] - (d ? b : a)[k]), nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], o = pos.length / 3, turn = (nx * f[0] + ny * f[1] + nz * f[2] < 0) !== !d;
    pos.push(...q.flat());
    for (const t of d ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) idx.push(...(turn ? [t[0], t[2], t[1]] : t).map((k) => k + o));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
