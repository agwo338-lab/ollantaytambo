// Terrain parts: the 30 m heightfield from data/sites/<site>/terrain/heightmap.* (with
// tree crowns on the valley floor removed, ../crowns.mjs), and a
// 7.5 m mesh over the same surface around the site, where the ground cover
// and its shadows need finer vertices. Albedo comes from the land-cover model
// (../landcover.mjs) with fractal noise below the data's resolution.

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MOMENT, SITE, SITE_DATA } from '../../../src/shared/config.js';
import { HeightField } from '../../../src/shared/heightfield.js';
import { TERRAIN, values } from '../../../src/shared/params/index.js';
import { jdFromJulianCalendar, sunAtApparentSolarTime } from '../../../src/shared/sun.js';
import { loadFeatures } from '../features.mjs';
import { editGround } from '../ground.mjs';
import { removeCrowns } from '../crowns.mjs';
import { relief } from '../relief.mjs';
import { ALBEDO, COVER, coverage, fbm, loadLandcover, loadWorldCover, RULES, tentFilter } from '../landcover.mjs';
import { groundImages } from '../groundImages.mjs';
import { refinement } from '../refine.mjs';
import { placeVegetation } from '../vegetation/place.mjs';

// The near region, in scene metres, with its mesh spacing (the site's
// `near`, src/shared/config.js). Its edges lie on the 30 m grid lines.
export const NEAR = SITE.near;

let cached = null;

// What a site does to its ground beyond the feature layers' edits, set by its
// module (tools/bake/sites/<id>.mjs) before anything loads the terrain:
// - heights(grid, meta): corrections to the elevation grid itself, which every
//   mesh and part then stands on (Machu Picchu's summits)
// - shape(ground): further edits (Ollantaytambo's esplanade, ../esplanade.mjs)
// - keep(): areas the sub-grid relief leaves as measured (../relief.mjs)
// - clear(x, z): ground kept free of trees and shrubs (a town)
// - estate(x, z): the ground the site's builders worked, which the land-cover
//   rules may read differently (../landcover.mjs)
// - reliefRegion: where the sub-grid relief and gullies go (default: the near
//   region; terrain v2 takes the whole tile, ../terrain2/)
// - river(): a river's channel in the ground (../river.mjs, river(); its lift is
//   part of `shape`): beyond the near region the cells it reaches are drawn finer
// - paint(x, z, albedo, scale, class): the land's colour where the site draws
//   what lies on it (Cusco's plots, ../cusco-ground.mjs)
// Whether tree crowns on the valley floor are lowered (../crowns.mjs) and
// plants placed at all (../vegetation/place.mjs) are parameters of the site's
// land-cover rules (lowerCrowns, plants).
let site = { heights: (h) => h, shape: (g) => g, keep: () => [], clear: () => false, estate: () => false, reliefRegion: null, river: () => null, paint: null };
export function configureTerrain(options) {
  if (cached) throw new Error('configureTerrain: the terrain is already loaded');
  site = { ...site, ...options };
}

/**
 * The terrain grid: positions, normals, per-vertex albedo, the HeightField,
 * `ground` (the HeightField with the feature layers' surface edits, which
 * everything near the town stands on; ../ground.mjs), crowns (the tree-crown
 * patches lowered on the valley floor; ../crowns.mjs), normalAt(x, z) (vertex
 * normals interpolated as the mesh shades them) and
 * albedoAt(x, z, scale, traced), the ground albedo for a vertex standing for a
 * patch of about `scale` metres. Every ground part takes its albedo from
 * albedoAt, so their colours meet at seams. `traced` marks parts whose crown
 * shadows come from a shadow texture; the others darken the ground under
 * and beside crowns instead.
 */
export function loadTerrain() {
  if (cached) return cached;
  const meta = JSON.parse(readFileSync(`${SITE_DATA}/terrain/heightmap.json`, 'utf8'));
  const buf = readFileSync(`${SITE_DATA}/terrain/heightmap.f32`);
  // Tree crowns on the valley floor are lowered to the ground (../crowns.mjs)
  // before anything reads the heights, so every mesh and part agrees.
  const raw = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  const { heights: lowered, patches: crowns } = RULES.lowerCrowns ? removeCrowns(raw, meta, loadWorldCover(), values(TERRAIN.crowns)) : { heights: raw, patches: [] };
  const heights = site.heights(lowered, meta);
  if (crowns.length) {
    const nodes = crowns.reduce((s, p) => s + p.lowered, 0), max = Math.max(...crowns.map((p) => p.max));
    console.log(`Terrain: tree crowns lowered on ${crowns.length} valley-floor patches (${nodes} nodes, up to ${max.toFixed(1)} m)`);
  }
  const n = meta.size;
  const hf = new HeightField(heights, meta);
  // Edits keep 60 m clear of the near region's border, where it meets the
  // unedited coarse mesh.
  // Then the site's own shaping (Ollantaytambo: the esplanade's western
  // levels and terraces, ../esplanade.mjs).
  // Last, relief finer than the grid on the slopes, clear of the areas the
  // site keeps (the town; ../relief.mjs).
  // Levelled ground (surface edits that set a level) keeps no relief.
  const edited = editGround(hf, loadFeatures().surfaceEdits,
    { x0: NEAR.x0 + 60, x1: NEAR.x1 - 60, z0: NEAR.z0 + 60, z1: NEAR.z1 - 60 });
  const ground = relief(site.shape(edited), hf, site.reliefRegion ?? NEAR, site.keep(), edited.levelWeight);

  const positions = new Float32Array(n * n * 3);
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const i = row * n + col;
      positions[i * 3] = meta.originX + col * meta.spacing;
      positions[i * 3 + 1] = heights[i];
      positions[i * 3 + 2] = meta.originZ + row * meta.spacing;
    }
  }
  const full = new THREE.BufferGeometry();
  full.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  full.setIndex(new THREE.BufferAttribute(cellIndices(n, n, () => false), 1));
  full.computeVertexNormals();
  const normals = full.attributes.normal.array;

  const normalAt = (x, z) => {
    const { col, row, u, v } = hf.cell(x, z);
    const N = (c, r) => { const i = (r * n + c) * 3; return [normals[i], normals[i + 1], normals[i + 2]]; };
    let out;
    if (u + v <= 1) {
      const a = N(col, row), b = N(col + 1, row), c = N(col, row + 1);
      out = a.map((_, k) => a[k] + u * (b[k] - a[k]) + v * (c[k] - a[k]));
    } else {
      const a = N(col + 1, row + 1), b = N(col, row + 1), c = N(col + 1, row);
      out = a.map((_, k) => a[k] + (1 - u) * (b[k] - a[k]) + (1 - v) * (c[k] - a[k]));
    }
    const l = Math.hypot(...out);
    return out.map((x) => x / l);
  };

  // --- Albedo ------------------------------------------------------------
  const lc = loadLandcover(hf, site.estate, null, null, site.river());
  const sun = sunAtApparentSolarTime({
    jd0: jdFromJulianCalendar(MOMENT.year, MOMENT.month, MOMENT.day), solarHours: MOMENT.solarHours, ...SITE.origin,
  }).direction;
  const vegetation = RULES.plants ? placeVegetation(ground, lc, sun, site.clear) : { plants: [], canopyAt: () => 0 };
  const canopy = vegetation.canopyAt;
  const ln = lc.n, lsp = lc.spacing;
  // A copy smoothed with a 30 m tent filter, for the coarse mesh.
  const blurred = tentFilter(lc.albedo, ln, 2);

  const sampleRaster = (raster, x, z) => {
    const fx = Math.min(ln - 1.001, Math.max(0, (x - lc.meta.originX) / lsp));
    const fz = Math.min(ln - 1.001, Math.max(0, (z - lc.meta.originZ) / lsp));
    const c0 = Math.floor(fx), r0 = Math.floor(fz), tx = fx - c0, tz = fz - r0;
    const out = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const at = (r, c) => raster[(r * ln + c) * 3 + k];
      out[k] = (at(r0, c0) * (1 - tx) + at(r0, c0 + 1) * tx) * (1 - tz) + (at(r0 + 1, c0) * (1 - tx) + at(r0 + 1, c0 + 1) * tx) * tz;
    }
    return out;
  };
  const classAt = (x, z) => {
    const c = Math.round((x - lc.meta.originX) / lsp), r = Math.round((z - lc.meta.originZ) / lsp);
    return lc.cls[Math.min(ln - 1, Math.max(0, r)) * ln + Math.min(ln - 1, Math.max(0, c))];
  };

  const albedoAt = (x, z, scale = lsp, traced = false) => {
    let a = sampleRaster(scale > 1.5 * lsp ? blurred : lc.albedo, x, z);
    const cls = classAt(x, z);
    if (site.paint) a = [...site.paint(x, z, a, scale, cls)];
    // Sub-grid variation: brightness over 3-400 m, hue over 25-800 m.
    // Fields vary most (plots in different states), water least.
    const amp = cls === COVER.FIELD ? 0.22 : cls === COVER.WATER ? 0.05 : 0.15;
    const lum = Math.exp(amp * fbm(x, z, { minWave: 3, maxWave: 400, scale, seed: 11 }));
    const hue = 0.05 * fbm(x, z, { minWave: 25, maxWave: 800, scale, seed: 23 });
    a[0] *= lum * (1 + hue); a[1] *= lum; a[2] *= lum * (1 - hue);
    // The bed of a river the ground is cut for, where the sample is fine enough to show it.
    const R = site.river(), g = R && scale <= lsp ? (traced ? R.coarseBed(x, z) : R.bed(x, z)) : 0, bed = R?.bed;
    if (g > 0) for (let k = 0; k < 3; k++) a[k] += (bed.albedo[k] - a[k]) * g;
    // River channels narrower than the raster, drawn at the sample's scale.
    const riv = lc.ways.nearest(x, z, true);
    const w = coverage(riv.dist, riv.width, scale);
    if (!R || R.clear(x, z) === Infinity) for (let k = 0; k < 3; k++) a[k] += (ALBEDO.water[k] - a[k]) * w;
    // Ground under tree crowns: shade the mesh cannot resolve.
    const f = traced ? 0 : canopy(x, z, scale);
    if (f > 0) for (let k = 0; k < 3; k++) a[k] *= 1 - 0.5 * f;
    return a;
  };

  const albedo = new Float32Array(n * n * 3);
  for (let i = 0; i < n * n; i++) albedo.set(albedoAt(positions[i * 3], positions[i * 3 + 2], meta.spacing), i * 3);

  cached = { meta, n, hf, ground, crowns, positions, normals, normalAt, albedo, albedoAt, classAt, landcover: lc, vegetation, sun };
  return cached;
}


/**
 * The tile's albedo and cover as images (../groundImages.mjs), every 15 m
 * from the 10 m land cover. `near`: the share of
 * its trees and shrubs the near ground's shader draws (half where plants are
 * placed on it: those too thin to place).
 */
export function terrainImages() {
  const t = loadTerrain(), { meta } = t, spacing = 15;
  const side = Math.floor(((t.n - 1) * meta.spacing) / spacing) + 1;
  return {
    ...groundImages({ albedoAt: (x, z) => t.albedoAt(x, z, spacing), classAt: t.classAt, grass: () => RULES.grassShrubs, grid: { x0: meta.originX, z0: meta.originZ, spacing, width: side, height: side } }),
    near: RULES.plants ? 0.5 : 1,
  };
}

/**
 * Height of the near terrain mesh at (x, z), interpolated over its
 * triangles as they are drawn (cellIndices): for parts that replace a hole
 * in it and must meet its edges.
 */
export function nearHeightAt(x, z) {
  const g = loadTerrain().ground, st = NEAR.step;
  const fc = (x - NEAR.x0) / st, fr = (z - NEAR.z0) / st;
  const c = Math.floor(fc), r = Math.floor(fr), u = fc - c, v = fr - r;
  const H = (cc, rr) => g.heightAt(NEAR.x0 + cc * st, NEAR.z0 + rr * st);
  // Triangles (c, r)(c, r+1)(c+1, r) and (c+1, r)(c, r+1)(c+1, r+1).
  if (u + v <= 1) return H(c, r) + u * (H(c + 1, r) - H(c, r)) + v * (H(c, r + 1) - H(c, r));
  return H(c + 1, r + 1) + (1 - u) * (H(c, r + 1) - H(c + 1, r + 1)) + (1 - v) * (H(c + 1, r) - H(c + 1, r + 1));
}

/**
 * The near mesh's ground cover ([up, wet, hollow, rock], groundCover) at
 * (x, z), interpolated over its triangles as the mesh draws it: for parts
 * that replace a hole in it and must carry the same soil.
 */
export function nearCover() {
  const t = loadTerrain(), st = NEAR.step, memo = new Map();
  const nx = Math.round((NEAR.x1 - NEAR.x0) / st) + 1;
  const C = (c, r) => {
    const k = r * nx + c;
    if (!memo.has(k)) {
      const x = NEAR.x0 + c * st, z = NEAR.z0 + r * st;
      const n = t.ground.touches(x, z) ? t.ground.normalAt(x, z) : t.normalAt(x, z);
      memo.set(k, groundCover(t.ground, x, z, n[1], t.classAt));
    }
    return memo.get(k);
  };
  return (x, z) => {
    const fc = (x - NEAR.x0) / st, fr = (z - NEAR.z0) / st;
    const c = Math.floor(fc), r = Math.floor(fr), u = fc - c, v = fr - r;
    const tri = u + v <= 1 ? [[C(c, r), 1 - u - v], [C(c + 1, r), u], [C(c, r + 1), v]] : [[C(c + 1, r + 1), u + v - 1], [C(c, r + 1), 1 - u], [C(c + 1, r), 1 - v]];
    return [0, 1, 2, 3].map((k) => tri.reduce((a, [q, w]) => a + q[k] * w, 0));
  };
}

function cellIndices(nx, nz, isHole) {
  const out = [];
  for (let row = 0; row < nz - 1; row++) {
    for (let col = 0; col < nx - 1; col++) {
      if (isHole(col, row)) continue;
      const i = row * nx + col;
      out.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1);
    }
  }
  return new Uint32Array(out);
}

/**
 * @param hole optional { col0, col1, row0, row1 }: 30 m cells (half-open
 *   ranges) that another part covers in more detail; must lie inside NEAR.
 * @param holes optional [{ x0, x1, z0, z1 }]: further areas, in scene metres
 *   on the near mesh's grid lines (NEAR.step), beyond the near region on the
 *   30 m grid's, that other parts cover with their own ground; that ground
 *   must meet the mesh's edges round them (nearHeightAt).
 * @param label, article: the near terrain's name and encyclopedia article.
 * @returns [coarse terrain, near terrain]
 */
export function terrainParts({ hole = null, holes = [], label = 'Valley floor and slopes', article = 'terrain-model' } = {}) {
  const t = loadTerrain();
  const { meta } = t;
  const sp = meta.spacing;
  const near = {
    col0: Math.round((NEAR.x0 - meta.originX) / sp), col1: Math.round((NEAR.x1 - meta.originX) / sp),
    row0: Math.round((NEAR.z0 - meta.originZ) / sp), row1: Math.round((NEAR.z1 - meta.originZ) / sp),
  };
  const inRange = (h) => (c, r) => c >= h.col0 && c < h.col1 && r >= h.row0 && r < h.row1;
  // The coarse mesh's cells that the near mesh, or a hole that reaches beyond it, leaves out.
  const beyond = holes.map((h) => ({ col0: (h.x0 - meta.originX) / sp, col1: (h.x1 - meta.originX) / sp, row0: (h.z0 - meta.originZ) / sp, row1: (h.z1 - meta.originZ) / sp })).filter((h) => h.col0 < near.col0 || h.col1 > near.col1 || h.row0 < near.row0 || h.row1 > near.row1).map(inRange);
  const out = (c, r) => inRange(near)(c, r) || beyond.some((h) => h(c, r));

  const coarse = new THREE.BufferGeometry();
  coarse.setAttribute('position', new THREE.BufferAttribute(t.positions, 3));
  // Normals from the full grid, so the rim of a hole matches the patch in it.
  coarse.setAttribute('normal', new THREE.BufferAttribute(t.normals, 3));
  const channel = channelPart(t, out, label, article);
  coarse.setIndex(new THREE.BufferAttribute(cellIndices(t.n, t.n, (c, r) => out(c, r) || channel?.taken(c, r)), 1));

  // Near mesh: the same surface (heights on the 30 m triangles, normals
  // interpolated as the coarse mesh shades them), sampled every NEAR.step,
  // with surface edits applied.
  const st = NEAR.step;
  const nx = Math.round((NEAR.x1 - NEAR.x0) / st) + 1, nz = Math.round((NEAR.z1 - NEAR.z0) / st) + 1;
  const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), alb = new Float32Array(nx * nz * 3);
  const cover = new Float32Array(nx * nz * 4);
  for (let r = 0; r < nz; r++) {
    for (let c = 0; c < nx; c++) {
      const i = r * nx + c, x = NEAR.x0 + c * st, z = NEAR.z0 + r * st;
      pos.set([x, t.ground.heightAt(x, z), z], i * 3);
      nor.set(t.ground.touches(x, z) ? t.ground.normalAt(x, z) : t.normalAt(x, z), i * 3);
      alb.set(t.albedoAt(x, z, st, true), i * 3);
      cover.set(groundCover(t.ground, x, z, nor[i * 3 + 1], t.classAt), i * 4);
    }
  }
  const sub = sp / st;
  const townHole = hole ? inRange({
    col0: (hole.col0 - near.col0) * sub, col1: (hole.col1 - near.col0) * sub,
    row0: (hole.row0 - near.row0) * sub, row1: (hole.row1 - near.row0) * sub,
  }) : () => false;
  const inHoles = (c, r) => holes.some((h) => {
    const x = NEAR.x0 + (c + 0.5) * st, z = NEAR.z0 + (r + 0.5) * st;
    return x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1;
  });
  const fine = new THREE.BufferGeometry();
  fine.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  fine.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  fine.setIndex(new THREE.BufferAttribute(cellIndices(nx, nz, (c, r) => townHole(c, r) || inHoles(c, r)), 1));

  // footprint: radius (m) of surface each vertex stands for, for shadow sampling.
  return [
    { name: 'terrain', label: 'Valley terrain', article: 'terrain-model', evidence: 'measured', geometry: coarse, albedo: t.albedo, collide: 'ground', footprint: sp * 0.4, surface: 'land' },
    { name: 'terrain-near', label, article, evidence: 'measured', geometry: fine, albedo: alb, collide: 'ground', footprint: st * 0.4,
      bias: 0.2, sunTexture: { texel: 2, k: 2 }, surface: 'soil', cover },
    ...(channel ? [channel.part] : []),
  ];
}

export const CUT = 4; // parts of a 30 m cell's side where a river's channel is (7.5 m; the corridor cuts the tile's edge alike, ../corridor.mjs)

/** The cells of the coarse mesh a river's channel reaches, drawn finer: { taken(c, r), part }, or null without a river. */
function channelPart(t, skip, label, article) {
  const R = site.river();
  if (!R) return null;
  const { originX: X0, originZ: Z0, spacing: s } = t.meta, n = t.n, level = new Uint8Array(n * n).fill(1);
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) if (skip(c, r)) level[r * n + c] = 0;
  for (const b of R.boxes) for (let r = Math.max(0, Math.floor((b.z0 - Z0) / s)); r <= Math.min(n - 2, (b.z1 - Z0) / s); r++) for (let c = Math.max(0, Math.floor((b.x0 - X0) / s)); c <= Math.min(n - 2, (b.x1 - X0) / s); c++) {
    if (level[r * n + c] !== 1) continue;
    for (let q = 0; q < (CUT + 1) ** 2; q++) if (R.lift(X0 + (c + (q % (CUT + 1)) / CUT) * s, Z0 + (r + Math.floor(q / (CUT + 1)) / CUT) * s) !== 0) { level[r * n + c] = CUT; break; }
  }
  const cells = refinement({ nx: n, nz: n, sub: CUT, level: (c, r) => level[r * n + c] });
  const id = new Map(), P = [], N = [], A = [], C = [], I = [], ground = { heightAt: (x, z) => t.hf.heightAt(x, z) + R.lift(x, z) };
  const vertex = (i, j) => {
    const k = j * n * CUT + i;
    if (!id.has(k)) {
      const x = X0 + (i * s) / CUT, z = Z0 + (j * s) / CUT, m = t.normalAt(x, z), gx = (R.lift(x + 1, z) - R.lift(x - 1, z)) / 2, gz = (R.lift(x, z + 1) - R.lift(x, z - 1)) / 2;
      const q = [m[0] / m[1] - gx, 1, m[2] / m[1] - gz], l = Math.hypot(...q);
      id.set(k, P.length / 3); P.push(x, ground.heightAt(x, z), z); N.push(q[0] / l, 1 / l, q[2] / l); A.push(...t.albedoAt(x, z, s / CUT, true)); C.push(...groundCover(ground, x, z, 1 / l, t.classAt));
    }
    return id.get(k);
  };
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) if (cells.taken(c, r)) cells.cell(c, r, vertex, I);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
  return { taken: cells.taken, part: { name: 'terrain-river', label, article, evidence: 'inferred', geometry, albedo: new Float32Array(A), collide: 'ground', footprint: 3, bias: 0.2, sky: 0.5, surface: 'soil', cover: new Float32Array(C) } };
}

/**
 * What the slope's ground cover follows, per vertex of the near mesh, for
 * the shader's soil pattern (src/render/bakedMaterial.js): [up, wet, hollow,
 * rock], each 0..1.
 * - up: the normal's y (how steep the ground is)
 * - wet: where water gathers (the area drained through the point,
 *   ../drainage.mjs): gully floors
 * - hollow: concavity over about 10 m, 0.5 on a plane, above it in hollows
 *   and gully floors, below it on crests and spurs
 * - rock: how much of the ground is bare rock: steep ground, more on convex
 *   crests and spurs, less in hollows where soil and scree collect
 */
// How much of a steep slope's soil a land-cover class lets show as rock:
// grass and scree slopes bare their rock, shrubs and woods hide it, and
// fields, water and snow have none (the 2026-12-10 slope survey found
// rock on 2.5 % of steep ground at Ollantaytambo, 0.4 % under Machu
// Picchu's forest).
const ROCK_SHOWS = { [COVER.GRASS]: 1, [COVER.ROCK]: 1, [COVER.SHRUB]: 0.35, [COVER.WETLAND]: 0.3, [COVER.WOOD]: 0.12, [COVER.RIPARIAN]: 0.1, [COVER.FOREST]: 0.06 };
function rockShows(classAt, x, z) {
  // Over the classes round the point (10 m apart), so edges are soft.
  let s = 0, bare = 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = classAt(x + dx * 10, z + dz * 10);
    s += ROCK_SHOWS[c] ?? 0; if (c === COVER.ROCK) bare++;
  }
  return [s / 9, bare / 9];
}

// Read once: values() rebuilds the whole group on each call, and groundCover
// runs for every ground vertex and image node.
let COVER_PARAMS = null;
export function groundCover(ground, x, z, up, classAt) {
  const C = (COVER_PARAMS ??= values(TERRAIN).cover);
  const s = C.curvatureSpan;
  const h = ground.heightAt(x, z);
  const lap = (ground.heightAt(x + s, z) + ground.heightAt(x - s, z) + ground.heightAt(x, z + s) + ground.heightAt(x, z - s) - 4 * h) / (s * s);
  const hollow = Math.min(1, Math.max(0, 0.5 + lap * C.curvatureScale));
  const a = ground.drained ? ground.drained(x, z) : 0;
  const ss = (e0, e1, v) => { const k = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return k * k * (3 - 2 * k); };
  const wet = ss(C.wetArea[0], C.wetArea[1], a);
  const steep = Math.acos(Math.min(1, up)) * 180 / Math.PI;
  // Convexity adds rock only where the slope already sheds soil.
  const [shows, bare] = classAt ? rockShows(classAt, x, z) : [1, 0];
  const slopeRock = ss(C.rockSlope[0], C.rockSlope[1], steep) * (1 + C.rockConvex * (0.5 - hollow) * 4) * shows;
  const rock = Math.min(1, Math.max(0, Math.max(slopeRock, 0.8 * bare) - wet));
  return [up, wet, hollow, rock];
}
