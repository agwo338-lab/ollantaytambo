// The streets from Qorikancha to Haukaypata and the walled blocks along them
// (data/sites/cusco/plan/streets.json; parameters and evidence
// params/sites/cusco/streets.js): Loreto between the walls of the Aqllawasi
// and Amarukancha, Hatunkancha with its one gate, the nine kanchas of
// Kusikancha. Walls are plain leaning faces whose stones the viewer draws
// (pattern coursed), in coordinates laid along each wall's foot, so that the
// courses follow the street.
//
// Inside the works every ground is a sheet of its own (streets, lanes, yards,
// floors), stepping only inside walls; the ground patch lies below them and
// comes up outside.

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { SITE_DATA } from '../../../src/shared/config.js';
import { S_UNIT } from '../../../src/shared/masonry.js';
import { LANDCOVER, TOWN, values } from '../../../src/shared/params/index.js';
import { CU_STREETS } from '../../../src/shared/params/sites/cusco/streets.js';
import { block, placed } from '../dry-stone.mjs';
import { inRing, ringDistance } from '../features.mjs';
import { rnd } from '../llaqta/ashlar.mjs';
import { groundPatch } from '../patch.mjs';
import { place } from '../town/shapes.mjs';
import { Collector, SCENE_FRAME } from './town.mjs';
import { collector } from './temple.mjs';
import { loadTerrain, NEAR } from './terrain.mjs';

export const STREETS = JSON.parse(readFileSync(`${SITE_DATA}/plan/streets.json`, 'utf8'));
const P = values(CU_STREETS), W = P.wall, KA = P.kancha, SOIL = values(LANDCOVER).albedo.bareSoil, { thatch: THATCH, timber: TIMBER } = values(TOWN).albedo;
const RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, scale3 = (a, k) => a.map((v) => v * k), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };
function noise(a, b, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(a), j = Math.floor(b), u = smooth(a - i), v = smooth(b - j);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}
const PAMPA = 3395.96; // Intipampa, level with Qorikancha's (./qorikancha.mjs)

// --- Frames, nodes, streets --------------------------------------------------------------------------------------------
const FRAMES = Object.fromEntries(Object.entries(STREETS.frames).map(([k, { origin: o, azimuth, right }]) => {
  const d = [Math.sin(azimuth * RAD), -Math.cos(azimuth * RAD)], q = right ? [-d[1], d[0]] : [d[1], -d[0]];
  return [k, { d, q, right: !!right, at: (s, t) => [o[0] + d[0] * s + q[0] * t, o[1] + d[1] * s + q[1] * t], local: (x, z) => [(x - o[0]) * d[0] + (z - o[1]) * d[1], (x - o[0]) * q[0] + (z - o[1]) * q[1]] }];
}));
const NODES = Object.fromEntries(Object.entries(STREETS.nodes).map(([k, [f, s, t, y]]) => [k, { p: FRAMES[f].at(s, t), y }]));
const dirOf = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const left = (d) => [d[1], -d[0]]; // the lateral axis of a line walked along d; also the way into a wall whose outside is to the right
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const meet = (p, d, q, e) => { const t = cross([q[0] - p[0], q[1] - p[1]], e) / cross(d, e); return [p[0] + d[0] * t, p[1] + d[1] * t]; };

const LINES = STREETS.streets.map((st) => {
  const nodes = st.nodes.map((n) => NODES[n]), segs = nodes.slice(1).map((b, i) => ({ a: nodes[i], b, d: dirOf(nodes[i].p, b.p), l: Math.hypot(b.p[0] - nodes[i].p[0], b.p[1] - nodes[i].p[1]) }));
  let from = 0; for (const g of segs) { g.from = from; from += g.l; }
  return { ...st, segs, length: from, half: st.width / 2 };
});
const byId = (id) => LINES.find((l) => l.id === id);
/** The street's line `o` metres to its left: its points at the nodes, cut at the edge of the street it runs into. */
function row(L, o) {
  const pts = [];
  for (let i = 0; i <= L.segs.length; i++) {
    const a = L.segs[i - 1], b = L.segs[i], one = a ?? b, p0 = (b ? b.a : a.b).p, q = left(one.d), p = [p0[0] + q[0] * o, p0[1] + q[1] * o];
    if (a && b) { const r = left(b.d); pts.push(meet(p, a.d, [p0[0] + r[0] * o, p0[1] + r[1] * o], b.d)); continue; }
    const into = L.into?.[i ? 1 : 0];
    if (!into) { pts.push(p); continue; }
    const T = byId(into), g = T.segs.reduce((m, s) => { const t = clamp((p0[0] - s.a.p[0]) * s.d[0] + (p0[1] - s.a.p[1]) * s.d[1], 0, s.l), e = Math.hypot(s.a.p[0] + s.d[0] * t - p0[0], s.a.p[1] + s.d[1] * t - p0[1]); return !m || e < m.e - 1e-6 ? { s, e } : m; }, null).s;
    const n = left(g.d), side = Math.sign((i ? -1 : 1) * (one.d[0] * n[0] + one.d[1] * n[1])); // the side this street comes from
    pts.push(meet(p, one.d, [g.a.p[0] + n[0] * side * T.half, g.a.p[1] + n[1] * side * T.half], g.d));
  }
  return pts;
}
/** Where (x, z) lies along the nearest street: { L, d (off its middle), s, y }. */
function street(x, z) {
  let best = null;
  for (const L of LINES) for (const g of L.segs) {
    const t = clamp((x - g.a.p[0]) * g.d[0] + (z - g.a.p[1]) * g.d[1], 0, g.l), d = Math.hypot(x - g.a.p[0] - g.d[0] * t, z - g.a.p[1] - g.d[1] * t);
    if (!best || d - L.half < best.d - best.L.half) best = { L, d, s: g.from + t, y: lerp(g.a.y, g.b.y, t / g.l) };
  }
  return best;
}

// --- Blocks ------------------------------------------------------------------------------------------------------------
const rects = (B) => [...B.kanchas, ...B.halls];
const BLOCKS = STREETS.blocks.map((B) => {
  const F = FRAMES[B.frame], ring = B.ring.map(([s, t, y]) => ({ x: F.at(s, t)[0], z: F.at(s, t)[1], y })), samples = [];
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], n = Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 6); for (let k = 0; k < n; k++) samples.push([lerp(a.x, b.x, k / n), lerp(a.z, b.z, k / n), lerp(a.y, b.y, k / n)]); });
  const natural = (x, z) => { let w = 0, y = 0; for (const [a, b, c] of samples) { const k = 1 / ((a - x) ** 2 + (b - z) ** 2 + 0.05) ** 1.5; w += k; y += k * c; } return y / w; };
  return { ...B, F, poly: ring, natural };
});
const sideOf = (F, letter) => ({ n: 's0', s: 's1', e: F.right ? 't0' : 't1', w: F.right ? 't1' : 't0' })[letter];
const box = ([s0, t0, s1, t1]) => ({ s0, t0, s1, t1 });
const contains = ([s0, t0, s1, t1], s, t, m = 0) => s > s0 - m && s < s1 + m && t > t0 - m && t < t1 + m;
/** A side of a rectangle as a line: its two ends (s, t). */
const edgeOf = (r, side) => { const { s0, t0, s1, t1 } = box(r); return { s0: [[s0, t0], [s0, t1]], s1: [[s1, t0], [s1, t1]], t0: [[s0, t0], [s1, t0]], t1: [[s0, t1], [s1, t1]] }[side]; };
/** The ring's edge a rectangle's side lies along, if any: { i, off }. */
function onRing(B, r, side) {
  const [a, b] = edgeOf(r, side), d = dirOf(a, b), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let i = 0; i < B.ring.length; i++) {
    const p = B.ring[i], q = B.ring[(i + 1) % B.ring.length], e = dirOf(p, q), off = Math.abs(cross([m[0] - p[0], m[1] - p[1]], e));
    if (Math.abs(cross(d, e)) < 0.03 && off < 1.1) return { i, off };
  }
  return null;
}

for (const B of BLOCKS) {
  for (const k of B.kanchas) {
    k.door_ = sideOf(B.F, k.door); k.ringAt = Object.fromEntries(['s0', 's1', 't0', 't1'].map((e) => [e, onRing(B, k.rect, e)]));
    layout(B, k);
    k.y ??= +B.natural(...B.F.at(...k.gate)).toFixed(2);
  }
  for (const h of B.halls) { const side = sideOf(B.F, h.front), [a, b] = edgeOf(h.rect, side); h.y ??= +Math.max(...[0.1, 0.5, 0.9].map((f) => B.natural(...B.F.at(lerp(a[0], b[0], f), lerp(a[1], b[1], f))))).toFixed(2); }
}

/** The houses round a kancha's court, and where its doorway stands (`gate`, on the rectangle's side). */
function layout(B, k) {
  const { s0, t0, s1, t1 } = box(k.rect), depth = KA.house, gap = KA.passage, ins = (e) => (k.ringAt[e] ? W.thick + 0.65 - k.ringAt[e].off : KA.wall[0] / 2);
  const I = { s0: s0 + ins('s0'), s1: s1 - ins('s1'), t0: t0 + ins('t0'), t1: t1 - ins('t1') }, wide = I.t1 - I.t0, long = I.s1 - I.s0;
  k.inner = I; k.houses = [];
  /** Houses side by side from a to b; the doorway's side leaves the passage open. Returns the passage's middle. */
  const along = (a, b, door, put, id) => {
    const run = b - a, two = (door && (run - gap) / 2 >= 5.5) || run >= 33;
    if (two) { const l = (run - gap) / 2; put(a, a + l, `${id}a`); put(b - l, b, `${id}b`); return (a + b) / 2; }
    if (door) { if (run - gap - 0.4 >= 4.5) put(a, b - gap - 0.4, id); return b - gap / 2; }
    put(a, b, id); return (a + b) / 2;
  };
  const D = k.door_, gate = {};
  for (const e of ['s0', 's1']) gate[e] = along(I.t0, I.t1, D === e, (a, b, id) => k.houses.push({ id, rect: e === 's0' ? [I.s0, a, I.s0 + depth, b] : [I.s1 - depth, a, I.s1, b], front: e === 's0' ? 's1' : 's0' }), e);
  const c0 = I.s0 + depth + 1.3, c1 = I.s1 - depth - 1.3, rows = wide >= 2 * depth + 4.6 ? ['t0', 't1'] : wide >= depth + 4.6 ? [D === 't0' ? 't1' : 't0'] : [];
  for (const e of ['t0', 't1']) { if (!rows.includes(e)) { gate[e] = (c0 + c1) / 2; continue; } gate[e] = along(c0, c1, D === e, (a, b, id) => k.houses.push({ id, rect: e === 't0' ? [a, I.t0, b, I.t0 + depth] : [a, I.t1 - depth, b, I.t1], front: e === 't0' ? 't1' : 't0' }), e); }
  k.gate = { s0: [s0, gate.s0], s1: [s1, gate.s1], t0: [gate.t0, t0], t1: [gate.t1, t1] }[D];
}

/** The level of the ground inside a block at (s, t) of its frame. */
function levelIn(B, s, t, own = null) {
  const r = own ?? rects(B).find((k) => contains(k.rect, s, t)); if (r) return r.y;
  const w = B.ways?.find((v) => contains(v.rect, s, t, 0.01)); if (w) return lerp(w.y[0], w.y[1], clamp((s - w.rect[0]) / (w.rect[2] - w.rect[0]), 0, 1));
  return B.natural(...B.F.at(s, t));
}
const blockAt = (x, z) => BLOCKS.find((B) => inRing(B.poly, x, z));
/** The level a walker stands on at (x, z) in the works, or null. */
export function streetLevel(x, z) { const B = blockAt(x, z); if (B) return levelIn(B, ...B.F.local(x, z)); const q = street(x, z); return q.d < q.L.half + 0.5 ? q.y : null; }

// --- Meshes ------------------------------------------------------------------------------------------------------------
const FAR = 65535, MID = 32768, u16 = (m) => clamp(Math.round(m / S_UNIT), 0, FAR);
class Mesh {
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
 * go through; niches [{ at, w, h, y, depth }] open to the inside. off: both faces set back.
 */
function wallRun(M, { a, b, prev = null, next = null, y0, foot, top, line, thick, lo, li = 0.01, off = 0, doors = [], niches = [], out = true, inn = true, cap = true, ends = [false, false], key, colour, seed = 0 }) {
  const e = dirOf(a, b), I = left(e), L = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = (o) => (o ? cross(e, o) / (1 + e[0] * o[0] + e[1] * o[1]) : 0), t0 = turn(prev), t1 = turn(next);
  const lineAt = (s) => lerp(line[0], line[1], clamp(s / L, 0, 1)), footAt = (s) => lerp(foot[0], foot[1], clamp(s / L, 0, 1)), topAt = (s) => lerp(top[0], top[1], clamp(s / L, 0, 1));
  const outer = (y) => off + lo * (y - y0), inner = (y) => thick - off - li * (y - y0);
  const at = (s, y, d) => { const q = s <= 0 ? d * t0 : s >= L ? L + d * t1 : s; return [a[0] + e[0] * q + I[0] * d, y, a[1] + e[1] * q + I[1] * d]; };
  const no = [-I[0], lo, -I[1]].map((v) => v / Math.hypot(1, lo)), ni = [I[0], li, I[1]].map((v) => v / Math.hypot(1, li)), S = 3 + 9 * rnd(`wall|${seed}|${a[0].toFixed(1)}|${a[1].toFixed(1)}`);
  // The viewer's coordinates: along the face as it is looked at (u), above the wall's line at s.
  const f = (u, y, s = u) => [u16(u + S), clamp(Math.round((y - lineAt(s) + 0.3) * 100), 0, 32000), FAR, FAR];
  const cell = 1.35;
  /** A panel between two slanting edges, from lower(s) to upper(s). */
  const panel = (side, l0, l1, r0, r1, lower, upper) => {
    const w = Math.max(r0 - l0, r1 - l1), h = upper((l1 + r1) / 2) - lower((l0 + r0) / 2);
    if (w < 1e-3 || h < 1e-3) return;
    M.grid(Math.max(1, Math.round(w / cell)), Math.max(1, Math.round(h / cell)), (u, v) => { const s = lerp(lerp(l0, l1, v), lerp(r0, r1, v), u), y = lerp(lower(s), upper(s), v); return side ? { p: at(s, y, inner(y)), n: ni, f: f(s, y) } : { p: at(s, y, outer(y)), n: no, f: f(L - s, y, s) }; }, colour, key);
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
  if (cap) M.grid(Math.max(1, Math.round(L / 2)), 1, (u, v) => { const s = u * L, y = topAt(s); return { p: at(s, y, lerp(outer(y), inner(y), v)), n: [0, 1, 0] }; }, scale3(colour, 1.05), key);
  for (const k of [0, 1]) if (ends[k]) M.grid(1, 3, (u, v) => { const s = k * L, y = lerp(footAt(s), topAt(s), v), d = lerp(outer(y), inner(y), u); return { p: [a[0] + e[0] * s + I[0] * d, y, a[1] + e[1] * s + I[1] * d], n: scale3([e[0], 0, e[1]], k ? 1 : -1), f: f(d + 80, y, k * L) }; }, colour, key);
}

/**
 * A hipped roof of thatch of about a thousand triangles, for a city of them (../town/thatch.mjs's takes five times as
 * many): slopes of 1.1 m cells, lumpy but still along the hips, a cut eave, a rounded cap over ridge and hips; the
 * straw is the viewer's (attribute slope: fall, wear, course). In the building's frame, ridge along x.
 */
function lightRoof({ length: L, span, eave, pitch, over = 0.5, thick = [0.32, 0.2], wear, seed }) {
  const tan = Math.tan(pitch), a = L / 2 + over, b = span / 2 + over, run = Math.max(0, a - b), cx = L / 2, cz = span / 2, up = (d) => (thick[0] + (thick[1] - thick[0]) * (d / b)) / Math.cos(pitch), under = (d) => eave + (d - over) * tan, top = (d) => under(d) + up(d);
  const rows = Math.max(3, Math.round(b / Math.cos(pitch) / 1.05)), out = { top: [], cut: [], cap: [] };
  const push = (list, p, f, c) => list.push({ p, f, c }), quad = (list, A, B, C, D, want) => { for (const [q, r, t] of [[A, B, C], [A, C, D]]) { const u = [0, 1, 2].map((k) => r.p[k] - q.p[k]), v = [0, 1, 2].map((k) => t.p[k] - q.p[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...n) < 1e-5) continue; if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0) list.push(q, r, t); else list.push(q, t, r); } };
  // Each slope: from its eave corner along e, o outwards.
  for (const [k, [ex, ez, ox, oz, len]] of [[1, 0, 0, -1, 2 * a], [0, 1, 1, 0, 2 * b], [-1, 0, 0, 1, 2 * a], [0, -1, -1, 0, 2 * b]].entries()) {
    const corner = [cx + (k === 0 || k === 3 ? -a : a), cz + (k < 2 ? -b : b)], cols = Math.max(2, Math.round(len / 1.15)), sin = Math.sin(pitch), f = [ox * sin, oz * sin];
    const P = (u, d, y) => { const s = lerp(d, len - d, u); return [corner[0] + ex * s - ox * d, y, corner[1] + ez * s - oz * d]; };
    const free = (u) => clamp(Math.min(u, 1 - u) * 8, 0, 1), lump = (u, d) => free(u) * (0.09 * (noise(u * len / 1.7 + 31 * k, d / 1.5, seed) - 0.5) - 0.06 * wear * Math.sin(Math.PI * u) * (1 - d / b));
    const row = (j, y) => Array.from({ length: cols + 1 }, (_, i) => { const u = i / cols, d = (b * j) / rows; return { p: P(u, d, y ? y(d) + lump(u, d) : 0), f, c: 0.5 + (d / Math.cos(pitch)) / 0.95 }; });
    let lo = row(0, top); const want = [ox * sin, Math.cos(pitch), oz * sin];
    for (let j = 1; j <= rows; j++) { const hi = row(j, top); for (let i = 0; i < cols; i++) quad(out.top, lo[i], lo[i + 1], hi[i + 1], hi[i], want); lo = hi; }
    const edge = row(0, top), foot = row(0, (d) => under(d) - 0.03);
    for (let i = 0; i < cols; i++) quad(out.cut, edge[i], edge[i + 1], foot[i + 1], foot[i], [ox, 0, oz]);
    const n = Math.max(1, Math.round(len / 4)), V = (u, d) => ({ p: P(u, d, under(d)), f, c: 0 });
    for (let i = 0; i < n; i++) quad(out.cut, V(i / n, 0), V((i + 1) / n, 0), V((i + 1) / n, b), V(i / n, b), [ox * sin, -Math.cos(pitch), oz * sin]);
  }
  // The caps: half a roll of straw along each line.
  const cap = (A, B, side, fall) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.max(1, Math.round(l / 1.1)), ring = (i) => { const q = [0, 1, 2].map((k) => lerp(A[k], B[k], i / n)), w = 0.03 * (noise(i * 0.9, l, seed + 5) - 0.5); return Array.from({ length: 5 }, (_, j) => { const g = Math.PI * (j / 4); return { p: [q[0] + side[0] * 0.27 * Math.cos(g), q[1] - 0.05 + w + 0.15 * Math.sin(g) - 0.27 * Math.abs(Math.cos(g)) * fall, q[2] + side[1] * 0.27 * Math.cos(g)], f: [side[0] * Math.cos(g) * 0.7, side[1] * Math.cos(g) * 0.7], c: 0.5 }; }); };
    let r0 = ring(0); for (let i = 1; i <= n; i++) { const r1 = ring(i); for (let j = 0; j < 4; j++) { const g = Math.PI * ((j + 0.5) / 4); quad(out.cap, r0[j], r0[j + 1], r1[j + 1], r1[j], [side[0] * Math.cos(g), Math.sin(g), side[1] * Math.cos(g)]); } r0 = r1; } };
  const R = [[cx - run, top(b), cz], [cx + run, top(b), cz]]; if (run > 0.1) cap(...R, [0, 1], tan);
  for (const [r, sx, sz] of [[R[0], -1, -1], [R[1], 1, -1], [R[1], 1, 1], [R[0], -1, 1]]) cap([cx + sx * (a - 0.3), top(0.3), cz + sz * (b - 0.3)], r, [sz * Math.SQRT1_2, -sx * Math.SQRT1_2], tan * Math.SQRT1_2);
  return Object.entries(out).map(([name, v]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(v.flatMap((q) => q.p)), 3)); g.setAttribute('slope', new THREE.BufferAttribute(Float32Array.from(v.flatMap((q) => [q.f[0], q.f[1], wear, q.c])), 4)); g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(v.length * 3).fill(name === 'cut' ? 0.9 : 1), 3)); g.userData = { smooth: name !== 'cut' }; return g; });
}
/** 1 for the vertices of a mesh (tiles of `tile` m) that two tiles share: the simplified levels keep them, or slits open along the tiles' edges. */
function sharedByTiles(g, tile) {
  const p = g.attributes.position.array, ix = g.index.array, at = new Map(), place = Array.from({ length: p.length / 3 }, (_, i) => { const k = `${p[3 * i].toFixed(3)}|${p[3 * i + 1].toFixed(3)}|${p[3 * i + 2].toFixed(3)}`; if (!at.has(k)) at.set(k, { tile: null, shared: false }); return at.get(k); });
  for (let t = 0; t < ix.length; t += 3) {
    const v = [ix[t], ix[t + 1], ix[t + 2]], key = [0, 2].map((k) => Math.floor((p[v[0] * 3 + k] + p[v[1] * 3 + k] + p[v[2] * 3 + k]) / 3 / tile)).join();
    for (const i of v) { const q = place[i]; if (q.tile !== null && q.tile !== key) q.shared = true; q.tile = key; }
  }
  return Uint8Array.from(place, (q) => +q.shared);
}
/** A pole of five sides, open at its ends. */
function pole(A, B, r) {
  const e = B.clone().sub(A).normalize(), u = new THREE.Vector3(-e.z, 0, e.x); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); const v = e.clone().cross(u), at = (P, k) => P.clone().addScaledVector(u, r * Math.cos((k * 2 * Math.PI) / 5)).addScaledVector(v, r * Math.sin((k * 2 * Math.PI) / 5)), pos = [];
  for (let k = 0; k < 5; k++) for (const q of [at(A, k), at(A, k + 1), at(B, k + 1), at(A, k), at(B, k + 1), at(B, k)]) pos.push(q.x, q.y, q.z);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.userData = { smooth: true }; return g;
}
/** Its frame: rafters every 1.7 m, hips, a ridge pole and a tie or two. */
function lightFrame({ length: L, span, eave, pitch, over = 0.35 }) {
  const tan = Math.tan(pitch), a = L / 2 + over, b = span / 2 + over, run = Math.max(0, a - b), cx = L / 2, cz = span / 2, y = (d) => eave + (d - over) * tan - 0.09, V = (x, h, z) => new THREE.Vector3(x, h, z), out = [];
  const n = Math.round((2 * a) / 1.7); for (let i = 1; i < n; i++) { const x = cx - a + (2 * a * i) / n, d = Math.min(b, a - Math.abs(x - cx)); if (d > 0.8) for (const s of [-1, 1]) out.push(pole(V(x, y(0.32), cz + s * (b - 0.32)), V(x, y(d), cz + s * (b - d)), 0.05)); }
  const m = Math.round((2 * b) / 1.7); for (let i = 1; i < m; i++) { const z = cz - b + (2 * b * i) / m, d = b - Math.abs(z - cz); if (d > 0.8) for (const s of [-1, 1]) out.push(pole(V(cx + s * (a - 0.32), y(0.32), z), V(cx + s * (a - d), y(d), z), 0.05)); }
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(pole(V(cx + x * (a - 0.45), y(0.45), cz + z * (b - 0.45)), V(cx + x * run, y(b), cz), 0.07));
  if (run > 0.2) out.push(pole(V(cx - run, y(b), cz), V(cx + run, y(b), cz), 0.08));
  const t = Math.floor(L / 6); for (let i = 0; i < t; i++) { const x = cx + (i - (t - 1) / 2) * (L / Math.max(1, t)); out.push(pole(V(x, eave + 0.02, 0.2), V(x, eave + 0.02, span - 0.2), 0.08)); }
  return out;
}

/** The corners (s, t) in the order that keeps the outside to the right in the scene. */
const turned = (F, pts) => { const Q = pts.map((p) => F.at(...p)), area = Q.reduce((s, p, i) => { const q = Q[(i + 1) % Q.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); return area > 0 ? [...pts].reverse() : pts; };

const E = (key, label, evidence, source, ref, extra = {}) => ({ key: `cusco-streets:${key}`, label, kind: 'building', evidence, source, ref, ...extra });
const USE = {
  aqlla: ['House of the Aqllawasi', 'garcilaso1609', 'Many rooms on either side of a narrow lane that ran the length of the house (Garcilaso IV, 1); their arrangement is inferred'],
  puca: ['House in Hatunkancha', 'mar2021', 'Whether kanchas or rows of halls filled this side of Hatunkancha is not decided by the excavations (Mar et al. 2021, pp. 111–113)'],
  hatun: ['House in Hatunkancha', 'mar2021', 'Walls of enclosures lie under Casa Concha (Mar et al. 2021, pp. 111–113); the houses are inferred'],
  kusi: ['House of Kusikancha', 'mar2021', 'Nine kanchas on a grid of alleys were excavated here (Mar et al. 2021, pp. 105–109); doors, heights and roofs are inferred'],
  town: ['House between Romeritos and San Agustín', 'mar2021', 'Inferred from the walls under the hotel in this block (Mar et al. 2021, p. 108)'],
  amaru: ['House of Amarukancha', 'mar2021', 'Room for some kanchas in a strip along Loreto (Mar et al. 2021, p. 121); the houses are inferred'],
};
const K = {
  flag: E('flags', 'Flags along the foot of the walls', 'inferred', 'betanzos1551', 'Set close together where the eaves drip (Betanzos, ch. XXI)', { kind: 'road', pattern: 'pecked' }),
  kerb: E('kerb', 'Stone-lined channel of the street', 'sourced', 'sancho1534', '"Down the middle runs a gutter for water lined with stone" (Sancho 1534)', { kind: 'water', pattern: 'pecked' }),
  water: E('water', 'Water in the street\'s channel', 'sourced', 'sancho1534', 'Running water in the streets (Sancho 1534)', { kind: 'water', pattern: 'river' }),
  cobble: E('cobbles', 'Street of small stones', 'inferred', 'sancho1534', 'The streets were "paved" (Sancho); between flags and channel lay small stones, gravel and sandy earth (Betanzos)', { kind: 'road', pattern: 'paving' }),
  yard: E('yard', 'Lane or yard inside the block', 'choice', null, 'Packed earth', { kind: 'ground', pattern: 'trodden' }),
  court: E('court', 'Court of a kancha', 'choice', null, 'Packed earth', { kind: 'ground', pattern: 'trodden' }),
  step: E('steps', 'Steps to a doorway', 'choice', null, 'Where the floor lies higher or lower than the lane', { kind: 'stairs', pattern: 'pecked' }),
  plaster: E('plaster', 'Clay plaster on adobe', 'inferred', 'gasparini1980', 'Stone below, adobe above; its height is a choice'),
  pampa: E('pampa', 'Intipampa', 'inferred', 'garcilaso1609', 'The square before the temple', { kind: 'ground', pattern: 'trodden' }),
  sand: E('front', 'Edge of Haukaypata', 'inferred', 'mar2021', 'The square was filled with sand from the coast; its margin is drawn as trodden earth', { kind: 'ground', pattern: 'trodden' }),
  grass: E('ground', 'Ground beside the streets', 'inferred', 'copernicusDem', 'The hillside of the 30 m elevation model', { kind: 'ground', pattern: 'sward' }),
};

// --- The ground patch --------------------------------------------------------------------------------------------------
const L0 = FRAMES.loreto, R0 = FRAMES.romeritos, asRing = (pts) => pts.map(([x, z]) => ({ x, z }));
const STRIP = asRing([[141, -52], [141, 108], [152, 108], [160, -52]].map((p) => R0.at(...p)));
const FRONT = asRing([[-9, -50], [-13, 54], [2, 54], [2, -50]].map((p) => L0.at(...p)));
const ROWS = LINES.map((L) => asRing([...row(L, L.half + 1.2), ...row(L, -L.half - 1.2).reverse()]));
const RINGS = [...BLOCKS.map((B) => B.poly), ...ROWS, STRIP, FRONT], SHIFT = 7;
/** Whether the works' own ground lies at (x, z); a cell of the near terrain belongs to it by its middle. */
export const inStreets = (x, z, m = SHIFT) => RINGS.some((r) => inRing(r, x, z) || ringDistance(r, x, z) < m);

/** { holes, parts }; `other(x, z)`: cells of the near terrain that Qorikancha's ground covers. */
export function streetParts({ other = () => false } = {}) {
  const terrain = loadTerrain(), g = terrain.ground;
  const stone = new Mesh(), adobe = new Mesh(), floor = new Mesh(), paved = new Mesh(), water = new Mesh(), steps = collector();
  const roofs = new Collector({ heightAt: () => 0 }, () => false, () => Infinity), count = { houses: 0, niches: 0 };
  const weld = new Map(); // floor vertices by place
  const tone = (id, k = 0.1) => 1 - k + 2 * k * rnd(id);

  // --- A house: four walls, stone below and adobe above, a hipped roof ---
  const house = (B, id, r, front, y, { doors, door, eave = KA.eave, pitch = KA.pitch, stoneTo = KA.stone, hidden = null, key, thick = KA.room, jamb = false }) => {
    const F = B.F, { s0, t0, s1, t1 } = box(r), C = turned(F, [[s0, t0], [s1, t0], [s1, t1], [s0, t1]]), Q = C.map((p) => F.at(...p)), D = Q.map((p, i) => dirOf(p, Q[(i + 1) % 4])), colour = scale3(W.albedo, tone(`${id}|c`, 0.06));
    const [NW, NT, NH, NY, ND, NA] = KA.niche;
    for (let i = 0; i < 4; i++) {
      const a = C[i], b = C[(i + 1) % 4], side = Math.abs(a[0] - b[0]) < 1e-6 ? (a[0] === s0 ? 's0' : 's1') : a[1] === t0 ? 't0' : 't1', l = Math.hypot(b[0] - a[0], b[1] - a[1]), isFront = side === front;
      const d = isFront ? Array.from({ length: doors }, (_, k) => ({ at: thick + ((l - 2 * thick) * (k + 0.5)) / doors, w: door.slice(0, 2), h: door[2], sill: y, jamb })) : [];
      const n = Math.floor((l - 2 * thick - 0.4) / NA), free = Array.from({ length: Math.max(0, n) }, (_, k) => thick + 0.2 + ((l - 2 * thick - 0.4) * (k + 0.5)) / n).filter((s) => d.every((q) => Math.abs(q.at - s) > q.w[0] / 2 + NW / 2 + 0.25));
      const common = { a: Q[i], b: Q[(i + 1) % 4], prev: D[(i + 3) % 4], next: D[(i + 1) % 4], y0: y, thick, lo: 0.035, line: [y, y], out: side !== hidden, seed: id };
      wallRun(stone, { ...common, foot: [y - 0.8, y - 0.8], top: [y + stoneTo, y + stoneTo], doors: d, niches: free.map((s) => ({ at: s, w: [NW, NT], h: NH, y: y + NY, depth: ND })), key, colour });
      wallRun(adobe, { ...common, foot: [y + stoneTo - 0.02, y + stoneTo - 0.02], top: [y + eave + 0.12, y + eave + 0.12], off: 0.03, cap: false, key: K.plaster, colour: scale3(P.plaster, tone(`${id}|p`, 0.12)) });
    }
    // The roof, its ridge along the longer side.
    const L = s1 - s0, T = t1 - t0, long = L >= T, len = Math.max(L, T), span = Math.min(L, T), p0 = F.at(s0, t0), e = long ? F.d : F.q, f = long ? F.q : F.d;
    const flip = cross(e, f) < 0, o = flip ? F.at(long ? s0 : s1, long ? t1 : t0) : p0; // the frame's z to the right of its x, as rotateY turns it
    const pl = { theta: Math.atan2(-e[1], e[0]), x: o[0], z: o[1] }, seed = Math.floor(rnd(`${id}|roof`) * 1e6), age = rnd(`${id}|age`), new_ = age < 0.45 ? 0.12 * age : age < 0.8 ? 0.4 + 0.2 * rnd(`${id}|b`) : 0.8 + 0.2 * rnd(`${id}|b`);
    const hue = new_ < 0.5 ? THATCH[0].map((v, k) => lerp(v, THATCH[1][k], new_ * 2)) : THATCH[1].map((v, k) => lerp(v, THATCH[2][k], new_ * 2 - 1));
    const shape = { length: len, span, eave, pitch: pitch * RAD };
    const own = E('roof', 'Thatched roof', 'inferred', 'sancho1534', 'The houses of the city were thatched; pitch and form are a choice', { kind: 'roof' });
    roofs.add('roofs', SCENE_FRAME, lightRoof({ ...shape, wear: 1 - new_, seed: seed % 997 }).map((q) => place(q, pl)), hue, y, own);
    roofs.add('timber', SCENE_FRAME, lightFrame(shape).map((q) => place(q, pl)), TIMBER[0], y, own);
    count.houses++;
  };

  // --- Steps where a doorway joins two levels: on the lower side, against the wall ---
  const flight = (p, n, inside, outside, reach, width) => { // n: outwards; reach: [outwards, inwards] from p to the wall's faces
    const d = inside - outside, N = Math.abs(d) < 0.28 ? 0 : Math.ceil(Math.abs(d) / 0.21) - 1;
    const o = d > 0 ? n : [-n[0], -n[1]], low = Math.min(inside, outside), high = Math.max(inside, outside), k0 = d > 0 ? reach[0] : reach[1];
    for (let i = 0; i < N; i++) { const y = low + (Math.abs(d) * (N - i)) / (N + 1), q = k0 + 0.32 * (i + 0.5); steps.add(placed(block(width - 0.02 * i, y - low + 0.3, 0.33, 0.02), [p[0] + o[0] * q, p[1] + o[1] * q], [-o[1], o[0]], o, (y + low - 0.3) / 2), scale3(P.street.flag, tone(`step|${p[0].toFixed(1)}|${i}`)), K.step); }
    // The threshold over the wall's own depth, at the higher level.
    const m = (reach[0] - reach[1]) / 2, w = reach[0] + reach[1]; steps.add(placed(block(width, high - low + 0.3, w, 0.01), [p[0] + n[0] * m, p[1] + n[1] * m], [-n[1], n[0]], n, (high + low - 0.3) / 2 + 0.005), P.street.flag, K.step);
  };

  for (const B of BLOCKS) {
    const F = B.F, n = B.ring.length, built = new Set(), through = B.ring.map(() => []);
    // --- Kanchas: their walls and houses ---
    for (const k of B.kanchas) {
      const [label, source, ref] = USE[k.use], key = E(`${B.id}|${k.use}`, label, 'inferred', source, ref, { pattern: 'coursed' }), wallKey = E(`${B.id}|walls`, `Wall of a kancha in ${B.label}`, 'inferred', 'mar2021', 'The grid of kanchas and alleys; heights are a choice', { kind: 'wall', pattern: 'coursed' });
      const C = turned(F, [[k.rect[0], k.rect[1]], [k.rect[2], k.rect[1]], [k.rect[2], k.rect[3]], [k.rect[0], k.rect[3]]]), Q = C.map((p) => F.at(...p));
      for (let i = 0; i < 4; i++) {
        const a = C[i], b = C[(i + 1) % 4], side = Math.abs(a[0] - b[0]) < 1e-6 ? (a[0] === k.rect[0] ? 's0' : 's1') : a[1] === k.rect[1] ? 't0' : 't1', isDoor = side === k.door_, e = dirOf(Q[i], Q[(i + 1) % 4]), I = left(e);
        const [w0, w1, h] = P.door, gate = F.at(...k.gate);
        if (k.ringAt[side]) { if (isDoor) through[k.ringAt[side].i].push({ p: gate, w: [w0, w1], h, jamb: !!k.jamb, floor: k.y }); continue; }
        const name = [a, b].map((p) => p.map((v) => v.toFixed(1)).join()).sort().join('|'); if (built.has(name)) continue; built.add(name);
        const [thick, over] = KA.wall, L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = (p) => [p[0] - I[0] * thick / 2, p[1] - I[1] * thick / 2];
        // Levels on the far side, along the run.
        const far = Array.from({ length: 9 }, (_, j) => { const p = [lerp(Q[i][0], Q[(i + 1) % 4][0], j / 8), lerp(Q[i][1], Q[(i + 1) % 4][1], j / 8)], q = F.local(p[0] - I[0] * 0.7, p[1] - I[1] * 0.7); return levelIn(B, ...q); }), low = Math.min(k.y, ...far), high = Math.max(k.y, ...far.map((v) => Math.min(v, k.y + 1.2)));
        const doors = isDoor ? [{ at: (gate[0] - Q[i][0]) * e[0] + (gate[1] - Q[i][1]) * e[1], w: [w0, w1], h, jamb: !!k.jamb, sill: 0 }] : [];
        if (isDoor) { const q = F.local(gate[0] - I[0] * 0.7, gate[1] - I[1] * 0.7), outside = levelIn(B, ...q); doors[0].sill = Math.max(outside, k.y); flight(gate, [-I[0], -I[1]], k.y, outside, [thick / 2, thick / 2], w0 + 0.3); }
        const D = [C[(i + 3) % 4], a, b, C[(i + 2) % 4]].map((p) => F.at(...p));
        wallRun(stone, { a: o(D[1]), b: o(D[2]), prev: dirOf(D[0], D[1]), next: dirOf(D[2], D[3]), y0: k.y, foot: [low - 0.6, low - 0.6], top: [high + over, high + over], line: [far[0] - 0.7, far[8] - 0.7], thick, lo: 0.03, li: 0.03, doors, key: wallKey, colour: scale3(W.albedo, tone(`${k.id}|${side}`, 0.05)), seed: k.id });
      }
      for (const h of k.houses) { const [a, b, c, d] = h.rect, run = h.front[0] === 's' ? d - b : c - a, back = { s0: 's1', s1: 's0', t0: 't1', t1: 't0' }[h.front]; house(B, `${k.id}|${h.id}`, h.rect, h.front, k.y, { doors: clamp(Math.round(run / 6), 1, 3), door: KA.door, hidden: k.ringAt[back] ? null : back, key }); }
    }
    for (const h of B.halls) {
      const side = sideOf(F, h.front), key = E(h.id, h.label, 'inferred', 'mar2021', h.ref, { pattern: 'coursed' }), [a, b] = edgeOf(h.rect, side), q = P.hall;
      house(B, h.id, h.rect, side, h.y, { doors: h.doors, door: q.slice(0, 3), eave: h.eave, pitch: q[3], stoneTo: 3.3, thick: 0.95, key });
      const n = side === 's0' ? scale3(F.d, -1) : side === 's1' ? F.d : side === 't0' ? scale3(F.q, -1) : F.q, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let i = 0; i < h.doors; i++) { const f = (0.95 + ((len - 1.9) * (i + 0.5)) / h.doors) / len, p = F.at(lerp(a[0], b[0], f), lerp(a[1], b[1], f)); flight(p, n, h.y, B.natural(p[0] + n[0] * 0.6, p[1] + n[1] * 0.6), [0, 0.95], q[0] + 0.3); }
    }
    // --- The wall on the streets ---
    const order = turned(F, B.ring.map(([s, t]) => [s, t])), rev = order[0][0] !== B.ring[0][0] || order[0][1] !== B.ring[0][1], pt = (i) => { const j = ((i % n) + n) % n; return B.poly[rev ? n - 1 - j : j]; };
    for (let i = 0; i < n; i++) {
      const own = rev ? (((n - 2 - i) % n) + n) % n : i, w = B.walls[own], A = pt(i), Z = pt(i + 1), a = [A.x, A.z], b = [Z.x, Z.z], L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = dirOf(a, b), I = left(e), top = rev ? [w.top[1], w.top[0]] : w.top;
      const key = E(`${B.id}|${w.key}`, `Street wall of ${B.label}`, /inferred|choice|stands? under|buried/.test(w.ref) ? 'inferred' : 'sourced', /Squier/.test(w.ref) ? 'squier1877' : /Pizarro\)/.test(w.ref) ? 'pizarro1571' : 'mar2021', `${w.ref}. Its line is measured (OpenStreetMap)`, { kind: 'wall', pattern: 'coursed' });
      const inside = (s) => { const q = F.local(a[0] + e[0] * s + I[0] * 1.4, a[1] + e[1] * s + I[1] * 1.4); return levelIn(B, ...q); }, level = (s) => lerp(A.y, Z.y, s / L);
      const doors = [...(w.openings ?? []).map((q) => ({ at: rev ? L - q.at : q.at, ...(q.kind === 'door' ? { w: P.door.slice(0, 2), h: P.door[2] } : { w: P.gate.slice(0, 2), h: q.kind === 'gate' ? P.gate[2] : 2.3, jamb: true }) })), ...through[own].map((q) => ({ ...q, at: (q.p[0] - a[0]) * e[0] + (q.p[1] - a[1]) * e[1] }))]
        .map((q) => { const y = level(q.at), f = q.floor ?? inside(q.at); flight([a[0] + e[0] * q.at, a[1] + e[1] * q.at], [-I[0], -I[1]], f, y, [0, W.thick], q.w[0] + 0.3); return { ...q, sill: Math.max(y, f) }; });
      const [nw, nh] = W.niche, [sill, depth] = W.nicheSill, m = Math.floor((L - 2.4) / W.nicheApart), niches = B.id !== 'hatunkancha' ? [] : Array.from({ length: m }, (_, k) => { const at = 1.2 + ((L - 2.4) * (k + 0.5)) / m; return { at, w: [nw, nw * 0.85], h: nh, y: inside(at) + sill, depth }; })
        .filter((q) => doors.every((d) => Math.abs(d.at - q.at) > d.w[0] / 2 + 0.6) && q.y + nh < level(q.at) + lerp(top[0], top[1], q.at / L) - 0.35);
      // Long runs of niches rise with the floor by steps of their own: one sill to a stretch.
      count.niches += niches.length;
      const out = Array.from({ length: 12 }, (_, k) => { const s = (L * (k + 0.5)) / 12; return g.heightAt(a[0] + e[0] * s - I[0] * 1.5, a[1] + e[1] * s - I[1] * 1.5); }), open = street((a[0] + b[0]) / 2 - I[0] * 1.5, (a[1] + b[1]) / 2 - I[1] * 1.5).d > 4, drop = open ? Math.max(0, Math.max(A.y, Z.y) - Math.min(...out)) : 0;
      wallRun(stone, { a, b, prev: dirOf([pt(i - 1).x, pt(i - 1).z], a), next: dirOf(b, [pt(i + 2).x, pt(i + 2).z]), y0: (A.y + Z.y) / 2, foot: [A.y - 1 - drop, Z.y - 1 - drop], line: [A.y - drop, Z.y - drop], top: [A.y + top[0], Z.y + top[1]], thick: W.thick, lo: W.lean, doors, niches, key, colour: W.albedo, seed: w.key });
    }
    // --- The ground inside, a sheet cut at every wall's middle ---
    const cuts = (k0, k1, i) => { const at = new Set([k0, k1]); for (const r of [...rects(B), ...(B.ways ?? [])]) { at.add(r.rect[i]); at.add(r.rect[i + 2]); } const q = [...at].filter((v) => v >= k0 && v <= k1).sort((p, r) => p - r).filter((v, j, all) => !j || v - all[j - 1] > 1e-6); return q.flatMap((v, j) => { if (j === q.length - 1) return [v]; const m = Math.max(1, Math.round((q[j + 1] - v) / 2.5)); return Array.from({ length: m }, (_, u) => lerp(v, q[j + 1], u / m)); }); };
    const rs = B.ring.map((p) => p[0]), rt = B.ring.map((p) => p[1]), S = cuts(Math.min(...rs), Math.max(...rs), 0), T = cuts(Math.min(...rt), Math.max(...rt), 1);
    const planes = B.ring.map((p, i) => { const q = B.ring[(i + 1) % n], c = dirOf(p, q), m = [-c[1], c[0]], mid = B.ring.reduce((s, r) => [s[0] + r[0] / n, s[1] + r[1] / n], [0, 0]), k = Math.sign((mid[0] - p[0]) * m[0] + (mid[1] - p[1]) * m[1]); return { p, m: scale3(m, k) }; });
    const clip = (poly) => planes.reduce((Q, { p, m }) => { const d = (q) => (q[0] - p[0]) * m[0] + (q[1] - p[1]) * m[1] - 0.45; return Q.flatMap((q, i) => { const r = Q[(i + 1) % Q.length], a = d(q), b = d(r), x = a / (a - b); return [...(a >= 0 ? [q] : []), ...((a >= 0) !== (b >= 0) ? [[lerp(q[0], r[0], x), lerp(q[1], r[1], x)]] : [])]; }); }, poly);
    for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < T.length; j++) {
      const mid = [(S[i] + S[i + 1]) / 2, (T[j] + T[j + 1]) / 2], r = rects(B).find((k) => contains(k.rect, ...mid)), way = !r && B.ways?.find((v) => contains(v.rect, ...mid)), poly = clip([[S[i], T[j]], [S[i + 1], T[j]], [S[i + 1], T[j + 1]], [S[i], T[j + 1]]]); if (poly.length < 3) continue;
      const y = (s, t) => (r ? r.y : way ? lerp(way.y[0], way.y[1], (s - way.rect[0]) / (way.rect[2] - way.rect[0])) : B.natural(...F.at(s, t))), key = r ? K.court : K.yard, id = floor.id(key);
      const seen = `${B.id}|${id}|${r ? r.id : way ? 'way' : ''}`;
      const v = poly.map(([s, t]) => { const k = `${seen}|${s.toFixed(3)}|${t.toFixed(3)}`; if (weld.has(k)) return weld.get(k); const made = (() => { const [x, z] = F.at(s, t), Y = y(s, t), dx = (y(s + 0.5, t) - y(s - 0.5, t)), dz = (y(s, t + 0.5) - y(s, t - 0.5)), nn = [-dx * F.d[0] - dz * F.q[0], 1, -dx * F.d[1] - dz * F.q[1]], l = Math.hypot(...nn); return floor.vert([x, Y, z], r || way ? [0, 1, 0] : nn.map((c) => c / l), scale3(SOIL, 0.84 + 0.2 * noise(x / 6, z / 6, 3) + 0.1 * noise(x / 1.7, z / 1.7, 4)), id); })(); weld.set(k, made); return made; });
      for (let k = 1; k + 1 < v.length; k++) floor.tri(v[0], v[k], v[k + 1]);
    }
  }

  // --- The streets ---
  const ST = P.street;
  for (const L of LINES) {
    const h = L.half, fl = Math.min(ST.flags[0], h * 0.42), ch = ST.channel / 2, kb = ST.kerb, up = [0, 1, 0];
    const rows = new Map(), R = (o) => { if (!rows.has(o)) rows.set(o, row(L, o)); return rows.get(o); };
    const P3 = (o, i, f, dy = 0) => { const p = R(o)[i], q = R(o)[i + 1], x = lerp(p[0], q[0], f), z = lerp(p[1], q[1], f); return [x, lerp(L.segs[i].a.y, L.segs[i].b.y, f) + dy, z]; };
    const earth = ([x, , z]) => scale3(ST.cobble, 0.88 + 0.24 * noise(x / 3.1, z / 3.1, 5));
    L.segs.forEach((seg, i) => {
      const nu = Math.round(seg.l / 2);
      for (const [o0, o1, dy] of [[-h - 0.5, -h + fl + 0.15, -0.015], [-h + fl, -ch - kb, 0], [ch + kb, h - fl, 0], [h - fl - 0.15, h + 0.5, -0.015], [-ch - kb - 0.15, -ch, -0.015], [ch, ch + kb + 0.15, -0.015]]) floor.grid(nu, 1, (u, v) => ({ p: P3(v ? o1 : o0, i, u, dy), n: up }), earth, K.cobble);
      // Flags and the channel's stones, each a slab with an open joint.
      const slabs = (o0, o1, len, key, lift, colour) => { const n = Math.round(seg.l / len), id = paved.id(key); let from = 0; for (let k = 0; k < n; k++) { const to = k === n - 1 ? 1 : (k + 1 + 0.35 * (rnd(`${L.id}|${o0}|${i}|${k}`) - 0.5)) / n, j = 0.006 / seg.l, t = tone(`${L.id}|${o0}|${i}|${k}|t`, 0.17), q = [[o0, from + j], [o1, from + j], [o1, to - j], [o0, to - j]].map(([o, f]) => paved.vert(P3(o, i, f, lift), up, scale3(colour, t), id)); paved.tri(q[0], q[1], q[2]); paved.tri(q[0], q[2], q[3]); from = to; } };
      slabs(-h - 0.05, -h + fl - 0.012, ST.flags[1], K.flag, 0.012, ST.flag); slabs(h - fl + 0.012, h + 0.05, ST.flags[1], K.flag, 0.012, ST.flag);
      slabs(-ch - kb, -ch, 0.8, K.kerb, 0.01, ST.flag); slabs(ch, ch + kb, 0.8, K.kerb, 0.01, ST.flag);
      const q = left(seg.d), [deep, wet] = ST.depth;
      for (const s of [-1, 1]) paved.grid(nu, 1, (u, v) => ({ p: P3(s * ch, i, u, v ? 0.01 : -deep), n: [-q[0] * s, 0, -q[1] * s] }), scale3(ST.flag, 0.8), K.kerb);
      paved.grid(nu, 1, (u, v) => ({ p: P3(v ? ch : -ch, i, u, -deep), n: up }), scale3(ST.flag, 0.6), K.kerb);
      const fall = seg.b.y < seg.a.y ? seg.d : scale3(seg.d, -1), f = [Math.round((fall[0] * 0.5 + 0.5) * FAR), Math.round((fall[1] * 0.5 + 0.5) * FAR), Math.round(0.3 * FAR), 0];
      water.grid(nu, 1, (u, v) => ({ p: P3(v ? ch : -ch, i, u, -deep + wet), n: up, f }), [0.03, 0.036, 0.03], K.water);
    });
  }
  // --- The far sides of the streets that have no block of their own ---
  for (const w of STREETS.sides) {
    const L = byId(w.street), key = E(w.key, w.top < 1.5 ? 'Parapet over the terraces' : 'Wall along the street', 'inferred', 'mar2021', w.ref, { kind: 'wall', pattern: 'coursed' }), pts = row(L, w.side * L.half), runs = [];
    L.segs.forEach((seg, i) => { const f0 = clamp((w.from - seg.from) / seg.l, 0, 1), f1 = clamp((L.length - w.to - seg.from) / seg.l, 0, 1); if (f1 - f0 < 0.02) return; const at = (f) => [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)]; runs.push({ a: at(f0), b: at(f1), ya: lerp(seg.a.y, seg.b.y, f0), yb: lerp(seg.a.y, seg.b.y, f1) }); });
    if (w.side < 0) { runs.reverse(); for (const r of runs) [r.a, r.b, r.ya, r.yb] = [r.b, r.a, r.yb, r.ya]; }
    runs.forEach((r, i) => { const d = dirOf(r.a, r.b), I = left(d), lows = [0.1, 0.4, 0.7, 1].map((f) => g.heightAt(lerp(r.a[0], r.b[0], f) + I[0] * 3, lerp(r.a[1], r.b[1], f) + I[1] * 3)), low = Math.min(r.ya, r.yb, ...lows) - 1;
      wallRun(stone, { a: r.a, b: r.b, prev: i ? dirOf(runs[i - 1].a, runs[i - 1].b) : null, next: i + 1 < runs.length ? dirOf(runs[i + 1].a, runs[i + 1].b) : null, y0: (r.ya + r.yb) / 2, foot: [low, low], line: [low, low].map((v, k) => (w.top < 1.5 ? v : k ? r.yb : r.ya)), top: [r.ya + w.top, r.yb + w.top], thick: w.thick, lo: W.lean, li: w.top < 1.5 ? W.lean : 0.03, ends: [!i, i + 1 === runs.length], key, colour: scale3(W.albedo, tone(w.key, 0.06)), seed: w.key }); });
  }

  // --- The ground round the works ---
  const front = (x, z) => { const [s, t] = L0.local(x, z); return s > -14 && s < 3 && t > -52 && t < 56 ? lerp(3402, 3404.2, clamp(t / 50, 0, 1)) : null; };
  const design = (x, z) => {
    const B = blockAt(x, z); if (B && ringDistance(B.poly, x, z) > 0.05) { const [s, t] = B.F.local(x, z); return ringDistance(B.poly, x, z) < 0.6 ? { y: B.natural(x, z) - 0.05, use: 'yard' } : { y: Math.min(levelIn(B, s, t), B.natural(x, z)) - 0.55, use: 'under' }; }
    const q = street(x, z);
    if (q.d < q.L.half + 0.1) return { y: q.y - 0.3, use: 'under' };
    const [s, t] = R0.local(x, z), f = front(x, z);
    if (s > 141 && s < 164 && t > -54 && t < 104) return { y: PAMPA, use: 'pampa' };
    if (f !== null && !(q.L.id === 'triunfo' && q.d < 2)) return { y: f, use: 'sand' };
    return q.d < q.L.half + 2.4 && q.L.id !== 'loreto' ? { y: q.y, use: 'yard' } : null;
  };
  const KEYS = [null, K.yard, K.pampa, K.sand, K.grass], ID = { under: 1, yard: 1, pampa: 2, sand: 3 };
  // Cells that lie under the works' own ground altogether, with 5 m to spare for the patch's edge, need none of the patch's.
  const NS = NEAR.step, covered = (x, z) => { const B = blockAt(x, z); if (B) return true; const q = street(x, z); return q.d < q.L.half + 0.05; }, known = new Map();
  const buried = (x, z) => { const i = Math.floor((x - NEAR.x0) / NS), j = Math.floor((z - NEAR.z0) / NS), k = `${i},${j}`; if (!known.has(k)) { let ok = true; for (let a = 0; a <= 7 && ok; a++) for (let b = 0; b <= 7 && ok; b++) ok = covered(NEAR.x0 + i * NS - 5.4 + ((NS + 10.8) * a) / 7, NEAR.z0 + j * NS - 5.4 + ((NS + 10.8) * b) / 7); known.set(k, ok); } return known.get(k); };
  const others = seam(other), byBuried = (x, z) => [-5.2, 0, 5.2].some((a) => [-5.2, 0, 5.2].some((b) => buried(x + a, z + b)));
  const patch = groundPatch({ terrain, rings: RINGS, margin: SHIFT, step: 0.75, edge: 5, designed: design, skip: (x, z) => other(x, z) || buried(x, z), rim: (x, z) => others(x, z) ?? (byBuried(x, z) ? { height: design(x, z)?.y ?? g.heightAt(x, z), normal: [0, 1, 0] } : null),
    colour: (x, z, L) => { const n = noise(x / 9, z / 9, 3) * 0.6 + noise(x / 2.3, z / 2.3, 4) * 0.4, base = terrain.albedoAt(x, z, 7.5, true); return L ? { albedo: scale3(SOIL, 0.86 + 0.24 * n), id: ID[L.use] } : { albedo: base, id: 4 }; } });

  const holes = [...patch.holes, ...[...known].filter(([k, ok]) => ok).map(([k]) => { const [i, j] = k.split(',').map(Number), x0 = NEAR.x0 + i * NS, z0 = NEAR.z0 + j * NS; return { x0, x1: x0 + NS, z0, z1: z0 + NS }; })];
  console.log(`Cusco's streets: ${LINES.map((l) => `${l.id} ${l.length.toFixed(0)} m`).join(', ')}; ${count.houses} houses, ${count.niches} niches`);
  const common = { article: 'streets-of-cusco', evidence: 'inferred' }, col = (k) => roofs.build(k), thatch = roofs.build('roofs'), mesh = (M) => { const { features, ...r } = M.part(); return { ...r, features }; };
  const stoneLod = [{ far: 0, error: 0.004, light: 0.04 }, { far: 60, error: 0.03 }, { far: 220, error: 0.12 }, { far: 700, error: 0.45 }];
  const parts = [
    { name: 'streets-walls', label: 'Walls of Cusco', ...common, ...mesh(stone), facing: Uint16Array.from(stone.fac), surface: 'stone', collide: 'solid', footprint: 0.5, bias: 0.02, sky: 0.5, atlas: { texel: 0.22, k: 2, central: true }, smooth: { radius: 1.8, vertical: 0.4 }, skyFootprint: 0.4, lod: stoneLod },
    { name: 'streets-adobe', label: 'Walls of Cusco', ...common, ...mesh(adobe), facing: undefined, surface: 'plaster', collide: 'solid', footprint: 0.5, bias: 0.02, sky: 0.5, atlas: { texel: 0.14, k: 2, central: true }, smooth: { radius: 1.8, vertical: 0.4 }, lod: stoneLod },
    { name: 'streets-floor', label: 'Streets and courts of Cusco', ...common, ...mesh(floor), collide: 'ground', footprint: 0.5, bias: 0.03, surface: 'earth', sky: 0.5, smooth: { radius: 2.4 }, sunTexture: { texel: 0.2, k: 2, up: 0.6 }, lod: [{ far: 0, error: 0.004, light: 0.05 }, { far: 120, error: 0.05 }, { far: 400, error: 0.2 }] },
    { name: 'streets-flags', label: 'Paving of the streets', ...common, ...mesh(paved), facing: Uint16Array.from(paved.fac), collide: 'ground', footprint: 0.3, bias: 0.03, surface: 'stone', sky: 0.4, sunTexture: { texel: 0.2, k: 2, up: 0.6 }, lod: [{ far: 0, error: 0.002, light: 0.05 }, { far: 90, error: 0.03 }] },
    { name: 'streets-water', label: 'Channels of the streets', ...common, ...mesh(water), facing: Uint16Array.from(water.fac), collide: false, footprint: 0.3, surface: 'stone', sky: 0.4 },
    { name: 'streets-steps', label: 'Steps to the doorways', ...common, ...steps.build(), collide: 'solid', footprint: 0.15, bias: 0.02, surface: 'stone', sky: 0.4 },
    { name: 'streets-ground', label: 'Ground beside the streets', ...common, geometry: patch.geometry, albedo: patch.albedo, features: { keys: KEYS, ids: patch.ids }, collide: 'ground', footprint: 0.3, bias: 0.05, surface: 'earth', sky: 0.4, sunTexture: { texel: 0.25, k: 2, up: 0.6 }, lod: [{ far: 0, error: 0.05, light: 0.08 }, { far: 120, error: 0.12 }, { far: 650, error: 0.5 }] },
    { name: 'streets-roofs', label: 'Thatched roofs of Cusco', ...common, ...thatch, tile: 50, lock: sharedByTiles(thatch.geometry, 50),
      lod: [{ far: 0, error: 0.002, light: 0.01 }, { far: 16, error: 0.012, light: 0.03 }, { far: 45, error: 0.03 }, { far: 180, error: 0.1 }, { far: 650, error: 0.2 }], surface: 'thatch', collide: 'solid', footprint: 1.25, bias: 0.02, sunTexture: { texel: 0.25, k: 3 }, atlas: { texel: 0.14, central: true }, smooth: { radius: 1.6, cos: 0.85, offset: 0.3 } },
    { name: 'streets-timber', label: 'Roof frames of Cusco', ...common, ...col('timber'), collide: false, footprint: 0.05, bias: 0.01, sky: 0.25 },
  ].filter((p) => p.geometry);
  for (const { geometry } of parts) { const nn = geometry.attributes.normal.array; for (let i = 0; i < nn.length; i += 3) if (!Number.isFinite(nn[i] + nn[i + 1] + nn[i + 2])) { nn[i] = 0; nn[i + 1] = 1; nn[i + 2] = 0; } }
  return { holes, parts };
}

const cellOf = (v, o) => o + (Math.floor((v - o) / NEAR.step) + 0.5) * NEAR.step;
/**
 * What a ground patch meets where another's cells (`other`, asked at their middles) begin: Intipampa, level. It holds
 * over the band in which a patch turns into its neighbour (edge, 5 m), or the elevation model would show through there.
 */
export const seam = (other) => (x, z) => ([-5.2, -0.2, 0.2, 5.2].some((a) => [-5.2, -0.2, 0.2, 5.2].some((b) => other(cellOf(x + a, NEAR.x0), cellOf(z + b, NEAR.z0)))) && R0.local(x, z)[1] < 100 ? { height: PAMPA, normal: [0, 1, 0] } : null);
