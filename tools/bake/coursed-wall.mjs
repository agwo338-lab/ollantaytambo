// Walls whose stones the viewer draws (pattern `coursed`), as plain leaning faces with coordinates laid along the
// wall's foot, doors, double jambs and niches cut into them; and the mesh they and the grounds between them go into.
// For Cusco's streets, blocks and plaza (parts/cusco-streets.mjs, parts/cusco-plaza.mjs).

import * as THREE from 'three';
import { S_UNIT } from '../../src/shared/masonry.js';
import { rnd } from './llaqta/ashlar.mjs';

const lerp = (a, b, t) => a + (b - a) * t, scale3 = (a, k) => a.map((v) => v * k), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const dirOf = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export const left = (d) => [d[1], -d[0]]; // the lateral axis of a line walked along d; also the way into a wall whose outside is to the right
export const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const meet = (p, d, q, e) => { const t = cross([q[0] - p[0], q[1] - p[1]], e) / cross(d, e); return [p[0] + d[0] * t, p[1] + d[1] * t]; };

export const FAR = 65535, MID = 32768, u16 = (m) => clamp(Math.round(m / S_UNIT), 0, FAR);
export class Mesh {
  constructor() { this.pos = []; this.nor = []; this.alb = []; this.ids = []; this.fac = []; this.idx = []; this.keys = [null]; this.byKey = new Map(); }
  id(entry) { if (!this.byKey.has(entry.key)) { this.byKey.set(entry.key, this.keys.length); this.keys.push(entry); } return this.byKey.get(entry.key); }
  vert(p, n, c, id, f = [MID, MID, FAR, FAR]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.alb.push(c[0], c[1], c[2]); this.ids.push(id); this.fac.push(...f); return this.ids.length - 1; }
  tri(a, b, c) {
    const { pos: Q, nor: N } = this, e = (i, j, k) => Q[j * 3 + k] - Q[i * 3 + k];
    const nx = e(a, b, 1) * e(a, c, 2) - e(a, b, 2) * e(a, c, 1), ny = e(a, b, 2) * e(a, c, 0) - e(a, b, 0) * e(a, c, 2), nz = e(a, b, 0) * e(a, c, 1) - e(a, b, 1) * e(a, c, 0);
    if (Math.hypot(nx, ny, nz) < 1e-6) return;
    if (nx * N[a * 3] + ny * N[a * 3 + 1] + nz * N[a * 3 + 2] >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
  }
  /** A grid of nu × nv cells over point(u, v) => { p, n, f? }. */
  grid(nu, nv, point, colour, entry) {
    const base = this.ids.length, id = this.id(entry);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = point(i / nu, j / nv); this.vert(q.p, q.n, typeof colour === 'function' ? colour(q.p) : colour, id, q.f); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.tri(a, a + 1, a + nu + 2); this.tri(a, a + nu + 2, a + nu + 1); }
  }
  part() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3)); geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    return { geometry, albedo: new Float32Array(this.alb), features: { keys: this.keys, ids: Uint16Array.from(this.ids) } };
  }
}

/**
 * One straight run of a wall from a to b (the outer face's foot at y0; the outside to the right walking along).
 * prev, next: the directions of the walls it joins at its ends, mitred. foot, top: levels at both ends; line: the
 * level the courses run along (default: 0.3 m under the foot given as `line`). doors [{ at, w: [sill, lintel], sill, h, jamb }]
 * go through; along: where the stones' pattern starts on the outer and the inner face (m), centre: [x, z] a round wall turns about; y0 may be a pair, the level each end leans from. niches [{ at, w, h, y, depth }] open to the inside. off: both faces set back.
 */
export function wallRun(M, { a, b, prev = null, next = null, y0, foot, top, line, thick, lo, li = 0.01, off = 0, doors = [], niches = [], out = true, inn = true, cap = true, ends = [false, false], key, colour, seed = 0, cell = 1.35, along = null, centre = null }) {
  const e = dirOf(a, b), I = left(e), L = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = (o) => (o ? cross(e, o) / (1 + e[0] * o[0] + e[1] * o[1]) : 0), t0 = turn(prev), t1 = turn(next);
  const lineAt = (s) => lerp(line[0], line[1], clamp(s / L, 0, 1)), footAt = (s) => lerp(foot[0], foot[1], clamp(s / L, 0, 1)), topAt = (s) => lerp(top[0], top[1], clamp(s / L, 0, 1));
  const base = Array.isArray(y0) ? (s) => lerp(y0[0], y0[1], clamp(s / L, 0, 1)) : () => y0, outer = (y, s = 0) => off + lo * (y - base(s)), inner = (y, s = 0) => thick - off - li * (y - base(s));
  const at = (s, y, d) => { const q = s <= 0 ? d * t0 : s >= L ? L + d * t1 : s; return [a[0] + e[0] * q + I[0] * d, y, a[1] + e[1] * q + I[1] * d]; };
  const no = [-I[0], lo, -I[1]].map((v) => v / Math.hypot(1, lo)), ni = [I[0], li, I[1]].map((v) => v / Math.hypot(1, li)), S = 3 + 9 * rnd(`wall|${seed}|${a[0].toFixed(1)}|${a[1].toFixed(1)}`);
  // The viewer's coordinates: along the face as it is looked at (u), above the wall's line at s.
  const f = (u, y, s = u, o = S) => [u16(u + o), clamp(Math.round((y - lineAt(s) + 0.3) * 100), 0, 32000), FAR, FAR];
  const about = (p, k) => { if (!centre) return null; const q = [p[0] - centre[0], p[2] - centre[1]], l = Math.hypot(...q) / k; return [q[0] / l, 0, q[1] / l]; };
  /** A panel between two slanting edges, from lower(s) to upper(s). */
  const panel = (side, l0, l1, r0, r1, lower, upper) => {
    const w = Math.max(r0 - l0, r1 - l1), h = upper((l1 + r1) / 2) - lower((l0 + r0) / 2);
    if (w < 1e-3 || h < 1e-3) return;
    M.grid(Math.max(1, Math.round(w / cell)), Math.max(1, Math.round(h / cell)), (u, v) => { const s = lerp(lerp(l0, l1, v), lerp(r0, r1, v), u), y = lerp(lower(s), upper(s), v); const p = at(s, y, side ? inner(y, s) : outer(y, s)); return side ? { p, n: about(p, -1) ?? ni, f: f(s, y, s, along?.[1]) } : { p, n: about(p, 1) ?? no, f: f(L - s, y, s, along?.[0]) }; }, colour, key);
  };
  const face = (side, holes) => {
    const H = [...holes].sort((p, q) => p.at - q.at), cut = [0, ...H.slice(1).map((q, i) => (H[i].at + q.at) / 2), L];
    if (!H.length) { panel(side, 0, 0, L, L, footAt, topAt); return; }
    H.forEach((q, i) => {
      const [c0, c1] = [cut[i], cut[i + 1]], l0 = q.at - q.w[0] / 2, l1 = q.at - q.w[1] / 2, r0 = q.at + q.w[0] / 2, r1 = q.at + q.w[1] / 2, head = q.sill + q.h, low = Math.max(q.sill, footAt(q.at));
      if (q.sill > footAt(q.at) + 0.02) panel(side, c0, c0, c1, c1, footAt, () => q.sill);
      const lower = q.sill > footAt(q.at) + 0.02 ? () => q.sill : footAt, back = (q.sill - low) / q.h; // (jambs run on straight below a sunk sill)
      panel(side, c0, c0, l0 + (l1 - l0) * -back, l1, lower, () => head); panel(side, r0 + (r1 - r0) * -back, r1, c1, c1, lower, () => head);
      panel(side, c0, c0, c1, c1, () => head, topAt);
    });
  };
  /** The faces inside a hole from depth d0 to d1 (functions of y); `floor`: with its sill. */
  const reveal = (q, d0, d1, floor) => {
    const c = [[q.at - q.w[0] / 2, q.sill], [q.at + q.w[0] / 2, q.sill], [q.at + q.w[1] / 2, q.sill + q.h], [q.at - q.w[1] / 2, q.sill + q.h]], n = [[0, 1, 0], [-e[0], 0, -e[1]], [0, -1, 0], [e[0], 0, e[1]]];
    for (let k = floor ? 0 : 1; k < 4; k++) { const [p, r] = [c[k], c[(k + 1) % 4]]; M.grid(1, k % 2 ? 2 : 1, (u, v) => { const s = k % 2 ? lerp(p[0], r[0], v) : lerp(p[0], r[0], u), y = k % 2 ? lerp(p[1], r[1], v) : p[1], w = k % 2 ? u : v, d = lerp(d0(y), d1(y), w); return { p: at(s, y, d), n: n[k], f: f(d + (k === 1 ? 40 : 60), y, q.at) }; }, colour, key); }
  };
  const grown = (q) => (q.jamb ? { ...q, w: q.w.map((v) => v + 0.44), h: q.h + 0.24 } : q);
  if (out) face(0, doors.map(grown));
  if (inn) face(1, [...doors, ...niches.map((q) => ({ ...q, sill: q.y }))]);
  for (const q of doors) {
    if (q.jamb) { // a double jamb: the outer frame steps in once
      const g = grown(q), step = (y) => outer(y) + 0.32; reveal(g, outer, step, false);
      const c = (z) => [[z.at - z.w[0] / 2, z.sill], [z.at - z.w[1] / 2, z.sill + z.h], [z.at + z.w[1] / 2, z.sill + z.h], [z.at + z.w[0] / 2, z.sill]], A = c(g), Z = c(q);
      for (let k = 0; k < 3; k++) M.grid(1, 1, (u, v) => { const [s, y] = [0, 1].map((i) => lerp(lerp(A[k][i], A[k + 1][i], u), lerp(Z[k][i], Z[k + 1][i], u), v)); return { p: at(s, y, step(y)), n: no, f: f(L - s, y, s) }; }, colour, key);
      reveal(q, step, inner, false);
    } else reveal(q, outer, inner, false);
  }
  for (const n of niches) {
    const q = { ...n, sill: n.y }, back = (y) => inner(y) - n.depth; reveal(q, back, inner, true);
    M.grid(1, 1, (u, v) => { const s = lerp(q.at - lerp(q.w[0], q.w[1], v) / 2, q.at + lerp(q.w[0], q.w[1], v) / 2, u), y = q.sill + q.h * v; return { p: at(s, y, back(y)), n: ni, f: f(s, y) }; }, scale3(colour, 0.95), key);
  }
  if (cap) M.grid(Math.max(1, Math.round(L / 2)), 1, (u, v) => { const s = u * L, y = topAt(s); return { p: at(s, y, lerp(outer(y, s), inner(y, s), v)), n: [0, 1, 0] }; }, scale3(colour, 1.05), key);
  for (const k of [0, 1]) if (ends[k]) M.grid(1, 3, (u, v) => { const s = k * L, y = lerp(footAt(s), topAt(s), v), d = lerp(outer(y, s), inner(y, s), u); return { p: [a[0] + e[0] * s + I[0] * d, y, a[1] + e[1] * s + I[1] * d], n: scale3([e[0], 0, e[1]], k ? 1 : -1), f: f(d + 80, y, k * L) }; }, colour, key);
}

/** 1 for the vertices of a mesh (tiles of `tile` m) that two tiles share: the simplified levels keep them, or slits open along the tiles' edges. */
export function sharedByTiles(g, tile) {
  const p = g.attributes.position.array, ix = g.index.array, at = new Map(), place = Array.from({ length: p.length / 3 }, (_, i) => { const k = `${p[3 * i].toFixed(3)}|${p[3 * i + 1].toFixed(3)}|${p[3 * i + 2].toFixed(3)}`; if (!at.has(k)) at.set(k, { tile: null, shared: false }); return at.get(k); });
  for (let t = 0; t < ix.length; t += 3) {
    const v = [ix[t], ix[t + 1], ix[t + 2]], key = [0, 2].map((k) => Math.floor((p[v[0] * 3 + k] + p[v[1] * 3 + k] + p[v[2] * 3 + k]) / 3 / tile)).join();
    for (const i of v) { const q = place[i]; if (q.tile !== null && q.tile !== key) q.shared = true; q.tile = key; }
  }
  return Uint8Array.from(place, (q) => +q.shared);
}
