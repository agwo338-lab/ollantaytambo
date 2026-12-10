// Where trees, shrubs and cacti stand in the Inca period: deterministic placement on the
// land-cover grid by cover class, height, slope, aspect and distance to water.
//
// Species and their ranges follow research/ollantaytambo/2026-12-07-landscape-and-
// vegetation-1536.md and research/ollantaytambo/2026-12-07-ground-and-vegetation-
// appearance.md (section 3): willow (Salix humboldtiana) and alder (Alnus
// acuminata) along watercourses, molle (Schinus molle) on the valley floor
// and lower slopes, kiswar and chachacomo (Buddleja, Escallonia) at
// 3,000-4,000 m, Polylepis higher, scrub on the slopes and columnar cacti on
// dry, sun-facing ground low down. No eucalyptus, no retama. Densities are
// modelling choices: no source gives them for this valley.

import { values, VEGETATION } from '../../../src/shared/params/index.js';
import { loadFeatures } from '../features.mjs';
import { COVER } from '../landcover.mjs';
import { trailPlan } from '../trail.mjs';
import { loadGrid } from '../town/grid.mjs';

// The area vegetation is placed in (scene metres). Trees reach further out
// than shrubs and cacti, which are only worth their vertices near the town.
export const VEG_AREA = {
  trees: { x0: -3500, x1: 3500, z0: -2500, z1: 2500 },
  small: { x0: -2010, x1: 2010, z0: -1500, z1: 1500 },
};

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const band = (h, lo, hi, fade = 150) => smooth(lo - fade, lo, h) * (1 - smooth(hi, hi + fade, h));

export const SPECIES = ['willow', 'alder', 'molle', 'kiswar', 'polylepis', 'shrub', 'cactus'];

/**
 * Expected number of plants of each species in a 10 m cell (100 m²), from the
 * cell's Inca-period cover class, height (m), slope (°), distance to water (m) and
 * `sunward`, the cosine between the slope's downhill direction and north
 * (1 on a north-facing, sun-facing slope in this hemisphere).
 */
export function densities({ cls, height: h, slope, waterDist, sunward }) {
  const d = { willow: 0, alder: 0, molle: 0, kiswar: 0, polylepis: 0, shrub: 0, cactus: 0 };
  if (cls === COVER.WATER) return d;
  const riverside = 1 - smooth(8, 30, waterDist);
  const dry = slope > 12 ? Math.max(0, sunward) : 0;
  // Riparian trees along the banks, grouped where they are placed.
  d.willow = riverside * band(h, 2700, 3300) * (cls === COVER.RIPARIAN ? 0.35 : 0.08);
  d.alder = riverside * band(h, 2800, 3200) * (cls === COVER.RIPARIAN ? 0.15 : 0.04);
  // Molle: field edges and the lower slopes, in loose groups.
  const molleZone = band(h, 2700, 3150) * (1 - smooth(25, 35, slope));
  d.molle = molleZone * ({
    [COVER.FIELD]: 0.006, [COVER.TERRACE]: 0.006, [COVER.GRASS]: 0.008, [COVER.SHRUB]: 0.02,
    [COVER.WOOD]: 0.03, [COVER.RIPARIAN]: 0.04,
  }[cls] ?? 0);
  // Kiswar and chachacomo: scrub woodland in gullies and on benches.
  const wet = 1 - smooth(40, 120, waterDist);
  d.kiswar = band(h, 3000, 4000) * ({
    [COVER.WOOD]: 0.05, [COVER.SHRUB]: 0.025, [COVER.RIPARIAN]: 0.04, [COVER.GRASS]: 0.002 + 0.012 * wet,
  }[cls] ?? 0);
  d.polylepis = band(h, 3500, 4400) * ({
    [COVER.WOOD]: 0.08, [COVER.SHRUB]: 0.06, [COVER.ROCK]: 0.01, [COVER.GRASS]: 0.002 + 0.02 * wet,
  }[cls] ?? 0);
  // Scrub: thick in shrub and woodland cover, scattered on grass slopes.
  d.shrub = ({
    [COVER.SHRUB]: 0.3, [COVER.WOOD]: 0.2, [COVER.RIPARIAN]: 0.15, [COVER.GRASS]: 0.015 + 0.03 * dry,
    [COVER.TERRACE]: 0.02, [COVER.ROCK]: 0.02, [COVER.FIELD]: 0.003,
  }[cls] ?? 0) * (1 - smooth(4000, 4300, h));
  // Columnar cacti: dry, sun-facing slopes on the valley sides.
  d.cactus = band(h, 2750, 3300) * smooth(12, 22, slope) * dry * ({
    [COVER.GRASS]: 0.03, [COVER.SHRUB]: 0.03, [COVER.ROCK]: 0.04,
  }[cls] ?? 0);
  return d;
}

const hash = (a, b, c) => {
  let h = Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1) ^ Math.imul(c, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Number of plants for an expected count `mean`, from a uniform `u` (Poisson). */
export function poissonCount(mean, u) {
  let k = 0, p = Math.exp(-mean), cdf = p;
  while (u > cdf && k < 20) { k++; p *= mean / k; cdf += p; }
  return k;
}

/** Convex quad as [{x, z} x4]: signed distance, negative inside. */
function quadDistance(q, p) {
  let worst = -Infinity;
  const area = q.reduce((acc, a, i) => { const b = q[(i + 1) % 4]; return acc + a.x * b.z - b.x * a.z; }, 0);
  const sign = area > 0 ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4];
    const ex = b.x - a.x, ez = b.z - a.z, el = Math.hypot(ex, ez);
    worst = Math.max(worst, ((ez * sign) * (p.x - a.x) - (ex * sign) * (p.z - a.z)) / el);
  }
  return worst;
}

let cached = null;

/**
 * Places the plants. Returns a list of { species, x, z, y (ground height),
 * scale, seed } and canopyAt(x, z, scale), the fraction of a patch of side
 * `scale` that lies under crowns or their shadows.
 * @param hf the edited ground (heightAt, normalAt); @param lc land cover from loadLandcover().
 * @param sun unit vector towards the sun, for placing crown shadows.
 */
export function placeVegetation(hf, lc, sun) {
  if (cached) return cached;
  const grid = loadGrid();
  const outline = [
    grid.blocks.find((b) => b.row === 0 && b.col === 0).corners[0],
    grid.blocks.find((b) => b.row === 0 && b.col === 2).corners[1],
    grid.blocks.find((b) => b.row === 5 && b.col === 2).corners[2],
    grid.blocks.find((b) => b.row === 5 && b.col === 0).corners[3],
  ];
  const inArea = (a, x, z) => x >= a.x0 && x < a.x1 && z >= a.z0 && z < a.z1;
  const { claimed } = loadFeatures(); // buildings, compounds, platforms, claims
  const { n, spacing: sp } = lc;
  const plants = [];
  const A = VEG_AREA.trees;
  for (let r = 0; r < n; r++) {
    const z = lc.zOf(r);
    if (z < A.z0 || z >= A.z1) continue;
    for (let c = 0; c < n; c++) {
      const x = lc.xOf(c);
      if (x < A.x0 || x >= A.x1) continue;
      const i = r * n + c;
      if (lc.channel[i] > 0.05) continue;
      if (quadDistance(outline, { x, z }) < 12) continue;
      const nrm = hf.normalAt(x, z);
      const horiz = Math.hypot(nrm[0], nrm[2]);
      const sunward = horiz > 1e-3 ? -nrm[2] / horiz : 0; // downhill towards north (-z)
      const d = densities({ cls: lc.cls[i], height: lc.height[i], slope: lc.slope[i], waterDist: lc.waterDist[i], sunward });
      // Groups rather than an even scatter: modulate by a coarse random field.
      const clump = 0.4 + 1.2 * hash(Math.floor(c / 6), Math.floor(r / 6), 7);
      const small = inArea(VEG_AREA.small, x, z);
      SPECIES.forEach((sp_, si) => {
        if (!small && (sp_ === 'shrub' || sp_ === 'cactus')) return;
        // Along water: groups and gaps over about 40 m, never a line.
        const bank = hash(Math.floor(c / 4), Math.floor(r / 4), 11) > 0.45 ? 1.8 : 0.2;
        const mean = d[sp_] * (sp_ === 'willow' || sp_ === 'alder' ? bank : clump);
        const k = poissonCount(mean, hash(c, r, 101 + si));
        for (let j = 0; j < k; j++) {
          const px = x + (hash(c, r, 200 + si * 10 + j) - 0.5) * sp;
          const pz = z + (hash(c, r, 300 + si * 10 + j) - 0.5) * sp;
          if (claimed('vegetation', px, pz) || trailPlan()?.near(px, pz, 1.5)) continue;
          plants.push({ species: sp_, x: px, z: pz, y: hf.heightAt(px, pz), scale: 0.75 + 0.5 * hash(c, r, 400 + si * 10 + j), seed: Math.floor(hash(c, r, 500 + si * 10 + j) * 2 ** 31) });
        }
      });
    }
  }

  // Canopy cover for the ground's albedo: each crown's disc, moved half its
  // height along the shadow direction so that it also stands for the shadow.
  // Crown radius and height per species from the forms the trees are grown
  // in (VEGETATION.form); kiswar stands for kiswar and chachacomo alike. The
  // crowns are open, so a disc of 85% of the crown's radius stands for it.
  const F = values(VEGETATION).form;
  const mean = (a, b) => (a + b) / 2;
  const crown = Object.fromEntries(Object.entries({
    willow: F.willow.width, alder: F.alder.width, molle: F.molle.width, kiswar: mean(F.kiswar.width, F.chachacomo.width),
    polylepis: F.polylepis.width, shrub: F.shrub.width,
  }).map(([k, w]) => [k, 0.85 * w / 2]));
  crown.cactus = 0;
  const tall = {
    willow: F.willow.height, alder: F.alder.height, molle: F.molle.height, kiswar: mean(F.kiswar.height, F.chachacomo.height),
    polylepis: F.polylepis.height, shrub: F.shrub.height, cactus: mean(...F.cactus.height),
  };
  const sh = Math.hypot(sun[0], sun[2]) / Math.max(0.2, sun[1]);
  const shadowDir = [-sun[0] / Math.hypot(sun[0], sun[2]), -sun[2] / Math.hypot(sun[0], sun[2])];
  const CELL = 20;
  const index = new Map();
  const discs = [];
  for (const p of plants) {
    const R = crown[p.species] * p.scale;
    if (R <= 0) continue;
    const off = 0.5 * tall[p.species] * p.scale * sh;
    discs.push({ x: p.x + shadowDir[0] * off * 0.5, z: p.z + shadowDir[1] * off * 0.5, R: R + off * 0.25 });
  }
  discs.forEach((dsc, di) => {
    for (let cx = Math.floor((dsc.x - dsc.R) / CELL); cx <= Math.floor((dsc.x + dsc.R) / CELL); cx++) {
      for (let cz = Math.floor((dsc.z - dsc.R) / CELL); cz <= Math.floor((dsc.z + dsc.R) / CELL); cz++) {
        const key = cx * 100003 + cz;
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(di);
      }
    }
  });
  const seen = new Uint32Array(discs.length);
  let stamp = 0;
  const canopyAt = (x, z, scale) => {
    const s = Math.max(1, scale);
    const reach = s / 2;
    let f = 0;
    stamp++;
    for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
      for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
        const list = index.get(cx * 100003 + cz);
        if (!list) continue;
        for (const di of list) {
          if (seen[di] === stamp) continue;
          seen[di] = stamp;
          const dsc = discs[di];
          const dist = Math.hypot(x - dsc.x, z - dsc.z);
          f += canopyCoverage(dist, dsc.R, s);
        }
      }
    }
    return Math.min(1, f);
  };

  cached = { plants, canopyAt };
  return cached;
}

/**
 * Fraction of a square patch of side `s` centred `dist` from the centre of a
 * disc of radius R that the disc covers (approximate: a linear ramp across
 * the disc's edge, scaled by the disc's share of the patch).
 */
export function canopyCoverage(dist, R, s) {
  const edge = Math.min(1, Math.max(0, (R + s / 2 - dist) / s));
  return edge * Math.min(1, (Math.PI * R * R) / (s * s));
}
