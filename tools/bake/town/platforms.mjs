// Level platforms for the buildings of the town. The gridded town stands on
// an artificial terrace that keeps a gentle fall (Protzen 2014, ch. 1), which
// the street channels use; on steeper ground Inca builders cut level seats
// for walls and stepped buildings and floors with the slope (ch. 3, 4, 13).
// Each building here gets a level platform at its floor under its footprint
// and an apron of the same level before its doorways; the court between
// buildings keeps the natural fall, blended into the platforms over a short
// distance. Nothing outside the compound walls changes: a platform stops at
// the building's back face where the compound wall is its back.

import { TOWN, values } from '../../../src/shared/params/index.js';

const P = values(TOWN).platform;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * Wraps `ground` (a HeightField-like { heightAt }) with platforms for the
 * house anchors (see addBuilding in ../parts/town.mjs). Returns an object
 * that inherits from `ground` with heightAt replaced.
 */
export function levelGround(ground, houses) {
  const plats = houses.map((h) => {
    const o = h.map(0, 0), e = h.map(1, 0), d = h.map(0, 1);
    const ex = { x: e.x - o.x, z: e.z - o.z }, ez = { x: d.x - o.x, z: d.z - o.z };
    const lx = Math.hypot(ex.x, ex.z), lz = Math.hypot(ez.x, ez.z);
    const front = h.front.length ? P.apron : 0;
    const back = h.frontBoth && h.backDoors.length ? P.apron : 0;
    const v0 = h.frontBoth ? -back : h.back; // no apron or blend behind a compound wall
    const v1 = h.depth + front;
    const pad = P.blend + Math.max(P.apron, 0);
    const corners = [[-pad, v0 - pad], [h.L + pad, v0 - pad], [h.L + pad, v1 + pad], [-pad, v1 + pad]].map(([u, v]) => ({
      x: o.x + (ex.x / lx) * u + (ez.x / lz) * v, z: o.z + (ex.z / lx) * u + (ez.z / lz) * v }));
    const xs = corners.map((c) => c.x), zs = corners.map((c) => c.z);
    return { o, ex: { x: ex.x / lx, z: ex.z / lx }, ez: { x: ez.x / lz, z: ez.z / lz }, L: h.L, v0, v1, open: h.frontBoth,
      level: h.level, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  });
  // Bucket platforms on a 10 m grid for lookup.
  const CELL = 10, grid = new Map();
  for (const p of plats) {
    for (let i = Math.floor(p.box[0] / CELL); i <= Math.floor(p.box[1] / CELL); i++) {
      for (let j = Math.floor(p.box[2] / CELL); j <= Math.floor(p.box[3] / CELL); j++) {
        const k = `${i},${j}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(p);
      }
    }
  }
  const heightAt = (x, z) => {
    const base = ground.heightAt(x, z);
    const near = grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
    if (!near) return base;
    let best = 0, level = base;
    for (const p of near) {
      const dx = x - p.o.x, dz = z - p.o.z;
      const u = dx * p.ex.x + dz * p.ex.z, v = dx * p.ez.x + dz * p.ez.z;
      // Behind a compound wall the platform stops dead (the wall covers the step).
      if (!p.open && v < p.v0) continue;
      const du = Math.max(0, -u, u - p.L), dv = Math.max(0, p.v0 - v, v - p.v1);
      const w = 1 - smooth(Math.hypot(du, dv) / P.blend);
      if (w > best) { best = w; level = p.level; }
    }
    return base + (level - base) * best;
  };
  const out = Object.create(ground);
  out.heightAt = heightAt;
  out.platforms = plats.length;
  return out;
}
