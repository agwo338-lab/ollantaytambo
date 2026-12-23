// The ground of Machu Picchu's two outworks, the Inca Bridge and Intipunku
// (data/sites/machu-picchu/approaches.json; what stands on it:
// ./parts/approaches.mjs).

import { readFileSync } from 'node:fs';
import { SITE_DATA } from '../../src/shared/config.js';
import { along } from './llaqta/stonework.mjs';
import { noise } from './terraces.mjs';

export const loadApproaches = () => JSON.parse(readFileSync(`${SITE_DATA}/approaches.json`, 'utf8'));
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

const LEDGE = 2.2; // m of level ledge either side of its line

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
    return m + RIBS * Math.min(1, Math.max(0, (m - LEDGE) / 2)) * (0.65 * noise(s * 0.16, k, 81) + 0.35 * noise(s * 0.5, m * 0.3 + k, 82) - 0.5);
  };
  const lift = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    const best = nearest(x, z);
    const w = smooth(best.s / ends) * smooth((L.L - best.s) / ends);
    if (w <= 0) return 0;
    const [h, a, ease] = best.d > 0 ? up : down, d = ribbed(best);
    return w * (seatAt(best) + Math.sign(best.d) * h * smooth((d - LEDGE) / a)) * (1 - smooth((d - LEDGE - a) / ease));
  };
  /** 0..1: how far the faces of the cliff reach at (x, z), their foot and head included. */
  const face = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    const n = nearest(x, z), [, a] = n.d > 0 ? up : down, d = ribbed(n) - LEDGE;
    return smooth(n.s / ends) * smooth((L.L - n.s) / ends) * smooth((d + 0.6) / 0.8) * (1 - smooth((d - a - 1) / (n.d > 0 ? 4 : 16)));
  };
  return { box, lift, face };
}

/** The ground kept open at the outworks, for terrain v2 (../terrain2/index.mjs, roads.open). */
export const openGround = () => Object.values(loadApproaches()).flatMap((a) => (a.open ?? []).map(([x, z, r]) => ({ x, z, r })));
