// Machu Picchu's water (encyclopedia/machu-picchu/water-works-of-machu-picchu.md): the spring
// and its canal, the sixteen fountains and the channels between them, the
// interceptor drain, the Dry Moat's spills and the drain outlets in the walls.
// Places and levels from data/sites/machu-picchu/water.json (each with how it
// is known; research/machu-picchu/2026-12-22-water-positions.md), sizes from
// src/shared/params/sites/machu-picchu/water.js, shapes from
// ../llaqta/stonework.mjs and ../water/shapes.mjs. The water runs downhill all
// the way from the spring to the drain after fountain 16; the build stops
// where it would not.

import { readFileSync } from 'node:fs';
import { SITE_DATA } from '../../../src/shared/config.js';
import { MP_TERRACES, TOWN, values } from '../../../src/shared/params/index.js';
import { MP_WATER } from '../../../src/shared/params/sites/machu-picchu/water.js';
import { canalTerrace } from '../llaqta/canal.mjs';
import { along, channel, covers, faces, mouth, nicheWall, paved, stone } from '../llaqta/stonework.mjs';
import { inRing } from '../features.mjs';
import { landing, localFrame, sheet, splash } from '../water/shapes.mjs';
import { collector } from './temple.mjs';
import { loadTerrain, nearCover } from './terrain.mjs';

const W = values(MP_WATER), A = W.albedo, C = W.canal;
const { granite: GRANITE, sward: SWARD } = values(MP_TERRACES).albedo, EARTH = values(TOWN).albedo.earth;
const ARTICLE = 'water-works-of-machu-picchu';
const scale = (c, k) => c.map((v) => v * k), wet = (c) => scale(c, A.wet);
const entry = (key, label, evidence, source, ref, extra = {}) => ({ key: `water:${key}`, label, kind: 'stone', evidence, source, ref, article: ARTICLE, ...extra });
/** The horizontal speed that throws the water `far` m out while it falls `drop` m. */
const speed = (far, drop) => far / Math.sqrt((2 * drop) / 9.81);

const KEYS = {
  kerb: entry('canal-kerb', 'Canal from the spring', 'inferred', 'wright2021', 'Section 13 × 12 cm and course (Fig. 3) published; its place on the farm terraces and along the city lane follows from the levels the 2005 scan gives them; the edging stones after the photographs', { pattern: 'boulder' }),
  bed: entry('canal-bed', 'Canal from the spring', 'inferred', 'wright2021', 'A channel lined with stone, 13 cm wide', { pattern: 'pecked' }),
  water: entry('canal-water', 'Spring water in the canal', 'inferred', 'wright2021', 'May flow 95 L/min (Fig. 6), two to three centimetres deep in the channel'),
  terrace: entry('canal-terrace', 'Canal terrace', 'inferred', 'wright2021', 'A narrow terrace on a sturdy wall, up to 4 m high; laid by level on the elevation model at the published length and falls', { kind: 'path', pattern: 'trodden' }),
  terraceWall: entry('canal-terrace-wall', 'Wall of the canal terrace', 'inferred', 'wright2021', 'Up to 4 m high (Burger: 1.8–5.5 m); height here from the elevation model', { kind: 'part', pattern: 'terrace' }),
  cover: entry('conduit', 'Covered channel', 'inferred', 'wright2021', 'The water passes under the outer path, the town wall and the lanes in covered channels; the slabs a choice', { pattern: 'boulder' }),
  aqueduct: entry('canal-moat', 'Canal across the Dry Moat', 'inferred', 'wright2021', 'The canal enters the town over the moat\'s head; no source describes the crossing. A low wall with an opening for the drain beneath, at the level between the farm terrace and the city lane', { pattern: 'terrace' }),
  block: entry('new-blocks', 'New canal blocks', 'sourced', 'fernandez2020', 'Granite blocks with a channel cut along them, some still rough, on the farm terraces near the moat: together as long as the canal from the town wall to fountain 1, which they were to replace. Rows as in the photographs; the terrace and their number (54) a choice', { pattern: 'pecked' }),
  spring: entry('spring', 'Spring works', 'inferred', 'wright2021', 'Fig. 4: a permeable wall up to 1.4 m high gathers the spring\'s water into a paved trench 0.8 m wide, with a platform along its outer side; the wall\'s length after a popular account, the site from the published length and falls on the elevation model', { pattern: 'terrace' }),
  trench: entry('spring-trench', 'Trench of the spring works', 'inferred', 'wright2021', 'Fig. 4: 0.8 m wide, paved with slabs', { pattern: 'terrace' }),
  interceptor: entry('interceptor', 'Interceptor drain', 'inferred', 'wright1999', 'A drain 42 m long at the foot of the long slope directly above the canal, emptying into the moat; here the narrow terrace of the farm plan that fits (41 m)', { pattern: 'boulder' }),
  spill: entry('moat-spill', 'Spill of the Dry Moat', 'inferred', 'wright2021', 'The moat is the town\'s main drain, a grassed floor stepping down between fieldstone walls (Fig. 8); slabs where the water drops from step to step are a choice', { pattern: 'boulder' }),
  outlet: entry('outlet', 'Drain outlet', 'inferred', 'wright1999', '129 outlets of about 10 × 13 cm were counted in the town, one for each 200 m²; which wall holds each is set by a rule: near the wall\'s foot, under the lowest ground of the terrace it drains', { pattern: 'pecked' }),
  houseOutlet: entry('house-outlet', 'Drain outlet of a house', 'inferred', 'wright2021', 'Outlets at the level of the floors drained the houses; which houses had one is a choice', { pattern: 'pecked' }),
  after: entry('after-16', 'Channel after fountain 16', 'inferred', 'wright2021', 'The water left after the last fountain runs in a buried conduit and an open channel to the main drain; the course a choice', { pattern: 'boulder' }),
};

/**
 * @param llaqta the terrace builder's result (./llaqta.mjs)
 * @param LOD the bake's levels of detail
 * @returns { parts, terrace } — parts with groups set where they are not the
 *   town's; terrace: { plan } the canal terrace outside the works, for terrain v2
 */
export function llaqtaWater({ llaqta, LOD }) {
  const D = JSON.parse(readFileSync(`${SITE_DATA}/water.json`, 'utf8')), T = llaqta.debug;
  const nat0 = loadTerrain().ground, holes = llaqta.holes;
  const inPatch = (x, z) => holes.some((h) => x >= h.x0 && x <= h.x1 && z >= h.z0 && z <= h.z1);
  const nat = (x, z) => (inPatch(x, z) ? llaqta.groundAt(x, z) : nat0.heightAt(x, z)), G = llaqta.groundAt;
  let seed = 16;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const masonry = collector(), cut = collector(), water = collector(), far = collector(), farWater = collector();
  const vary = (c, k) => (x, y, z) => { const v = Math.sin(x * 3.1 + z * 2.3 + y * 1.7) * Math.sin(x * 1.3 - z * 4.1); return scale(c, k * (1 + 0.06 * v)); };

  // --- The water's levels, from the spring down ------------------------------
  const course = []; // [name, level]: never rises
  const pass = (name, y) => {
    const last = course.at(-1);
    if (last && y > last[1] + 1e-6) throw new Error(`water: ${name} (${y.toFixed(2)} m) stands above ${last[0]} (${last[1].toFixed(2)} m)`);
    course.push([name, y]);
  };

  // --- The canal outside the works ---------------------------------------------
  const cover = nearCover(), rockAt = (x, z) => { const c = cover(x, z); return c ? c[3] : 0; };
  const terrace = canalTerrace({ outside: D.canal.outside, width: C.terrace, nat, rockAt }), R = terrace.road;
  // The channel keeps to the terrace's uphill edge and leaves a walk beside it; at the spring and the farm terraces it runs in the middle.
  const ramp = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
  const aside = (s) => { let u = 0; for (let k = -4; k <= 4; k++) u += R.profile.upAt(Math.min(R.L, Math.max(0, s + k))) / 9; return u * (C.terrace / 2 - 0.35) * ramp((s - W.spring.length - 1) / 10) * ramp((R.L - s) / 10); };
  const outside = { L: R.L, frame: (s) => { const on = (t) => R.xz(t, aside(t)), q = on(s), a = on(Math.max(0, s - 0.5)), b = on(Math.min(R.L, s + 0.5)), l = Math.hypot(b.x - a.x, b.z - a.z); return { x: q.x, z: q.z, n: [-(b.z - a.z) / l, (b.x - a.x) / l], d: [(b.x - a.x) / l, (b.z - a.z) / l] }; } };
  const [k0, k1, kw0, kw1, kh0, kh1] = C.kerb, kerbs = { len: [k0, k1], wide: [kw0, kw1], high: [kh0, kh1] };
  const chan = { w: C.section[0], depth: C.water, colour: A.rough, bedColour: wet(A.granite), entry: KEYS.kerb, bedEntry: KEYS.bed, waterEntry: KEYS.water, waterColour: A.water, rand };
  for (let s = 0; s <= R.L; s += 5) pass('the canal on the mountain', terrace.level(s) + 0.01);
  channel({ ...chan, ...kerbs, line: outside, s0: W.spring.length + 0.4, s1: R.L, bed: (s) => terrace.level(s) + 0.01, groundAt: (x, z) => { const q = R.locals(x, z).sort((a, b) => a.dist - b.dist)[0]; return q ? terrace.level(q.s) : nat(x, z); }, len: [0.4, 1.1], into: far, water: farWater });

  // --- The canal on the terraces and through the town ------------------------------
  const inside = along(D.canal.inside), sAt = ([x, z]) => inside.nearest(x, z);
  const F1 = D.fountains[0], runs = D.canal.covered.map((c) => ({ ...c, s0: sAt(c.from), s1: sAt(c.to) }));
  const runAt = (s) => runs.find((r) => s > r.s0 - 1e-6 && s < r.s1 + 1e-6) ?? null;
  // The bed: 1 cm over the ground where the channel is open, straight between
  // the ends where it is covered, and never below what lies downstream.
  const N = Math.ceil(inside.L / 0.25), ds = inside.L / N, bed = new Float64Array(N + 1);
  const ground = Array.from({ length: N + 1 }, (_, k) => { const q = inside.at(k * ds); return G(q.x, q.z); });
  for (let k = N; k >= 0; k--) {
    const s = k * ds, r = runAt(s), g = 0.0015 * ds;
    const own = r?.bed ? r.bed[0] + ((r.bed[1] - r.bed[0]) * (s - r.s0)) / (r.s1 - r.s0) : r ? -Infinity : ground[k] + 0.01;
    bed[k] = k === N ? own : Math.max(own, bed[k + 1] + g);
  }
  // Under cover the fall is spread along the run.
  for (const r of runs) if (!r.bed) { const a = Math.ceil(r.s0 / ds), b = Math.floor(r.s1 / ds), ya = bed[Math.max(0, a - 1)], yb = bed[Math.min(N, b + 1)]; for (let k = a; k <= b; k++) bed[k] = ya + ((yb - ya) * (k - a + 1)) / (b - a + 2); }
  const bedAt = (s) => { const k = Math.min(N - 1, Math.max(0, Math.floor(s / ds))), t = s / ds - k; return bed[k] + (bed[k + 1] - bed[k]) * t; };
  for (let s = 0; s <= inside.L; s += 2) pass(`the canal at ${inside.at(s).x.toFixed(0)}, ${inside.at(s).z.toFixed(0)}`, bedAt(s));
  let over = 0;
  for (let k = 0; k <= N; k++) if (!runAt(k * ds)) over = Math.max(over, bed[k] - ground[k]);
  let from = 0;
  for (const r of [...runs, { s0: inside.L }]) {
    if (r.s0 - from > 0.3) channel({ ...chan, ...kerbs, line: inside, s0: from, s1: r.s0, bed: bedAt, groundAt: G, into: masonry, water });
    from = r.s1;
    if (r.as === 'conduit') covers({ line: inside, s0: r.s0 + 0.1, s1: r.s1 - 0.1, groundAt: G, bed: bedAt, colour: A.rough, entry: KEYS.cover, rand, into: masonry });
    if (r.as === 'aqueduct') {
      // Over the moat's head on a low wall, a gap spanned by a slab for the drain.
      const f = inside.frame((r.s0 + r.s1) / 2), F = { S: (u, y, v) => [f.x + f.d[0] * u + f.n[0] * v, y, f.z + f.d[1] * u + f.n[1] * v] }, half = (r.s1 - r.s0) / 2;
      const y = bedAt((r.s0 + r.s1) / 2), foot = (u) => { const q = F.S(u, 0, 0); return G(q[0], q[2]) - 0.3; };
      for (const [a, b] of [[-half, -0.25], [0.3, half]]) for (let u = a; u < b - 0.05; u += 0.62) { const e = Math.min(b, u + 0.62); masonry.add(stone(F, [u, e], [foot((u + e) / 2), y - 0.005], [-0.3, 0.3], { j: 0.02, r: 0.02, rand }), vary(A.rough, 0.85 + 0.25 * rand()), KEYS.aqueduct); }
      masonry.add(stone(F, [-0.45, 0.5], [y - 0.13, y - 0.002], [-0.32, 0.32], { j: 0.01, r: 0.015, rand, bottom: true }), vary(A.rough, 1), KEYS.aqueduct);
      channel({ ...chan, line: inside, s0: r.s0 + 0.02, s1: r.s1 - 0.02, bed: bedAt, groundAt: () => y + 0.13, len: [0.5, 0.9], wide: [0.15, 0.18], high: [0.1, 0.12], cut: true, colour: A.granite, entry: KEYS.aqueduct, into: masonry, water });
    }
  }

  // --- The spring -----------------------------------------------------------------------
  {
    // A frame along the terrace's first metres (u from the works' middle, v
    // uphill, levels over the bed there): the collection wall at the terrace's
    // inner edge, the trench at its foot running into the canal, an outer wall.
    const L = W.spring.length, mid = L / 2 + 0.4, up = R.profile.upAt(mid), y = terrace.level(mid);
    const F = { S: (u, yy, v) => { const s = mid + u, f = outside.frame(Math.max(0, s)); return [f.x + f.n[0] * up * v + f.d[0] * Math.min(0, s), yy + terrace.level(s) - y, f.z + f.n[1] * up * v + f.d[1] * Math.min(0, s)]; } };
    const h = (u) => { const p = F.S(u, 0, 1.6); return Math.min(y + W.spring.wall, Math.max(y + 0.9, nat(p[0], p[2]) - terrace.level(mid + u) + y + 0.1)); };
    for (let row = 0; row < 4; row++) for (let u = -L / 2 + (row % 2) * 0.3; u < L / 2;) {
      const e = Math.min(L / 2, u + 0.45 + 0.6 * rand()), top = h((u + e) / 2), y0 = y - 0.15 + ((top - y + 0.15) * row) / 4, y1 = y - 0.15 + ((top - y + 0.15) * (row + 1)) / 4;
      far.add(stone(F, [u + 0.01, e - 0.01], [y0, y1 - 0.01], [0.42 + row * 0.03, 0.95], { j: 0.025, r: 0.03, rand }), vary(A.rough, 0.8 + 0.35 * rand()), KEYS.spring);
      u = e;
    }
    for (let u = -L / 2; u < L / 2 - 0.1; u += 0.73) far.add(stone(F, [u + 0.005, u + 0.725], [y - 0.1, y], [-W.spring.trench / 2, W.spring.trench / 2], { j: 0.006, r: 0.01, rand }), wet(A.granite), KEYS.trench);
    // The trench's outer wall, and behind it the access platform on its own retaining wall, closed at both ends.
    const up1 = y + W.spring.outer, pw = W.spring.platform, v1 = -W.spring.trench / 2, v2 = v1 - 0.3 - pw, u0 = -L / 2, u1 = L / 2;
    const rowOf = (a, b, put) => { for (let t = a; t < b - 0.05;) { const e = Math.min(b, t + 0.4 + 0.5 * rand()); put(t, e); t = e; } };
    for (let k = 0; k < 2; k++) rowOf(u0, u1, (a, b) => far.add(stone(F, [a, b - 0.01], [y - 0.1 + k * 0.35, k ? up1 + 0.03 * rand() : y + 0.245], [v1 - 0.3, v1 - 0.02 * k], { j: 0.02, r: 0.025, rand }), vary(A.rough, 0.85 + 0.3 * rand()), KEYS.spring));
    const base = (u, v) => { const p = F.S(u, 0, v), dy = y - terrace.level(mid + u); return Math.min(y, (terrace.plan.designed(p[0], p[2])?.y ?? Infinity) + dy, nat(p[0], p[2]) + dy) - 0.35; };
    const courses = (u, v, put) => { const b = base(u, v), n = Math.max(2, Math.round((up1 - b) / 0.38)); for (let k = 0; k < n; k++) put(b + ((up1 - b) * k) / n, b + ((up1 - b) * (k + 1)) / n - 0.008); };
    for (let u = u0; u < u1; u += 0.8) courses(u + 0.4, v2, (a, b) => rowOf(u, Math.min(u1, u + 0.8), (p, q) => far.add(stone(F, [p, q - 0.01], [a, b], [v2 - 0.3 + 0.06 * (up1 - b), v2 + 0.05], { j: 0.02, r: 0.03, rand }), vary(A.rough, 0.8 + 0.35 * rand()), KEYS.spring)));
    for (const [a0, a1] of [[u0 - 0.3, u0 + 0.05], [u1 - 0.05, u1 + 0.3]]) courses((a0 + a1) / 2, v2, (a, b) => rowOf(v2 - 0.25, v1 - 0.02, (p, q) => far.add(stone(F, [a0, a1], [a, b], [p, q - 0.01], { j: 0.02, r: 0.03, rand }), vary(A.rough, 0.8 + 0.35 * rand()), KEYS.spring)));
    far.add(faces([[F.S(u0, up1 - 0.02, v1 - 0.28), F.S(u1, up1 - 0.02, v1 - 0.28), F.S(u1, up1 - 0.05, v2), F.S(u0, up1 - 0.05, v2)]], F.S(0, -1e6, 0)), scale(EARTH, 0.8), { ...KEYS.spring, key: 'water:spring-platform', label: 'Platform at the spring', pattern: 'trodden' });
    // The collection wall's returns into the hillside, and the ground made good behind it.
    for (const [a0, a1] of [[u0 - 0.02, u0 + 0.35], [u1 - 0.35, u1 + 0.02]]) for (let v = 0.9; v < 2.5; v += 0.55) for (let k = 0; k < 4; k++) {
      const top = h((a0 + a1) / 2) - 0.02; far.add(stone(F, [a0, a1], [y - 0.2 + ((top - y + 0.2) * k) / 4, y - 0.21 + ((top - y + 0.2) * (k + 1)) / 4], [v, v + 0.54], { j: 0.02, r: 0.03, rand }), vary(A.rough, 0.8 + 0.35 * rand()), KEYS.spring);
    }
    for (let u = -L / 2; u < L / 2 - 0.1; u += L / 8) {
      const e = u + L / 8, back = (w) => { const p = F.S(w, 0, 2.6); return Math.max(h(w), nat(p[0], p[2]) - terrace.level(mid + w) + y); };
      farWater.add(faces([[F.S(u, y + 0.02, -0.4), F.S(e, y + 0.02, -0.4), F.S(e, y + 0.02, 0.42), F.S(u, y + 0.02, 0.42)]], F.S(0, -1e6, 0)), A.water, KEYS.water);
      far.add(faces([[F.S(u, h(u) - 0.08, 0.9), F.S(e, h(e) - 0.08, 0.9), F.S(e, back(e) + 0.02, 2.6), F.S(u, back(u) + 0.02, 2.6)]], F.S(0, -1e6, 0)), SWARD, { ...KEYS.spring, key: 'water:spring-fill', label: 'Hillside behind the spring\'s wall', pattern: 'sward' });
    }
  }

  // --- Fountains ------------------------------------------------------------------------------
  const FN = W.fountain;
  const fkey = (f) => entry(`fountain-${f.n}`, f.label, 'inferred', 'fernandez2020', f.ref, { pattern: f.masonry });
  const carved = (f) => ({ ...fkey(f), key: `water:fountain-${f.n}:cut`, pattern: 'pecked' });
  const turn = (ring) => { let a = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; } return a > 0 ? 1 : -1; }; // z runs south: > 0 is clockwise seen from above
  const walls = (f, { hole = null, only = null } = {}) => {
    const inward = turn(f.cell), K = fkey(f), y0 = f.base ?? f.floor - 0.4;
    const made = new Map();
    for (const w of f.walls) {
      if (only && !only(w)) continue;
      const a = f.cell[w.edge], b = f.cell[(w.edge + 1) % f.cell.length], out = w.out ?? f.out ?? false, t = w.t ?? FN.wall;
      const r = nicheWall({ A: a, B: b, inward, t: out ? t : t + 0.02, off: out ? 0 : t, y0: out ? f.floor - 0.1 : y0, top: w.top, from: w.from ?? 0, to: w.to ?? null, rand,
        niches: (w.niches ?? []).map(([s, h]) => [s, f.floor + h]), size: FN.niche, hole: hole?.edge === w.edge ? hole : null });
      const slabbed = f.slab && w.edge === f.spout?.edge;
      for (const p of r.pieces) (slabbed ? cut : masonry).add(p.g, p.dark ? A.hole : vary(slabbed ? A.granite : GRANITE, (p.back ? 0.8 : 0.93) + 0.08 * rand()), slabbed ? carved(f) : K);
      made.set(w.edge, r);
    }
    return made;
  };
  let jets = 0;
  for (const f of D.fountains) {
    const K = carved(f), inward = turn(f.cell), e = f.spout.edge, P = f.cell[e], Q = f.cell[(e + 1) % f.cell.length];
    const lip = f.lip, notch = f.slab ? 0.13 : 0.15;
    const made = walls(f, { hole: f.slab ? null : { edge: e, s: f.spout.at, y: lip - 0.01, w: notch, h: 0.15 } });
    const back = made.get(e);
    // The spout's frame: u along the wall, v out into the stall, from the wall's face.
    const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), dir = [(Q[0] - P[0]) / L, (Q[1] - P[1]) / L], n = [-dir[1] * inward, dir[0] * inward], face = back.front;
    const at = [P[0] + dir[0] * f.spout.at + n[0] * face, P[1] + dir[1] * f.spout.at + n[1] * face];
    const F = localFrame({ x: at[0], z: at[1] }, (Math.atan2(n[0], -n[1]) * 180) / Math.PI - 90);
    pass(`fountain ${f.n}'s spout`, lip);
    // The spout: a stone let into the wall, a groove cut along it to the lip.
    const g = FN.jet + 0.012, out = f.slab ? 0.05 : 0.1, tone = (k) => vary(A.granite, k);
    cut.add(stone(F, [-0.2, 0.2], [lip - 0.17, lip], [-0.12, out], { j: 0.004, r: 0.006, rand, bottom: true }), (x, y, z) => { const q = F.uv(x, z); return scale(A.granite, Math.abs(q.u) < 0.07 ? A.wet : 0.95); }, K);
    for (const s of [1, -1]) cut.add(stone(F, s > 0 ? [g / 2, 0.19] : [-0.19, -g / 2], [lip - 0.002, lip + 0.055], [-0.12, out - 0.004], { j: 0.003, r: 0.008, rand }), tone(1.02), K);
    // Below it the wall runs with water.
    cut.add(faces([[F.S(-0.07, lip - 0.17, 0.004), F.S(0.07, lip - 0.17, 0.004), F.S(0.1, f.floor, 0.004), F.S(-0.1, f.floor, 0.004)]], F.S(0, lip, -1)), scale(A.granite, A.wet * 0.85), K);
    // Basin and floor.
    const [bw, bl, bd] = f.basin ?? FN.basin, vc = out + FN.throw, v0 = Math.max(0.03, vc - bl / 2), v1 = v0 + bl, y = f.floor;
    // The drain: a groove from the basin to the stall's far side.
    let end = 0;
    while (end < 3 && inRing(f.cell.map(([x, z]) => ({ x, z })), F.S(0, 0, end + v1)[0], F.S(0, 0, end + v1)[2])) end += 0.02;
    const vd = Math.max(v1 + 0.05, v1 + end - 0.1), gw = 0.04, xz = (u, v) => { const q = F.S(u, 0, v); return [q[0], q[2]]; };
    const ring = [[-bw / 2, v0], [bw / 2, v0], [bw / 2, v1], [gw, v1], [gw, vd], [-gw, vd], [-gw, v1], [-bw / 2, v1]].map(([u, v]) => xz(u, v));
    const inset = f.cell.map(([x, z]) => { const cx = f.cell.reduce((s, p) => s + p[0], 0) / f.cell.length, cz = f.cell.reduce((s, p) => s + p[1], 0) / f.cell.length, l = Math.hypot(x - cx, z - cz); return [x + ((cx - x) * 0.015) / l, z + ((cz - z) * 0.015) / l]; });
    const basinGround = (x, yy, z) => { const q = F.uv(x, z), d = Math.hypot(Math.max(0, Math.abs(q.u) - bw / 2), Math.max(0, v0 - q.v, q.v - v1)); return scale(A.granite, d < 0.05 ? A.wet : Math.min(0.92, A.wet + d * 1.2)); };
    cut.add(paved(inset, [ring], (f.base ?? y - bd - 0.12) - 0.02, y, 0.3), basinGround, { ...K, key: `water:fountain-${f.n}:floor`, pattern: f.masonry === 'fitted' ? 'pecked' : 'terrace' });
    // A cut rim round the basin, proud of the paving, open at the groove.
    for (const [us, vs] of [[[-bw / 2 - 0.09, -bw / 2], [v0 - 0.02, v1 + 0.09]], [[bw / 2, bw / 2 + 0.09], [v0 - 0.02, v1 + 0.09]], [[-bw / 2, -gw], [v1, v1 + 0.09]], [[gw, bw / 2], [v1, v1 + 0.09]]]) cut.add(stone(F, us, [y - bd, y + 0.018], vs, { j: 0.002, r: 0.007, rand }), scale(A.granite, 0.75), K);
    const plate = (u0, u1, a, b, yy, colour, into, key) => into.add(faces([[F.S(u0, yy, a), F.S(u1, yy, a), F.S(u1, yy, b), F.S(u0, yy, b)]], F.S(0, yy - 5, vc)), colour, key);
    plate(-bw / 2 - 0.02, bw / 2 + 0.02, v0 - 0.02, v1 + 0.02, y - bd, wet(A.granite), cut, K);
    plate(-gw - 0.01, gw + 0.01, v1, vd + 0.01, y - 0.055, wet(A.granite), cut, K);
    // The water: the film in the groove, the jet, the basin, the drain.
    const drop = lip + 0.012 - (y - 0.03), v = speed(FN.throw, drop), top = F.S(0, lip + 0.016, out), WK = { ...KEYS.water, key: `water:fountain-${f.n}:water`, label: `Water of ${f.label.toLowerCase()}` };
    plate(-g / 2, g / 2, -0.1, out + 0.002, lip + 0.014, A.water, water, WK);
    water.add(sheet({ lip: top, out: F.f, width: FN.jet, thick: 0.016, v0: v, drop, narrow: 0.45 }), A.jet, WK);
    water.add(splash(landing(top, F.f, v, drop), 0.06, 0.03, 3 + 7 * jets), A.foam, WK);
    plate(-bw / 2, bw / 2, v0, v1, y - 0.03, A.water, water, WK);
    plate(-gw, gw, v1 - 0.01, vd, y - 0.036, A.water, water, WK);
    pass(`fountain ${f.n}'s basin`, y - 0.03); pass(`fountain ${f.n}'s drain`, y - 0.045);
    if (vd - v1 > 0.1) { const d = F.S(0, 0, vd); cut.add(faces([[F.S(-gw, y - 0.055, vd - 0.004), F.S(gw, y - 0.055, vd - 0.004), F.S(gw, y, vd - 0.004), F.S(-gw, y, vd - 0.004)]], F.S(0, y, vd + 1)), A.hole, K); void d; }
    jets++;
    if (f.steps) steps(f.steps, { ...K, key: `water:fountain-${f.n}:steps`, pattern: 'boulder' });
    if (f.wedge) wedge(f, K);
  }
  /** Blocks down into a stall, from the level outside. */
  function steps({ at, bearing, from: hi, to: lo, n }, K) {
    const F = localFrame({ x: at[0], z: at[1] }, bearing - 90), r = (hi - lo) / (n + 1);
    for (let k = 0; k < n; k++) cut.add(stone(F, [-0.36, 0.36], [lo - 0.2, hi - r * (k + 1)], [k * 0.27 - (k ? 0.02 : 0.1), (k + 1) * 0.27], { j: 0.012, r: 0.015, rand }), vary(A.granite, 0.88 + 0.15 * rand()), K);
  }
  /** Fountain 5's lower end: two thin channels round a triangular stone. */
  function wedge(f, K) {
    const w = f.wedge, c = w.stone.reduce((s, p) => [s[0] + p[0] / 3, s[1] + p[1] / 3], [0, 0]);
    const grow = (m) => w.stone.map(([x, z]) => { const l = Math.hypot(x - c[0], z - c[1]); return [x + ((x - c[0]) / l) * m, z + ((z - c[1]) / l) * m]; });
    cut.add(paved(w.cell, [grow(0.16)], w.y - 1.2, w.y, 0.3), vary(A.granite, 0.8), { ...K, key: 'water:fountain-5:floor', pattern: 'terrace' });
    cut.add(paved(grow(0.18), [], w.y - 0.2, w.y - 0.06, 0.5), wet(A.granite), K);
    cut.add(paved(w.stone, [], w.y - 0.1, w.y + w.h, 0.3), vary(A.granite, 0.95), K);
    water.add(paved(grow(0.155), [], w.y - 0.05, w.y - 0.035, 0.6), A.water, { ...KEYS.water, key: 'water:fountain-5:water', label: 'Water of fountain 5' });
    pass('fountain 5\'s channels', w.y - 0.035);
  }
  // Fountain 1A: rough walls round a rough floor, two blocks half cut, no water.
  {
    const f = { ...D.unfinished, masonry: 'terrace' }, K = { ...fkey(f), pattern: 'terrace' }, B = { ...K, key: 'water:fountain-1A:block', pattern: 'boulder' };
    walls(f);
    const F = localFrame({ x: 80.25, z: 76.2 }, 75);
    cut.add(stone(F, [-0.42, 0.4], [f.floor - 0.05, f.floor + 0.27], [-0.3, 0.26], { j: 0.03, r: 0.035, rand }), vary(A.rough, 1), B);
    cut.add(stone(F, [0.55, 1.05], [f.floor - 0.05, f.floor + 0.18], [0.1, 0.42], { j: 0.035, r: 0.03, rand }), vary(A.rough, 1.1), B);
  }

  // --- Between the fountains -----------------------------------------------------------------------
  const yOf = new Map(D.fountains.map((f) => [f.n, f]));
  for (const l of D.links) {
    const line = along(l.points), a = yOf.get(l.from), b = yOf.get(l.to);
    if (l.cover) covers({ line, s0: line.nearest(...l.cover[0]), s1: line.nearest(...l.cover[1]), groundAt: G, width: 0.42, up: 0.02, colour: A.granite, entry: KEYS.cover, rand, into: cut });
    if (l.bridge) {
      // From the lane's wall to the back of the next stall on a pier of blocks, the channel cut along their heads.
      const [p, q] = l.bridge, L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], F = { S: (u, y, v) => [p[0] + d[0] * u - d[1] * v, y, p[1] + d[1] * u + d[0] * v] }, y = b.lip + 0.02;
      for (let u = -0.05, k = 0; u < L; k++) { const e = Math.min(L + 0.02, u + 0.5 + 0.2 * rand()), m = F.S((u + e) / 2, 0, 0); cut.add(stone(F, [u, e - 0.006], [Math.min(G(m[0], m[2]), y) - 0.2, y - 0.001], [-0.24, 0.24], { j: 0.012, r: 0.01, rand }), vary(A.rough, 0.9 + 0.2 * rand()), KEYS.cover); u = e; }
      channel({ ...chan, w: 0.1, line: along(l.bridge), s0: 0, s1: L, bed: (s) => y + 0.02 * (1 - s / L), groundAt: () => y + 0.12, len: [0.4, 0.7], wide: [0.13, 0.15], high: [0.08, 0.09], cut: true, colour: A.granite, entry: KEYS.cover, into: cut, water });
    }
    if (l.open) {
      const y0 = a.floor - 0.055, y1 = b.lip + 0.02;
      channel({ ...chan, w: 0.1, line, s0: 0.05, s1: line.L - 0.05, bed: (s) => y0 + ((y1 - y0) * s) / line.L, groundAt: G, len: [0.6, 1.0], wide: [0.13, 0.16], high: [0.05, 0.06], cut: true, colour: A.granite, entry: { ...KEYS.cover, key: 'water:link', label: `Channel from fountain ${l.from} to fountain ${l.to}` }, into: cut, water });
    }
  }
  D.after16.y.forEach((y) => pass('the channel after fountain 16', y));

  // --- New blocks for the canal ------------------------------------------------------------------------
  for (const row of D.canal.blocks) {
    const F = localFrame({ x: row.at[0], z: row.at[1] }, row.bearing);
    let u = 0;
    for (let k = 0; k < row.n; k++) {
      const l = 0.8 + 0.4 * rand(), h = 0.3 + 0.08 * rand(), rough = k >= row.n - row.rough, w = 0.25 + 0.03 * rand(), g = 0.065, q = F.S(u + l / 2, 0, 0), y = G(q[0], q[2]), j = rough ? 0.02 : 0.006, a = (rand() - 0.5) * 0.24, yaw = (rand() - 0.5) * 0.24, uc = u + l / 2;
      // (Set down by hand, no two in line: each turned a little about its middle.)
      const Fk = { S: (uu, yy, v) => F.S(uc + (uu - uc) * Math.cos(yaw) - v * Math.sin(yaw), yy, v * Math.cos(yaw) + (uu - uc) * Math.sin(yaw) + a) }, t = 0.92 + 0.2 * rand();
      if (rough) cut.add(stone(Fk, [u, u + l], [y - 0.05, y + h], [-w, w], { j, r: 0.03, rand }), vary(A.rough, t), { ...KEYS.block, key: 'water:new-blocks-rough', pattern: 'boulder' });
      else {
        cut.add(stone(Fk, [u, u + l], [y - 0.05, y + h - 0.12], [-w, w], { j: 0.002, rand }), vary(A.granite, t), KEYS.block);
        for (const s of [1, -1]) cut.add(stone(Fk, [u, u + l], [y + h - 0.125, y + h], s > 0 ? [g, w] : [-w, -g], { j: 0.003, r: 0.01, rand }), vary(A.granite, t), KEYS.block);
      }
      u += l + 0.07 + 0.16 * rand();
    }
  }

  // --- The interceptor -----------------------------------------------------------------------------------
  {
    const line = along(D.interceptor.line), ib = (s) => { const q = line.at(s); return G(q.x, q.z) + 0.01; };
    channel({ ...chan, line, s0: 0, s1: line.L, bed: ib, groundAt: G, w: 0.26, depth: 0, len: [0.35, 0.8], wide: [0.14, 0.22], high: [0.04, 0.12], bedColour: scale(EARTH, 0.7), entry: KEYS.interceptor, bedEntry: { ...KEYS.interceptor, key: 'water:interceptor-bed', pattern: 'trodden' }, into: masonry, water });
    const c = along(D.interceptor.conduit);
    covers({ line: c, s0: 0.3, s1: c.L - 0.25, groundAt: G, colour: A.rough, entry: KEYS.cover, rand, into: masonry });
  }

  // --- Drain mouths in the walls ------------------------------------------------------------------------------
  // Each retaining wall piece as its foot line, outward normal and batter, read off its mesh.
  const faceOf = (w) => {
    const p = w.geometry.attributes.position.array, q = w.geometry.attributes.normal.array, h = Math.hypot(q[0], q[2]);
    if (h < 0.5) return null;
    const out = [q[0] / h, q[2] / h], batter = q[1] / h, d = [-out[1], out[0]];
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < p.length; i += 3) if (Math.abs((p[i] - p[0]) * out[0] + (p[i + 2] - p[2]) * out[1]) < 0.02) { const s = (p[i] - p[0]) * d[0] + (p[i + 2] - p[2]) * d[1]; lo = Math.min(lo, s); hi = Math.max(hi, s); }
    // The face at level y, s metres along.
    return { out, batter, lo, hi, at: (s, y) => { const v = -(y - p[1]) * batter; return [p[0] + d[0] * s + out[0] * v, p[2] + d[1] * s + out[1] * v]; } };
  };
  /** Ground just outside a wall's face at s. */
  const footAt = (f, s, y) => { const q = f.at(s, y); return G(q[0] + f.out[0] * 0.2, q[1] + f.out[1] * 0.2); };
  const nearestWall = ([x, z], y) => {
    let best = null;
    for (const w of T.walls) {
      const f = faceOf(w);
      if (!f) continue;
      const o = f.at(0, y), s = Math.min(f.hi, Math.max(f.lo, (x - o[0]) * -f.out[1] + (z - o[1]) * f.out[0])), q = f.at(s, y), d = Math.hypot(x - q[0], z - q[1]);
      if (y < w.T - 0.05 && y > w.lowY - 0.3 && (!best || d < best.d)) best = { d, w, f, s, q };
    }
    return best;
  };
  const [ow, oh] = W.drain.size;
  /** A mouth where a conduit passes a wall. */
  const portal = (at, y, key, { w = 0.2, h = 0.2, sill = 0, splash = null, gutter = 0 } = {}) => {
    const n = nearestWall(at, y + 0.05);
    if (!n || n.d > 1.2) { console.log(`water: no wall for the mouth at ${at.map((v) => v.toFixed(1))}, ${y.toFixed(2)}`); return; }
    mouth({ p: n.f.at(n.s, y), y, out: n.f.out, batter: n.f.batter, w, h, sill, splash: splash && footAt(n.f, n.s, y), gutter, groundAt: G, colour: A.granite, dark: A.hole, entry: key, rand, into: cut });
  };
  const aq = runs.find((r) => r.as === 'aqueduct');
  portal(aq.to, bedAt(aq.s1) - 0.01, KEYS.aqueduct, { w: 0.24, h: 0.24 });
  portal(D.interceptor.conduit.at(-1), D.interceptor.out, KEYS.interceptor, { w: 0.24, h: 0.2, sill: 0.1, splash: true });
  portal(D.after16.points.at(-1), D.after16.y.at(-1), KEYS.after, { sill: 0.14, splash: true, gutter: 2.6 });

  // (On the other side the conduit comes out of the falling path before the moat's wall.)

  // The moat's spills: slabs over the head of each step and at its foot.
  const face = (id) => (id >= 0 ? T.faces[id] : null), nameOf = (id) => face(id)?.plan?.key ?? '';
  const moat = new Map();
  for (const w of T.walls) if (/farm\/moat/.test(nameOf(w.hi)) && /farm\/moat/.test(nameOf(w.lo)) && w.hi !== w.lo) { const k = `${w.hi},${w.lo}`; if (!moat.has(k) || moat.get(k).length < w.length) moat.set(k, w); }
  for (const w of moat.values()) {
    const f = faceOf(w);
    if (!f || w.T - w.lowY < 0.4) continue;
    const m = (f.lo + f.hi) / 2, half = Math.min(0.9, (f.hi - f.lo) / 2 - 0.1), top = f.at(m, w.T), Fw = localFrame({ x: top[0], z: top[1] }, (Math.atan2(f.out[0], -f.out[1]) * 180) / Math.PI - 90);
    for (let u = -half; u < half - 0.1;) { const e = Math.min(half, u + 0.4 + 0.35 * rand()); cut.add(stone(Fw, [u + 0.006, e - 0.006], [w.T - 0.08, w.T + (Math.abs((u + e) / 2) < 0.35 ? 0.03 : 0.07)], [-0.45 - 0.1 * rand(), 0.09 + 0.03 * rand()], { j: 0.012, r: 0.015, rand, bottom: true }), vary(A.rough, 0.85 + 0.25 * rand()), KEYS.spill); u = e; }
    const low = f.at(m, w.lowY), Fl = localFrame({ x: low[0], z: low[1] }, (Math.atan2(f.out[0], -f.out[1]) * 180) / Math.PI - 90);
    for (let u = -half; u < half - 0.1;) { const e = Math.min(half, u + 0.35 + 0.35 * rand()), y = footAt(f, m + (u + e) / 2, w.lowY); if (Math.abs(y - w.lowY) < 0.4) cut.add(stone(Fl, [u + 0.01, e - 0.01], [y - 0.15, y + 0.03 + 0.02 * rand()], [-0.02, 0.55 + 0.35 * rand()], { j: 0.025, r: 0.015, rand }), vary(A.rough, 0.8 + 0.25 * rand()), KEYS.spill); u = e; }
  }

  // The outlets: one for each 200 m² of the town's levelled ground, each in the
  // wall that holds that ground, below its lowest place, near the wall's foot.
  const TOWN_AREAS = new Set(['condor', 'condor-lower', 'east-compounds', 'east-terraces', 'fountains', 'intihuatana', 'mortars', 'north-houses', 'north-lawn', 'pisonay', 'plaza-north', 'sacred-plaza', 'south-rows', 'three-doorways', 'torreon', 'upper-houses', 'west-lawns']);
  const areaOf = (id) => nameOf(id).match(/^plan:([^/]+)\//)?.[1];
  const byFace = new Map();
  for (const w of T.walls) {
    if (!(w.hi >= 0) || !TOWN_AREAS.has(areaOf(w.hi)) || w.T - w.lowY < 0.7 || w.length < 0.9 || w.hi === w.lo) continue;
    if (!byFace.has(w.hi)) byFace.set(w.hi, []);
    byFace.get(w.hi).push(w);
  }
  const total = W.drain.outlets, inHouses = Math.round(total * W.drain.house), want = total - inHouses, placed = [];
  const free = (q, m = W.drain.apart) => placed.every((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) > m);
  const onStair = (x, z) => { const d = T.designed(x, z); return !!d?.stair; };
  const wallFaces = [...byFace].map(([id, ws]) => ({ id, ws, area: face(id).area })).sort((a, b) => areaOf(a.id).localeCompare(areaOf(b.id)) || nameOf(a.id).localeCompare(nameOf(b.id)));
  const areaSum = wallFaces.reduce((s, f) => s + f.area, 0), quota = (n) => { let rest = 0; return wallFaces.map((f) => { rest += (f.area / areaSum) * n; const k = Math.floor(rest + 0.5); rest -= k; return k; }); };
  const [z0, z1] = W.drain.height;
  const setOutlet = (list, m) => {
    let best = null;
    for (const w of list) {
      const f = faceOf(w);
      if (!f) continue;
      for (let s = f.lo + 0.4; s <= f.hi - 0.4; s += 0.7) {
        const foot = footAt(f, s, w.lowY), q = f.at(s, foot + 0.3);
        if (!(w.T - foot > 0.6) || Math.abs(foot - G(q[0] + f.out[0] * 0.6, q[1] + f.out[1] * 0.6)) > 0.2) continue;
        if (!free(q, m) || onStair(q[0] + f.out[0] * 0.4, q[1] + f.out[1] * 0.4)) continue;
        // Where the ground above lies lowest; then the lower wall foot.
        const e = G(q[0] - f.out[0] * 1.2, q[1] - f.out[1] * 1.2) + 0.15 * foot;
        if (!best || e < best.e) best = { e, w, f, s, foot, q };
      }
    }
    if (!best) return false;
    const { f, s, foot, w } = best, h = w.T - foot, k = placed.length;
    // One in twenty stands at half the wall's height, as in the Artisans' Wall.
    const y = foot + (k % 20 === 7 && h > 1.6 ? h * 0.45 : Math.min(h - 0.5, z0 + (z1 - z0) * rand() ** 1.6)), low = y - foot < 0.55;
    mouth({ p: f.at(s, y), y, out: f.out, batter: f.batter, w: ow * (0.85 + 0.35 * rand()), h: oh * (0.85 + 0.35 * rand()), sill: rand() < 0.45 ? 0.05 + 0.08 * rand() : 0, splash: low || rand() < 0.5 ? foot : null, gutter: low && rand() < 0.3 ? 0.7 + 0.8 * rand() : 0,
      colour: scale(A.granite, 0.92), dark: A.hole, entry: KEYS.outlet, rand, into: cut, groundAt: G });
    placed.push(best.q);
    return true;
  };
  quota(want).forEach((n, i) => { for (let k = 0; k < n; k++) if (!setOutlet(wallFaces[i].ws, W.drain.apart)) break; });
  // What a small terrace's walls had no room for goes to the largest that have.
  const large = [...wallFaces].sort((a, b) => b.area - a.area);
  for (let r = 0; placed.length < want && r < 400; r++) setOutlet(large[r % Math.min(large.length, 60)].ws, W.drain.apart - Math.floor(r / 60) * 0.5);
  // Houses: at the floor's level in the side whose ground outside lies lowest.
  let houses = 0;
  const hs = llaqta.plans.filter((p) => TOWN_AREAS.has(p.area?.sector ?? p.sector)).flatMap((p) => p.houses).map((h) => {
    let best = null;
    h.ring.forEach((a, i) => {
      const b = h.ring[(i + 1) % 4], l = Math.hypot(b.x - a.x, b.z - a.z), d = [(b.x - a.x) / l, (b.z - a.z) / l], c = h.ring.reduce((s, p) => [s[0] + p.x / 4, s[1] + p.z / 4], [0, 0]);
      let n = [-d[1], d[0]];
      if ((a.x - c[0]) * n[0] + (a.z - c[1]) * n[1] < 0) n = [-n[0], -n[1]];
      for (const t of [0.22, 0.78]) {
        const s = l * t, q = [a.x + d[0] * s, a.z + d[1] * s], g = G(q[0] + n[0] * 0.35, q[1] + n[1] * 0.35), g2 = G(q[0] + n[0] * 0.9, q[1] + n[1] * 0.9), drop = h.y - g;
        if ((h.open ?? []).includes(i) || (h.doors ?? []).some((o) => o.side === i && Math.abs(o.s - s) < 1.3) || Math.abs(g - g2) > 0.25 || drop < 0.02 || drop > 1.4) continue;
        if (!best || drop > best.drop) best = { q, n, g, drop };
      }
    });
    return best && { ...best, h };
  }).filter(Boolean).sort((a, b) => b.drop - a.drop);
  for (const { q, n, g, h } of hs) {
    if (houses >= inHouses) break;
    if (!free(q, 3)) continue;
    mouth({ p: [q[0] + n[0] * 0.012, q[1] + n[1] * 0.012], y: Math.max(h.y - 0.02, g + 0.04), out: n, batter: 0.06, w: ow * (0.9 + 0.3 * rand()), h: oh * (0.9 + 0.3 * rand()), sill: rand() < 0.4 ? 0.07 : 0, splash: g, colour: scale(A.granite, 0.92), dark: A.hole, entry: KEYS.houseOutlet, rand, into: cut });
    placed.push(q); houses++;
  }

  // --- Parts ------------------------------------------------------------------------------------------------------
  const built = terrace.build((x, z) => (inPatch(x, z) ? G(x, z) : terrace.plan.designed(x, z)?.y ?? nat(x, z)), (kind) => (kind === 'tread' ? KEYS.terrace : KEYS.terraceWall));
  const fall = course[0][1] - D.fountains[0].lip, spring = course[0][1], length = R.L + inside.L;
  console.log(`llaqta water: canal ${length.toFixed(0)} m (${R.L.toFixed(0)} m above the terraces, its wall up to ${R.stats.maxWall.toFixed(1)} m), from ${spring.toFixed(1)} m down ${(spring - bedAt(inside.L)).toFixed(1)} m to fountain 1 (mean ${((100 * (spring - bedAt(inside.L))) / length).toFixed(1)} %; bed up to ${over.toFixed(2)} m over the terraces); ${jets} fountains, ${(D.fountains[0].lip - D.fountains.at(-1).floor).toFixed(1)} m from the first spout to the last basin; `
    + `${placed.length} drain outlets (${houses} in houses) for ${areaSum.toFixed(0)} m² of terraces with walls; ${moat.size} spills in the moat; ${course.length} levels checked, none rising`);
  void fall;
  const common = { article: ARTICLE, evidence: 'inferred' }, wallsLike = { surface: 'stone', collide: 'solid', bias: 0.015, sky: 0.4 };
  const roads = { group: 'roads', tile: 120, step: [0.01, 0.01, 0.01], lod: (LOD.town ?? []).filter((l) => l.far >= 45) };
  const P = built.paving.part(), Q = built.walls.part();
  return {
    terrace, placed, course,
    parts: [
      { name: 'water-masonry', label: 'Water works of Machu Picchu', ...common, ...masonry.build(), ...wallsLike, footprint: 0.06, atlas: { texel: 0.06, k: 2 }, smooth: 0.5 },
      { name: 'water-stone', label: 'Fountains and drains of Machu Picchu', ...common, ...cut.build(), ...wallsLike, footprint: 0.04, bias: 0.01, atlas: { texel: 0.05, k: 2 }, smooth: 0.3 },
      { name: 'water-water', label: 'Water of the fountains', ...common, ...water.build(), collide: false, footprint: 0.02, bias: 0.005, sky: 0.3 },
      P && { name: 'canal-terrace', label: 'Canal terrace', ...common, ...P, surface: 'stone', collide: 'ground', footprint: 0.2, bias: 0.03, sky: 1 / 4, ...roads },
      Q && { name: 'canal-terrace-wall', label: 'Wall of the canal terrace', ...common, ...Q, surface: 'stone', collide: 'solid', footprint: 0.3, bias: 0.03, sky: 1 / 4, ...roads },
      { name: 'canal-stones', label: 'Canal from the spring', ...common, ...far.build(), surface: 'stone', collide: 'solid', footprint: 0.06, bias: 0.015, sky: 1 / 4, ...roads },
      { name: 'canal-water', label: 'Spring water in the canal', ...common, ...farWater.build(), collide: false, footprint: 0.05, bias: 0.01, sky: 1 / 4, ...roads },
    ].filter(Boolean),
  };
}
