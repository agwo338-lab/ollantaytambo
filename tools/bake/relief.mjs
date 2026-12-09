// Relief below the elevation model's grid. Copernicus GLO-30 samples the
// ground every 30 m, so on the valley's flanks it draws smooth humps where
// the slopes are ribbed with spurs and cut by gullies, and crests that read
// as soft swells against the sky. Here steep ground takes a ridged fractal
// height field of zero mean (wavelengths and amplitude in
// src/shared/params/terrain.js, relief; a modelling choice), so that the
// surface keeps the measured heights on average and gains crests and
// furrows at the scale the grid cannot carry. Level ground (fields, the
// town's fan, the river flats) is left as measured, and so is a margin round
// the town and round the edge of the near-terrain region, where it meets the
// coarse mesh.

import { valueNoise } from './landcover.mjs';
import { TERRAIN, values } from '../../src/shared/params/index.js';

const R = values(TERRAIN).relief;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Ridged fractal noise, zero mean, about ±1: sharp crests, rounded hollows. */
function ridged(x, z) {
  let sum = 0, norm = 0, k = 0;
  for (let w = R.waves[1]; w >= R.waves[0] - 1e-6; w /= 2, k++) {
    const weight = Math.sqrt(w / R.waves[1]);
    const n = valueNoise(x / w + k * 13.7, z / w - k * 7.9, 101 + k);
    const r = 1 - Math.abs(n);
    sum += weight * (r * r - 0.42);
    norm += weight;
  }
  return (2.2 * sum) / norm;
}

/**
 * @param base the ground ({ heightAt, normalAt, touches })
 * @param hf the measured height field, for steepness
 * @param region { x0, x1, z0, z1 }: where relief may go (the near terrain)
 * @param keep [{ x0, x1, z0, z1 }]: areas left as measured (the town)
 * @param flat optional (x, z) => 0..1: how far the ground is held level
 *   there (surface edits; ../ground.mjs), which keeps the relief off it
 */
export function relief(base, hf, region, keep = [], flat = () => 0) {
  const amp = (x, z) => {
    const d = 30;
    const gx = (hf.heightAt(x + d, z) - hf.heightAt(x - d, z)) / (2 * d);
    const gz = (hf.heightAt(x, z + d) - hf.heightAt(x, z - d)) / (2 * d);
    let a = R.amplitude * smooth(R.steep[0], R.steep[1], Math.hypot(gx, gz));
    a *= smooth(0, R.margin, Math.min(x - region.x0, region.x1 - x, z - region.z0, region.z1 - z));
    for (const k of keep) a *= smooth(0, R.townMargin, Math.max(k.x0 - x, x - k.x1, k.z0 - z, z - k.z1));
    return a > 0 ? a * (1 - flat(x, z)) : a;
  };
  const extra = (x, z) => { const a = amp(x, z); return a > 0 ? a * ridged(x, z) : 0; };
  const heightAt = (x, z) => base.heightAt(x, z) + extra(x, z);
  const touches = (x, z) => base.touches(x, z) || amp(x, z) > 0;
  const normalAt = (x, z) => {
    if (!(amp(x, z) > 0)) return base.normalAt(x, z);
    const e = 1.5;
    const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
    const dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  };
  return { ...base, heightAt, normalAt, touches };
}
