// Walls of great fitted stones, stone by stone: Saqsaywaman's zigzag walls
// (./parts/saqsaywaman.mjs). A wall is a line of corners; every side between
// two corners is laid as polygonal masonry whose stones are real shapes with
// swelling faces and sunken joints, so that the low sun draws them.
//
// A side is laid from the foot up in courses that wander: a stone may stand
// through two or three of them, joints lean, and each joint's end pushes the
// bed over it up or down, which gives the stones five to eight corners. The
// stones at a corner share their beds on both sides of it, so one block turns
// it. Coordinates on a side: s from 0 to 1 between its corners, which move
// inwards with height as the wall leans (mitred), y above sea level and a
// depth into the wall; both sides of a corner so meet in one edge.

import * as THREE from 'three';
import { rnd } from './llaqta/ashlar.mjs';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** For each corner the way inwards along the mitre, per metre of depth; the open air is on the left of the line (x east, z south). */
function mitres(points) {
  const D = points.slice(1).map((q, i) => { const l = Math.hypot(q[0] - points[i][0], q[1] - points[i][1]); return [(q[0] - points[i][0]) / l, (q[1] - points[i][1]) / l]; });
  const N = D.map(([a, b]) => [-b, a]);
  return points.map((_, i) => {
    const a = N[Math.max(0, i - 1)], b = N[Math.min(N.length - 1, i)], c = Math.max(0.25, 1 + a[0] * b[0] + a[1] * b[1]);
    return [(a[0] + b[0]) / c, (a[1] + b[1]) / c];
  });
}
/** The line moved `d` metres into the wall. */
export const inward = (points, d) => { const m = mitres(points); return points.map((p, i) => [p[0] + m[i][0] * d, p[1] + m[i][1] * d]); };

/**
 * @param w { id, points: [[x, z]], foot: [y], head: [y], lean (m a m), courses, grade (how much smaller each course is than the one under it),
 *   steps (share of joints at whose end the bed steps, so that a stone is cut round its neighbours' corners), great (share of stones standing through more courses), aspect (width to height), joint (m deep), swell (m a metre of stone), even (0..1: how level the beds are), plain (fewer triangles a stone), rim (m: a level face within a rounded edge so wide, for stones that need not be convex; 0: a swelling one) }
 * @returns [{ pos, nor, idx, tone, size, corners, mid: [m from the side's start, y], side }]
 */
export function megaliths(w) {
  const { id, points: P, foot, head, lean = 0.12, courses: K, grade = 0.76, great = 0.3, aspect = [0.9, 1.7], joint = 0.07, swell = 0.05, even = 0, steps = 0, plain = false, rim = 0 } = w;
  const M = mitres(P), out = [], R = (...k) => rnd(`${id}|${k.join('|')}`);
  // The beds' heights at every corner, as shares of the wall's height there.
  const part = Array.from({ length: K }, (_, k) => grade ** k), whole = part.reduce((a, b) => a + b, 0);
  const beds = P.map((_, i) => { let s = 0; const f = [0]; part.forEach((v, k) => { s += v / whole; f.push(k === K - 1 ? 1 : clamp(s + (R('bed', i, k) - 0.5) * 0.5 * (1 - even) * (part[k + 1] / whole), 0.05, 0.97)); }); return f; });
  // How many courses the stone at a corner's foot stands through: most at the corners that stand out.
  const out_ = P.map((p, i) => { if (!i || i === P.length - 1) return false; const a = P[i - 1], b = P[i + 1]; return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) > 0; });
  const span = P.map((_, i) => (K < 3 ? 1 : out_[i] ? (R('span', i) < 0.45 ? 3 : 2) : R('span', i) < 0.4 ? 2 : 1)).map((v) => Math.min(v, K - 1 || 1));
  for (let i = 0; i + 1 < P.length; i++) {
    const A = P[i], B = P[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (L < 0.2) continue;
    const y0 = (s) => lerp(foot[i], foot[i + 1], s), y1 = (s) => lerp(head[i], head[i + 1], s);
    const bedAt = (k, s) => { const f = lerp(beds[i][k], beds[i + 1][k], s); return lerp(y0(s), y1(s), f); };
    const high = (k, s) => bedAt(k + 1, s) - bedAt(k, s);
    const at = (s, y, d) => {
      const o0 = lean * (y - foot[i]) + d, o1 = lean * (y - foot[i + 1]) + d;
      return [lerp(A[0] + M[i][0] * o0, B[0] + M[i + 1][0] * o1, s), y, lerp(A[1] + M[i][1] * o0, B[1] + M[i + 1][1] * o1, s)];
    };
    // Laying: each stone { k0, k1 (beds under and over it), l, r: s of its left and right joint at every bed k0..k1 }.
    const stones = [], open = Array.from({ length: K }, () => []);
    const place = (k, m, l, r) => { const q = { k0: k, k1: k + m, l, r, n: stones.length }; stones.push(q); for (let c = 1; c < m; c++) open[k + c].push(q); return q; };
    for (let k = 0; k < K; k++) {
      const H = high(k, 0.5), taken = open[k].sort((a, b) => a.l[k - a.k0] - b.l[k - b.k0]);
      const gaps = [];
      let left = { b: 0, t: 0 };
      for (const q of taken) { gaps.push([left, { b: q.l[k - q.k0], t: q.l[k + 1 - q.k0] }]); left = { b: q.r[k - q.k0], t: q.r[k + 1 - q.k0] }; }
      gaps.push([left, { b: 1, t: 1 }]);
      const under = stones.filter((q) => q.k1 === k).map((q) => q.r.at(-1));
      gaps.forEach(([a, b], g) => {
        const wide = (b.b - a.b) * L;
        if (wide < 0.02 && (b.t - a.t) * L < 0.02) return;
        const mean = H * lerp(aspect[0], aspect[1], R('w', i, k, g)), n = Math.max(1, Math.round(wide / mean));
        const cut = [a];
        // The corners' stones: long and short in turn.
        const cw = Array.from({ length: n }, (_, j) => 0.7 + 0.75 * R('cw', i, k, g, j));
        if (a.b === 0 && n > 1) cw[0] = (k + (out_[i] ? 0 : 1)) % 2 ? 0.75 : 1.45;
        if (b.b === 1 && n > 1) cw[n - 1] = (k + (out_[i + 1] ? 1 : 0)) % 2 ? 0.75 : 1.45;
        const sum = cw.reduce((x, y) => x + y, 0);
        for (let j = 1, s = 0; j < n; j++) {
          s += cw[j - 1] / sum;
          let u = lerp(a.b, b.b, s);
          // Not over the joint below.
          for (const v of under) { const e = (u - v) * L, least = 0.16 * mean; if (Math.abs(e) < least) u = v + (Math.sign(e || 1) * least) / L; }
          u = clamp(u, cut.at(-1).b + (0.25 * mean) / L, b.b - (0.25 * mean) / L);
          cut.push({ b: u, t: clamp(u + ((R('sl', i, k, g, j) - 0.5) * (rim ? 0.2 : 0.5) * H) / L, cut.at(-1).t + (0.2 * mean) / L, b.t - (0.2 * mean) / L) });
        }
        cut.push(b);
        for (let j = 0; j < n; j++) {
          const l = cut[j], r = cut[j + 1], first = l.b === 0 && l.t === 0, last = r.b === 1 && r.t === 1;
          let m = 1;
          if (k === 0 && first) m = span[i]; else if (k === 0 && last) m = span[i + 1];
          else if (!first && !last && R('g', i, k, g, j) < great * (k ? 0.7 : 1)) m = 2;
          m = Math.min(m, K - k);
          if (k + m === K && m > 1 && K > 2) m--;
          const drift = (e, q) => (e === 0 || e === 1 ? e : e + ((R('dr', i, k, g, j, q) - 0.5) * 0.2 * H) / L);
          const ls = [l.b, l.t], rs = [r.b, r.t];
          for (let c = 2; c <= m; c++) { ls.push(clamp(drift(ls.at(-1), `l${c}`), 0, 1)); rs.push(clamp(drift(rs.at(-1), `r${c}`), 0, 1)); }
          place(k, m, ls, rs);
        }
      });
    }
    // The beds' knots: every joint's end, each at its own height.
    const knots = Array.from({ length: K + 1 }, () => new Map());
    const knot = (k, s) => {
      const key = s.toFixed(5);
      if (!knots[k].has(key)) {
        const edge = s === 0 || s === 1, h = Math.min(k ? high(k - 1, s) : 9, k < K ? high(k, s) : 9);
        const j = edge || !k ? 0 : k === K ? 0.05 * (R('top', i, key) - 0.5) : (R('kn', i, k, key) - 0.5) * 0.42 * h * (1 - even);
        const y = bedAt(k, s) + j, d = !edge && k && k < K && steps && R('st', i, k, key) < steps ? (0.2 + 0.2 * R('sh', i, k, key)) * h * (R('sd', i, k, key) < 0.5 ? -1 : 1) : 0;
        knots[k].set(key, { s, y, d }); // d: how much higher the bed lies on the joint's right than on its left
      }
      return knots[k].get(key);
    };
    for (const q of stones) { q.l.forEach((s, c) => knot(q.k0 + c, s)); q.r.forEach((s, c) => knot(q.k0 + c, s)); }
    const sorted = knots.map((m) => [...m.values()].sort((a, b) => a.s - b.s));
    // Joints that end close together on a bed end at one height: a sharp tooth between them would pinch the stone over it.
    sorted.forEach((row, k) => { if (!k || k === K) return; for (let pass = 0; pass < 2; pass++) for (let j = 1; j < row.length; j++) {
      const [p, q] = [row[j - 1], row[j]], d = (q.s - p.s) * L, most = 0.35 * d, e = q.y - p.y;
      if (Math.abs(e) <= most) continue;
      const fix = (e - Math.sign(e) * most), fixed = (v) => v.s === 0 || v.s === 1;
      if (fixed(p)) q.y -= fix; else if (fixed(q)) p.y += fix; else { p.y += fix / 2; q.y -= fix / 2; }
    } });
    // Behind the joints the wall's own body, so that none looks through.
    { const e = (s, f) => at(s, lerp(y0(s), y1(s) - 0.12, f), 0.3 + joint), q = [e(0, 0), e(1, 0), e(1, 1), e(0, 1)], u = [q[1][0] - q[0][0], q[1][2] - q[0][2]], l = Math.hypot(...u), m = [u[1] / l, 0, -u[0] / l];
      out.push({ pos: q.flat(), nor: [m, m, m, m].flat(), idx: [0, 2, 1, 0, 3, 2], tone: 0, size: L }); }
    for (const q of stones) {
      const along = (k, a, b) => sorted[k].filter((v) => v.s >= a - 1e-6 && v.s <= b + 1e-6);
      const m = q.k1 - q.k0;
      // Where the bed steps at a joint, the stone that runs past has both its corners; one that ends there has its own, and the other's where that lies on its side.
      const bed = (k, a, b, top) => along(k, a, b).flatMap((v) => { if (!v.d) return [v]; const L = { s: v.s, y: v.y - v.d / 2 }, H = { s: v.s, y: v.y + v.d / 2 }, first = Math.abs(v.s - a) < 1e-6, last = Math.abs(v.s - b) < 1e-6; if (!first && !last) return [L, H]; const own = first ? H : L, other = first ? L : H, more = top ? own.y > other.y : own.y < other.y; return !more ? [own] : first ? [other, own] : [own, other]; });
      const ring = [...bed(q.k0, q.l[0], q.r[0], false), ...q.r.slice(1, m).map((s, c) => knot(q.k0 + 1 + c, s)), ...bed(q.k1, q.l[m], q.r[m], true).reverse(), ...q.l.slice(1, m).map((s, c) => knot(q.k0 + 1 + c, s)).reverse()];
      const poly = ring.map((v) => [v.s * L, v.y]).filter((v, e, all) => { const u = all[(e + 1) % all.length]; return Math.hypot(v[0] - u[0], v[1] - u[1]) > (rim ? 0.05 : 0.02); });
      if (poly.length < 3) continue;
      const corner = q.l[0] === 0 ? [i, q.k0] : q.r[0] === 1 ? [i + 1, q.k0] : null;
      const s = (rim ? levelFace : stoneFace)(poly, (u, y, d) => at(u / L, y, d), { rim, turn: (u) => (u < 0.01 && i > 0 ? (out_[i] ? 0.45 : 0.05) : u > L - 0.01 && i + 2 < P.length ? (out_[i + 1] ? 0.45 : 0.05) : 1), joint, swell, plain, key: corner ? `c${corner}` : `${i}|${q.n}`, R });
      if (!s) continue;
      const turns = poly.filter((v, e) => { const a = poly[(e + poly.length - 1) % poly.length], b = poly[(e + 1) % poly.length], u = [v[0] - a[0], v[1] - a[1]], w2 = [b[0] - v[0], b[1] - v[1]]; return Math.abs(u[0] * w2[1] - u[1] * w2[0]) > 0.1 * Math.hypot(...u) * Math.hypot(...w2); }).length;
      out.push({ ...s, tone: R('tone', corner ? `c${corner}` : `${i}|${q.n}`), corners: turns, side: i, mid: [0, 1].map((e) => poly.reduce((t, v) => t + v[e], 0) / poly.length) });
    }
  }
  return out;
}

/** A stone's level face with a rounded edge, over any polygon (counter-clockwise in u, y). */
function levelFace(poly, at, { turn, joint, rim, key, R }) {
  const n = poly.length, area = poly.reduce((t, [a, b], i) => { const [c, d] = poly[(i + 1) % n]; return t + (a * d - b * c) / 2; }, 0);
  if (Math.abs(area) < 0.004) return null;
  const size = Math.sqrt(Math.abs(area)), c = [0, 1].map((k) => poly.reduce((t, p) => t + p[k], 0) / n), push = (R('push', key) - 0.5) * 0.15 * joint, tu = (R('tu', key) - 0.5) * 0.008, ty = (R('ty', key) - 0.5) * 0.01; // (barely tilted: a grazing sun would throw one stone's shade over its neighbour's corners)
  const face = (u, y) => -push - tu * (u - c[0]) - ty * (y - c[1]), ways = poly.map((p, i) => {
    const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...d1), l2 = Math.hypot(...d2), n1 = [-d1[1] / l1, d1[0] / l1], n2 = [-d2[1] / l2, d2[0] / l2], w = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]), most = Math.min(1, (0.45 * Math.min(l1, l2)) / rim);
    return [((n1[0] + n2[0]) / w) * most, ((n1[1] + n2[1]) / w) * most]; });
  const rings = [[0, 1], [0.35, 0.42], [1, 0]], pos = [], nor = [], idx = [], lay = [];
  for (const [f, deep] of rings) poly.forEach((p, i) => { const u = p[0] + ways[i][0] * rim * f, y = p[1] + ways[i][1] * rim * f; if (f === 1) lay.push([u, y]); pos.push(...at(u, y, face(u, y) * (1 - deep) + joint * turn(p[0]) * deep)); });
  const P = (i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], across = (a, b, d) => { const e = [0, 1, 2].map((k) => P(b)[k] - P(a)[k]), f = [0, 1, 2].map((k) => P(d)[k] - P(a)[k]); return [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; };
  // The way out of the wall: against growing depth.
  const o = at(...c, 0), o1 = at(...c, 1), N = [o[0] - o1[0], 0, o[2] - o1[2]], sum = Array.from({ length: 3 * n }, () => [0, 0, 0]);
  const tri = (a, b, d, own) => { const m = across(a, b, d), flip = m[0] * N[0] + m[1] * N[1] + m[2] * N[2] < 0; idx.push(...(flip ? [a, d, b] : [a, b, d])); if (own) for (const v of [a, b, d]) for (let k = 0; k < 3; k++) sum[v][k] += flip ? -m[k] : m[k]; };
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); tri(a, b, b + n, true); tri(a, b + n, a + n, true); }
  for (const t of THREE.ShapeUtils.triangulateShape(lay.map(([u, y]) => new THREE.Vector2(u, y)), [])) tri(...t.map((v) => 2 * n + v), false);
  const f0 = at(c[0], c[1], face(...c)), fu = at(c[0] + 0.1, c[1], face(c[0] + 0.1, c[1])), fy = at(c[0], c[1] + 0.1, face(c[0], c[1] + 0.1)), e = fu.map((v, k) => v - f0[k]), g = fy.map((v, k) => v - f0[k]); let F = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; if (F[0] * N[0] + F[2] * N[2] < 0) F = F.map((v) => -v);
  for (let v = 0; v < 3 * n; v++) { const q = v >= 2 * n ? F : sum[v], l = Math.hypot(...q) || 1; nor.push(q[0] / l, q[1] / l, q[2] / l); }
  return { pos, nor, idx, size };
}

/** A stone's face over the polygon [[u, y]] (counter-clockwise in u, y): sunken at its joints, swelling in rings to its middle. */
function stoneFace(poly, at, { turn, joint, swell, plain, key, R }) {
  let area = 0, cx = 0, cy = 0;
  const n0 = poly.length;
  for (let i = 0; i < n0; i++) { const [a, b] = poly[i], [c, d] = poly[(i + 1) % n0], q = a * d - b * c; area += q / 2; cx += ((a + c) * q) / 6; cy += ((b + d) * q) / 6; }
  if (Math.abs(area) < 0.004) return null;
  cx /= area; cy /= area;
  // A slender stone turns and swells by its width, or its rings would fold over one another.
  const range = (k) => Math.max(...poly.map((p) => p[k])) - Math.min(...poly.map((p) => p[k]));
  const size = Math.min(Math.sqrt(Math.abs(area)), 1.15 * Math.abs(area) / Math.max(range(0), range(1)));
  // Long edges get points of their own, so that the light and the swelling have somewhere to lie.
  const edge = [];
  for (let i = 0; i < n0; i++) { const a = poly[i], b = poly[(i + 1) % n0], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])/ (plain ? 1.4 : 0.75))); for (let k = 0; k < n; k++) edge.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
  const n = edge.length, J = Math.min(joint, 0.11 * size), B = swell * Math.min(size, 2.2);
  // Its own way of standing: a little out or in, tilted a trace.
  const push = (R('push', key) - 0.5) * 0.5 * J, tu = (R('tu', key) - 0.5) * 0.035, ty = (R('ty', key) - 0.5) * 0.03;
  const lump = (u, y) => 0.02 * Math.min(size, 2.5) * (Math.sin(u * 2.3 + 40 * R('la', key)) * Math.sin(y * 2.9 + 40 * R('lb', key)) + 0.5 * Math.sin(u * 5.1 - y * 3.7 + 40 * R('lc', key)));
  const pos = [], idx = [];
  // Rings towards the middle: the joint, the turned edge, and a face that rises near its edges and lies nearly flat over its middle.
  // At a corner one block turns: there its edge is only worn.
  const rings = [[0, (u) => J * turn(u)], [Math.min(0.045, 0.06 * size), (u) => 0.42 * J * turn(u)], [Math.min(0.16, 0.13 * size), () => -0.05 * J], [0.24 * size, (u, y) => -0.62 * B + 0.6 * lump(u, y)], [0.4 * size, (u, y) => -0.95 * B + lump(u, y)]];
  if (plain) rings.splice(1, 1), rings.splice(2, 1); // small stones: the joint and the face
  const inner = edge.map((p, i) => {
    const a = edge[(i + n - 1) % n], b = edge[(i + 1) % n];
    const d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...d1), l2 = Math.hypot(...d2);
    const m = [-(d1[1] / l1 + d2[1] / l2), d1[0] / l1 + d2[0] / l2], l = Math.hypot(...m) || 1, c = Math.max(0.6, l / 2);
    return [m[0] / l / c, m[1] / l / c, Math.hypot(cx - p[0], cy - p[1])];
  });
  for (const [d, depth] of rings) edge.forEach((p, i) => {
    const [mx, my, far] = inner[i], t = d ? Math.min(1, d / Math.max(0.01, far)) : 0;
    // Near the joint square to the edge, further in towards the middle.
    const k = Math.min(0.66, t), sx = p[0] + mx * d, sy = p[1] + my * d, gx = lerp(p[0], cx, k), gy = lerp(p[1], cy, k), g = d > 0.3 * size ? 1 : t * 0.75;
    const u = lerp(sx, gx, g), y = lerp(sy, gy, g);
    pos.push(...at(u, y, depth(u, y) - (d ? push + tu * (u - cx) + ty * (y - cy) : 0)));
  });
  pos.push(...at(cx, cy, -B - push + lump(cx, cy)));
  // Seen from outside the wall u runs to the left: the faces turn the other way.
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, d, b, a, c, d); }
  const o = (rings.length - 1) * n;
  for (let i = 0; i < n; i++) idx.push(o + i, pos.length / 3 - 1, o + ((i + 1) % n));
  const nor = new Float64Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
    const e = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), f = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
    const q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) nor[v + k] += q[k];
  }
  for (let v = 0; v < nor.length; v += 3) { const l = Math.hypot(nor[v], nor[v + 1], nor[v + 2]) || 1; for (let k = 0; k < 3; k++) nor[v + k] /= l; }
  return { pos, nor: Array.from(nor), idx, size };
}

/** The wall's top between its outer head line and the line `thick` metres behind it: worn slabs, sagging a little to the joints. */
export function wallTop({ id, points, foot, head, lean = 0.12, thick }) {
  const A = [], M = mitres(points), out = [];
  points.forEach((p, i) => { const o = lean * (head[i] - foot[i]); A.push([[p[0] + M[i][0] * (o + 0.03), p[1] + M[i][1] * (o + 0.03)], [p[0] + M[i][0] * thick, p[1] + M[i][1] * thick]]); });
  for (let i = 0; i + 1 < points.length; i++) {
    const L = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]), n = Math.max(1, Math.round(L / 1.4)), across = Math.max(1, Math.round(thick / 1.1));
    const P = (s, t) => { const a = [0, 1].map((k) => lerp(A[i][0][k], A[i + 1][0][k], s)), b = [0, 1].map((k) => lerp(A[i][1][k], A[i + 1][1][k], s)); return [lerp(a[0], b[0], t), lerp(head[i], head[i + 1], s) - 0.02, lerp(a[1], b[1], t)]; };
    for (let a = 0; a < n; a++) for (let b = 0; b < across; b++) {
      const e = 0.04 * rnd(`${id}|${i}|${a}|${b}`), q = [P(a / n, b / across), P((a + 1) / n, b / across), P((a + 1) / n, (b + 1) / across), P(a / n, (b + 1) / across)];
      const m = [0, 1, 2].map((k) => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4), pos = [...q.flat(), ...q.flatMap((p) => [lerp(p[0], m[0], 0.12), p[1] + e, lerp(p[2], m[2], 0.12)])];
      const idx = [4, 7, 6, 4, 6, 5]; for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; idx.push(k, 4 + k, 4 + j, k, 4 + j, j); }
      const nor = Array.from({ length: 8 }, () => [0, 1, 0]).flat();
      if (!b) { // its front edge, so that nobody looks through under it from below
        const o = pos.length / 3, [p0, p1] = [q[0], q[1]], l = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) || 1, f = [(p1[2] - p0[2]) / l, 0, -(p1[0] - p0[0]) / l];
        for (const [p, d] of [[p0, 0], [p1, 0], [p1, 0.35], [p0, 0.35]]) { pos.push(p[0], p[1] - d, p[2]); nor.push(...f); }
        idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
      out.push({ pos, nor, idx, tone: rnd(`${id}|t|${i}|${a}|${b}`), size: 1 });
    }
  }
  return out;
}
