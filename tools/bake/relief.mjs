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
//
// Gullies come first: channels cut where water gathers (./drainage.mjs),
// which give the slope its grain down the fall line. The ridged noise then
// only roughens what is left, at a lower amplitude.

import { valueNoise } from './landcover.mjs';
import { drainage } from './drainage.mjs';
import { TERRAIN, values } from '../../src/shared/params/index.js';

const R = values(TERRAIN).relief;
const D = values(TERRAIN).drainage;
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

const outOf = (k, x, z) => (k.out ? k.out(x, z) : Math.max(k.x0 - x, x - k.x1, k.z0 - z, z - k.z1));

/**
 * @param base the ground ({ heightAt, normalAt, touches })
 * @param hf the measured height field, for steepness
 * @param region { x0, x1, z0, z1 }: where relief may go (the near terrain)
 * @param keep [{ x0, x1, z0, z1 } or { out(x, z) }]: areas left as measured (the town): a box, or how far a point lies outside it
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
    for (const k of keep) a *= smooth(0, R.townMargin, outOf(k, x, z));
    return a > 0 ? a * (1 - flat(x, z)) : a;
  };
  // The measured surface, interpolated bicubically through the 30 m nodes
  // (Catmull-Rom) instead of on its triangles, where the relief may go: the
  // triangles fold the slopes into facets 30 m across.
  const mask = (x, z) => {
    let a = smooth(0, R.margin, Math.min(x - region.x0, region.x1 - x, z - region.z0, region.z1 - z));
    for (const k of keep) a *= smooth(0, R.townMargin, outOf(k, x, z));
    return a > 0 ? a * (1 - flat(x, z)) : 0;
  };
  const bend = (x, z) => { const m = mask(x, z); return m > 0 ? m * (bicubic(hf, x, z) - hf.heightAt(x, z)) : 0; };
  const smoothed = (x, z) => base.heightAt(x, z) + bend(x, z);

  // The gullies, on a grid of the region's own spacing.
  const step = region.step ?? 7.5;
  const grid = { x0: region.x0, z0: region.z0, step, nx: Math.round((region.x1 - region.x0) / step) + 1, nz: Math.round((region.z1 - region.z0) / step) + 1 };
  const t0 = Date.now();
  const gullies = drainage(smoothed, grid, (x, z) => Math.max(0, amp(x, z)) / R.amplitude, D);
  console.log(`Relief: gullies over ${grid.nx}×${grid.nz} cells in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const cut = (x, z) => gullies.sample(gullies.offset, x, z);
  const extra = (x, z) => { const a = amp(x, z); return bend(x, z) + cut(x, z) + (a > 0 ? a * ridged(x, z) : 0); };
  const heightAt = (x, z) => base.heightAt(x, z) + extra(x, z);
  const touches = (x, z) => base.touches(x, z) || mask(x, z) > 0;
  const normalAt = (x, z) => {
    if (!(mask(x, z) > 0)) return base.normalAt(x, z);
    const e = 1.5;
    const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
    const dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  };
  // drained: log10 of the area (m²) that drains through (x, z), for the
  // ground cover (wet gully floors).
  return { ...base, heightAt, normalAt, touches, drained: (x, z) => gullies.sample(gullies.area, x, z) };
}

/** Catmull-Rom bicubic interpolation through the height field's nodes. */
function bicubic(hf, x, z) {
  const fx = (x - hf.x0) / hf.spacing, fz = (z - hf.z0) / hf.spacing;
  const c = Math.min(hf.n - 3, Math.max(1, Math.floor(fx))), r = Math.min(hf.rows - 3, Math.max(1, Math.floor(fz)));
  const u = fx - c, v = fz - r;
  const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  const row = (rr) => cr(hf.at(c - 1, rr), hf.at(c, rr), hf.at(c + 1, rr), hf.at(c + 2, rr), u);
  return cr(row(r - 1), row(r), row(r + 1), row(r + 2), v);
}
