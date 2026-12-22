// Terrain v2's vegetation maps (layer v, src/shared/terrain2.js):
// per node a class (VEG, src/shared/terrain2/forest.js), the canopy cover
// and the canopy height, from which the viewer places its trees and raises
// the far ground into the canopy. Read from
// - the ground cover of the model's date (../landcover.mjs, classAt: modern
//   WorldCover read by the site's rules), so forest, scrub, grass, puna,
//   rock and water stand where they do on the ground's colours;
// - the clearings of 1520: the llaqta's works (its plans' areas whole), the
//   terrace walls OpenStreetMap traces round it, and the Inca roads (their
//   tread and verge, and the trail beyond the detail box), each cleared and
//   ringed by a cut margin where the forest regrows lower and thinner
//   (class edge);
// - the forest's structure (src/shared/params/sites/machu-picchu/terrain2/
//   vegetation.js): canopy height by elevation, taller in hollows and lower
//   on spurs, varied between stands (on a 16 m grid), and tree-fall gaps
//   filled with bamboo.
// Cover fades out towards the tile's edge with the forest correction
// (MP_TERRAIN.forest.edge), where the ground is the surface model's canopy.
//
// Levels: 4 m over the detail box and along the trail beyond it, 16 m over
// the tile; the 16 m nodes are the mean of samples every 8 m and take the
// class most of them have. Not feathered between levels: a class does not
// interpolate. The height is the stand's (what the canopy would be there,
// on a 16 m grid), on every node of the 16 m level only (the 4 m level's
// height channel is 0): it is continuous and compresses to little. Where a
// tree stands, its class scales it (src/shared/terrain2/forest.js,
// standHeight: the cut margin by its cover, gaps, scrub).
// Each tile is cached (./cache.mjs) under its own global key, so the ground's
// tiles do not depend on this module and an edit here rebuilds only these.
// The vegetation's parameters are not in that key: each tile's key holds the
// values of the parameters its computation read (recorded as it ran, kept in
// the cache's deps.json), so a change to the trees' or the light's
// parameters rebuilds no tile, and one to the clearings only the tiles that
// reach a clearing.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import { lonLatToScene, SITE_DATA } from '../../../src/shared/config.js';
import { MP_TERRAIN, values } from '../../../src/shared/params/index.js';
import { MP_VEGETATION } from '../../../src/shared/params/sites/machu-picchu/terrain2/vegetation.js';
import { HEIGHT_STEP, VEG, VEG_NAMES } from '../../../src/shared/terrain2/forest.js';

const HEIGHT_LEVEL = 4; // the level whose nodes carry the stands' height
import { spacing, TILE } from '../../../src/shared/terrain2.js';
import { COVER, fbm, RULES } from '../landcover.mjs';
import { createBuildCache, importGraph } from './cache.mjs';

export const VEGETATION = values(MP_VEGETATION);
const FOREST = values(MP_TERRAIN).forest;
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const GAP = 0.8; // fbm above this is a gap: about 6 % of the forest (VEGETATION.canopy.gaps)

/** Canopy height at elevation e from the registry's points, linear between them. */
export function canopyHeight(e, points = VEGETATION.canopy.height) {
  if (e <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (e <= points[i][0]) { const [e0, h0] = points[i - 1], [e1, h1] = points[i]; return h0 + ((h1 - h0) * (e - e0)) / (e1 - e0); }
  }
  return points[points.length - 1][1];
}

/** The terrace walls OpenStreetMap traces round the llaqta: [[a, b], ...] in scene m. */
function terraceWalls() {
  const osm = JSON.parse(readFileSync(`${SITE_DATA}/osm/llaqta.json`, 'utf8'));
  const out = [];
  for (const w of osm.ways) {
    if (w.tags?.barrier !== 'retaining_wall') continue;
    const pts = w.coords.map(([lat, lon]) => lonLatToScene(lon, lat));
    for (let i = 0; i + 1 < pts.length; i++) out.push([pts[i], pts[i + 1]]);
  }
  return out;
}

/**
 * @param t the terrain (../parts/terrain.mjs, loadTerrain)
 * @param TB the tile's bounds; D the detail box
 * @param inHole (x, z) → whether the llaqta's patch is there; HB its box
 * @param worksDist (x, z) → distance from the llaqta's works, m (0 on them; large off its patch)
 * @param roadClear (x, z) → distance from the edge of a road's tread and verge, m (≤ 0 on it; large far from any)
 * @param distanceGrid the chamfer distance helper of ./index.mjs
 * @param store, buildLayer, tilesOf, regions { near2 (the 4 m level), all }, local the products' local key
 *   (rect, margin) → string, cacheDir
 */
/**
 * The parameters as an object whose reads are recorded: reading
 * `P.group.name` marks 'group.name' (a parameter is read whole, arrays
 * included).
 */
function recorded(V) {
  const paths = [], mark = [];
  let gen = 1;
  const P = {};
  for (const [g, group] of Object.entries(V)) {
    if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
    P[g] = {};
    for (const k of Object.keys(group)) {
      const i = paths.push(`${g}.${k}`) - 1, v = group[k];
      mark.push(0);
      Object.defineProperty(P[g], k, { get() { mark[i] = gen; return v; }, enumerable: true });
    }
  }
  return {
    P,
    /** Forgets what was read. */
    clear() { gen++; },
    /** The parameters read since clear(), sorted. */
    reads: () => paths.filter((_, i) => mark[i] === gen).sort(),
    value: (path) => { const [g, k] = path.split('.'); return V[g]?.[k]; },
  };
}
const PARAMS_FILE = /\/params\/sites\/[^/]+\/terrain2\/vegetation\.js$/;

export function vegetationLayer({ t, TB, inHole, HB, worksDist, roadClear, distanceGrid, store, buildLayer, tilesOf, regions, local, cacheDir }) {
  const t0 = Date.now();
  const R = recorded(VEGETATION), P = R.P;
  const inBox = (b, x, z) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;

  // --- The llaqta's clearing: its works, and the terrace walls traced beyond them.
  const walls = terraceWalls();
  const box = { x0: HB.x0 - 400, x1: HB.x1 + 400, z0: HB.z0 - 400, z1: HB.z1 + 400 };
  for (const [a, b] of walls) for (const p of [a, b]) { box.x0 = Math.min(box.x0, p.x - 100); box.x1 = Math.max(box.x1, p.x + 100); box.z0 = Math.min(box.z0, p.z - 100); box.z1 = Math.max(box.z1, p.z + 100); }
  const C = 2;
  const siteGrid = distanceGrid(box, C, (mark) => {
    for (let z = box.z0; z <= box.z1; z += C) for (let x = box.x0; x <= box.x1; x += C) {
      if (worksDist(x, z) < C / 2) mark(x, z);
    }
  });
  const wallGrid = distanceGrid(box, C, (mark) => {
    for (const [a, b] of walls) {
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)));
      for (let k = 0; k <= n; k++) mark(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n);
    }
  });
  /** Distance from the llaqta's cleared ground, m (≤ 0 in it). */
  const clearDist = (x, z) => (inBox(box, x, z) ? Math.min(siteGrid(x, z), wallGrid(x, z)) - P.clearing.walls : 1e9);

  // --- The stands' height: by elevation, relief and stand, on a 16 m grid ------------
  // read bilinearly (stands are 40–160 m across; the grid keeps the channel
  // smooth). On the 30 m surface (the forest's ground), not the sub-grid
  // relief: the stand follows the hillside's form.
  const SG = 16, stands = new Map();
  const standNode = (i, j) => {
    // (The parameters read before the memo, so that every tile reading a node records them.)
    const [hollow, spur] = P.canopy.relief, [amp, w0, w1] = P.canopy.noise, heights = P.canopy.height;
    const key = (i + 32768) * 65536 + (j + 32768);
    let v = stands.get(key);
    if (v !== undefined) return v;
    const x = i * SG, z = j * SG, e = hf.heightAt(x, z);
    const d = 30, lap = (hf.heightAt(x + d, z) + hf.heightAt(x - d, z) + hf.heightAt(x, z + d) + hf.heightAt(x, z - d)) / 4 - e;
    const relief = lap > 0 ? lerp(1, hollow, Math.min(1, lap / 3)) : lerp(1, spur, Math.min(1, -lap / 3));
    v = canopyHeight(e, heights) * relief * (1 + amp * fbm(x, z, { minWave: w0, maxWave: w1, scale: SG, seed: 41 }));
    stands.set(key, v);
    return v;
  };
  const standAt = (x, z) => {
    const fx = x / SG, fz = z / SG, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    return (standNode(i, j) * (1 - u) + standNode(i + 1, j) * u) * (1 - v) + (standNode(i, j + 1) * (1 - u) + standNode(i + 1, j + 1) * u) * v;
  };

  // --- One sample: [class, cover 0..1, height m] --------------------------------
  const hf = t.hf;
  const sample = (x, z, s) => {
    // The stand's height, everywhere (standAt).
    const e = hf.heightAt(x, z), h = standAt(x, z);
    const dC = clearDist(x, z), dR = roadClear(x, z) - P.clearing.road[0];
    const m = Math.max(0, Math.min(dC / P.clearing.margin, dR / P.clearing.road[1], 1));
    const lc = t.classAt(x, z);
    // (A road's verge in the forest carries no tree, but the litter and the shade of the crowns that reach over it.)
    if (inHole(x, z) || dC <= 0 || dR <= 0) return [VEG.CLEARED, dC > 0 && !inHole(x, z) && lc === COVER.FOREST ? P.clearing.litter : 0, h];
    switch (lc) {
      case COVER.WATER: case COVER.ROCK: case COVER.SNOW: return [VEG.NONE, 0, h];
      case COVER.TERRACE: case COVER.FIELD: return [VEG.CLEARED, 0, h];
      case COVER.WETLAND: return [VEG.PUNA, 0, h];
      // (Below the puna, shrubs scattered in the grass, bunched.)
      case COVER.GRASS: {
        const thick = e > RULES.puna[0] ? 0 : P.canopy.scattered * smooth(0.5 + 0.9 * fbm(x, z, { minWave: 12, maxWave: 90, scale: s, seed: 47 }));
        return thick > 0.02 ? [VEG.SCRUB, thick * smooth(m), h] : [e > RULES.puna[0] ? VEG.PUNA : VEG.GRASS, 0, h];
      }
      default: break;
    }
    const edge = Math.min(TB.x1 - x, x - TB.x0, TB.z1 - z, z - TB.z0);
    const fade = smooth(edge / FOREST.edge);
    if (lc === COVER.SHRUB) return [VEG.SCRUB, P.canopy.cover[3] * fade, h];
    // Forest (and riparian forest); the cut margin round the clearings thinner.
    let cover = lc === COVER.RIPARIAN ? P.canopy.cover[1] : P.canopy.cover[0];
    let cls = VEG.FOREST;
    if (m < 1) {
      cls = VEG.EDGE;
      cover = lerp(P.canopy.cover[2], cover, smooth(m));
    } else if (fbm(x, z, { minWave: P.canopy.gaps[1], maxWave: 2 * P.canopy.gaps[1], scale: s, seed: 43 }) > GAP) {
      // A tree-fall gap: bamboo and regrowth.
      cls = VEG.BAMBOO; cover *= 0.3;
    }
    return [cls, cover * fade, h];
  };

  // --- Nodes, cached by tile -------------------------------------------------------
  const global = createHash('sha256');
  for (const f of importGraph([fileURLToPath(import.meta.url)], PARAMS_FILE)) global.update(relative(process.cwd(), f)).update('\0').update(readFileSync(f));
  const raw = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  global.update(raw(t.hf.h)).update(raw(t.landcover.cls)).update(readFileSync(`${SITE_DATA}/osm/llaqta.json`));
  global.update(JSON.stringify({ TB, HB, box }));
  const cache = createBuildCache(`${cacheDir}/vegetation`, global.digest('hex'));
  // Per tile (its key without the parameters): the parameters it read when last computed.
  const depsFile = `${cacheDir}/vegetation/deps.json`;
  const deps = existsSync(depsFile) ? JSON.parse(readFileSync(depsFile, 'utf8')) : {}, usedDeps = {};
  let computed = 0;
  const withParams = (base, paths) => cache.key(base, JSON.stringify(paths.map((q) => [q, R.value(q)])));
  const counts = new Float64Array(VEG_NAMES.length);
  const nodeV = (k, tx, tz) => {
    const s = spacing(k), w = TILE * s;
    const rect = { x0: tx * w, x1: (tx + 1) * w - s, z0: tz * w, z1: (tz + 1) * w - s };
    const base = cache.key(`v${k}`, rect.x0, rect.x1, rect.z0, rect.z1, local(rect, 64 + 2 * s));
    if (deps[base]) {
      const hit = cache.get(withParams(base, deps[base]));
      if (hit) { usedDeps[base] = deps[base]; return hit.v.slice(); }
    }
    R.clear();
    computed++;
    const out = new Uint8Array(TILE * TILE * 3);
    const sub = Math.max(1, Math.min(s / 4, 2)), st = s / sub, votes = new Float64Array(VEG_NAMES.length);
    for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
      const x = (tx * TILE + i) * s, z = (tz * TILE + j) * s;
      let cover = 0, hs = 0;
      votes.fill(0);
      for (let b = 0; b < sub; b++) for (let a = 0; a < sub; a++) {
        const [c, cv, h] = sample(sub > 1 ? x + (a + 0.5) * st - s / 2 : x, sub > 1 ? z + (b + 0.5) * st - s / 2 : z, st);
        votes[c]++; cover += cv; hs += h;
      }
      let cls = 0;
      for (let c = 1; c < votes.length; c++) if (votes[c] > votes[cls]) cls = c;
      const o = (j * TILE + i) * 3;
      out[o] = cls;
      out[o + 1] = Math.round(Math.min(1, cover / (sub * sub)) * 255);
      out[o + 2] = k === HEIGHT_LEVEL ? Math.round(Math.min(255, hs / (sub * sub) / HEIGHT_STEP)) : 0;
    }
    const paths = R.reads();
    cache.put(withParams(base, paths), { v: out });
    usedDeps[base] = paths;
    return out;
  };
  const vTiles = buildLayer(store, 'v', [
    { k: 2, tiles: tilesOf(2, regions.near2), compute: nodeV },
    { k: 4, tiles: tilesOf(4, regions.all), compute: nodeV },
  ], 0);
  // Shares over the detail box's 4 m level, for the log.
  let n = 0;
  for (const [tx, tz] of vTiles[2]) {
    const v = store.get('v', 2, tx, tz);
    for (let i = 0; i < TILE * TILE; i++) { counts[v[i * 3]]++; n++; }
  }
  const removed = cache.prune();
  writeFileSync(depsFile, JSON.stringify(usedDeps));
  console.log(`Terrain v2: vegetation in ${Object.values(vTiles).reduce((a, l) => a + l.length, 0)} tiles (${Object.entries(vTiles).map(([k, l]) => `${k}: ${l.length}`).join(', ')}); over the box ${VEG_NAMES.map((name, c) => `${name} ${((100 * counts[c]) / n).toFixed(1)}%`).join(', ')}; ${((Date.now() - t0) / 1000).toFixed(1)} s (cache: ${cache.stats.hits} kept, ${computed} computed, ${removed} removed)`);
  return vTiles;
}
