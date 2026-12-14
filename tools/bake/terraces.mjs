// Helpers shared by the terrace parts: smoothing and colour mixing, seeded
// noise and hashes, a polyline with offsets and mitres (`Line`), and the
// kinds of designed ground. Machu Picchu's llaqta is built from its plan
// (./llaqta/build.mjs); the roads (./road.mjs, ./parts/inca-roads.mjs) use
// the helpers.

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

// Ground kinds in the designed grid.
export const KIND = { NONE: 0, TREAD: 1, APRON: 2, PAD: 3, WALL: 4, SIDE: 5, STAIR: 6, BANK: 7, LANDING: 8, LANE: 9 };
