// Plane geometry for the llaqta's wall network (./network.mjs): polylines,
// a segment index, noding of many polylines into a planar graph, and its
// faces (polygonization), each the region on the left of its boundary
// (x east, z south; left of travel seen from above, as `Line` in
// ../terraces.mjs).

/** Douglas–Peucker simplification of an open polyline [{x, z}]. */
export function simplify(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [i0, i1] = stack.pop();
    const a = pts[i0], b = pts[i1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9;
    let worst = -1, wd = tol;
    for (let i = i0 + 1; i < i1; i++) {
      const d = Math.abs((b.x - a.x) * (a.z - pts[i].z) - (a.x - pts[i].x) * (b.z - a.z)) / l;
      if (d > wd) { wd = d; worst = i; }
    }
    if (worst > 0) { keep[worst] = 1; stack.push([i0, worst], [worst, i1]); }
  }
  return pts.filter((_, i) => keep[i]);
}

export const length = (pts) => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return l; };

/** Nearest point of segment ab to p: { t (0..1), x, z, d }. */
export function closestOnSeg(p, a, b) {
  const ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez;
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * ex + (p.z - a.z) * ez) / l2)) : 0;
  const x = a.x + ex * t, z = a.z + ez * t;
  return { t, x, z, d: Math.hypot(p.x - x, p.z - z) };
}

/** Intersection of segments ab and cd: { t, u } (along each, 0..1), or null. */
export function intersect(a, b, c, d) {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z, den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u } : null;
}

/** A ray from p along unit direction v against segment cd: distance along the ray, or Infinity. */
export function rayHit(p, v, c, d) {
  const sx = d.x - c.x, sz = d.z - c.z, den = v.x * sz - v.z * sx;
  if (Math.abs(den) < 1e-12) return Infinity;
  const t = ((c.x - p.x) * sz - (c.z - p.z) * sx) / den, u = ((c.x - p.x) * v.z - (c.z - p.z) * v.x) / den;
  return t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 ? t : Infinity;
}

/** Signed area in the (x, z) plane: negative where the ring runs with its inside on the left. */
export function signedArea(ring) {
  let A = 0;
  for (let i = 0, n = ring.length; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; A += a.x * b.z - b.x * a.z; }
  return A / 2;
}

/** Even-odd test of (x, z) against rings [[{x, z}]]. */
export function inRings(rings, x, z) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
    }
  }
  return inside;
}

/** A grid of segments (or anything with a box) for neighbourhood queries. */
export class SegGrid {
  constructor(cell = 4) { this.cell = cell; this.map = new Map(); }
  add(item, a, b) {
    const c = this.cell;
    for (let i = Math.floor(Math.min(a.x, b.x) / c); i <= Math.floor(Math.max(a.x, b.x) / c); i++) {
      for (let j = Math.floor(Math.min(a.z, b.z) / c); j <= Math.floor(Math.max(a.z, b.z) / c); j++) {
        const k = i * 100003 + j;
        let l = this.map.get(k);
        if (!l) this.map.set(k, (l = []));
        l.push(item);
      }
    }
  }
  /** Items in cells meeting the box, each once. */
  query(x0, z0, x1, z1) {
    const c = this.cell, out = new Set();
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const l = this.map.get(i * 100003 + j);
        if (l) for (const e of l) out.add(e);
      }
    }
    return out;
  }
  near(p, r) { return this.query(p.x - r, p.z - r, p.x + r, p.z + r); }
}

/**
 * Nodes polylines into a planar graph: every crossing and every end lying on
 * another segment (within eps) becomes a vertex, vertices within eps merge,
 * and edges between the same two vertices merge their tags.
 * @param lines [{ pts: [{x, z}], tag }]
 * @returns {{ V: [{x, z}], E: [{ a, b, tags: [{ tag, fwd }] }] }} (fwd: the
 *   edge runs a → b in the direction of the tagged line)
 */
export function nodeLines(lines, eps = 0.02) {
  const segs = [];
  for (const l of lines) for (let i = 1; i < l.pts.length; i++) {
    const a = l.pts[i - 1], b = l.pts[i];
    if (Math.hypot(b.x - a.x, b.z - a.z) > eps) segs.push({ a, b, tag: l.tag, cuts: [0, 1] });
  }
  const grid = new SegGrid(4);
  segs.forEach((s) => grid.add(s, s.a, s.b));
  for (const s of segs) {
    for (const o of grid.query(Math.min(s.a.x, s.b.x) - eps, Math.min(s.a.z, s.b.z) - eps, Math.max(s.a.x, s.b.x) + eps, Math.max(s.a.z, s.b.z) + eps)) {
      if (o === s) continue;
      const h = intersect(s.a, s.b, o.a, o.b);
      if (h) s.cuts.push(h.t);
      // Ends of the other segment on this one (T-junctions, overlaps).
      for (const p of [o.a, o.b]) {
        const c = closestOnSeg(p, s.a, s.b);
        if (c.d <= eps && c.t > 0 && c.t < 1) s.cuts.push(c.t);
      }
    }
  }
  // Points, merged within eps (union-find over a hash grid).
  const P = [], parent = [];
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const cellOf = (x, z) => [Math.floor(x / (4 * eps)), Math.floor(z / (4 * eps))];
  const hash = new Map();
  const point = (x, z) => {
    const [ci, cj] = cellOf(x, z);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const k of hash.get(`${ci + a},${cj + b}`) ?? []) if (Math.hypot(P[k].x - x, P[k].z - z) <= eps) return find(k);
    }
    const k = P.length;
    P.push({ x, z }); parent.push(k);
    const key = `${ci},${cj}`;
    if (!hash.has(key)) hash.set(key, []);
    hash.get(key).push(k);
    return k;
  };
  const raw = [];
  for (const s of segs) {
    const cuts = [...new Set(s.cuts.map((t) => Math.round(t * 1e7) / 1e7))].sort((p, q) => p - q);
    let prev = point(s.a.x, s.a.z);
    for (let i = 1; i < cuts.length; i++) {
      const t = cuts[i];
      const k = i === cuts.length - 1 ? point(s.b.x, s.b.z) : point(s.a.x + (s.b.x - s.a.x) * t, s.a.z + (s.b.z - s.a.z) * t);
      if (k !== prev) raw.push({ a: prev, b: k, tag: s.tag });
      prev = k;
    }
  }
  // Compact the vertices; merge edges between the same pair.
  const id = new Map(), V = [];
  const vid = (k) => { const r = find(k); if (!id.has(r)) { id.set(r, V.length); V.push(P[r]); } return id.get(r); };
  const byPair = new Map(), E = [];
  for (const r of raw) {
    const a = vid(r.a), b = vid(r.b);
    if (a === b) continue;
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    let e = byPair.get(key);
    if (!e) { e = { a, b, tags: [] }; byPair.set(key, e); E.push(e); }
    if (!e.tags.some((t) => t.tag === r.tag)) e.tags.push({ tag: r.tag, fwd: e.a === a });
  }
  return { V, E };
}

/**
 * The faces of a planar graph. Each edge e has two half-edges: 2e (a → b)
 * and 2e + 1 (b → a); each half-edge has its face on its left.
 * @returns {{ faceOf: Int32Array (per half-edge), faces: [{ id, cycles: [[half-edges]], rings: [[{x, z}]], area, outer: bool }] }}
 *   A face's first cycle is its outer boundary (area > 0 for bounded faces,
 *   measured with the inside on the left), the rest are holes. The unbounded
 *   face has outer false.
 */
export function faces({ V, E }) {
  const H = E.length * 2;
  const from = (h) => (h & 1 ? E[h >> 1].b : E[h >> 1].a), to = (h) => (h & 1 ? E[h >> 1].a : E[h >> 1].b);
  // Outgoing half-edges at each vertex, by angle seen from above (north up, counter-clockwise).
  const out = V.map(() => []);
  for (let h = 0; h < H; h++) out[from(h)].push(h);
  const ang = (h) => { const a = V[from(h)], b = V[to(h)]; return Math.atan2(-(b.z - a.z), b.x - a.x); };
  const pos = new Int32Array(H);
  for (const l of out) { l.sort((p, q) => ang(p) - ang(q)); l.forEach((h, i) => { pos[h] = i; }); }
  // With the face on the left, the next half-edge is the one just clockwise from the twin.
  const next = (h) => { const t = h ^ 1, l = out[to(h)]; return l[(pos[t] - 1 + l.length) % l.length]; };
  const cycOf = new Int32Array(H).fill(-1), cycles = [];
  for (let h = 0; h < H; h++) {
    if (cycOf[h] >= 0) continue;
    const c = [];
    for (let g = h; cycOf[g] < 0; g = next(g)) { cycOf[g] = cycles.length; c.push(g); }
    const ring = c.map((g) => V[from(g)]);
    cycles.push({ hs: c, ring, area: -signedArea(ring) }); // > 0: inside on the left (counter-clockwise from above)
  }
  // Bounded faces: the cycles with positive area. Each cycle with negative
  // area bounds a component from outside: a hole of the smallest bounded
  // face round it, else the unbounded face.
  const F = [], faceOfCycle = new Int32Array(cycles.length).fill(-1);
  const comp = new Int32Array(V.length).fill(-1);
  {
    let n = 0;
    for (let v = 0; v < V.length; v++) {
      if (comp[v] >= 0) continue;
      const st = [v]; comp[v] = n;
      while (st.length) { const u = st.pop(); for (const h of out[u]) { const w = to(h); if (comp[w] < 0) { comp[w] = n; st.push(w); } } }
      n++;
    }
  }
  cycles.forEach((c, i) => { if (c.area > 1e-9) { faceOfCycle[i] = F.length; F.push({ id: F.length, cycles: [c.hs], rings: [c.ring], area: c.area, outer: true, box: box(c.ring) }); } });
  const unbounded = { id: -1, cycles: [], rings: [], area: Infinity, outer: false };
  cycles.forEach((c, i) => {
    if (c.area > 1e-9) return;
    const p = c.ring[0], k = comp[from(c.hs[0])];
    let best = null;
    for (const f of F) {
      if (f.area <= (best?.area ?? Infinity) && comp[from(f.cycles[0][0])] !== k && p.x >= f.box.x0 && p.x <= f.box.x1 && p.z >= f.box.z0 && p.z <= f.box.z1 && inRings([f.rings[0]], p.x, p.z)) best = f;
    }
    const f = best ?? unbounded;
    f.cycles.push(c.hs); f.rings.push(c.ring);
    faceOfCycle[i] = best ? best.id : -1;
  });
  for (const f of F) f.area = f.rings.reduce((s, r, i) => s + (i ? -1 : 1) * Math.abs(signedArea(r)), 0);
  const faceOf = new Int32Array(H);
  for (let h = 0; h < H; h++) faceOf[h] = faceOfCycle[cycOf[h]];
  return { faces: F, faceOf, next, out, from, to };
}

export function box(pts) {
  const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const p of pts) { if (p.x < b.x0) b.x0 = p.x; if (p.x > b.x1) b.x1 = p.x; if (p.z < b.z0) b.z0 = p.z; if (p.z > b.z1) b.z1 = p.z; }
  return b;
}
