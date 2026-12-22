// The forest of terrain v2 (prototype, ?terrain=v2): where its trees stand.
// Shared by the viewer (src/terrain2/vegetation/, which places them in a
// worker as the tiles stream in) and the bake (tools/bake/terrain2/
// vegetation.mjs writes the maps they are placed on; tools/bake/terrain2/
// crowns.mjs places the same trees on the tiles it wrote to draw their
// crowns' shadows), so both see the same trees; their crowns are
// ./crown.js's. Nothing here is downloaded per tree: the trees follow
// from the vegetation layer `v` of the image pyramid (src/shared/terrain2.js)
// and a seeded pattern.
//
// Layer v, per node: [class (VEG), canopy cover (0–255 for 0–1), the
// stand's canopy height (steps of HEIGHT_STEP m)]. The height is stored on
// the coarsest level only, on every node there (a 16 m field, continuous,
// so it compresses to little; finer levels hold 0) and read from it
// everywhere; the class scales it where a tree stands (standHeight).
//
// Placement: one candidate canopy tree per cell of `spacing` m (the cells on
// a grid through the site's origin), jittered within the cell by a hash of
// its indices (a jittered grid: crowns tessellate rather than clump as a
// Poisson pattern would), kept with a probability set by the canopy cover
// at its foot, its height and crown drawn from the canopy height and the
// same hash (one of two forms, or now and then an emergent; ./crown.js); and,
// in most cells under cover, one plant of the understory (a younger tree, a
// tree fern, or bamboo; at a forest's edge a low mantle) elsewhere in the cell, ranked after every canopy tree (rank 1.1–2) so that
// distance thins the understory first. A cell belongs to the chunk that holds its corner, so a chunk's
// trees do not depend on its neighbours or on the order chunks are made.
import { FORM } from './crown.js';
import { LAYERS, sampleLevel, spacing, TILE } from '../terrain2.js';

export const VEG = { NONE: 0, CLEARED: 1, GRASS: 2, PUNA: 3, SCRUB: 4, BAMBOO: 5, EDGE: 6, FOREST: 7 };
export const VEG_NAMES = ['none', 'cleared', 'grass', 'puna', 'scrub', 'bamboo', 'edge', 'forest'];
/** Classes that carry the canopy tree (scrub and bamboo carry it thinly, at their cover). */
export const TREED = new Set([VEG.SCRUB, VEG.BAMBOO, VEG.EDGE, VEG.FOREST]);
export const HEIGHT_STEP = 0.5; // m, the height channel's unit (up to 127.5 m)
export const CHUNK = 128; // m, the side of a chunk of placed trees
/** Floats per placed tree: x, z, height, crown width, rotation, rank, form + tint (0..1), lean. */
export const TREE_STRIDE = 8;

if (LAYERS.v?.channels !== 3) throw new Error('forest.js: layer v must have 3 channels');

/** An integer hash of (i, j, k) to [0, 1): the same in the bake and the browser. */
export function hash3(i, j, k) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * The vegetation at (x, z), site m: { cls, cover, height }, the class
 * (nearest node) and cover (bilinear) from the finest level of layer v
 * stored there (`levels` ascending), the stand's height (bilinear) from the
 * coarsest. Null where no level is loaded. Deterministic as long as every
 * stored tile round the point is in `store` (the viewer's worker loads them
 * all before it places a chunk).
 */
export function vegetationAt(store, levels, x, z) {
  const height = sampleLevel(store, 'v', levels[levels.length - 1], x, z, 2);
  if (height === undefined) return null;
  for (const k of levels) {
    const s = spacing(k), w = TILE * s;
    if (!store.has('v', k, Math.floor(x / w), Math.floor(z / w))) continue;
    const cover = sampleLevel(store, 'v', k, x, z, 1);
    if (cover === undefined) continue; // at the level's edge: the next coarser
    const cls = store.node('v', k, Math.round(x / s), Math.round(z / s), 0);
    if (cls === undefined) continue;
    return { cls, cover: cover / 255, height: height * HEIGHT_STEP };
  }
  return null;
}

/**
 * The height of the woody growth of class `cls` with canopy cover `cover` in
 * a stand `height` m tall (V: the site's vegetation parameters): regrowth in
 * gaps; in the cut margin, lower as its cover is thinner (the bake ramps the
 * cover from the margin's to the forest's across it); scrub.
 */
export function standHeight(cls, height, V, cover = 1) {
  if (cls === VEG.BAMBOO) return height * V.canopy.gaps[2];
  if (cls === VEG.SCRUB) return Math.min(height, V.clearing.scrub);
  if (cls === VEG.EDGE) {
    const [full, , margin] = V.canopy.cover, t = Math.min(1, Math.max(0, (cover - margin) / (full - margin)));
    return height * (V.clearing.marginHeight + (1 - V.clearing.marginHeight) * t);
  }
  return height;
}

/**
 * The trees whose cells' corners lie in x0 ≤ x < x1, z0 ≤ z < z1 (a chunk).
 * @param at (x, z) → { cls, cover, height } | null (vegetationAt)
 * @param V the site's vegetation parameters (values of MP_VEGETATION, the manifest's terrain2.vegetation.params)
 * @param out an array to push to: TREE_STRIDE numbers per tree
 * @returns out
 */
export function placeTrees(x0, z0, x1, z1, at, V, out = []) {
  const P = V.trees, s = P.spacing, J = 0.8;
  const [crownShare, crownMin, crownMax] = P.crown, [emShare, emScale, emCrown] = P.emergent, [bShare, b0, b1, bw0, bw1] = P.bamboo;
  const i0 = Math.ceil(x0 / s - 1e-9), i1 = Math.ceil(x1 / s - 1e-9), j0 = Math.ceil(z0 / s - 1e-9), j1 = Math.ceil(z1 / s - 1e-9);
  // Tint in [0, 1): the form is the whole part (kept clear of 1 for the 32-bit floats the viewer packs).
  const tinted = (form, t) => form + 0.998 * t;
  const bamboo = (i, j, x, z, rank, k) => {
    const h = b0 + (b1 - b0) * hash3(i, j, k), w = bw0 + (bw1 - bw0) * hash3(i, j, k + 1);
    out.push(x, z, h, w, hash3(i, j, k + 2) * Math.PI * 2, rank, tinted(FORM.BAMBOO, hash3(i, j, k + 3)), hash3(i, j, k + 4));
  };
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      const x = (i + 0.5 + J * (hash3(i, j, 1) - 0.5)) * s, z = (j + 0.5 + J * (hash3(i, j, 2) - 0.5)) * s;
      const v = at(x, z);
      if (!v || !TREED.has(v.cls)) continue;
      const stand = standHeight(v.cls, v.height, V, v.cover);
      if (stand < 2) continue;
      if (hash3(i, j, 3) >= Math.min(1, 1.05 * v.cover)) {
        // No tree: in a gap, and where the margin is thin, bamboo closes over the ground.
        if ((v.cls === VEG.BAMBOO || v.cls === VEG.EDGE) && hash3(i, j, 30) < bShare * (v.cls === VEG.BAMBOO ? 1 : 0.5)) bamboo(i, j, x, z, hash3(i, j, 8), 31);
        continue;
      }
      let h = stand * (0.78 + 0.34 * hash3(i, j, 4)), form = hash3(i, j, 20) < 0.5 ? FORM.CANOPY : FORM.CANOPY2, wide = 1;
      if (v.cls === VEG.FOREST && hash3(i, j, 5) < emShare) { h *= emScale; form = FORM.EMERGENT; wide = emCrown; }
      const w = Math.min(crownMax, Math.max(crownMin, crownShare * h)) * (0.8 + 0.4 * hash3(i, j, 6)) * wide;
      out.push(x, z, h, Math.min(w, 1.2 * h), hash3(i, j, 7) * Math.PI * 2, hash3(i, j, 8), tinted(form, hash3(i, j, 9)), hash3(i, j, 10));
    }
  }
  // The understory: a second candidate per cell, away from the first.
  const [uShare, u0, u1] = P.understory, [fShare, f0, f1, fw0, fw1, fTop] = P.fern;
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      const a = hash3(i, j, 11) * Math.PI * 2, r = 0.3 + 0.15 * hash3(i, j, 12);
      const x = (i + 0.5 + J * (hash3(i, j, 1) - 0.5) + r * Math.cos(a)) * s, z = (j + 0.5 + J * (hash3(i, j, 2) - 0.5) + r * Math.sin(a)) * s;
      const v = at(x, z);
      if (!v || !TREED.has(v.cls)) continue;
      const rank = 1.1 + 0.9 * hash3(i, j, 17), stand = standHeight(v.cls, v.height, V, v.cover);
      // At the forest's edge light reaches the ground: a mantle of low growth closes it to the foot.
      const open = v.cls !== VEG.SCRUB && v.cover < P.mantle[0] ? P.mantle[1] : 0;
      if (hash3(i, j, 13) >= Math.max(open, uShare * v.cover)) continue;
      const kind = hash3(i, j, 21);
      if (v.cls !== VEG.SCRUB && stand > fTop && kind < fShare) {
        const h = f0 + (f1 - f0) * hash3(i, j, 14);
        out.push(x, z, h, fw0 + (fw1 - fw0) * hash3(i, j, 15), hash3(i, j, 16) * Math.PI * 2, rank, tinted(FORM.FERN, hash3(i, j, 18)), 0.6 * hash3(i, j, 19));
        continue;
      }
      if ((open || v.cls === VEG.BAMBOO) && kind > 1 - 0.5 * bShare) { bamboo(i, j, x, z, rank, 41); continue; }
      let h = stand * (u0 + (u1 - u0) * hash3(i, j, 14)), w = Math.max(2.5, Math.min(crownMax, crownShare * 1.3 * h)) * (0.85 + 0.3 * hash3(i, j, 15));
      if (open) { h = P.mantle[2] + (P.mantle[3] - P.mantle[2]) * hash3(i, j, 14); w = h * (0.9 + 0.4 * hash3(i, j, 15)); }
      if (h < 1.5) continue;
      out.push(x, z, h, Math.min(w, 1.3 * h), hash3(i, j, 16) * Math.PI * 2, rank, tinted(FORM.CANOPY2, hash3(i, j, 18)), hash3(i, j, 19));
    }
  }
  return out;
}

/** The chunks (cx, cz: x = cx · CHUNK ...) that meet a rectangle. */
export function chunksIn(x0, x1, z0, z1) {
  const out = [];
  for (let cz = Math.floor(z0 / CHUNK); cz <= Math.floor(z1 / CHUNK); cz++) {
    for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) out.push([cx, cz]);
  }
  return out;
}
