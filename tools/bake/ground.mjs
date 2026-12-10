// The edited ground: the elevation model with the feature layers' `surface`
// edits applied (data/sites/<site>/features/README.md, stage 1). Every part that stands on
// the ground near the town samples this, never the raw HeightField, so
// walls, plants and the ground meshes agree. The coarse terrain mesh keeps
// the raw model; edits must therefore lie inside the near-terrain region,
// clear of its border.

import { inRing, ringDistance } from './features.mjs';

const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const inBox = (b, x, z) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;

/**
 * @param hf the terrain HeightField
 * @param edits loadFeatures().surfaceEdits: [{ feature, level?, offset, blend, box }]
 *   applied in order. Inside the polygon the ground is set to `level` (or
 *   moved by `offset`); outside it the edit fades out over `blend` metres.
 * @param region { x0, x1, z0, z1 } that edits (with their blend) must lie in.
 * @returns { heightAt(x, z), normalAt(x, z), touches(x, z), levelWeight(x, z) }:
 *   levelWeight is how far (0..1) edits that set a `level` hold the ground
 *   there, so that finer relief can keep off levelled ground.
 */
export function editGround(hf, edits, region) {
  for (const e of edits) {
    if (e.box.x0 < region.x0 || e.box.x1 > region.x1 || e.box.z0 < region.z0 || e.box.z1 > region.z1) {
      throw new Error(`${e.feature.key}: surface edit reaches outside the near-terrain region`);
    }
  }
  const touches = (x, z) => edits.some((e) => inBox(e.box, x, z));
  if (!edits.length) {
    return { heightAt: (x, z) => hf.heightAt(x, z), normalAt: (x, z) => hf.normalAt(x, z), touches, levelWeight: () => 0 };
  }
  const weight = (e, x, z) => (!inBox(e.box, x, z) ? 0 : inRing(e.feature.ring, x, z) ? 1
    : e.blend > 0 ? 1 - smooth(ringDistance(e.feature.ring, x, z) / e.blend) : 0);
  const levelWeight = (x, z) => {
    let w = 0;
    for (const e of edits) if (e.level !== undefined && w < 1) w = Math.max(w, weight(e, x, z));
    return w;
  };
  const heightAt = (x, z) => {
    let h = hf.heightAt(x, z);
    for (const e of edits) {
      const w = weight(e, x, z);
      if (w <= 0) continue;
      const target = e.level ?? h + e.offset;
      h += (target - h) * w;
    }
    return h;
  };
  // Inside edits the normal comes from central differences over 0.5 m.
  const normalAt = (x, z) => {
    if (!touches(x, z)) return hf.normalAt(x, z);
    const d = 0.5;
    const dx = (heightAt(x + d, z) - heightAt(x - d, z)) / (2 * d);
    const dz = (heightAt(x, z + d) - heightAt(x, z - d)) / (2 * d);
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  };
  return { heightAt, normalAt, touches, levelWeight };
}
