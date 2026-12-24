// Small stonework of Machu Picchu's water (../parts/llaqta-water.mjs): single
// stones, channels between edging stones, cover slabs, drain mouths and walls
// with niches. Each function adds pieces to the collectors it is given
// (../parts/temple.mjs): `stone` for masonry, `water` for water.

import * as THREE from 'three';
import { localFrame, slab } from '../water/shapes.mjs';

/** Flat-shaded faces from corner points, wound to face away from `centre`. */
export function faces(quads, centre) {
  const pos = [], nor = [], idx = [];
  for (const q of quads) {
    const a = q[0], u = q[1].map((v, i) => v - a[i]), w = q[q.length - 1].map((v, i) => v - a[i]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n) || 1, m = q.reduce((s, p) => s.map((v, i) => v + p[i] / q.length), [0, 0, 0]);
    n = n.map((v) => v / l);
    const out = n[0] * (m[0] - centre[0]) + n[1] * (m[1] - centre[1]) + n[2] * (m[2] - centre[2]) >= 0;
    const base = pos.length / 3;
    for (const p of q) { pos.push(...p); nor.push(...(out ? n : n.map((v) => -v))); }
    for (let k = 1; k + 1 < q.length; k++) idx.push(base, base + (out ? k : k + 1), base + (out ? k + 1 : k));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(idx);
  return g;
}

/**
 * One stone: a box in a frame F (localFrame) [u0, u1] × [y0, y1] × [v0, v1],
 * its corners moved by up to `j` m and its top edges drawn in by `r`;
 * the underside is left out.
 */
export function stone(F, [u0, u1], [y0, y1], [v0, v1], { j = 0, r = 0, rand = () => 0.5, bottom = false } = {}) {
  const e = () => j * (2 * rand() - 1), P = (u, y, v) => F.S(u + e(), y + e(), v + e());
  const lo = [P(u0, y0, v0), P(u1, y0, v0), P(u1, y0, v1), P(u0, y0, v1)];
  const mid = r > 0 ? [P(u0, y1 - r, v0), P(u1, y1 - r, v0), P(u1, y1 - r, v1), P(u0, y1 - r, v1)] : null;
  const hi = [P(u0 + r, y1, v0 + r), P(u1 - r, y1, v0 + r), P(u1 - r, y1, v1 - r), P(u0 + r, y1, v1 - r)];
  const Q = [hi], rings = mid ? [lo, mid, hi] : [lo, hi];
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; Q.push([rings[k][i], rings[k][n], rings[k + 1][n], rings[k + 1][i]]); }
  if (bottom) Q.push(lo);
  return faces(Q, F.S((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2));
}

/** A level slab over the plan polygon `ring` [[x, z], …] with `holes`, from y0 to y1. */
export const paved = (ring, holes, y0, y1, maxEdge = 0.4) => slab({ S: (a, b, c) => [a, c, b] }, ring, holes, [y0, y1], maxEdge);

/** The point s metres along the polyline P [[x, z], …], and the direction there. */
export function along(P) {
  const S = [0];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = S.at(-1);
  const at = (s) => {
    let i = 0;
    while (i < P.length - 2 && S[i + 1] < s) i++;
    const l = S[i + 1] - S[i], t = (s - S[i]) / l;
    return { x: P[i][0] + (P[i + 1][0] - P[i][0]) * t, z: P[i][1] + (P[i + 1][1] - P[i][1]) * t, dx: (P[i + 1][0] - P[i][0]) / l, dz: (P[i + 1][1] - P[i][1]) / l, i };
  };
  // The normal to the right of the flow, turning over 0.4 m either side of a corner.
  const frame = (s) => { const a = at(Math.max(0, s - 0.4)), b = at(Math.min(L, s + 0.4)), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, q = at(s); return { x: q.x, z: q.z, n: [-(b.z - a.z) / l, (b.x - a.x) / l], d: [(b.x - a.x) / l, (b.z - a.z) / l] }; };
  const nearest = (x, z) => { let best = { d: Infinity, s: 0 }; for (let s = 0; s <= L; s += 0.05) { const q = at(s), d = Math.hypot(q.x - x, q.z - z); if (d < best.d) best = { d, s }; } return best.s; };
  return { L, S, at, frame, nearest };
}

/**
 * An open channel along `line` (along()) from s0 to s1: a bed of slabs at
 * bed(s), `w` wide between two rows of edging stones, water `depth` deep.
 * Edging stones: [least, most] length, width and height over the higher of
 * bed and ground; `cut` for dressed blocks. groundAt(x, z) seats them.
 */
export function channel({ line, s0, s1, bed, w, depth, groundAt, len, wide, high, cut = false, colour, bedColour, entry, bedEntry, waterEntry, waterColour, rand, into, water, skip = () => false }) {
  const P3 = (s, o, y) => { const f = line.frame(s); return [f.x + f.n[0] * o, y, f.z + f.n[1] * o]; };
  const mix = ([a, b]) => a + (b - a) * rand();
  for (const sg of [1, -1]) {
    for (let s = s0; s < s1 - 0.05;) {
      let e = s + mix(len);
      if (s1 - e < len[0] * 0.7) e = s1;
      const m = (s + e) / 2;
      if (skip(m)) { s = e; continue; }
      const kw = mix(wide), f = line.frame(m), gi = groundAt(f.x + f.n[0] * sg * (w / 2 + kw + 0.05), f.z + f.n[1] * sg * (w / 2 + kw + 0.05));
      const top = Math.max(bed(m) + depth + 0.02, Math.max(bed(m), Math.min(gi, bed(m) + 0.15)) + mix(high)), low = Math.max(Math.min(gi, bed(m)) - 0.12, bed(m) - 0.6);
      const j = cut ? 0.004 : 0.018, q = () => j * (2 * rand() - 1), r = cut ? 0.012 : 0.03, gap = cut ? 0.003 : 0.012;
      const row = (o, y, d) => [P3(s + gap + d, sg * (o + q()), y + q()), P3(e - gap - d, sg * (o + q()), y + q())];
      const [a0, a1] = row(w / 2, low, 0), [b0, b1] = row(w / 2 + (cut ? 0 : 0.01), top - r, 0), [c0, c1] = row(w / 2 + r, top, r), [d0, d1] = row(w / 2 + kw - r, top, r), [e0, e1] = row(w / 2 + kw, top - r, 0), [f0, f1] = row(w / 2 + kw + 0.02, low, 0);
      const g = faces([[a0, a1, b1, b0], [b0, b1, c1, c0], [c0, c1, d1, d0], [d0, d1, e1, e0], [e0, e1, f1, f0], [a0, b0, c0, d0, e0, f0], [a1, b1, c1, d1, e1, f1]], P3(m, sg * (w / 2 + kw / 2), (top + low) / 2));
      const t = 0.82 + 0.34 * rand();
      into.add(g, colour.map((c) => c * t), entry);
      s = e;
    }
  }
  const strip = (half, up, piece, tone) => {
    const out = [];
    for (let s = s0; s < s1 - 1e-6;) {
      const e = Math.min(s1, s + piece);
      if (!skip((s + e) / 2)) out.push([P3(s, half, bed(s) + up), P3(e, half, bed(e) + up), P3(e, -half, bed(e) + up), P3(s, -half, bed(s) + up)]);
      s = e;
    }
    if (!out.length) return;
    tone(faces(out, [out[0][0][0], -1e6, out[0][0][2]]));
  };
  strip(w / 2 + 0.01, 0, 0.7, (g) => into.add(g, bedColour, bedEntry ?? entry));
  if (depth) strip(w / 2 + 0.004, depth, 0.5, (g) => water.add(g, waterColour, waterEntry));
}

/** Cover slabs laid side by side along `line` from s0 to s1, their tops `up` over the ground, or over the channel (bed(s)) where that comes out of it. */
export function covers({ line, s0, s1, groundAt, bed = () => -Infinity, width = 0.55, up = 0.03, len = [0.35, 0.65], colour, entry, rand, into }) {
  for (let s = s0; s < s1 - 0.1;) {
    const e = Math.min(s1, s + len[0] + (len[1] - len[0]) * rand()), f = line.frame((s + e) / 2), l = (e - s) / 2 - 0.01, w = (width / 2) * (0.85 + 0.3 * rand());
    const P = (a, o, y) => [f.x + f.d[0] * a + f.n[0] * o, y, f.z + f.d[1] * a + f.n[1] * o], G = (a, o) => { const q = P(a, o, 0); return Math.max(Math.min(mid + 0.25, Math.max(mid - 0.25, groundAt(q[0], q[2]))), bed((s + e) / 2 + a) + 0.1); }, mid = groundAt(f.x, f.z);
    const c = [[-l, -w], [l, -w], [l, w], [-l, w]].map(([a, o]) => [a + 0.03 * (rand() - 0.5), o * (0.92 + 0.16 * rand())]), g = c.map(([a, o]) => G(a, o));
    // Flat on the plane of the ground under it.
    const y = (a, o) => (g[0] + g[1] + g[2] + g[3]) / 4 + ((g[1] + g[2] - g[0] - g[3]) / (4 * l)) * a + ((g[2] + g[3] - g[0] - g[1]) / (4 * w)) * o + up + 0.008 * rand();
    const hi = c.map(([a, o]) => P(a, o, y(a, o))), lo = hi.map((p) => [p[0], Math.min(p[1] - up - 0.14, groundAt(p[0], p[2]) - 0.1), p[2]]);
    const t = 0.85 + 0.3 * rand();
    into.add(faces([hi, ...[0, 1, 2, 3].map((i) => [hi[i], hi[(i + 1) % 4], lo[(i + 1) % 4], lo[i]])], P(0, 0, (g[0] + g[1] + g[2] + g[3]) / 4 - 0.05)), colour.map((k) => k * t), entry);
    s = e;
  }
}

/**
 * The mouth of a drain in a wall: a dark hole w × h at the sill's level y,
 * under a lintel, between two jambs; `sill` m of spout stone; `splash`: the
 * ground's level where a flat stone lies under it.
 * @param p [x, z] on the wall's face at level y; out the unit normal; batter
 */
export function mouth({ p, y, out, batter = 0, w, h, sill = 0, splash = null, gutter = 0, colour, dark, entry, rand, into, groundAt = null }) {
  const bearing = (Math.atan2(out[0], -out[1]) * 180) / Math.PI - 90;
  const F0 = localFrame({ x: p[0], z: p[1] }, bearing), F = { S: (u, yy, v) => F0.S(u, yy, v - (yy - y) * batter) };
  const add = (g, k = 1) => { const t = k * (0.85 + 0.3 * rand()); into.add(g, colour.map((c) => c * t), entry); };
  const hw = w / 2, j = 0.008;
  into.add(faces([[[-hw, 0], [hw, 0], [hw, h], [-hw, h]].map(([u, v]) => F.S(u, y + v, 0.006))], F.S(0, y, -1)), dark, entry);
  const lw = hw + 0.12 + 0.12 * rand(), lh = 0.1 + 0.07 * rand();
  add(stone(F, [-lw, lw * (0.85 + 0.3 * rand())], [y + h, y + h + lh], [-0.05, 0.03 + 0.015 * rand()], { j, r: 0.012, rand, bottom: true }));
  for (const sg of [1, -1]) { const jw = 0.09 + 0.08 * rand(), a = sg * hw, b = sg * (hw + jw); add(stone(F, [Math.min(a, b), Math.max(a, b)], [y - 0.02, y + h], [-0.05, 0.018 + 0.012 * rand()], { j: 0.005, r: 0.008, rand })); }
  if (sill > 0) add(stone(F, [-hw - 0.05, hw + 0.05], [y - 0.07 - 0.03 * rand(), y], [-0.05, sill], { j: 0.006, r: 0.01, rand, bottom: true }));
  if (splash !== null) {
    const v = (y - splash) * batter, a = 0.18 + 0.1 * rand(), b = 0.3 + 0.12 * rand(), c = 0.04 * (rand() - 0.5);
    add(stone({ S: (u, yy, vv) => F0.S(u, yy, vv + v) }, [-a + c, a + c], [splash - 0.12, splash + 0.025], [0.0, b], { j: 0.02, r: 0.012, rand }), 0.8);
    if (gutter > 0 && groundAt) for (const sg of [1, -1]) for (let s = b + 0.02; s < b + gutter; s += 0.32) {
      const q = F0.S(sg * 0.13, 0, v + s + 0.15), g = groundAt(q[0], q[2]);
      if (Math.abs(g - splash) < 0.15) add(stone({ S: (u, yy, vv) => F0.S(u, yy, vv + v) }, [Math.min(sg * 0.07, sg * 0.19), Math.max(sg * 0.07, sg * 0.19)], [g - 0.12, g + 0.05 + 0.02 * rand()], [s, s + 0.29], { j: 0.012, r: 0.015, rand }), 0.95);
    }
  }
}

/**
 * A wall along the edge A → B ([x, z]) standing on the inner side of it
 * (`inward`: +1 where that is to the right going from A to B), t m thick, from
 * y0 to its head, with niches [[s, y, …]] (centre along the edge, sill level)
 * and an uneven head. `off`: how far its inner face stands from the edge
 * (t, or 0 for a wall outside the edge).
 * @returns pieces [{ g, back }] — back: a niche's back panel
 */
export function nicheWall({ A, B, inward, t, off, y0, top, from = 0, to = null, niches = [], hole = null, size, rand }) {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  // The frame runs so that the inner side lies to its right (+v).
  const [P, Q] = inward > 0 ? [A, B] : [B, A], bearing = (Math.atan2(Q[0] - P[0], -(Q[1] - P[1])) * 180) / Math.PI;
  const F = localFrame({ x: P[0], z: P[1] }, bearing), U = (s) => (inward > 0 ? s : len - s);
  const u0 = Math.min(U(from), U(to ?? len)), u1 = Math.max(U(from), U(to ?? len));
  const n = Math.max(1, Math.round((u1 - u0) / 0.45)), head = Array.from({ length: n + 1 }, (_, k) => [u1 - ((u1 - u0) * k) / n, top + 0.035 * (2 * rand() - 1)]);
  const [w0, w1, nh, nd] = size;
  const holes = niches.map(([s, y]) => [[U(s) - w0 / 2, y], [U(s) + w0 / 2, y], [U(s) + w1 / 2, y + nh], [U(s) - w1 / 2, y + nh]]);
  if (hole) holes.push([[U(hole.s) - hole.w / 2, hole.y], [U(hole.s) + hole.w / 2, hole.y], [U(hole.s) + hole.w / 2, hole.y + hole.h], [U(hole.s) - hole.w / 2, hole.y + hole.h]]);
  const front = off, back = off - t, out = [{ g: slab(F, [[u0, y0], [u1, y0], ...head], holes, [back, front], 0.45) }];
  for (const [k, h] of holes.entries()) {
    const m = 0.03, niche = k < niches.length, v = niche ? Math.max(front - nd, back + 0.03) : back + 0.02;
    const ring = [[h[0][0] - m, h[0][1] - m], [h[1][0] + m, h[1][1] - m], [h[2][0] + m, h[2][1] + m], [h[3][0] - m, h[3][1] + m]];
    out.push({ g: slab(F, ring, [], [v - 0.05, v], 0.6), back: true, dark: !niche });
  }
  return { pieces: out, F, U, front };
}
