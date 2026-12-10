// The path from the town up to the storehouses on Pinkuylluna
// (src/shared/params/sites/ollantaytambo/storehouses.js, STOREHOUSES.trail; the route is a
// choice, research/ollantaytambo/2026-12-09-storehouses-and-pumatallis.md §1.7).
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
const [WALL, BATTER, WALL_HIGH] = TR.wall;
const [GMEAN, GMAX] = TR.gradient;
const [FLANK_H, FLANK_T] = TR.flanking;
const DRAIN = TR.drain;
const R = TR.riser;
const CUT = 1.3; // the uphill bank: rise per metre out from the tread (about 52°)
const FILL = 0.7; // earth fill below the tread where it needs no wall: fall per metre (35°)
const DROP = 0.6; // m: the hill falling further than this below a tread takes a wall
const CAUSEWAY = 1.5; // m: on the uphill side, a wall only where the hill falls this far (a causeway)
const REACH = 7; // m round a run within which it shapes the ground
const LANDING = STAIR_W / 2 + TR.landing; // m: half the side of a landing's square tread
const LIP = 0.07; // m: the stone lip between the tread and the drain channel
const CORRIDOR = 6; // m: the landing at P31's gable (the corridors between gable doors are 6-7 m wide)
const BAND = 8; // m: the zigzag keeps within this of its spine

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
 * A climb's level along a straight run, piecewise linear between knots
 * about FLIGHT apart: the smoothed hillside at the knots, pinned to the ends
 * and never falling, each piece between GMEAN/4 and GMAX where it can be.
 */
const FLIGHT = 9;
function flights(pts, nat, y0, y1) {
  const smoothed = profile(pts, nat, y0, y1, { window: 6 });
  const L = len2(sub(pts[pts.length - 1], pts[0]));
  const n = Math.max(1, Math.round(L / FLIGHT));
  const S = Array.from({ length: n + 1 }, (_, k) => (L * k) / n);
  const Y = S.map((s) => smoothed(s));
  Y[0] = y0; Y[n] = y1;
  // Keep each piece within the gradients a stair can take, as far as the ends allow.
  for (let pass = 0; pass < 8; pass++) {
    for (let k = 1; k < n; k++) {
      const lo = Math.max(Y[k - 1] + (GMEAN / 4) * (S[k] - S[k - 1]), Y[k + 1] - GMAX * (S[k + 1] - S[k]));
      const hi = Math.min(Y[k - 1] + GMAX * (S[k] - S[k - 1]), Y[k + 1] - (GMEAN / 4) * (S[k + 1] - S[k]));
      if (lo <= hi) Y[k] = Math.min(hi, Math.max(lo, Y[k]));
    }
  }
  return (s) => {
    const c = Math.min(L, Math.max(0, s)), k = Math.min(n - 1, Math.floor((c / L) * n));
    return Y[k] + ((Y[k + 1] - Y[k]) * (c - S[k])) / (S[k + 1] - S[k]);
  };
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
      const f = (vv) => { const e = E(vv); return nat(e.x, e.z) - p.y - GMEAN * len2(sub(e, p)); };
      let lo = along(p), hi = vT;
      if (f(hi) < 0) {
        // Too little room for a full leg: one more turn, wherever on either
        // edge of the band it brings both flights least steep.
        let best = null;
        for (const sd of [side, -side]) {
          for (let vv = along(p) - 20; vv <= vT + 10; vv += 0.5) {
            const e = { x: foot.x + v.x * vv + u.x * sd * BAND, z: foot.z + v.z * vv + u.z * sd * BAND };
            const y = nat(e.x, e.z), g = Math.max((y - p.y) / len2(sub(e, p)), (T.y - y) / len2(sub(T, e)));
            if (y > p.y && y < T.y && (!best || g < best.g)) best = { e: { ...e, y }, g };
          }
        }
        if (best && best.g < gT) corners.push(best.e);
        corners.push(T);
        break;
      }
      if (f(lo) > 0) lo = Math.max(0, lo - 20);
      for (let it = 0; it < 50; it++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
      const e = E(hi);
      corners.push({ ...e, y: nat(e.x, e.z) });
      side = -side;
    }
    // Each leg in flights of about 9 m, each at one gradient so its steps
    // are even, following the hill from flight to flight; the bench's cut
    // and fill take up the rest.
    for (let i = 0; i + 1 < corners.length; i++) {
      const a = corners[i], b = corners[i + 1], pts = [a, b];
      add(`leg${i + 1}`, pts, STAIR_W / 2, flights(pts, nat, a.y, b.y), true);
      if (i > 0) landings.push({ c: a, y: a.y, h: LANDING, u: unit(sub(a, corners[i - 1])) });
    }
    landings.push({ c: T, y: T.y, h: LANDING, u: T.axis ?? v });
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
    landings.push({ c: B, y: B.y, h: CORRIDOR / 2, u: B.axis ?? v });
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
  // Landings: square treads, their sides along u and v; a wall on each side
  // where the hill falls away, except where a run crosses it.
  const onTread = (x, z, m) => runs.some((r) => { const q = r.local(x, z); return q.s > -0.2 && q.s < r.L + 0.2 && Math.abs(q.d) < r.hw + m; });
  for (const l of landings) {
    const u = l.u, v = { x: -u.z, z: u.x };
    l.local = (x, z) => { const dx = x - l.c.x, dz = z - l.c.z; return { a: dx * u.x + dz * u.z, b: dx * v.x + dz * v.z }; };
    // Sides: outward normal n, tangent t; s along the side from -h to h.
    l.sides = [[u, v], [{ x: -u.x, z: -u.z }, v], [v, u], [{ x: -v.x, z: -v.z }, u]].map(([n, t]) => {
      const at = (s, o) => ({ x: l.c.x + n.x * (l.h + o) + t.x * s, z: l.c.z + n.z * (l.h + o) + t.z * s });
      const k = Math.ceil((2 * l.h) / 0.25);
      const need = Array.from({ length: k + 1 }, (_, i) => {
        const s = -l.h + (2 * l.h * i) / k, q = at(s, WALL * 0.5 + 0.4), e = at(s, 0.05);
        return nat(q.x, q.z) < l.y - DROP && !onTread(e.x, e.z, 0.1);
      });
      return { n, t, at, need: (s) => need[Math.min(k, Math.max(0, Math.round(((s + l.h) / (2 * l.h)) * k)))], k };
    });
    /** Distance out from the tread (0 inside) and the side it is beyond. */
    l.out = (x, z) => {
      const { a, b } = l.local(x, z), da = Math.abs(a) - l.h, db = Math.abs(b) - l.h;
      if (da >= db) return { t: Math.max(0, da), side: l.sides[a >= 0 ? 0 : 1], s: b };
      return { t: Math.max(0, db), side: l.sides[b >= 0 ? 2 : 3], s: a };
    };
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
      const { t, side, s } = l.out(x, z);
      if (t > REACH) continue;
      near = true;
      if (t <= 0) { tread = Math.max(tread, l.y - 0.02); continue; }
      const walled = side.need(s);
      if (walled && t <= WALL) { wallY = Math.max(wallY, l.y - 0.05); continue; }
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

  // The uphill side of each run, where its drain runs.
  for (const r of runs) {
    let sum = 0;
    for (let s = 0; s <= r.L; s += 1) { const a = r.xz(s, r.hw + 1), b = r.xz(s, -r.hw - 1); sum += nat(a.x, a.z) - nat(b.x, b.z); }
    r.up = sum >= 0 ? 1 : -1;
  }

  /**
   * The built path, as lists of { g, kind, shade } in scene coordinates
   * (kind 'step', 'wall' or 'dark' for the mouth of a culvert):
   * `ground(x, z)` is the patch as built, for feet; `rand()` in 0..1.
   */
  const build = (ground, rand) => {
    const out = [];
    const frameOf = (r, sgn = 1) => (s, o, y) => { const q = r.xz(s, sgn * o); return [q.x, y, q.z]; };
    const footAt = (q) => Math.min(ground(q.x, q.z), nat(q.x, q.z));
    /** A block across a run from offset o0 to o1 (towards `sgn`), along s0..s1, between foot and top. */
    const block = (r, sgn, s0, s1, o0, o1, foot, top, step = 1e9) => prism(s0, s1, {
      frame: (s, o, y) => frameOf(r, sgn)(s, (o0 + o1) / 2 + o, y), foot, top,
      outer: () => (o1 - o0) / 2, inner: () => -(o1 - o0) / 2, step, rise: 1 });
    for (const r of runs) {
      if (r.flat) {
        // Across the field, a low wall either side.
        for (const sgn of [1, -1]) {
          const mid = (s) => { const q = r.xz(s, sgn * (r.hw + FLANK_T / 2)); return ground(q.x, q.z); };
          const g = block(r, sgn, 1.5, r.L - 0.3, r.hw, r.hw + FLANK_T, (s) => mid(s) - 0.2, (s) => mid(s) + FLANK_H, 0.6);
          out.push({ g, kind: 'wall', shade: 0.9 + 0.1 * rand() });
        }
        continue;
      }
      const up = r.up, edge = r.hw - DRAIN - LIP; // the steps reach from the downhill edge to the drain's lip
      // Steps: one or two long stones a riser, reaching back to the next
      // riser or 0.45 m, whichever is less.
      r.risers.forEach((rs, k) => {
        const next = r.risers[k + 1]?.s ?? r.L;
        const depth = Math.min(0.45, Math.max(0.22, next - rs.s + 0.03));
        const parts = rand() < 0.5 ? 1 : 2;
        const cuts = [-r.hw];
        if (parts === 2) cuts.push(-r.hw + (r.hw + edge) * (0.35 + 0.3 * rand()));
        cuts.push(edge);
        for (let i = 0; i < parts; i++) {
          const s0 = rs.s + (rand() - 0.5) * 0.04, s1 = rs.s + depth + (rand() - 0.5) * 0.04;
          const top = rs.y + (rand() - 0.5) * 0.02;
          const g = block(r, -up, s0, s1, -cuts[i + 1] + 0.01, -cuts[i] - 0.01, () => rs.y - R - 0.25, () => top);
          out.push({ g, kind: 'step', shade: 0.85 + 0.25 * rand() });
        }
      });
      // The drain: a stone lip and a slab bed along the uphill edge, stepping
      // with the treads on a stair, falling with the path along the contour.
      const pieces = r.risers.length ? [0, ...r.risers.map((rs) => rs.s), r.L] : Array.from({ length: Math.ceil(r.L) + 1 }, (_, i) => Math.min(r.L, i));
      for (let i = 0; i + 1 < pieces.length; i++) {
        const s0 = pieces[i], s1 = pieces[i + 1];
        if (s1 - s0 < 0.05) continue;
        const y = r.risers.length ? r.tread((s0 + s1) / 2) : null;
        const lvl = (s) => (y ?? r.level(s));
        out.push({ g: block(r, up, s0, s1, edge, edge + LIP, (s) => lvl(s) - 0.15, (s) => lvl(s) + 0.07, 0.5), kind: 'step', shade: 0.95 });
        out.push({ g: block(r, up, s0, s1, edge + LIP, r.hw + 0.02, (s) => lvl(s) - 0.12, (s) => lvl(s) - 0.005, 0.5), kind: 'step', shade: 0.8 });
      }
      // Retaining walls along each side that needs one, battered, their top
      // at the tread: on a stair one block per tread, so the top steps with
      // it; thicker where they stand high.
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
            const shade = 0.9 + 0.12 * rand();
            const foot = (s) => Math.min(footAt(r.xz(s, sgn * (r.hw + WALL + 0.3))), footAt(r.xz(s, sgn * (r.hw + WALL + 0.8)))) - 0.35;
            // The face is battered from the run's smooth level, not each block's
            // stepped top, so the blocks of a stair wall share one face.
            const ref = (s) => r.level(s) + 0.03;
            const extra = (s) => (WALL_HIGH - WALL) * Math.min(1, Math.max(0, ref(s) - foot(s) - 1.5));
            const face = (s, y) => r.hw + WALL + extra(s) + (ref(s) - y) * BATTER; // the outer face's offset
            const cuts = [s0, ...r.risers.map((rs) => rs.s).filter((c) => c > s0 + 0.02 && c < s1 - 0.02), s1];
            for (let i = 0; i + 1 < cuts.length; i++) {
              const a = cuts[i], b = cuts[i + 1], y = r.tread((a + b) / 2) + 0.03;
              const top = r.risers.length ? () => y : (ss) => r.level(ss) + 0.03;
              const g = prism(a, b, { frame: frameOf(r, sgn), foot, top, outer: (ss, yy) => face(ss, yy), inner: () => r.hw - 0.05,
                step: r.risers.length ? 1e9 : 0.5, rise: 0.6 });
              out.push({ g, kind: 'wall', shade });
            }
            // Spouts: where the downhill wall ends at a flight's foot, and every
            // 15 m along it, a stone projecting below its top.
            if (sgn !== up) {
              const at = [];
              for (let ss = s1 - 0.6; ss > s0 + 0.3; ss -= 15) at.push(ss);
              for (const ss of at) {
                const top = (r.risers.length ? r.tread(ss) : r.level(ss)) + 0.03, f = face(ss, top - 0.25);
                out.push({ g: block(r, sgn, ss - 0.08, ss + 0.08, f - 0.1, f + 0.3, () => top - 0.32, () => top - 0.2), kind: 'wall', shade: 1.0 });
              }
            }
          }
        }
      }
      // A culvert under a causeway: where both sides are walled, at the
      // lowest ground, a dark mouth under a lintel in each face.
      let best = null;
      for (let ss = 0.5; ss < r.L - 0.5; ss += 0.25) {
        if (!r.walls[1](ss) || !r.walls[-1](ss)) continue;
        const a = r.xz(ss, r.hw + WALL + 0.6), b = r.xz(ss, -(r.hw + WALL + 0.6));
        const low = Math.min(ground(a.x, a.z), ground(b.x, b.z));
        if (!best || low < best.low) best = { s: ss, low };
      }
      if (best) {
        for (const sgn of [1, -1]) {
          const q = r.xz(best.s, sgn * (r.hw + WALL + 0.6)), y0 = Math.min(ground(q.x, q.z), nat(q.x, q.z)) + 0.02, y1 = y0 + 0.4;
          const top = r.level(best.s) + 0.03, f = (y) => r.hw + WALL + (top - y) * BATTER;
          out.push({ g: block(r, sgn, best.s - 0.2, best.s + 0.2, f(y0) - 0.02, f(y0) + 0.03, () => y0, () => y1), kind: 'dark', shade: 1 });
          out.push({ g: block(r, sgn, best.s - 0.38, best.s + 0.38, f(y1) - 0.1, f(y1) + 0.08, () => y1, () => y1 + 0.16), kind: 'wall', shade: 1.05 });
        }
      }
    }
    // Landings: a wall along each side of the square where it needs one.
    for (const l of landings) {
      for (const side of l.sides) {
        const { n: nrm, t, at } = side;
        let s0 = null;
        const k = side.k;
        for (let i = 0; i <= k + 1; i++) {
          const s = -l.h + (2 * l.h * Math.min(i, k)) / k;
          const on = i <= k && side.need(s);
          if (on && s0 === null) s0 = s;
          if ((!on || i > k) && s0 !== null) {
            const a = s0 - WALL, b = Math.min(l.h, -l.h + (2 * l.h * Math.min(i - 1, k)) / k) + WALL;
            s0 = null;
            if (b - a < 0.6) continue;
            const frame = (s, o, y) => { const q = at(s, o); return [q.x, y, q.z]; };
            const top = () => l.y + 0.03;
            const foot = (s) => { const q = at(s, WALL + 0.4); return Math.min(ground(q.x, q.z), nat(q.x, q.z)) - 0.35; };
            const g = prism(a, b, { frame, foot, top, outer: (s, y) => WALL + (l.y + 0.03 - y) * BATTER, inner: () => -0.05, step: 0.5, rise: 0.6 });
            out.push({ g, kind: 'wall', shade: 0.9 + 0.12 * rand() });
          }
        }
      }
    }
    return out;
  };

  /** Within `m` of the path's tread or walls (for keeping plants off it). */
  const near = (x, z, m = 1) => runs.some((r) => { const q = r.local(x, z); return q.s > -m && q.s < r.L + m && Math.abs(q.d) < r.hw + WALL + m; })
    || landings.some((l) => l.out(x, z).t < WALL + m);

  return { runs, landings, designed, rings, build, near, nat };
}

let current = null;
/** The plan the bake built (./parts/storehouses.mjs sets it; vegetation keeps off it). */
export const trailPlan = () => current;
export const setTrailPlan = (p) => { current = p; };
