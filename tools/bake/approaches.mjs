// The ground of Machu Picchu's two outworks, the Inca Bridge and Intipunku
// (data/sites/machu-picchu/approaches.json; what stands on it:
// ./parts/approaches.mjs).

import { readFileSync } from 'node:fs';
import { SITE_DATA } from '../../src/shared/config.js';
import { along } from './llaqta/stonework.mjs';

export const loadApproaches = () => JSON.parse(readFileSync(`${SITE_DATA}/approaches.json`, 'utf8'));
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

const LEDGE = 0.7; // m of level ledge either side of its line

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
  const lift = (x, z) => {
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return 0;
    // The nearest point of the line, and the distance from it, positive uphill.
    let best = { q: Infinity }, seat = 0;
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], ex = line[i][0] - ax, ez = line[i][1] - az, l2 = ex * ex + ez * ez;
      const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2)), dx = x - ax - ex * t, dz = z - az - ez * t, q = dx * dx + dz * dz;
      if (q < best.q) {
        best = { q, s: L.S[i - 1] + t * Math.sqrt(l2), d: side * Math.sign(ex * (z - az) - ez * (x - ax)) * Math.sqrt(q) };
        seat = line[i - 1][2] + (line[i][2] - line[i - 1][2]) * t - base(ax + ex * t, az + ez * t);
      }
    }
    const w = smooth(best.s / ends) * smooth((L.L - best.s) / ends);
    if (w <= 0) return 0;
    const [h, a, ease] = best.d > 0 ? up : down, d = Math.abs(best.d);
    return w * (seat + Math.sign(best.d) * h * smooth((d - LEDGE) / a)) * (1 - smooth((d - LEDGE - a) / ease));
  };
  return { box, lift };
}
