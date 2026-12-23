// The ground of Machu Picchu's two outworks, the Inca Bridge and Intipunku
// (data/sites/machu-picchu/approaches.json; what stands on it:
// ./parts/approaches.mjs).

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SITE_DATA } from '../../src/shared/config.js';
import { along } from './llaqta/stonework.mjs';
import { localFrame } from './water/shapes.mjs';
import { noise } from './terraces.mjs';

export const loadApproaches = () => JSON.parse(readFileSync(`${SITE_DATA}/approaches.json`, 'utf8'));
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

const VERSION = 3; // of the ground's code here, for the cache of terrain v2's tiles
const LEDGE = [2.2, 0.9]; // m of level ledge either side of its line, downhill and uphill: the rock stands beside the path

const RIBS = 4; // m between the furthest forward and the furthest back of the faces

/** The box round a cliff's ledge and faces, where the ground takes no gullies of its own. */
export const ledgeBox = ({ line, up, down }) => {
  const m = Math.max(up[1], down[1]) + 4, X = line.map((p) => p[0]), Z = line.map((p) => p[1]);
  return { x0: Math.min(...X) - m, x1: Math.max(...X) + m, z0: Math.min(...Z) - m, z1: Math.max(...Z) + m };
};

/**
 * A cliff the elevation model smooths away: along `line` [[x, z, y], …] a
 * ledge at the level y; on one side the hillside rises `up`
 * [height, width, ease] m more than the model's slope, on the other it falls `down`
 * m more; all give way to the model's slope over `ease` m beyond, and along the
 * line over `ends` m at its ends.
 * @param base (x, z) → the model's hillside
 * @param side +1 where the hill rises to the right of the line
 * @returns { box, lift(x, z) } metres to add to the hillside
 */
export function cliff({ line, side, up, down, ends }, base) {
  const L = along(line), reach = Math.max(up[1] + up[2], down[1] + down[2]);
  const box = { x0: Math.min(...line.map((p) => p[0])) - reach, x1: Math.max(...line.map((p) => p[0])) + reach, z0: Math.min(...line.map((p) => p[1])) - reach, z1: Math.max(...line.map((p) => p[1])) + reach };
  /** The nearest point of the line: distance along it, distance from it (positive uphill), and how far the ledge there lies over the model's hillside. */
  const nearest = (x, z) => {
    let best = { q: Infinity };
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], ex = line[i][0] - ax, ez = line[i][1] - az, l2 = ex * ex + ez * ez;
      const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2)), dx = x - ax - ex * t, dz = z - az - ez * t, q = dx * dx + dz * dz;
      if (q < best.q) best = { q, i, t, s: L.S[i - 1] + t * Math.sqrt(l2), d: side * Math.sign(ex * (z - az) - ez * (x - ax)) * Math.sqrt(q) };
    }
    return best;
  };
  const seatAt = ({ i, t }) => { const [ax, az, ay] = line[i - 1], [bx, bz, by] = line[i]; return ay + (by - ay) * t - base(ax + (bx - ax) * t, az + (bz - az) * t); };
  // The faces stand forward and back in ribs and clefts along the line, the
  // more the further from the ledge; |d| read so much nearer or further out.
  const ribbed = ({ s, d }) => {
    const m = Math.abs(d), k = d > 0 ? 0 : 7;
    return m + RIBS * Math.min(1, Math.max(0, (m - LEDGE[+(d > 0)]) / 2)) * (0.65 * noise(s * 0.16, k, 81) + 0.35 * noise(s * 0.5, m * 0.3 + k, 82) - 0.5);
  };
  const lift = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    const best = nearest(x, z);
    const w = smooth(best.s / ends) * smooth((L.L - best.s) / ends);
    if (w <= 0) return 0;
    const [h, a, ease] = best.d > 0 ? up : down, d = ribbed(best) - LEDGE[+(best.d > 0)], t = Math.min(1, Math.max(0, d / a));
    // (Uphill steepest at the foot, rounding off at the head.)
    return w * (seatAt(best) + (best.d > 0 ? h * (1 - (1 - t) ** 2) : -h * smooth(t))) * (1 - smooth((d - a) / ease));
  };
  /** 0..1: how far the faces of the cliff reach at (x, z), their foot and head included. */
  const face = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    const n = nearest(x, z), [, a] = n.d > 0 ? up : down, d = ribbed(n) - LEDGE[+(n.d > 0)];
    return smooth(n.s / ends) * smooth((L.L - n.s) / ends) * smooth(n.d > 0 ? (n.d - 0.5) / 0.7 : (d + 0.6) / 0.8) * (1 - smooth((d - a - 1) / (n.d > 0 ? 4 : 16)));
  };
  return { box, lift, face };
}

/** The floor's level at (u, w) of Intipunku's frame, roughly, for the hillside to be drawn towards: down to the road in front, up the terraces behind. */
const saddle = (u, w) => -0.5 + 0.47 * smooth((-u - 11) / 0.8) * smooth((w - 0.8) / 0.8) + 0.55 * Math.max(0, -u - 8) * smooth((2.4 - w) / 3) + 1.4 * smooth((2.3 - u) / 2) * smooth((0.6 - w) / 2) * smooth((w + 9.5) / 1.5) - 1.73 * smooth((-w - 6) / 2.5) * smooth((u + 0.5) / 2 + smooth((-w - 9) / 2));

/**
 * Intipunku's saddle, which the elevation model smooths into a rounded spur:
 * the hillside drawn to the floor's level under the works, giving way to the
 * model's over `fade` m, and beyond the far end the crag that closes the pass.
 * @returns { box, lift(x, z), face(x, z) } as cliff()
 */
export function pass(I, base) {
  const F = localFrame({ x: I.origin[0], z: I.origin[1] }, I.bearing), U = [-18, 14], W = [-13, 7], c = F.xz(...I.crag.at), R = I.crag.r;
  const m = 20 + I.fade, box = { x0: F.xz(0, 0).x - m, x1: F.xz(0, 0).x + m, z0: F.xz(0, 0).z - m, z1: F.xz(0, 0).z + m };
  const bump = (x, z) => { const d = Math.hypot(x - c.x, z - c.z) + 5 * (noise(x * 0.17, z * 0.17, 83) - 0.5); return Math.min(1, 1.5 * smooth(1 - d / R)) * (0.86 + 0.28 * noise(x * 0.3, z * 0.3, 84)); };
  const lift = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    const { u, v: w } = F.uv(x, z), cu = Math.min(U[1], Math.max(U[0], u)), cw = Math.min(W[1], Math.max(W[0], w)), d = Math.hypot(u - cu, w - cw);
    return smooth(1 - d / I.fade) * (I.floor + saddle(cu, cw) - base(x, z)) + I.crag.h * bump(x, z);
  };
  return { box, lift, face: (x, z) => 0.75 * smooth((bump(x, z) - 0.12) / 0.25) };
}

const inside = ([a, b], [c, d], u, w, m) => u > Math.min(a, b) - m && u < Math.max(a, b) + m && w > Math.min(c, d) - m && w < Math.max(c, d) + m;
const UNDER = 0.7; // m the ground lies under a floor laid on it
const CELL = 1.5; // m: the ground's grid, across its cells

/**
 * The ground under the outworks: at Intipunku below its floors, by CELL m
 * from a lower one below that, so that no triangle of the ground's grid shows
 * at a wall's foot; at the bridge the foot of the facing, and under the path
 * on it.
 * @param road the bridge road as planned (./road.mjs), with its gap
 * @returns { designed(x, z, L): the level there, L being the roads' own; top(x, z) }
 */
export function outworks({ road, nat }) {
  const D = loadApproaches(), I = D.intipunku, F = localFrame({ x: I.origin[0], z: I.origin[1] }, I.bearing), B = facing(road, D.bridge.facing);
  const o = F.xz(0, 0), at = road.xz((road.gap.s0 + road.gap.s1) / 2);
  const designed = (x, z, L) => {
    if (Math.hypot(x - o.x, z - o.z) < 32) {
      const { u, v: w } = F.uv(x, z);
      let y = Infinity;
      if (I.zones.some((q) => inside(q.u, q.w, u, w, 0))) for (const q of I.zones) if (inside(q.u, q.w, u, w, CELL)) y = Math.min(y, q.y);
      if (y < Infinity) return { y: I.floor + y - UNDER, kind: 'wall' };
    }
    if (Math.hypot(x - at.x, z - at.z) < 40) {
      const q = B.under(x, z);
      if (q !== null) return { y: Math.min(q, L?.y ?? nat(x, z), nat(x, z)), kind: 'gap' };
    }
    return L;
  };
  /** The surface laid over the ground at (x, z), a floor, a wall's head or the path on the facing, where the ground's light is taken; null elsewhere. */
  const top = (x, z) => {
    if (Math.hypot(x - o.x, z - o.z) < 32) {
      const { u, v: w } = F.uv(x, z);
      let y = null;
      for (const q of I.zones) if (inside(q.u, q.w, u, w, 0.4)) y = Math.max(y ?? -Infinity, q.y);
      for (const q of I.walls) if (inside(q.u, q.w, u, w, 0.4)) y = Math.max(y ?? -Infinity, q.y[1]);
      return y === null ? null : I.floor + y;
    }
    if (Math.hypot(x - at.x, z - at.z) < 40) for (const q of road.locals(x, z)) {
      const d = q.d * B.side;
      if (q.s > B.s0 - 1 && q.s < B.s1 + 1 && d > -2.2 && d < 2.4) return road.profile.level(Math.min(road.L, Math.max(0, q.s))) + 0.1;
    }
    return null;
  };
  return { designed, facing: B, frame: F, top };
}

/**
 * The facing that carries the bridge road past the gap: from `before` m short
 * of it to `after` m beyond, `height` m high at the gap and `ends` at its
 * ends; its face `out(y)` m from the road's middle on the downhill side.
 */
export function facing(road, P) {
  const g = road.gap, s0 = Math.max(0, g.s0 - P.before), s1 = Math.min(road.L, g.s1 + P.after), side = -road.profile.upAt((g.s0 + g.s1) / 2);
  const level = (s) => road.profile.level(Math.min(road.L, Math.max(0, s)));
  const height = (s) => { const t = s < g.s0 ? (s - s0) / (g.s0 - s0) : s > g.s1 ? (s1 - s) / (s1 - g.s1) : 1; return P.ends + (P.height - P.ends) * smooth(t * 1.25); };
  const HEAD = road.hw + 0.32, LEAN = 0.045;
  const out = (s, y) => HEAD + LEAN * Math.max(0, level(s) - y);
  const under = (x, z) => {
    let y = null;
    for (const q of road.locals(x, z)) {
      if (q.s < s0 + 0.6 || q.s > s1 - 0.6) continue;
      const d = q.d * side; // downhill
      if (d < 0.2 || d > 9) continue; // (the path's bed runs on to the wall, so that no gap opens uphill)
      const v = level(q.s) - height(q.s) - 0.3 * Math.max(0, d - 2);
      y = y === null ? v : Math.min(y, v);
    }
    return y;
  };
  return { s0, s1, side, level, height, out, under };
}

/** The ground kept open at the outworks, for terrain v2 (../terrain2/index.mjs, roads.open): the discs' keys carry the data, so that the tiles follow it. */
export const openGround = () => {
  const D = loadApproaches(), key = [VERSION, createHash('sha256').update(JSON.stringify(D)).digest('hex').slice(0, 12)];
  return Object.values(D).flatMap((a) => (a.open ?? []).map(([x, z, r]) => ({ x, z, r, key })));
};
