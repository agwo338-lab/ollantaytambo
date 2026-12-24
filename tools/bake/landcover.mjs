// Ground cover of the model's date and its albedo, derived from modern land
// cover.
//
// Inputs (data/sites/<site>/landcover/, from tools/fetch-landcover.mjs): ESA
// WorldCover 2021 classes and a dry-season 2023 Sentinel-2 reflectance
// composite on a 10 m grid, plus OpenStreetMap waterways
// (data/sites/<site>/osm/waterways.json). The modern classes are mapped to
// what grew then (classifyInca) by the site's rules (COVER_RULES,
// src/shared/params/sites/<site>/landcover.js: a dry valley at Ollantaytambo,
// cloud forest at Machu Picchu), each class has a calibrated albedo (ALBEDO),
// and the imagery supplies the variation within a class where the modern
// surface still stands for the old one.
//
// Albedo values are linear surface reflectance, mostly the Sentinel-2 class
// medians measured in research/ollantaytambo/2026-12-07-ground-and-vegetation-appearance.md
// (section 2.4). They are 10 m pixel means and so already include the shadows
// of tussocks, shrubs and stones that the bake cannot resolve.

import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { lonLatToScene, SITE, SITE_DATA } from '../../src/shared/config.js';
import { COVER_RULES, LANDCOVER, TERRAIN, values } from '../../src/shared/params/index.js';

export const COVER = {
  WATER: 1, // river channel
  FIELD: 2, // irrigated valley-floor fields after the maize harvest
  TERRACE: 3, // fields on slopes: terraces and their walls
  GRASS: 4, // dry grass and scrub on slopes; puna grassland higher up
  SHRUB: 5, // shrub thicket
  WOOD: 6, // native scrub woodland where plantations now stand
  ROCK: 7, // bare rock, scree
  RIPARIAN: 8, // wooded river margins
  WETLAND: 9, // high-altitude bog (bofedal)
  FOREST: 10, // montane cloud forest
  SNOW: 11, // glaciers and snowfields, at their modern (2021) extent
};

/**
 * The active site's rules for reading modern land cover (for a region's
 * corridor, its own: which of its members' rules hold where; see
 * regionRules).
 */
export const RULES = values(COVER_RULES[SITE.id]);

// Linear RGB albedo per Inca-period class, with evidence: src/shared/params/landcover.js.
export const ALBEDO = values(LANDCOVER.albedo);
// Bare rock where the rules name the granite (MP_COVER.rock).
const GRANITE = values(TERRAIN).cover.rockGranite;

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * The cover of a cell at the model's date from its modern WorldCover class,
 * height (m), slope (degrees), distance to the nearest river or stream (m)
 * and whether it lies inside the site's estate (the ground its builders
 * worked; Machu Picchu only), by the site's rules R.
 *
 * Dry valley (Ollantaytambo): modern built-up land and floor plantations
 * become fields, slope plantations (mostly eucalyptus) become native scrub
 * woodland, and woody growth along watercourses stays as a riparian strip.
 *
 * Cloud forest (Machu Picchu): trees stay forest and built-up land returns to
 * forest, or to riparian growth by the river; inside the estate all but
 * water, bare rock and trees is grass (the works build their own ground on it).
 */
export function classifyInca(wc, height, slope, waterDist, estate = false, R = RULES) {
  const floor = slope < R.floorSlope;
  if (R.scheme === 'cloud forest') {
    const nearWater = waterDist < R.riparian;
    // Inside the estate the works lay their own ground; what they leave is
    // forest where trees stand today, else kept grass.
    if (estate && wc !== 80 && wc !== 60 && wc !== 70) return wc === 10 ? COVER.FOREST : COVER.GRASS;
    switch (wc) {
      case 80: return COVER.WATER;
      case 40: return floor ? COVER.FIELD : COVER.TERRACE;
      case 50: return nearWater && floor ? COVER.RIPARIAN : COVER.FOREST;
      case 10: return nearWater ? COVER.RIPARIAN : COVER.FOREST;
      case 20: return nearWater ? COVER.RIPARIAN : COVER.SHRUB;
      case 60: return COVER.ROCK;
      case 70: return COVER.SNOW;
      case 90: return COVER.WETLAND;
      default: return COVER.GRASS;
    }
  }
  const nearWater = waterDist < R.riparian[1];
  switch (wc) {
    case 80: return COVER.WATER;
    case 40: return floor ? COVER.FIELD : COVER.TERRACE;
    case 50: return slope < R.builtFieldSlope ? COVER.FIELD : COVER.GRASS;
    case 10:
      if (waterDist < (floor ? R.riparian[0] : R.riparian[1])) return COVER.RIPARIAN;
      return floor && height < R.fieldCeiling ? COVER.FIELD : COVER.WOOD;
    case 20: return nearWater ? COVER.RIPARIAN : COVER.SHRUB;
    case 60: return COVER.ROCK;
    case 70: return COVER.SNOW;
    case 90: return COVER.WETLAND;
    default: // 30 grass, 100 moss and lichen
      return slope < R.openFieldSlope && height < R.fieldCeiling ? COVER.FIELD : COVER.GRASS;
  }
}

/** Albedo of a field cell from the June NDVI of its modern counterpart. */
export function fieldAlbedo(ndvi) {
  if (!Number.isFinite(ndvi)) return ALBEDO.stubble;
  // Bare tilled soil at low NDVI, stubble in the middle; the greenest
  // modern plots (alfalfa, wheat) become partly green canal-side plots.
  if (ndvi < 0.45) return lerp3(ALBEDO.bareSoil, ALBEDO.stubble, smooth(0.2, 0.45, ndvi));
  return lerp3(ALBEDO.stubble, ALBEDO.greenPlot, smooth(0.65, 0.9, ndvi) * 0.6);
}

/** Base albedo of a class, before imagery and noise. */
export function classAlbedo(cls, height, ndvi, R = RULES) {
  switch (cls) {
    case COVER.WATER: return ALBEDO.water;
    case COVER.FIELD: return fieldAlbedo(ndvi);
    case COVER.TERRACE: return ALBEDO.terrace;
    case COVER.SHRUB: return R.albedo?.shrub ?? ALBEDO.shrub;
    case COVER.WOOD: return ALBEDO.wood;
    case COVER.ROCK: return R.rock === 'granite' ? GRANITE : ALBEDO.rock;
    case COVER.RIPARIAN: return R.albedo?.riparian ?? ALBEDO.riparian;
    case COVER.WETLAND: return ALBEDO.wetland;
    case COVER.FOREST: return ALBEDO.forest;
    case COVER.SNOW: return ALBEDO.snow;
    default: return lerp3(R.albedo?.grass ?? ALBEDO.grass, ALBEDO.puna, smooth(R.puna[0], R.puna[1], height));
  }
}

// Classes whose modern imagery stands for the Inca-period surface. Fields (modern
// crops), plantations and water take no imagery.
const TINTED = new Set([COVER.GRASS, COVER.SHRUB, COVER.ROCK, COVER.TERRACE, COVER.RIPARIAN, COVER.WETLAND, COVER.FOREST]);

/**
 * Relative colour of an observed pixel against its class median: a luminance
 * ratio clamped to [0.6, 1.6] and a chromatic ratio per channel clamped to
 * ±15%, so imagery modulates the class colour without replacing it. `range`:
 * other limits [least, most luminance, chroma].
 */
export function tintRatio(obs, median, [lo0, hi0, chr] = [0.6, 1.6, 0.15]) {
  const lo = obs[0] + obs[1] + obs[2], lm = median[0] + median[1] + median[2];
  const L = Math.min(hi0, Math.max(lo0, lo / lm));
  return [0, 1, 2].map((c) => {
    const chroma = (obs[c] / lo) / (median[c] / lm);
    return L * Math.min(1 + chr, Math.max(1 - chr, chroma));
  });
}

// --- Noise -------------------------------------------------------------------

const hash2 = (ix, iz, seed) => {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x165667b1) ^ Math.imul(seed, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth value noise in [-1, 1] with unit lattice spacing. */
export function valueNoise(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return 2 * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) - 1;
}

/**
 * Fractal noise over wavelengths minWave..maxWave (m), with octaves shorter
 * than about three times `scale` (the spacing of the samples) faded out so
 * that coarse meshes do not alias. Standard deviation about 0.5 when
 * unfiltered, rarely beyond ±1.8.
 */
export function fbm(x, z, { minWave, maxWave, scale = 0, seed = 0 }) {
  let sum = 0, norm = 0;
  let k = 0;
  for (let w = maxWave; w >= minWave; w /= 2, k++) {
    const weight = Math.sqrt(w / maxWave);
    norm += weight * weight;
    const amp = weight * (scale > 0 ? smooth(2 * scale, 4 * scale, w) : 1);
    if (amp <= 0) continue;
    sum += amp * valueNoise(x / w + k * 17.31, z / w - k * 9.17, seed + k);
  }
  // Normalised by the root of the summed variances of all octaves, so that
  // filtering removes variance instead of rescaling it.
  return norm > 0 ? (sum / Math.sqrt(norm)) * 1.2 : 0;
}

// --- Rasters -------------------------------------------------------------------

const readU8 = (path) => new Uint8Array(gunzipSync(readFileSync(path)));
const fromSrgbByte = (b) => {
  const s = b / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** River widths (m) by OSM name, from the site's rules; streams count for distance only. */
const riverWidths = (R) => {
  const width = Object.fromEntries(R.rivers);
  return (tags) => width[tags.name] ?? (tags.waterway === 'river' ? width.other : 0);
};

/** Polylines of waterways in scene coordinates, with a coarse spatial index. */
function loadWaterways(dir = SITE_DATA, toScene = lonLatToScene, widthOf = riverWidths(RULES)) {
  const path = `${dir}/osm/waterways.json`;
  const lines = [];
  if (existsSync(path)) {
    const osm = JSON.parse(readFileSync(path, 'utf8'));
    for (const w of osm.ways) {
      if (!['river', 'stream', 'canal'].includes(w.tags.waterway)) continue;
      lines.push({ width: widthOf(w.tags), pts: w.coords.map(([lat, lon]) => toScene(lon, lat)) });
    }
  }
  const CELL = 100;
  const index = new Map();
  lines.forEach((l, li) => {
    for (let i = 0; i + 1 < l.pts.length; i++) {
      const a = l.pts[i], b = l.pts[i + 1];
      const pad = 60;
      for (let cx = Math.floor((Math.min(a.x, b.x) - pad) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + pad) / CELL); cx++) {
        for (let cz = Math.floor((Math.min(a.z, b.z) - pad) / CELL); cz <= Math.floor((Math.max(a.z, b.z) + pad) / CELL); cz++) {
          const key = cx * 100003 + cz;
          if (!index.has(key)) index.set(key, []);
          index.get(key).push([li, i]);
        }
      }
    }
  });
  /** Nearest river centreline within 60 m: { dist, width } (dist Infinity if none). */
  const nearest = (x, z, riversOnly) => {
    const segs = index.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
    let best = { dist: Infinity, width: 0 };
    if (!segs) return best;
    for (const [li, i] of segs) {
      const l = lines[li];
      if (riversOnly && l.width === 0) continue;
      const a = l.pts[i], b = l.pts[i + 1];
      const ex = b.x - a.x, ez = b.z - a.z;
      const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)));
      const d = Math.hypot(x - a.x - ex * t, z - a.z - ez * t);
      if (d - l.width / 2 < best.dist - best.width / 2) best = { dist: d, width: l.width };
    }
    return best;
  };
  return { lines, nearest };
}

/** Euclidean-ish (chamfer 3-4) distance in metres to cells where `seed` is set (n cells a row, `rows` rows). */
function distanceField(seed, n, spacing, rows = n) {
  const d = new Float32Array(n * rows).fill(1e9);
  for (let i = 0; i < n * rows; i++) if (seed[i]) d[i] = 0;
  const a = spacing, b = spacing * Math.SQRT2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (c > 0) d[i] = Math.min(d[i], d[i - 1] + a);
      if (r > 0) {
        d[i] = Math.min(d[i], d[i - n] + a);
        if (c > 0) d[i] = Math.min(d[i], d[i - n - 1] + b);
        if (c < n - 1) d[i] = Math.min(d[i], d[i - n + 1] + b);
      }
    }
  }
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = n - 1; c >= 0; c--) {
      const i = r * n + c;
      if (c < n - 1) d[i] = Math.min(d[i], d[i + 1] + a);
      if (r < rows - 1) {
        d[i] = Math.min(d[i], d[i + n] + a);
        if (c < n - 1) d[i] = Math.min(d[i], d[i + n + 1] + b);
        if (c > 0) d[i] = Math.min(d[i], d[i + n - 1] + b);
      }
    }
  }
  return d;
}

/**
 * Fills cells where `valid` is 0 with a smooth average of their valid
 * neighbourhood (push-pull over a box pyramid). `values` has `ch` channels;
 * the raster is n cells a row, `rows` rows.
 */
export function fillHoles(values, valid, n, ch, rows = n) {
  if (n <= 1 && rows <= 1) return;
  const m = Math.ceil(n / 2), mr = Math.ceil(rows / 2);
  const sv = new Float32Array(m * mr * ch), sw = new Float32Array(m * mr);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (!valid[i]) continue;
      const j = (r >> 1) * m + (c >> 1);
      sw[j] += 1;
      for (let k = 0; k < ch; k++) sv[j * ch + k] += values[i * ch + k];
    }
  }
  const coarseValid = new Uint8Array(m * mr);
  for (let j = 0; j < m * mr; j++) {
    if (sw[j] > 0) { coarseValid[j] = 1; for (let k = 0; k < ch; k++) sv[j * ch + k] /= sw[j]; }
  }
  if (coarseValid.some((v) => !v)) fillHoles(sv, coarseValid, m, ch, mr);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (valid[i]) continue;
      // Bilinear from the coarse level (cell centres at 2j + 0.5).
      const fr = Math.min(mr - 1, Math.max(0, (r - 0.5) / 2)), fc = Math.min(m - 1, Math.max(0, (c - 0.5) / 2));
      const r0 = Math.floor(fr), c0 = Math.floor(fc), r1 = Math.min(mr - 1, r0 + 1), c1 = Math.min(m - 1, c0 + 1);
      const tr = fr - r0, tc = fc - c0;
      for (let k = 0; k < ch; k++) {
        const at = (rr, cc) => sv[(rr * m + cc) * ch + k];
        values[i * ch + k] = (at(r0, c0) * (1 - tc) + at(r0, c1) * tc) * (1 - tr) + (at(r1, c0) * (1 - tc) + at(r1, c1) * tc) * tr;
      }
    }
  }
}

/** Separable box blur of radius `r` cells over a raster of n cells a row and `rows` rows with `ch` channels. */
export function boxBlur(src, n, ch, r, rows = n) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (const [from, to, horizontal] of [[src, tmp, true], [tmp, out, false]]) {
    const lines = horizontal ? rows : n, len = horizontal ? n : rows;
    for (let line = 0; line < lines; line++) {
      for (let k = 0; k < ch; k++) {
        const at = (p) => from[(horizontal ? line * n + p : p * n + line) * ch + k];
        let s = 0;
        for (let p = -r; p <= r; p++) s += at(Math.min(len - 1, Math.max(0, p)));
        for (let p = 0; p < len; p++) {
          to[(horizontal ? line * n + p : p * n + line) * ch + k] = s / (2 * r + 1);
          s += at(Math.min(len - 1, p + r + 1)) - at(Math.max(0, p - r));
        }
      }
    }
  }
  return out;
}

const worldCovers = new Map();

/** The ESA WorldCover classes on the land-cover grid (the active site's, or that in `dir`): { meta, wc }. */
export function loadWorldCover(dir = SITE_DATA) {
  if (!worldCovers.has(dir)) {
    const meta = JSON.parse(readFileSync(`${dir}/landcover/landcover.json`, 'utf8'));
    worldCovers.set(dir, { meta, wc: readU8(`${dir}/landcover/${meta.layers.worldcover.file}`) });
  }
  return worldCovers.get(dir);
}

const loaded = new Map();

/**
 * Loads the land-cover rasters and derives, on their 10 m grid: the class of
 * the model's date, the distance to water, and the base albedo (class colour
 * times the imagery's relative tint). `hf` is the terrain HeightField;
 * `estate(x, z)` is true on the site's worked ground (classifyInca), whose
 * modern surface does not tint it. `rulesAt(x, z)`, where given, names the
 * rules that hold at a cell (a region's corridor, regionRules); else the
 * active site's hold everywhere. The grid may be rectangular (a region's:
 * `width` by `height` cells). `other`, where given, reads another site's
 * data instead: { dir, toScene (lon, lat) => { x, z } in the frame of its
 * grid, rules } (a region's corridor, matching a member's ground at a seam).
 * `built`, where given, is the river the ground is cut for (./river.mjs) in
 * the frame of the grid: water lies in its channel only, and its cells and
 * what the satellite sees of the wider modern river beside it take the
 * colour of the bank (the bed and the water are drawn over them, and a grid
 * of 10 m or more would carry their colour far up the bank).
 * `given`: { medians, modern }: the class medians the imagery is read
 * against, where another grid's are to hold (the region beside this one, so
 * that the two agree at their seam), and (x, z) → whether a modern work lies
 * there that is to be left out (its cells take the ground about them).
 * One result per data folder, computed once.
 */
export function loadLandcover(hf, estate = () => false, rulesAt = null, other = null, built = null, given = {}) {
  const dir = other?.dir ?? SITE_DATA, base = other?.rules ?? RULES;
  if (loaded.has(dir)) return loaded.get(dir);
  const { meta, wc } = loadWorldCover(dir);
  const n = meta.width ?? meta.size, rows = meta.height ?? meta.size, sp = meta.spacing, cells = n * rows;
  const rgb8 = readU8(`${dir}/landcover/${meta.layers.s2rgb.file}`);
  const ndvi8 = readU8(`${dir}/landcover/${meta.layers.s2ndvi.file}`);
  const xOf = (c) => meta.originX + c * sp, zOf = (r) => meta.originZ + r * sp;

  // Height and slope from the terrain surface.
  const height = new Float32Array(cells), slope = new Float32Array(cells);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < n; c++) {
      const x = xOf(c), z = zOf(r), i = r * n + c;
      height[i] = hf.heightAt(x, z);
      const dx = (hf.heightAt(x + sp, z) - hf.heightAt(x - sp, z)) / (2 * sp);
      const dz = (hf.heightAt(x, z + sp) - hf.heightAt(x, z - sp)) / (2 * sp);
      slope[i] = (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI;
    }
  }

  // Water: WorldCover water cells and river channels from OSM; distance to
  // any watercourse, streams included.
  const ways = other ? loadWaterways(dir, other.toScene, riverWidths(base)) : loadWaterways();
  const channel = new Float32Array(cells); // fraction of the cell that is river
  const nearWay = new Uint8Array(cells);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      const near = ways.nearest(xOf(c), zOf(r), false);
      if (near.dist < sp * 0.75) nearWay[i] = 1;
      const riv = ways.nearest(xOf(c), zOf(r), true);
      channel[i] = coverage(riv.dist, riv.width, sp);
      if (wc[i] === 80) channel[i] = 1;
    }
  }
  const waterDist = distanceField(Uint8Array.from(channel, (v, i) => (v > 0.3 || nearWay[i] ? 1 : 0)), n, sp, rows);
  // 1 in the built river's channel, 2 water of today beside it.
  const river = new Uint8Array(cells), land = Uint8Array.from(wc), erased = new Uint8Array(cells);
  if (given.modern) for (let i = 0; i < cells; i++) if (given.modern(xOf(i % n), zOf(Math.floor(i / n)))) { erased[i] = 1; land[i] = 30; }
  if (built) {
    for (let i = 0; i < cells; i++) {
      const e = built.clear(xOf(i % n), zOf(Math.floor(i / n)));
      if (e === Infinity) continue;
      river[i] = e < 0 ? 1 : wc[i] === 80 ? 2 : 0;
      channel[i] = e < 0 ? 1 : 0;
    }
    const REACH = Math.ceil(150 / sp);
    for (let i = 0; i < cells; i++) if (river[i] === 2) {
      const c = i % n, r = Math.floor(i / n);
      let best = Infinity;
      for (let q = Math.max(0, r - REACH); q <= Math.min(rows - 1, r + REACH); q++) for (let p = Math.max(0, c - REACH); p <= Math.min(n - 1, c + REACH); p++) {
        const d = (p - c) ** 2 + (q - r) ** 2;
        if (d < best && wc[q * n + p] !== 80) { best = d; land[i] = wc[q * n + p]; }
      }
    }
  }

  const cls = new Uint8Array(cells);
  const owned = new Uint8Array(cells);
  // The rules of each cell, by index into `rulesList` (one entry unless `rulesAt` varies them).
  const rulesList = [base], ruleOf = new Uint8Array(cells);
  for (let i = 0; i < cells; i++) {
    const x = xOf(i % n), z = zOf(Math.floor(i / n));
    owned[i] = estate(x, z) ? 1 : 0;
    if (rulesAt) {
      const R = rulesAt(x, z);
      let k = rulesList.indexOf(R);
      if (k < 0) k = rulesList.push(R) - 1;
      ruleOf[i] = k;
    }
    cls[i] = channel[i] >= 0.5 ? COVER.WATER : classifyInca(land[i], height[i], slope[i], waterDist[i], owned[i] === 1, rulesList[ruleOf[i]]);
  }

  // Imagery: per-class median colour, then each pixel's tint relative to it.
  const obs = new Float32Array(cells * 3);
  const hasObs = (i) => rgb8[i * 3] > 0 && !river[i] && !erased[i];
  for (let i = 0; i < cells; i++) for (let k = 0; k < 3; k++) obs[i * 3 + k] = fromSrgbByte(rgb8[i * 3 + k]);
  const medians = { ...given.medians };
  for (const c of given.medians ? [] : TINTED) {
    const hist = [0, 1, 2].map(() => new Uint32Array(256));
    let count = 0;
    for (let i = 0; i < cells; i++) {
      if (cls[i] !== c || !hasObs(i)) continue;
      for (let k = 0; k < 3; k++) hist[k][rgb8[i * 3 + k]]++;
      count++;
    }
    if (count < 50) continue;
    medians[c] = hist.map((h) => {
      let acc = 0;
      for (let b = 0; b < 256; b++) { acc += h[b]; if (acc >= count / 2) return fromSrgbByte(b); }
      return 0;
    });
  }
  const tint = new Float32Array(cells * 3).fill(1);
  const tintValid = new Uint8Array(cells);
  for (let i = 0; i < cells; i++) {
    const m = medians[cls[i]];
    if (!m || !hasObs(i) || (owned[i] && cls[i] !== COVER.FOREST)) continue;
    const R = rulesList[ruleOf[i]], trees = cls[i] === COVER.FOREST || cls[i] === COVER.RIPARIAN;
    tint.set(tintRatio([obs[i * 3], obs[i * 3 + 1], obs[i * 3 + 2]], m, trees ? R.canopyTint : R.openTint), i * 3);
    tintValid[i] = 1;
  }
  // Cells without a usable observation (shadowed at acquisition, or a class
  // the imagery does not represent) take the smoothed tint around them plus
  // fine detail borrowed from observed ground a few hundred metres away, so
  // that they keep the texture of their surroundings.
  const low = Float32Array.from(tint);
  fillHoles(low, tintValid, n, 3, rows);
  const lowBlur = boxBlur(low, n, 3, 4, rows);
  const OFFSETS = [[37, 11], [-29, 23], [13, -41], [-43, -17], [61, -7]];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (tintValid[i]) continue;
      let j = -1;
      for (const [dc, dr] of OFFSETS) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < rows && cc >= 0 && cc < n && tintValid[rr * n + cc]) { j = rr * n + cc; break; }
      }
      for (let k = 0; k < 3; k++) {
        tint[i * 3 + k] = lowBlur[i * 3 + k] + (j >= 0 ? tint[j * 3 + k] - lowBlur[j * 3 + k] : 0);
      }
    }
  }

  const albedo = new Float32Array(cells * 3);
  for (let i = 0; i < cells; i++) {
    const ndvi = ndvi8[i] === 255 ? NaN : ndvi8[i] / 127 - 1;
    let a = classAlbedo(river[i] ? classifyInca(land[i], height[i], slope[i], waterDist[i], owned[i] === 1, rulesList[ruleOf[i]]) : cls[i], height[i], river[i] ? NaN : ndvi, rulesList[ruleOf[i]]);
    // Imagery tint on everything but fields, water and snow (the composite
    // keeps few snow observations: its glacier cells read as rock). Classes
    // the imagery does not represent (WOOD) carry the filled tint of their
    // surroundings.
    if (cls[i] !== COVER.FIELD && (cls[i] !== COVER.WATER || river[i]) && cls[i] !== COVER.SNOW) a = a.map((v, k) => v * tint[i * 3 + k]);
    // Steep ground shows more bare rock than its class suggests (but the
    // forest's canopy covers it: its imagery shows where rock breaks through;
    // and where the rules measure the classes themselves, their medians hold
    // the steep ground's rock).
    const rock = rulesList[ruleOf[i]].albedo || cls[i] === COVER.ROCK || cls[i] === COVER.WATER || cls[i] === COVER.FOREST ? 0 : smooth(38, 58, slope[i]) * 0.5;
    if (rock > 0) a = lerp3(a, ALBEDO.rock.map((v, k) => v * tint[i * 3 + k]), rock);
    albedo.set(a, i * 3);
  }

  const out = { meta, n, rows, spacing: sp, xOf, zOf, wc, cls, height, slope, waterDist, channel, albedo, ways, medians };
  loaded.set(dir, out);
  return out;
}

/** Fraction of a sample footprint of size `scale` covered by a channel of `width` at distance `dist`. */
export function coverage(dist, width, scale) {
  if (!(width > 0)) return 0;
  return Math.min(1, Math.max(0, (width / 2 - dist) / Math.max(scale, 1e-6) + 0.5)) * Math.min(1, width / Math.max(scale, 1e-6));
}

/** Separable tent filter of radius `r` cells over an RGB raster. */
export function tentFilter(src, n, r) {
  const w = Array.from({ length: 2 * r + 1 }, (_, i) => r + 1 - Math.abs(i - r));
  const ws = w.reduce((s, v) => s + v, 0);
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (const [from, to, horizontal] of [[src, tmp, true], [tmp, out, false]]) {
    for (let r0 = 0; r0 < n; r0++) {
      for (let c0 = 0; c0 < n; c0++) {
        for (let k = 0; k < 3; k++) {
          let s = 0;
          for (let j = -r; j <= r; j++) {
            const c = horizontal ? Math.min(n - 1, Math.max(0, c0 + j)) : c0;
            const rr = horizontal ? r0 : Math.min(n - 1, Math.max(0, r0 + j));
            s += from[(rr * n + c) * 3 + k] * w[j + r];
          }
          to[(r0 * n + c0) * 3 + k] = s / ws;
        }
      }
    }
  }
  return out;
}
