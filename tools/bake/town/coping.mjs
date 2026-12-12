// Clay caps over the heads of free-standing walls, joined where walls meet.
//
// Each wall's cap is a rounded crown a little proud of both faces (a
// modelling choice; src/shared/params/town.js, wall.coping), swept along the
// wall and wandering in height and overhang as a hand-laid cap does. Caps
// that meet are joined as one cap of clay would be laid over the junction:
//
// - end to end along one line (a wall built in two halves): one continuous
//   cap;
// - at a corner (two wall ends): mitred, its outer edge rounded in plan;
// - where a wall ends against the side of another (a T): the end of its cap
//   runs up onto the other's crown and stops on its surface, so that the two
//   meet in a valley with neither lying on top of the other.
//
// Near a junction the wander fades out, so that both caps there have the
// same, plain profile and meet exactly. Ends that meet nothing (and the
// stretches left uncapped under roofs) are closed with a fan.
//
// Input caps, in one frame's plan coordinates: { a, b, inward, thickness,
// height, batter, taper, skip, key } as tools/bake/town/shapes.mjs wall()
// takes the wall (`a`→`b` its outer face, `inward` towards its body, heights
// above the wall's floor), `skip` the stretches [from, to] (m along a→b) left
// uncapped, `key` whatever the caller groups the output by.

import * as THREE from 'three';

// Cross-section, outer edge to inner edge: (fraction across, fraction of crown height).
const PROF = [[0, 0], [0.04, 0.45], [0.16, 0.82], [0.5, 1], [0.84, 0.82], [0.96, 0.45], [1, 0]];
const N = PROF.length;
const LIP = 0.05; // m proud of each face
const STEP = 0.45; // m between sections
const ROUND = 0.1; // m: radius of the outer edge round a corner, in plan
const QUIET = 0.15; // m either side of a joint where the profile is plain
const FADE = 0.8; // m over which the wander returns
const ARC = 3; // segments of a corner's rounded edge

const sub = (p, q) => ({ x: p.x - q.x, z: p.z - q.z });
const add = (p, v, k = 1) => ({ x: p.x + v.x * k, z: p.z + v.z * k });
const dot = (p, q) => p.x * q.x + p.z * q.z;
const cross = (p, q) => p.x * q.z - p.z * q.x;
const len = (v) => Math.hypot(v.x, v.z);
const smoothstep = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const rand = (seed) => {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};
/** Where the lines p + t·u and q + s·v cross, as { t, s }, or null if parallel. */
function meet(p, u, q, v) {
  const d = cross(u, v);
  if (Math.abs(d) < 1e-9) return null;
  const w = sub(q, p);
  return { t: cross(w, v) / d, s: cross(w, u) / d };
}

/** A cap's frame: centreline, half-width, crown and wander. */
function prepare(c, crown, i) {
  const { a, b, inward: n, thickness, height, batter, taper = [0, 0], skip = [] } = c;
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  const s = { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
  const c0 = height * (batter?.outer ?? 0), c1 = thickness + height * (batter?.inner ?? 0);
  const seed = Math.round(a.x * 7.3 + a.z * 13.1 + b.x * 3.7 + b.z * 5.9);
  const ph = [0, 1, 2, 3, 4, 5].map((k) => rand(seed * 11 + k) * 2 * Math.PI);
  // Runs: [0, L] less the skipped stretches.
  let runs = [[0, L]];
  for (const [u0, u1] of skip) runs = runs.flatMap(([s0, s1]) => [[s0, Math.min(s1, u0)], [Math.max(s0, u1), s1]]).filter(([s0, s1]) => s1 - s0 > 0.05);
  return {
    i, src: c, a, n, s, L, height, taper, y0: height - 0.03, crown,
    mid: (c0 + c1) / 2, half: (c1 - c0) / 2 + LIP,
    origin: add(a, n, (c0 + c1) / 2), // the centreline at s = 0
    ph, quiet: [],
    runs: runs.map(([s0, s1]) => ({ s0, s1, ends: [null, null] })),
  };
}

// Smooth wander along the wall, in [-1, 1].
const wave = (C, s, k) => 0.6 * Math.sin(s / 1.7 + C.ph[k]) + 0.4 * Math.sin(s / 0.63 + C.ph[k + 1]);
/** How much of the wander a cap keeps at s: none within its quiet stretches, all a fade's length beyond. */
function loud(C, s) {
  let q = 1;
  for (const [z0, z1] of C.quiet) q *= s < z0 ? smoothstep(0, FADE, z0 - s) : s > z1 ? smoothstep(0, FADE, s - z1) : 0;
  return q;
}
/** A point of a cap: s along it, w across from its centreline, at height y. */
const at = (C, s, w, y) => new THREE.Vector3(C.origin.x + C.s.x * s + C.n.x * w, y, C.origin.z + C.s.z * s + C.n.z * w);
/** The section at s: N points, outer edge to inner. */
function section(C, s) {
  const q = loud(C, s);
  const crown = C.crown * (1 + 0.28 * wave(C, s, 0) * q);
  const lip = 0.02 * wave(C, s, 2) * q;
  const shift = 0.015 * wave(C, s, 4) * q;
  const lo = -C.half - lip + shift, hi = C.half + lip + shift;
  return PROF.map(([f, k]) => at(C, s, lo + f * (hi - lo), C.y0 + k * crown));
}
/** The plain section's offset across and height of point j. */
const plain = (C, j) => ({ w: -C.half + PROF[j][0] * 2 * C.half, y: C.y0 + PROF[j][1] * C.crown });

/**
 * Builds the caps of one frame.
 * @param caps [{ a, b, inward, thickness, height, batter, taper?, skip?, key }]
 * @param crown m: the crown's height
 * @returns Map key -> non-indexed BufferGeometry (smooth normals wanted)
 */
export function joinedCaps(caps, crown) {
  const C = caps.map((c, i) => prepare(c, crown, i)).filter((c) => c.L > 0.1);
  // A wall's ends are candidates for junctions where a run reaches them.
  const ends = [];
  for (const c of C) {
    const first = c.runs[0], last = c.runs[c.runs.length - 1];
    if (first && first.s0 < 1e-6) ends.push({ c, e: 0, run: first });
    if (last && last.s1 > c.L - 1e-6) ends.push({ c, e: 1, run: last });
  }
  const sOf = (end) => (end.e ? end.c.L : 0);
  const outOf = (end) => (end.e ? end.c.s : { x: -end.c.s.x, z: -end.c.s.z });
  const pointOf = (end) => add(end.c.origin, end.c.s, sOf(end));
  const coveredBy = (c, s0, s1) => c.runs.some((r) => r.s0 <= s0 + 1e-6 && r.s1 >= s1 - 1e-6);
  const levelled = (p, q) => Math.abs(p.y0 - q.y0) < 0.05;

  // Candidates for each end: a join (collinear), a corner (another end), a T (another cap's side).
  for (const E of ends) {
    const c = E.c, P = pointOf(E), out = outOf(E);
    let best = null;
    const offer = (o) => { if (!best || o.rank < best.rank || (o.rank === best.rank && o.d < best.d)) best = o; };
    for (const F of ends) {
      if (F.c === c || !levelled(c, F.c)) continue;
      const q = pointOf(F);
      if (Math.abs(dot(c.s, F.c.s)) > 0.995) {
        // Collinear, facing each other, of one width: the same cap.
        const off = Math.abs(cross(c.s, sub(q, c.origin)));
        if (off < 0.1 && dot(outOf(F), out) < -0.99 && len(sub(q, P)) < 0.35 && Math.abs(c.half - F.c.half) < 0.03) offer({ rank: 0, kind: 'join', F, d: len(sub(q, P)) });
      }
    }
    for (const D of C) {
      if (D === c || !levelled(c, D)) continue;
      if (Math.abs(dot(c.s, D.s)) > 0.995) continue;
      const m = meet(c.origin, c.s, D.origin, D.s);
      if (!m) continue;
      const reach = Math.abs(m.t - sOf(E));
      if (reach > D.half + 0.6) continue;
      // The other's ends near the crossing: a corner; else a T on its side.
      for (const F of ends) {
        if (F.c !== D) continue;
        if (Math.abs(m.s - sOf(F)) <= c.half + 0.6) offer({ rank: 1, kind: 'corner', F, d: reach + Math.abs(m.s - sOf(F)) });
      }
      if (m.s > c.half - 0.6 && m.s < D.L - c.half + 0.6) offer({ rank: 2, kind: 'tee', D, at: m.s, X: m, d: reach });
    }
    E.want = best;
  }
  // Joins and corners must be wanted from both ends; an unanswered corner
  // becomes a T on the other's side, if its cap is there.
  for (const E of ends) {
    const w = E.want;
    if (!w) continue;
    if (w.kind === 'join' || w.kind === 'corner') {
      if (w.F.want?.F === E && w.F.want.kind === w.kind) { E.joint = w; continue; }
      if (w.kind === 'corner') {
        const D = w.F.c, m = meet(E.c.origin, E.c.s, D.origin, D.s);
        E.want = { kind: 'tee', D, at: m.s, d: 0 };
      } else { E.want = null; continue; }
    }
    if (E.want.kind === 'tee') {
      // The T's footprint on the other must be capped, on the other or on a cap joined to it.
      const { D, at: sT } = E.want;
      const r = E.c.half / Math.max(0.3, Math.abs(dot(E.c.s, D.n))) + 0.1;
      const onD = coveredBy(D, Math.max(0, sT - r), Math.min(D.L, sT + r));
      const spill = sT - r < 0 || sT + r > D.L;
      if (onD && (!spill || ends.some((F) => F.c === D && F.want?.kind === 'join' && F.want.F.want?.F === F))) E.joint = E.want;
    }
  }

  const strips = [], fans = [];
  // Quiet stretches first, so that every section is final when it is drawn.
  for (const E of ends) {
    const j = E.joint;
    if (!j) continue;
    const s = sOf(E);
    const wide = j.kind === 'join' ? 0 : E.c.half / (j.kind === 'tee' ? 1 : 0.5);
    E.c.quiet.push([s - QUIET - wide, s + QUIET + wide]);
    if (j.kind === 'tee') {
      const { D, at: sT } = j;
      const r = E.c.half / Math.max(0.3, Math.abs(dot(E.c.s, D.n))) + 0.15;
      D.quiet.push([sT - r, sT + r]);
      // A T over the joint of two halves quiets the other half too.
      for (const F of ends) {
        if (F.c !== D || F.joint?.kind !== 'join') continue;
        const G = F.joint.F.c, X = add(D.origin, D.s, sT), sG = dot(sub(X, G.origin), G.s);
        G.quiet.push([sG - r, sG + r]);
      }
    }
  }
  // Each run's sections, from s0 to s1, with what closes each end.
  const extra = new Map(C.map((c) => [c, []])); // more section positions (quiet edges)
  for (const c of C) for (const [z0, z1] of c.quiet) extra.get(c).push(z0, z1);
  const head = new Map(), tail = new Map(); // rings put before / after a run's sections
  const limits = new Map(); // run -> [s0, s1] of its straight sections

  for (const E of ends) {
    const j = E.joint, c = E.c, run = E.run;
    const lim = limits.get(run) ?? [run.s0, run.s1];
    limits.set(run, lim);
    if (!j) {
      // A free end: the cap stops a lip beyond the wall's head, which the
      // taper draws in where the wall meets a battered face across its end.
      const s = E.e ? c.L - c.height * c.taper[1] + 0.03 : c.height * c.taper[0] - 0.03;
      lim[E.e] = Math.max(run.s0 - 0.03, Math.min(run.s1 + 0.03, s));
      continue;
    }
    if (j.kind === 'join') {
      const F = j.F, M = { x: (pointOf(E).x + pointOf(F).x) / 2, z: (pointOf(E).z + pointOf(F).z) / 2 };
      lim[E.e] = dot(sub(M, c.origin), c.s);
      E.closed = true;
      continue;
    }
    if (j.kind === 'tee') {
      // Each point of the end section runs along its line until it meets the other's plain section.
      const { D } = j;
      const side = Math.sign(dot(outOf(E), D.n)) || 1; // which way the stem runs into D, across D
      const ring = [];
      let edge = E.e ? Infinity : -Infinity;
      for (let k = 0; k < N; k++) {
        const { w, y } = plain(c, k);
        // D's plain section on the near side (-side): where its height is y.
        let u = -side * D.half;
        let found = false;
        for (let q = 0; q < (N - 1) / 2 && !found; q++) {
          // Points of D's section from the near edge to the crown.
          const A = side > 0 ? plain(D, q) : plain(D, N - 1 - q), B = side > 0 ? plain(D, q + 1) : plain(D, N - 2 - q);
          if ((A.y - y) * (B.y - y) <= 0 && A.y !== B.y) { u = A.w + (B.w - A.w) * (y - A.y) / (B.y - A.y); found = true; }
        }
        if (!found) u = 0; // above the other's crown: stop at its top
        // The stem's line at offset w meets D's line at offset u.
        const m = meet(add(c.origin, c.n, w), c.s, add(D.origin, D.n, u), D.s);
        ring.push(at(c, m.t, w, y));
        edge = E.e ? Math.min(edge, m.t) : Math.max(edge, m.t);
      }
      lim[E.e] = edge - (E.e ? 0.02 : -0.02);
      (E.e ? tail : head).set(run, [ring]);
      E.closed = true;
      continue;
    }
    // A corner: E's cap turns into F's. Built once, from the end that comes first.
    const F = j.F, D = F.c;
    if (ends.indexOf(F) < ends.indexOf(E)) continue;
    const dIn = outOf(E); // travel along c towards the corner
    const dOut = { x: -outOf(F).x, z: -outOf(F).z }; // and along D away from it
    const convexC = -Math.sign(dot(dOut, c.n)) || 1, convexD = Math.sign(dot(dIn, D.n)) || 1;
    const same = convexC === convexD; // whether point k of c is point k of D
    const rings = Array.from({ length: ARC + 1 }, () => new Array(N));
    let edgeC = E.e ? Infinity : -Infinity, edgeD = F.e ? Infinity : -Infinity;
    for (let k = 0; k < N; k++) {
      const kd = same ? k : N - 1 - k;
      const pc = plain(c, k), pd = plain(D, kd);
      const y = (pc.y + pd.y) / 2;
      const rho = Math.max(0, convexC * pc.w - (c.half - ROUND));
      // Lines of the point, drawn in by rho towards the inside of the turn; the arc's centre where they cross.
      const m = meet(add(c.origin, c.n, pc.w - convexC * rho), c.s, add(D.origin, D.n, pd.w - convexD * rho), D.s);
      const O = add(c.origin, c.n, pc.w - convexC * rho);
      const centre = add(O, c.s, m.t);
      const vC = { x: c.n.x * convexC, z: c.n.z * convexC }, vD = { x: D.n.x * convexD, z: D.n.z * convexD };
      const phi = Math.atan2(cross(vC, vD), dot(vC, vD));
      for (let a = 0; a <= ARC; a++) {
        const th = (phi * a) / ARC, cs = Math.cos(th), sn = Math.sin(th);
        const v = { x: vC.x * cs - vC.z * sn, z: vC.x * sn + vC.z * cs };
        const p = add(centre, v, rho);
        rings[a][k] = new THREE.Vector3(p.x, y, p.z);
      }
      const t0 = dot(sub(rings[0][k], c.origin), c.s), t1 = dot(sub(rings[ARC][k], D.origin), D.s);
      edgeC = E.e ? Math.min(edgeC, t0) : Math.max(edgeC, t0);
      edgeD = F.e ? Math.min(edgeD, t1) : Math.max(edgeD, t1);
    }
    lim[E.e] = edgeC - (E.e ? 0.02 : -0.02);
    const limD = limits.get(F.run) ?? [F.run.s0, F.run.s1];
    limits.set(F.run, limD);
    limD[F.e] = edgeD - (F.e ? 0.02 : -0.02);
    // The corner's own strip, and its first and last rings on each run's end.
    strips.push({ c, rings });
    const toD = (r) => (same ? r : [...r].reverse());
    (E.e ? tail : head).set(run, [rings[0]]);
    (F.e ? tail : head).set(F.run, [toD(rings[ARC])]);
    E.closed = F.closed = true;
  }
  // The straight sections of every run.
  for (const c of C) {
    for (const run of c.runs) {
      const [s0, s1] = limits.get(run) ?? [run.s0, run.s1];
      // A stub too short for its corner keeps one section, before the corner.
      const m = Math.max(1, Math.ceil((s1 - s0) / STEP));
      const ss = s1 - s0 < 0.02 ? [Math.min(s0, s1)] : Array.from({ length: m + 1 }, (_, i) => s0 + ((s1 - s0) * i) / m);
      for (const x of extra.get(c)) if (x > s0 + 0.03 && x < s1 - 0.03) ss.push(x);
      ss.sort((p, q) => p - q);
      const rings = [...(head.get(run) ?? []), ...ss.map((s) => section(c, s)), ...(tail.get(run) ?? [])];
      strips.push({ c, rings });
      // Open ends take a fan.
      const atStart = ends.find((E) => E.run === run && E.e === 0 && run.s0 < 1e-6);
      const atEnd = ends.find((E) => E.run === run && E.e === 1 && run.s1 > c.L - 1e-6);
      if (!atStart?.closed) fans.push({ c, ring: rings[0], out: { x: -c.s.x, z: -c.s.z } });
      if (!atEnd?.closed) fans.push({ c, ring: rings[rings.length - 1], out: c.s });
    }
  }

  // Triangles, wound outwards: away from the bottom of their section on the
  // crown, down on the underside, outwards along the wall at the fans.
  const out = new Map();
  const put = (c, p, q, r, want) => {
    const e1 = new THREE.Vector3().subVectors(q, p), e2 = new THREE.Vector3().subVectors(r, p);
    const nrm = e1.cross(e2);
    if (nrm.lengthSq() < 1e-12) return;
    const key = c.src.key;
    if (!out.has(key)) out.set(key, []);
    const list = out.get(key);
    if (nrm.dot(want) < 0) list.push(p, r, q); else list.push(p, q, r);
  };
  const DOWN = new THREE.Vector3(0, -1, 0);
  for (const { c, rings } of strips) {
    for (let i = 0; i + 1 < rings.length; i++) {
      const r = rings[i], q = rings[i + 1];
      const base = r[0].clone().add(r[N - 1]).add(q[0]).add(q[N - 1]).multiplyScalar(0.25);
      for (let j = 0; j < N - 1; j++) {
        const want = r[j].clone().add(r[j + 1]).add(q[j]).add(q[j + 1]).multiplyScalar(0.25).sub(base);
        want.y = Math.max(want.y, 1e-3);
        put(c, r[j], r[j + 1], q[j + 1], want); put(c, r[j], q[j + 1], q[j], want);
      }
      put(c, r[N - 1], r[0], q[0], DOWN); put(c, r[N - 1], q[0], q[N - 1], DOWN);
    }
  }
  for (const { c, ring, out: o } of fans) {
    const ctr = ring[0].clone().add(ring[N - 1]).multiplyScalar(0.5);
    const want = new THREE.Vector3(o.x, 0, o.z);
    for (let j = 0; j < N - 1; j++) put(c, ctr, ring[j], ring[j + 1], want);
  }
  const result = new Map();
  for (const [key, pts] of out) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.flatMap((v) => [v.x, v.y, v.z])), 3));
    g.userData.smooth = true;
    result.set(key, g);
  }
  return result;
}
