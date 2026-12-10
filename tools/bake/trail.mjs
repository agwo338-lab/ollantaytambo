// The path from the town up to the storehouses on Pinkuylluna
// (src/shared/params/storehouses.js, STOREHOUSES.trail; the route is a
// choice, research/2026-12-09-storehouses-and-pumatallis.md §1.7).
//
// It leaves the town at the corner of Laris Calle and Sipas K'iklla, crosses
// the field to the foot of the slope, climbs it in a zigzag of stepped legs
// turning on landings to the north gable of P110, and from there runs along
// the contour, nearly level, to the south gable door of P31.
//
// Every piece is a run: a centreline (polyline) with a level along it. The
// path is a bench: its tread at the run's level, cut into the hill on the
// uphill side (a bank of about 52°) and held on the downhill side by a
// battered fieldstone wall wherever the hill falls away. Where a run is
// steep, stones set across it make steps of TR.riser, the earth tread level
// between them. The ground is part of the storehouses' ground patch
// (./parts/storehouses.mjs), which on the lower slope takes over the town's
// coarser ground (TRAIL_TOWN_RECT; ./parts/town.mjs leaves that rectangle
// out and darkens the field path's earth west of it).

import { STOREHOUSES, values } from '../../src/shared/params/index.js';
import { prism } from './temple/stone.mjs';

const TR = values(STOREHOUSES).trail;
const [STAIR_W, PATH_W] = TR.width;
const [WALL, BATTER] = TR.wall;
const R = TR.riser;
const CUT = 1.3; // the uphill bank: rise per metre out from the tread (about 52°)
const FILL = 0.7; // earth fill below the tread where it needs no wall: fall per metre (35°)
const DROP = 0.6; // m: the hill falling further than this below a tread takes a wall
const CAUSEWAY = 1.5; // m: on the uphill side, a wall only where the hill falls this far (a causeway)
const REACH = 7; // m round a run within which it shapes the ground
const LANDING = 1.3; // m: radius of a landing's tread
const CORRIDOR = 6; // m: the landing at P31's gable (the corridors between gable doors are 6-7 m wide)
const BAND = 8; // m: the zigzag keeps within this of its spine
const GMAX = 0.75; // the steepest leg the zigzag ends with

/** Where the path leaves the town (the corner of Laris Calle and Sipas K'iklla) and where it meets the slope. */
export const TRAIL_START = { x: 108.7, z: -96.1 };
export const TRAIL_FOOT = { x: 139, z: -96 };
/**
 * The town ground's rectangle that the storehouse patch takes over, so the
 * stair's bench is drawn at the patch's 0.5 m (its edges lie on the near
 * grid's 7.5 m cells and the town ground's 1 m grid).
 */
export const TRAIL_TOWN_RECT = { x0: 135, x1: 180, z0: -120, z1: -75 };

/** Distance from (x, z) to the field path, the stretch the town ground carries (for its earth). */
export function fieldPathDistance(x, z) {
  const a = TRAIL_START, b = TRAIL_FOOT;
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / l2));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}

const sub = (a, b) => ({ x: a.x - b.x, z: a.z - b.z });
const len2 = (a) => Math.hypot(a.x, a.z);
const unit = (a) => { const l = len2(a); return { x: a.x / l, z: a.z / l }; };

/** A run along `pts` ({x, z}), its level along it `level(s)`, half width `hw`. */
function makeRun(name, pts, hw, levelOf, stepped) {
  const S = [0];
  for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + len2(sub(pts[i], pts[i - 1])));
  const L = S[S.length - 1];
  // Unit normals at the vertices (mitred), pointing left of travel (n = (-dz, dx)).
  const segN = pts.slice(1).map((p, i) => { const d = unit(sub(p, pts[i])); return { x: -d.z, z: d.x }; });
  const N = pts.map((_, i) => {
    const a = segN[Math.max(0, i - 1)], b = segN[Math.min(segN.length - 1, i)];
    const m = unit({ x: a.x + b.x, z: a.z + b.z });
    const k = 1 / Math.max(0.5, m.x * b.x + m.z * b.z);
    return { x: m.x * k, z: m.z * k };
  });
  const at = (s) => {
    const c = Math.min(L, Math.max(0, s));
    let i = 0;
    while (i < S.length - 2 && S[i + 1] < c) i++;
    const t = (c - S[i]) / Math.max(1e-9, S[i + 1] - S[i]);
    return { i, t };
  };
  /** Scene x/z at along s, offset o (left positive). */
  const xz = (s, o = 0) => {
    const { i, t } = at(s);
    const p = { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, z: pts[i].z + (pts[i + 1].z - pts[i].z) * t };
    const n = { x: N[i].x + (N[i + 1].x - N[i].x) * t, z: N[i].z + (N[i + 1].z - N[i].z) * t };
    // Beyond the ends, straight on.
    const over = s < 0 ? s : s > L ? s - L : 0;
    const d = unit(sub(pts[s < 0 ? 1 : pts.length - 1], pts[s < 0 ? 0 : pts.length - 2]));
    return { x: p.x + n.x * o + d.x * over, z: p.z + n.z * o + d.z * over };
  };
  /** Along s and offset d of a point (nearest segment). */
  const local = (x, z) => {
    let best = null;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = S[i + 1] - S[i];
      const u = ((x - a.x) * dx + (z - a.z) * dz) / (l * l);
      const tc = Math.min(1, Math.max(0, u));
      const px = a.x + dx * tc, pz = a.z + dz * tc;
      const dist = Math.hypot(x - px, z - pz);
      if (!best || dist < best.dist) {
        // Past an end, s runs on so the caller can tell; d is the signed
        // distance from the segment's line, left positive.
        const s = i === 0 && u < 0 ? u * l : i + 2 === pts.length && u > 1 ? L + (u - 1) * l : S[i] + tc * l;
        best = { dist, s, d: ((-dz) * (x - a.x) + dx * (z - a.z)) / l };
      }
    }
    return best;
  };
  const run = { name, pts, S, L, hw, xz, local, stepped, level: (s) => levelOf(Math.min(L, Math.max(0, s))) };
  // Risers where the level passes each multiple of R above the start; the
  // tread between two risers is level.
  run.risers = [];
  if (stepped) {
    const y0 = run.level(0);
    let k = 1;
    for (let s = 0; s <= L; s += 0.01) {
      while (run.level(s) >= y0 + k * R - 1e-6) { run.risers.push({ s, y: y0 + k * R }); k++; }
    }
  }
  /** The tread's level at s: stepped where the run has risers. */
  run.tread = (s) => {
    if (!run.risers.length) return run.level(s);
    let y = run.level(0);
    for (const r of run.risers) { if (r.s <= s) y = r.y; else break; }
    return y;
  };
  return run;
}

/** Smoothed and (for a climb) never-falling level along a centreline, pinned to its ends. */
function profile(pts, nat, y0, y1, { climb = true, window = 3 } = {}) {
  const S = [0];
  for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + len2(sub(pts[i], pts[i - 1])));
  const L = S[S.length - 1];
  const n = Math.max(2, Math.ceil(L / 0.25));
  const raw = [];
  for (let k = 0; k <= n; k++) {
    const s = (L * k) / n;
    let i = 0;
    while (i < S.length - 2 && S[i + 1] < s) i++;
    const t = (s - S[i]) / Math.max(1e-9, S[i + 1] - S[i]);
    raw.push(nat(pts[i].x + (pts[i + 1].x - pts[i].x) * t, pts[i].z + (pts[i + 1].z - pts[i].z) * t));
  }
  const w = Math.max(1, Math.round(window / 0.25 / 2));
  let ys = raw.map((_, k) => { let a = 0, c = 0; for (let j = Math.max(0, k - w); j <= Math.min(n, k + w); j++) { a += raw[j]; c++; } return a / c; });
  // Pin the ends.
  const e0 = y0 - ys[0], e1 = y1 - ys[n];
  ys = ys.map((y, k) => y + e0 + (e1 - e0) * (k / n));
  if (climb) { for (let k = 1; k <= n; k++) ys[k] = Math.max(ys[k], ys[k - 1]); ys[n] = y1; for (let k = n - 1; k >= 0; k--) ys[k] = Math.min(ys[k], ys[k + 1]); }
  return (s) => { const f = (Math.min(L, Math.max(0, s)) / L) * n, k = Math.min(n - 1, Math.floor(f)); return ys[k] + (ys[k + 1] - ys[k]) * (f - k); };
}

/**
 * The path, planned on the hillside `nat(x, z)`, to the gables `p1` (P110)
 * and `p3` (P31): { x, z, y } each, the platform's end at its floor.
 */
export function planTrail({ nat, p1, p3 }) {
  const runs = [], landings = [];
  const add = (name, pts, hw, levelOf, stepped) => { const r = makeRun(name, pts, hw, levelOf, stepped); runs.push(r); return r; };

  // The field path: trodden earth on the ground (the town ground carries most of it, unstepped).
  const foot = { ...TRAIL_FOOT, y: nat(TRAIL_FOOT.x, TRAIL_FOOT.z) };
  {
    const pts = [TRAIL_START, foot];
    add('field', pts, PATH_W / 2, profile(pts, nat, nat(TRAIL_START.x, TRAIL_START.z), foot.y, { window: 4 }), false).flat = true;
  }

  // The zigzag from the foot to P110: legs of mean gradient TR.gradient
  // between the edges of a band round the spine, each ending on the
  // hillside; the last goes straight to the gable when it can.
  const corners = [foot];
  {
    const T = p1;
    const v = unit(sub(T, foot)), u = { x: -v.z, z: v.x };
    const along = (q) => (q.x - foot.x) * v.x + (q.z - foot.z) * v.z;
    const vT = along(T);
    let side = 1;
    for (let leg = 0; leg < 14; leg++) {
      const p = corners[corners.length - 1];
      const dT = len2(sub(T, p)), gT = (T.y - p.y) / dT;
      if (gT <= GMAX) { corners.push(T); break; }
      const E = (vv) => ({ x: foot.x + v.x * vv + u.x * side * BAND, z: foot.z + v.z * vv + u.z * side * BAND });
      const f = (vv) => { const e = E(vv); return nat(e.x, e.z) - p.y - TR.gradient * len2(sub(e, p)); };
      let lo = along(p), hi = vT;
      if (f(hi) < 0) { corners.push(T); break; }
      if (f(lo) > 0) lo = Math.max(0, lo - 20);
      for (let it = 0; it < 50; it++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
      const e = E(hi);
      corners.push({ ...e, y: nat(e.x, e.z) });
      side = -side;
    }
    for (let i = 0; i + 1 < corners.length; i++) {
      const a = corners[i], b = corners[i + 1], pts = [a, b];
      add(`leg${i + 1}`, pts, STAIR_W / 2, profile(pts, nat, a.y, b.y), true);
      if (i > 0) landings.push({ c: a, y: a.y, r: LANDING });
    }
    landings.push({ c: T, y: T.y, r: LANDING });
  }

  // Along the contour from P110 to P31: level falling evenly, the centre
  // where the hillside stands at that level, smoothed.
  {
    const A = p1, B = p3;
    const v = unit(sub(B, A)), u = { x: -v.z, z: v.x }, D = len2(sub(B, A));
    const pts = [A];
    const n = Math.ceil(D / 4);
    let prev = 0;
    for (let k = 1; k < n; k++) {
      const vv = (D * k) / n, y = A.y + (B.y - A.y) * (k / n);
      const P = (uu) => ({ x: A.x + v.x * vv + u.x * uu, z: A.z + v.z * vv + u.z * uu });
      // The hill rises one way across the line: find where it stands at y, near the last offset.
      const g = nat(P(prev + 1).x, P(prev + 1).z) - nat(P(prev - 1).x, P(prev - 1).z);
      const dir = g >= 0 ? 1 : -1;
      let lo = prev - 15 * dir, hi = prev + 15 * dir;
      const h = (uu) => { const q = P(uu); return nat(q.x, q.z) - y; };
      if (h(lo) * h(hi) > 0) { pts.push(P(prev)); continue; }
      for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (h(m) * h(lo) > 0) lo = m; else hi = m; }
      prev = (lo + hi) / 2;
      pts.push(P(prev));
    }
    pts.push(B);
    // Smooth the offsets (ends held), so the path bends gently.
    let q = pts;
    for (let pass = 0; pass < 6; pass++) {
      q = q.map((p, i) => (i === 0 || i === q.length - 1 ? p : { x: (q[i - 1].x + 2 * p.x + q[i + 1].x) / 4, z: (q[i - 1].z + 2 * p.z + q[i + 1].z) / 4 }));
    }
    add('contour', q, PATH_W / 2, profile(q, () => 0, A.y, B.y, { climb: false, window: 1 }), false);
    // It ends on a level landing before the gable door, as wide as the flat
    // corridors that link the group's gable doors (Protzen, Figs. 5.14-5.15).
    landings.push({ c: B, y: B.y, r: CORRIDOR / 2 });
  }

  // Which side of each run needs a wall: the downhill side, where the hill
  // there falls more than DROP below the tread, and the other side too
  // where it falls more than CAUSEWAY; elsewhere the tread's edge is an
  // earth fill. Runs of under a metre are dropped, gaps of under a
  // metre closed. The field path lies on the ground and has none.
  const out = (r) => r.hw + WALL * 0.5 + 0.4;
  for (const r of runs) {
    r.walls = {};
    const n = Math.max(1, Math.ceil(r.L / 0.5));
    const need = { 1: [], '-1': [] };
    for (let k = 0; k <= n; k++) {
      const s = (r.L * k) / n;
      const a = r.xz(s, out(r)), b = r.xz(s, -out(r));
      const ya = nat(a.x, a.z), yb = nat(b.x, b.z), down = ya < yb ? 1 : -1;
      // Where the hill falls away on both sides (a causeway) both are walled.
      need[1].push(!r.flat && ya < r.level(s) - (down === 1 ? DROP : CAUSEWAY));
      need[-1].push(!r.flat && yb < r.level(s) - (down === -1 ? DROP : CAUSEWAY));
    }
    const clean = (arr, val, min) => {
      for (let i = 0; i <= n;) {
        if (arr[i] !== val) { i++; continue; }
        let j = i; while (j <= n && arr[j] === val) j++;
        if ((j - i) * (r.L / n) < min && i > 0 && j <= n) for (let k = i; k < j; k++) arr[k] = !val;
        i = j;
      }
    };
    for (const sgn of [1, -1]) {
      clean(need[sgn], false, 1); clean(need[sgn], true, 1);
      r.walls[sgn] = (s) => need[sgn][Math.min(n, Math.max(0, Math.round((s / r.L) * n)))];
    }
  }
  for (const l of landings) {
    const o = l.r + WALL * 0.5 + 0.4;
    l.wallAt = (a) => nat(l.c.x + Math.cos(a) * o, l.c.z + Math.sin(a) * o) < l.y - DROP;
  }

  /**
   * The designed ground at (x, z), or null away from the path: { y, trail }
   * with trail 'tread', 'wall' (under a wall) or 'bank' (cut, or the
   * hillside beside the path).
   */
  const designed = (x, z) => {
    let tread = -Infinity, wallY = -Infinity, cutY = Infinity, fillY = -Infinity, near = false;
    for (const r of runs) {
      const q = r.local(x, z);
      if (q.s < -0.4 || q.s > r.L + 0.4 || Math.abs(q.d) > r.hw + REACH) continue;
      const s = Math.min(r.L, Math.max(0, q.s)), ad = Math.abs(q.d);
      if (r.flat) { if (ad <= r.hw) { near = true; tread = Math.max(tread, nat(x, z)); } continue; }
      near = true;
      if (ad <= r.hw) { tread = Math.max(tread, r.tread(s) - 0.02); continue; }
      const sgn = q.d > 0 ? 1 : -1, walled = r.walls[sgn](s);
      if (walled && ad <= r.hw + WALL) { wallY = Math.max(wallY, r.tread(s) - 0.05); continue; }
      const t = ad - r.hw;
      cutY = Math.min(cutY, r.level(s) + t * CUT);
      if (!walled) fillY = Math.max(fillY, r.tread(s) - 0.02 - t * FILL);
    }
    for (const l of landings) {
      const dx = x - l.c.x, dz = z - l.c.z, rr = Math.hypot(dx, dz);
      if (rr > l.r + REACH) continue;
      near = true;
      if (rr <= l.r) { tread = Math.max(tread, l.y - 0.02); continue; }
      const walled = l.wallAt(Math.atan2(dz, dx));
      if (walled && rr <= l.r + WALL) { wallY = Math.max(wallY, l.y - 0.05); continue; }
      const t = rr - l.r;
      cutY = Math.min(cutY, l.y + t * CUT);
      if (!walled) fillY = Math.max(fillY, l.y - 0.02 - t * FILL);
    }
    if (!near) return null;
    if (tread > -Infinity) return { y: tread, trail: 'tread' };
    if (wallY > -Infinity) return { y: wallY, trail: 'wall' };
    return { y: Math.max(fillY, Math.min(nat(x, z), cutY)), trail: 'bank' };
  };

  /** Rings round the path (scene x/z) for the ground patch. */
  const rings = [];
  for (const r of runs) {
    const o = r.hw + REACH;
    const left = [], right = [];
    for (let s = -1; s <= r.L + 1; s += Math.max(1, r.L / 20)) { left.push(r.xz(s, o)); right.push(r.xz(s, -o)); }
    left.push(r.xz(r.L + 1, o)); right.push(r.xz(r.L + 1, -o));
    rings.push([...left, ...right.reverse()]);
  }

  /**
   * The built path: steps (stone rows at the risers) and retaining walls,
   * as lists of { g, kind } in scene coordinates; `ground(x, z)` is the
   * patch as built, for the walls' feet; `rand()` in 0..1.
   */
  const build = (ground, rand) => {
    const out = [];
    const frameOf = (r, sgn = 1) => (s, o, y) => { const q = r.xz(s, sgn * o); return [q.x, y, q.z]; };
    for (const r of runs) {
      // Steps: each riser a row of two or three stones across the tread,
      // reaching back to the next riser or 0.45 m, whichever is less.
      r.risers.forEach((rs, k) => {
        const next = r.risers[k + 1]?.s ?? r.L;
        const depth = Math.min(0.45, Math.max(0.22, next - rs.s + 0.03));
        const parts = 2 + (rand() < 0.5 ? 1 : 0);
        const cuts = [-r.hw];
        for (let i = 1; i < parts; i++) cuts.push(-r.hw + (2 * r.hw * (i + (rand() - 0.5) * 0.5)) / parts);
        cuts.push(r.hw);
        for (let i = 0; i < parts; i++) {
          const s0 = rs.s + (rand() - 0.5) * 0.05, s1 = rs.s + depth + (rand() - 0.5) * 0.04;
          const o0 = cuts[i] + 0.01, o1 = cuts[i + 1] - 0.01;
          const top = rs.y + (rand() - 0.5) * 0.025;
          const g = prism(s0, s1, { frame: (s, o, y) => frameOf(r)(s, (o0 + o1) / 2 + o, y), foot: () => rs.y - R - 0.25, top: () => top,
            outer: () => (o1 - o0) / 2, inner: () => -(o1 - o0) / 2, step: 1, rise: 1 });
          out.push({ g, kind: 'step', shade: 0.85 + 0.25 * rand() });
        }
      });
      // Retaining walls along each side that needs one, battered, their top
      // at the tread: on a stair one block per tread, so the top steps with it.
      const footAt = (q) => Math.min(ground(q.x, q.z), nat(q.x, q.z));
      for (const sgn of [1, -1]) {
        const n = Math.max(1, Math.ceil(r.L / 0.5));
        let start = null;
        for (let k = 0; k <= n + 1; k++) {
          const s = (r.L * Math.min(k, n)) / n;
          const on = k <= n && r.walls[sgn](s);
          if (on && start === null) start = s;
          if ((!on || k > n) && start !== null) {
            const s0 = Math.max(-0.3, start - 0.3), s1 = Math.min(r.L + 0.3, (r.L * Math.min(k - 1, n)) / n + 0.3);
            start = null;
            if (s1 - s0 < 0.8) continue;
            const foot = (s) => Math.min(footAt(r.xz(s, sgn * (r.hw + WALL + 0.3))), footAt(r.xz(s, sgn * (r.hw + WALL + 0.8)))) - 0.35;
            const shade = 0.9 + 0.12 * rand();
            const cuts = [s0, ...r.risers.map((rs) => rs.s).filter((c) => c > s0 + 0.02 && c < s1 - 0.02), s1];
            for (let i = 0; i + 1 < cuts.length; i++) {
              const a = cuts[i], b = cuts[i + 1], y = r.tread((a + b) / 2) + 0.03;
              const top = r.risers.length ? () => y : (ss) => r.level(ss) + 0.03;
              const g = prism(a, b, { frame: frameOf(r, sgn), foot, top, outer: (ss, yy) => r.hw + WALL + (top(ss) - yy) * BATTER, inner: () => r.hw - 0.05,
                step: r.risers.length ? 1e9 : 0.5, rise: 0.6 });
              out.push({ g, kind: 'wall', shade });
            }
          }
        }
      }
    }
    // Landings: a wall round the downhill side of each.
    for (const l of landings) {
      const n = 36;
      const on = Array.from({ length: n }, (_, k) => l.wallAt((2 * Math.PI * k) / n)
        // not across a run's tread
        && !runs.some((r) => { const q = r.local(l.c.x + Math.cos((2 * Math.PI * k) / n) * (l.r + 0.3), l.c.z + Math.sin((2 * Math.PI * k) / n) * (l.r + 0.3)); return q.s > -0.2 && q.s < r.L + 0.2 && Math.abs(q.d) < r.hw + 0.2; }));
      // Runs of the circle, starting where it is off.
      const first = on.indexOf(false);
      if (first < 0) continue;
      let a0 = null;
      for (let k = 1; k <= n; k++) {
        const i = (first + k) % n;
        if (on[i] && a0 === null) a0 = first + k;
        if ((!on[i] || k === n) && a0 !== null) {
          const a1 = first + k - (on[i] ? 0 : 1);
          const A0 = ((a0 - 0.6) * 2 * Math.PI) / n, A1 = ((a1 + 0.6) * 2 * Math.PI) / n;
          a0 = null;
          // s along the arc of the tread's edge; o out from it.
          const frame = (s, o, y) => { const a = s / l.r; return [l.c.x + Math.cos(a) * (l.r + o), y, l.c.z + Math.sin(a) * (l.r + o)]; };
          const top = () => l.y + 0.05;
          const foot = (s) => { const a = s / l.r, rr = l.r + WALL + 0.4, x = l.c.x + Math.cos(a) * rr, z = l.c.z + Math.sin(a) * rr; return Math.min(ground(x, z), nat(x, z)) - 0.35; };
          const g = prism(A0 * l.r, A1 * l.r, { frame, foot, top, outer: (s, y) => WALL + (l.y + 0.05 - y) * BATTER, inner: () => -0.05, step: 0.5, rise: 0.6 });
          out.push({ g, kind: 'wall', shade: 0.9 + 0.12 * rand() });
        }
      }
    }
    return out;
  };

  /** Within `m` of the path's tread or walls (for keeping plants off it). */
  const near = (x, z, m = 1) => runs.some((r) => { const q = r.local(x, z); return q.s > -m && q.s < r.L + m && Math.abs(q.d) < r.hw + WALL + m; })
    || landings.some((l) => Math.hypot(x - l.c.x, z - l.c.z) < l.r + WALL + m);

  return { runs, landings, designed, rings, build, near, nat };
}

let current = null;
/** The plan the bake built (./parts/storehouses.mjs sets it; vegetation keeps off it). */
export const trailPlan = () => current;
export const setTrailPlan = (p) => { current = p; };
