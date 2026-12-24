// Terrain v2 (BAKE_TERRAIN=v2, baked/<site>-t2/): the open
// ground of a site's tile as images in a pyramid of tiles
// (src/shared/terrain2.js), drawn by the viewer's clipmap (src/terrain2/).
//
// - Heights (layer h): the site's ground (../parts/terrain.mjs: the surface
//   model, its forest lowered to the ground beneath (forestCorrection), the
//   sub-grid relief and gullies now over the whole tile) with the Inca
//   roads' designed levels written in (../road.mjs, plan.designed: bench,
//   banks, causeways) and, round the llaqta's ground patch, the near mesh's
//   surface the patch was built to meet. 1 m along the roads over the whole
//   tile, 2 m within 250 m of them and the llaqta in the detail box (40 m
//   beyond it), 4 m over the box and along the roads, 8 m over the tile, and
//   coarser levels filtered from those.
// - Material (m): albedo, a feature code and the soil pattern's cover, 2 m
//   by the roads, 4 m over the box and along the roads, 16 m over the tile.
// - Light (l): sky and one bounce, traced at points on the ground (`points`
//   parts, tools/bake.mjs) every 8 m over the box and 32 m over the tile.
// - Sun (s): the shadow as a signed distance field from the shadow textures
//   of two occluders (traced against, never drawn): `t2-ground` over the
//   box, a 4 m mesh refined to 1 m along the roads, its texture at 2 m; and
//   `t2-ground-far` over the rest of the tile, 16 m, refined to 4 and 1 m
//   along the roads, its texture at 8 m.
//   The buildings and roads are traced against the same two meshes.
// - Vegetation (v): class, canopy cover and canopy height (./vegetation.mjs),
//   at the material's levels; the viewer places its trees on them
//   (src/shared/terrain2/forest.js, src/terrain2/vegetation/), and the
//   bake places the same trees to draw their crowns' shadows (layer c, 1 m
//   over the box, ./crowns.mjs).

import * as THREE from 'three';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spacing, TILE, sampleLevel } from '../../../src/shared/terrain2.js';
import { SITE_DATA } from '../../../src/shared/config.js';
import { MP_TERRACES, MP_TERRAIN, ROADS, TERRAIN, values } from '../../../src/shared/params/index.js';
import { linearToSrgb } from '../export.mjs';
import { loadWorldCover } from '../landcover.mjs';
import { groundCover, loadTerrain, nearHeightAt } from '../parts/terrain.mjs';
import { roadColour } from '../road.mjs';
import { boxesRegion, buildLayer, cellRegion, createStore, presentTiles, writeTiles } from './pyramid.mjs';
import { createBuildCache, createLocalIndex, importGraph } from './cache.mjs';
import { VEGETATION, vegetationLayer } from './vegetation.mjs';
import { CROWN_LEVEL, crownField } from './crowns.mjs';

const FOREST = values(MP_TERRAIN).forest;
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

// Levels each layer stores (k: nodes every 2^k m).
export const LEVELS = { h: [0, 1, 2, 3, 4, 5, 6, 7], m: [1, 2, 4], l: [3, 5], s: [1, 3], v: [2, 4] };
// The vegetation's own code and parameters, left out of the ground's build key (./vegetation.mjs keeps its own).
const VEGETATION_CODE = /\/(terrain2\/vegetation\.mjs|terrain2\/crowns\.mjs|terrain2\/forest\.js|terrain2\/crown\.js|terrain2\/vegetation\.js)$/;
const CRAG = values(TERRAIN).cover.rockGranite, BANK = values(MP_TERRACES).albedo.sward;
const ROAD_BAND = 16; // m round a road's centreline with 1 m heights
const FAR_BAND = 40; // m round a road beyond the detail box with 2 and 4 m heights and 4 m material
const ROAD_EDGE = 12; // m over which a road's ground gives way to the hillside's at the tile's edge, where the corridor's mesh takes over
const NEAR_BAND = 250; // m round the roads and the llaqta with 2 m heights and material
const FINE = 10; // m round a road's centreline where the occluder is refined to 1 m
const HOLE_BLEND = 8; // m over which the ground meets the near mesh's surface round the llaqta's patch
const BLEND = 64; // m over which the box's traced light and sun give way to the tile's at its edge

/**
 * The surface model's forest lowered to the ground beneath it: each node by
 * FOREST.bias times its share of WorldCover tree pixels within 50 m, the
 * share blurred over about 90 m, fading out over FOREST.edge at the tile's
 * edge and round the llaqta (`keep(x, z)`: how far a point lies outside it). Returns { heights, delta }.
 */
export function forestCorrection(heights, meta, keep) {
  const { meta: cm, wc } = loadWorldCover();
  const n = meta.size, sp = meta.spacing, ln = cm.size, k = Math.round(sp / cm.spacing), half = Math.round(20 / cm.spacing);
  let share = new Float32Array(n * n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let hit = 0, all = 0;
      for (let a = -half; a <= half; a++) {
        for (let b = -half; b <= half; b++) {
          const rr = k * r + a, cc = k * c + b;
          if (rr < 0 || cc < 0 || rr >= ln || cc >= ln) continue;
          all++;
          if (wc[rr * ln + cc] === 10) hit++; // ESA WorldCover: tree cover
        }
      }
      share[r * n + c] = all ? hit / all : 0;
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(n * n);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        let s = 0, w = 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          const rr = r + a, cc = c + b;
          if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
          s += share[rr * n + cc]; w++;
        }
        next[r * n + c] = s / w;
      }
    }
    share = next;
  }
  const out = Float32Array.from(heights), delta = new Float32Array(n * n);
  const span = (n - 1) * sp;
  const [margin, ramp] = FOREST.keep;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const x = meta.originX + c * sp, z = meta.originZ + r * sp;
      const edge = Math.min(c * sp, span - c * sp, r * sp, span - r * sp);
      const out2 = keep(x, z);
      const d = FOREST.bias * share[r * n + c] * smooth(edge / FOREST.edge) * smooth((out2 - margin) / ramp);
      delta[r * n + c] = d;
      out[r * n + c] -= d;
    }
  }
  let lowered = 0, max = 0;
  for (const d of delta) { if (d > 1) lowered++; max = Math.max(max, d); }
  console.log(`Terrain v2: forest ground lowered at ${lowered} of ${n * n} nodes (up to ${max.toFixed(1)} m)`);
  return { heights: out, delta, meta };
}

/** Approximate distance (m) to the nearest marked cell, by a two-pass chamfer on a grid of `cell` m over `box`. */
function distanceGrid(box, cell, seed) {
  const nx = Math.ceil((box.x1 - box.x0) / cell) + 1, nz = Math.ceil((box.z1 - box.z0) / cell) + 1;
  const d = new Float32Array(nx * nz).fill(1e9);
  seed((x, z) => {
    const c = Math.round((x - box.x0) / cell), r = Math.round((z - box.z0) / cell);
    if (c >= 0 && r >= 0 && c < nx && r < nz) d[r * nx + c] = 0;
  });
  const a = cell, b = cell * Math.SQRT2;
  for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) {
    const i = r * nx + c;
    let v = d[i];
    if (c > 0) v = Math.min(v, d[i - 1] + a);
    if (r > 0) { v = Math.min(v, d[i - nx] + a); if (c > 0) v = Math.min(v, d[i - nx - 1] + b); if (c < nx - 1) v = Math.min(v, d[i - nx + 1] + b); }
    d[i] = v;
  }
  for (let r = nz - 1; r >= 0; r--) for (let c = nx - 1; c >= 0; c--) {
    const i = r * nx + c;
    let v = d[i];
    if (c < nx - 1) v = Math.min(v, d[i + 1] + a);
    if (r < nz - 1) { v = Math.min(v, d[i + nx] + a); if (c < nx - 1) v = Math.min(v, d[i + nx + 1] + b); if (c > 0) v = Math.min(v, d[i + nx - 1] + b); }
    d[i] = v;
  }
  return (x, z) => {
    const fc = (x - box.x0) / cell, fr = (z - box.z0) / cell;
    if (fc < 0 || fr < 0 || fc > nx - 1 || fr > nz - 1) return 1e9;
    const c = Math.min(nx - 2, Math.floor(fc)), r = Math.min(nz - 2, Math.floor(fr)), u = fc - c, v = fr - r;
    const at = (cc, rr) => d[rr * nx + cc];
    return (at(c, r) * (1 - u) + at(c + 1, r) * u) * (1 - v) + (at(c, r + 1) * (1 - u) + at(c + 1, r + 1) * u) * v;
  };
}

/**
 * @param llaqta the llaqta's parts (../parts/llaqta.mjs): its patch's holes and ground
 * @param roads the roads (../parts/inca-roads.mjs, v2): plan, ground keys
 * @param detail the detail box (SITES[id].terrain2.detail), on a 32 m grid
 * @param forest forestCorrection's result
 * @param keys what else the ground depends on that the site decides (its
 *   kept areas, the estate's outline): part of every cached product's key
 * @param cacheDir the build cache (./cache.mjs)
 * @returns { parts, afterLight }
 */
export function terrain2Parts({ llaqta, roads, detail: D, forest, keys = {}, cacheDir, article = 'machu-picchu' }) {
  const t = loadTerrain();
  const tStart = Date.now();
  const meta = t.meta, sp = meta.spacing;
  const TB = { x0: meta.originX, x1: meta.originX + (meta.size - 1) * sp, z0: meta.originZ, z1: meta.originZ + (meta.size - 1) * sp };
  const cx = (x) => Math.min(TB.x1, Math.max(TB.x0, x)), cz = (z) => Math.min(TB.z1, Math.max(TB.z0, z));
  const inBox = (b, x, z) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
  const plan = roads.plan;

  // --- Distances: to the llaqta's patch and the roads
  // The llaqta's patch is cut out of the drawn ground where its works stand
  // (llaqta.worked); on the hillside between and round them this ground is
  // drawn, at the patch's heights.
  const holes = llaqta.worked ?? llaqta.holes;
  const HB = llaqta.holes.reduce((b, h) => ({ x0: Math.min(b.x0, h.x0), x1: Math.max(b.x1, h.x1), z0: Math.min(b.z0, h.z0), z1: Math.max(b.z1, h.z1) }), { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity });
  const HC = 7.5, hx = Math.round((HB.x1 - HB.x0) / HC), hz = Math.round((HB.z1 - HB.z0) / HC);
  const holeMask = new Uint8Array(hx * hz), patchMask = new Uint8Array(hx * hz);
  for (const [cells, mask] of [[holes, holeMask], [llaqta.holes, patchMask]]) for (const h of cells) {
    for (let r = Math.round((h.z0 - HB.z0) / HC); r < Math.round((h.z1 - HB.z0) / HC); r++) {
      for (let c = Math.round((h.x0 - HB.x0) / HC); c < Math.round((h.x1 - HB.x0) / HC); c++) mask[r * hx + c] = 1;
    }
  }
  const inPatch = (x, z) => {
    const c = Math.floor((x - HB.x0) / HC), r = Math.floor((z - HB.z0) / HC);
    return c >= 0 && r >= 0 && c < hx && r < hz && patchMask[r * hx + c] === 1;
  };
  const inHole = (x, z) => {
    const c = Math.floor((x - HB.x0) / HC), r = Math.floor((z - HB.z0) / HC);
    return c >= 0 && r >= 0 && c < hx && r < hz && holeMask[r * hx + c] === 1;
  };
  const holeBox = { x0: HB.x0 - 300, x1: HB.x1 + 300, z0: HB.z0 - 300, z1: HB.z1 + 300 };
  // Distance from the patch's edge, outside it (cells seeded at their centres, less half a cell).
  const holeGrid = distanceGrid(holeBox, 2.5, (mark) => { for (let r = 0; r < hz; r++) for (let c = 0; c < hx; c++) if (patchMask[r * hx + c]) for (const a of [0.17, 0.5, 0.83]) for (const b of [0.17, 0.5, 0.83]) mark(HB.x0 + (c + a) * HC, HB.z0 + (r + b) * HC); });
  const patchDist = (x, z) => (inPatch(x, z) ? 0 : inBox(holeBox, x, z) ? Math.max(0.01, holeGrid(x, z)) : 1e9);
  // (The outworks beside the roads, `roads.open` [{ x, z, r }], count as road: fine ground, and no forest on them.)
  const open = roads.open ?? [];
  const roadDist = distanceGrid(TB, 4, (mark) => {
    for (const r of plan.roads) for (let s = 0; s <= r.L; s += 1) { const q = r.xz(s); mark(q.x, q.z); }
    for (const o of open) for (let a = -o.r; a <= o.r; a += 2) for (let b = -o.r; b <= o.r; b += 2) if (Math.hypot(a, b) <= o.r) mark(o.x + a, o.z + b);
  });
  // --- The ground: H(x, z) ---------------------------------------------------
  // The roads' levels; at the tile's edge let out into the hillside, whose heights the corridor's mesh meets there.
  const designed = (x, z) => {
    const L = plan.designed(x, z);
    if (!L) return null;
    const edge = Math.min(x - TB.x0, TB.x1 - x, z - TB.z0, TB.z1 - z);
    if (edge < ROAD_EDGE) { const h = t.ground.heightAt(x, z); L.y = h + (L.y - h) * smooth(edge / ROAD_EDGE); }
    return L;
  };
  const H = (x, z) => {
    x = cx(x); z = cz(z);
    const dh = patchDist(x, z);
    if (dh === 0) return llaqta.groundAt(x, z);
    let h = t.ground.heightAt(x, z);
    const L = designed(x, z);
    if (L) h = L.y;
    if (dh < HOLE_BLEND) h = nearHeightAt(x, z) + (h - nearHeightAt(x, z)) * smooth(dh / HOLE_BLEND);
    return h;
  };
  // Forest correction at (x, z), bilinear on its 30 m nodes.
  const forestAt = (x, z) => {
    const n = meta.size, fc = (cx(x) - meta.originX) / sp, fr = (cz(z) - meta.originZ) / sp;
    const c = Math.min(n - 2, Math.floor(fc)), r = Math.min(n - 2, Math.floor(fr)), u = fc - c, v = fr - r, d = forest.delta;
    return (d[r * n + c] * (1 - u) + d[r * n + c + 1] * u) * (1 - v) + (d[(r + 1) * n + c] * (1 - u) + d[(r + 1) * n + c + 1] * u) * v;
  };

  // --- Feature codes (layer m's fourth channel) -------------------------------
  const codes = [
    { key: 't2:hillside', label: 'Ridge and gorge of Machu Picchu', kind: 'part', evidence: 'measured', source: 'copernicusDem', article,
      ref: 'GLO-30 with drainage relief' },
    { key: 't2:forest-ground', label: 'Ground under the cloud forest', kind: 'part', evidence: 'inferred', source: 'hawker2022', article: 'terrain-model',
      ref: 'GLO-30 less the canopy height' },
    ...roads.groundKeys.slice(1),
  ];
  const ROAD_CODE = [null, 2, 3, 4]; // roadColour ids: hillside, tread/shoulder, bank, gap
  const CANAL_CODE = codes.length - 1; // the canal terrace's ground, the last of the ground keys
  // The trees of the forest (src/terrain2/vegetation/), for the readout and the evidence overlay.
  const vegetationCode = codes.length;
  codes.push({ key: 't2:cloud-forest', label: 'Cloud forest (trees placed by rule)', kind: 'part', evidence: 'inferred', source: 'planMaestroShm', article,
    ref: 'Canopy 15–25 m (Plan Maestro); trees placed on the vegetation maps by a seeded pattern' });
  const u8 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);

  /** Material at (x, z) for nodes s m apart: [r, g, b (sRGB), code, wet, hollow, rock], 0..255. */
  const material = (x, z, s) => {
    x = cx(x); z = cz(z);
    const nrm = t.ground.normalAt(x, z);
    // The albedo's own variation down to 4 m; finer, the shader's soil pattern.
    let albedo = t.albedoAt(x, z, Math.max(s, 4));
    let cover = groundCover(t.ground, x, z, nrm[1], t.classAt);
    let code = forestAt(x, z) > 2 ? 1 : 0;
    const L = designed(x, z);
    if (L) {
      const c = roadColour(albedo, x, z, L);
      albedo = c.albedo;
      if (c.id) code = L.canal ? CANAL_CODE : ROAD_CODE[c.id];
      if (!(L.kind === 'bank' && L.cut < 0.05 && L.fill < 0.05)) cover = [nrm[1], L.kind === 'bank' ? cover[1] * 0.5 : 0, 0.5, L.kind === 'bank' && L.cut > 0.05 && L.rock > 0.5 ? cover[3] : 0];
      if (L.kind === 'gap') cover[3] = Math.max(cover[3], roads.cliff?.(x, z) ?? 0);
    }
    // (A cliff the site shapes, `roads.crags`: bare granite, with moss and grass where a ledge holds them.)
    const crag = Math.max(0, ...(roads.crags ?? []).map((c) => c.face(x, z)));
    if (crag > 0 && !(L && ['tread', 'shoulder', 'wall'].includes(L.kind))) {
      const k = crag * smooth((0.98 - t.ground.normalAt(x, z)[1]) / 0.3);
      albedo = albedo.map((v, i) => v + (CRAG[i] - v) * k); cover = [cover[0], cover[1] * (1 - k), cover[2], Math.max(cover[3], k)];
    }
    // (Ground a site shapes that is overgrown however steep, `green`.)
    const green = Math.max(0, ...(roads.crags ?? []).map((c) => c.green?.(x, z) ?? 0));
    if (green > 0 && !(L && ['tread', 'shoulder', 'wall'].includes(L.kind))) {
      const k = green * Math.max(cover[3], smooth((0.82 - nrm[1]) / 0.2));
      albedo = albedo.map((v, i) => v + (BANK[i] - v) * k); cover = [cover[0], cover[1], cover[2], cover[3] * (1 - green)];
    }
    // (A river's bed and bars, `bed` with its `albedo`: bare gravel.)
    for (const { bed } of roads.crags ?? []) {
      const k = bed && !(L && ['tread', 'shoulder', 'wall'].includes(L.kind)) ? bed(x, z) : 0;
      if (k > 0) { albedo = albedo.map((v, i) => v + (bed.albedo[i] - v) * k); cover = [cover[0], cover[1] * (1 - k), cover[2], cover[3] * (1 - k)]; }
    }
    // Hollowness in steps of 2/31 (it darkens by at most a quarter, so a
    // step is 1.6 % of albedo and the error at most 0.8 %): its noise does
    // not compress. Convex ground (below 0.5) is stored as the step just
    // below 0.5: the soil pattern darkens hollows only (max(0, hollow −
    // 0.5), bakedMaterial.js), and the spurs' noise was a third of the
    // material's bytes.
    const hq = Math.max(15, Math.round(cover[2] * 31));
    return [u8(linearToSrgb(albedo[0])), u8(linearToSrgb(albedo[1])), u8(linearToSrgb(albedo[2])), code, u8(cover[1]), u8((15 + 2 * Math.round((hq - 15) / 2)) / 31), u8(cover[3])];
  };

  // --- The build cache ---------------------------------------------------------
  // Each tile's values and each block of the occluders and light points are
  // kept under a key of their inputs (./cache.mjs): the global ones (this
  // build's code, the ground and land cover as loaded, the codes, what the
  // site passes in `keys`), and the local ones within their window: the
  // roads' design and the llaqta's patch.
  const global = createHash('sha256');
  for (const f of importGraph([fileURLToPath(import.meta.url)], VEGETATION_CODE)) global.update(relative(process.cwd(), f)).update('\0').update(readFileSync(f));
  const raw = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  global.update(raw(t.hf.h)).update(raw(forest.delta)).update(raw(t.albedo));
  global.update(raw(t.landcover.albedo)).update(raw(t.landcover.cls));
  for (const f of ['terrain/heightmap.json', 'terrain/heightmap.f32', 'osm/waterways.json']) if (existsSync(`${SITE_DATA}/${f}`)) global.update(f).update(readFileSync(`${SITE_DATA}/${f}`));
  global.update(JSON.stringify({ D, TB, codes, keys, HB, HC, hx, hz, holeBox, LEVELS }));
  const cache = createBuildCache(cacheDir, global.digest('hex'));
  const idx = createLocalIndex();
  plan.roads.forEach((r, ri) => {
    // (A tunnel's rock keeps the trees off all round it.)
    if (r.spec.tunnel) for (const m of roads.masses) for (let a = -m.r; a <= m.r; a += 8) for (let b = -m.r; b <= m.r; b += 8) idx.add(m.x + a, m.z + b, [m.x, m.z, m.r]);
    const { level, tread: tr, upAt, pieceAt } = r.profile;
    const head = [ri, r.L, r.hw, r.slot?.s0 ?? -1, r.slot?.s1 ?? -1, r.slot?.floor ?? -1, r.gap?.s0 ?? -1, r.gap?.s1 ?? -1];
    let lastCell = null;
    for (let s = -1; s <= r.L + 1; s += 0.25) {
      const q = r.xz(s), o = r.xz(s, 1), c = `${Math.floor(q.x / 32)},${Math.floor(q.z / 32)}`;
      if (c !== lastCell) { idx.add(q.x, q.z, head); lastCell = c; }
      idx.add(q.x, q.z, [s, q.x, q.z, o.x, o.z, level(s), tr(s), upAt(s), pieceAt(s).type === 'stair' ? 1 : 0, r.walls[1](s) ? 1 : 0, r.walls[-1](s) ? 1 : 0, r.inGap(s) ? 1 : 0, r.rock(s)]);
    }
  });
  for (const o of open) for (let a = -o.r; a <= o.r; a += 8) for (let b = -o.r; b <= o.r; b += 8) idx.add(o.x + a, o.z + b, [o.x, o.z, o.r, ...(o.key ?? [])]);
  // (The cliff is part of the ground, whose own key is the 30 m grid's: its lift and faces every 2 m.)
  for (const c of roads.crags ?? []) for (const box of c.boxes ?? [c.box]) for (let { x0, x1, z0, z1 } = box, x = Math.floor(x0 / 8) * 8; x < x1; x += 8) for (let z = Math.floor(z0 / 8) * 8; z < z1; z += 8) {
    const at = [1, 3, 5, 7].flatMap((a) => [1, 3, 5, 7].flatMap((b) => [Math.round(100 * c.lift(x + a, z + b)), Math.round(100 * c.face(x + a, z + b)), Math.round(100 * (c.green?.(x + a, z + b) ?? 0)), ...(c.bed ? [Math.round(100 * c.bed(x + a, z + b))] : [])]));
    if (at.some(Boolean)) idx.add(x + 4, z + 4, at);
  }
  // (Of the llaqta's patch: whether the works reach the cell, its ground and distance from them at nine points.)
  for (let r = 0; r < hz; r++) for (let c = 0; c < hx; c++) if (patchMask[r * hx + c]) {
    const x = HB.x0 + c * HC, z = HB.z0 + r * HC, at = [0.1, 0.5, 0.9].flatMap((a) => [0.1, 0.5, 0.9].map((b) => [x + a * HC, z + b * HC]));
    idx.add(x + HC / 2, z + HC / 2, [c, r, holeMask[r * hx + c], ...at.map(([a, b]) => Math.round(100 * llaqta.groundAt(a, b))), ...at.map(([a, b]) => Math.round(10 * llaqta.worksDist(a, b)))]);
  }
  /** A product's values: from the cache under its key, else compute() (an object of typed arrays), stored. */
  const product = (kind, rect, margin, compute) => {
    const key = cache.key(kind, rect.x0, rect.x1, rect.z0, rect.z1, idx.local(rect.x0 - margin, rect.x1 + margin, rect.z0 - margin, rect.z1 + margin));
    const hit = cache.get(key);
    if (hit) return hit;
    const out = compute();
    cache.put(key, out);
    return out;
  };
  const tileRect = (k, tx, tz) => { const w = TILE * spacing(k); return { x0: tx * w, x1: (tx + 1) * w - spacing(k), z0: tz * w, z1: (tz + 1) * w - spacing(k) }; };
  // Within 64 m of a node (and twice its spacing) lies everything the
  // functions above read for it: a road's banks reach
  // about 20 m, the llaqta's blend 16 m, the material's road band 32 m.
  const MARGIN = (s) => 64 + 2 * s;
  const cachedTile = (layer, compute) => (k, tx, tz) => product(`${layer}${k}`, tileRect(k, tx, tz), MARGIN(spacing(k)), () => ({ v: compute(k, tx, tz) })).v.slice();

  // --- Regions ---------------------------------------------------------------
  const all = () => true;
  const inDetail = boxesRegion([D]);
  const nearRegion = cellRegion(TB, 16, (x, z) => roadDist(x, z) < (inBox(D, x, z) ? NEAR_BAND : FAR_BAND) || patchDist(x, z) < NEAR_BAND);
  const roadRegion = cellRegion(TB, 4, (x, z) => roadDist(x, z) < ROAD_BAND && !inHole(x, z));
  const roadMaterial = cellRegion(TB, 8, (x, z) => roadDist(x, z) < 1.5 * ROAD_BAND);
  // The box, and the roads beyond it.
  const farRoads = cellRegion(TB, 16, (x, z) => !inBox(D, x, z) && roadDist(x, z) < FAR_BAND);
  const inDetailOrRoad = (x0, x1, z0, z1) => inDetail(x0, x1, z0, z1) || farRoads(x0, x1, z0, z1);
  const store = createStore();
  const F = 16; // feathering, nodes
  const tilesOf = (k, region) => presentTiles(k, region, (F + 2) * spacing(k), TB);

  // --- Heights ------------------------------------------------------------------
  const nodeH = (k, tx, tz) => {
    const out = new Float32Array(TILE * TILE), s = spacing(k);
    for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
      const gi = tx * TILE + i, gj = tz * TILE + j;
      if (k <= 3) { out[j * TILE + i] = H(gi * s, gj * s); continue; }
      // Coarser levels: a [1 2 1] filter of the finer level's surface, so
      // they do not alias (levels are built coarsest first, so this reads H).
      let v = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const w = (a ? 1 : 2) * (b ? 1 : 2) / 16;
        v += w * (store.node('h', k - 1, 2 * gi + a, 2 * gj + b) ?? H((2 * gi + a) * s / 2, (2 * gj + b) * s / 2));
      }
      out[j * TILE + i] = v;
    }
    return out;
  };
  const hTiles = buildLayer(store, 'h', [
    { k: 0, tiles: tilesOf(0, roadRegion), compute: cachedTile('h', nodeH) },
    { k: 1, tiles: tilesOf(1, nearRegion), compute: cachedTile('h', nodeH) },
    { k: 2, tiles: tilesOf(2, inDetailOrRoad), compute: cachedTile('h', nodeH) },
    ...[3, 4, 5, 6, 7].map((k) => ({ k, tiles: tilesOf(k, all), compute: cachedTile('h', nodeH) })),
  ], F);
  const nodeM = (k, tx, tz) => {
    const out = new Uint8Array(TILE * TILE * 7), s = spacing(k);
    // Nodes coarser than the roads' tread take the mean over their cell (1–2 m
    // samples), so a road reads as a continuous band, not dots.
    const sub = Math.min(s, 8), st = s / sub, acc = new Float32Array(7), votes = new Map();
    for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
      const x = (tx * TILE + i) * s, z = (tz * TILE + j) * s;
      if (k < 2 || roadDist(x, z) > ROAD_BAND + s) { out.set(material(x, z, s), (j * TILE + i) * 7); continue; }
      acc.fill(0); votes.clear();
      for (let b = 0; b < sub; b++) for (let a = 0; a < sub; a++) {
        const m = material(x + (a + 0.5) * st - s / 2, z + (b + 0.5) * st - s / 2, st);
        for (let c = 0; c < 7; c++) if (c !== 3) acc[c] += m[c];
        votes.set(m[3], (votes.get(m[3]) ?? 0) + 1);
      }
      for (let c = 0; c < 7; c++) out[(j * TILE + i) * 7 + c] = Math.round(acc[c] / (sub * sub));
      let best = 0, code = 0;
      for (const [c, n] of votes) if (n > best || (n === best && c < code)) { best = n; code = c; }
      out[(j * TILE + i) * 7 + 3] = code;
    }
    return out;
  };
  // 2 m material only along the roads (their tread and banks); the llaqta's surroundings take 4 m.
  const mTiles = buildLayer(store, 'm', [
    { k: 1, tiles: tilesOf(1, roadMaterial), compute: cachedTile('m', nodeM) },
    { k: 2, tiles: tilesOf(2, inDetailOrRoad), compute: cachedTile('m', nodeM) },
    { k: 4, tiles: tilesOf(4, all), compute: cachedTile('m', nodeM) },
  ], F);
  // Vegetation: cleared along the roads' tread and verge.
  const roadReach = Math.max(...plan.roads.map((r) => r.hw)) + values(ROADS).verge;
  const roadClear = (x, z) => Math.min(roadDist(x, z) - roadReach, roads.river ? roads.river.clear(x, z) : Infinity, ...(roads.masses ?? []).map((m) => Math.hypot(x - m.x, z - m.z) - m.r));
  const vTiles = vegetationLayer({ t, TB, inHole, HB, worksDist: llaqta.worksDist, roadClear, distanceGrid, store, buildLayer, tilesOf,
    regions: { near2: inDetailOrRoad, all }, local: (r, margin) => idx.local(r.x0 - margin, r.x1 + margin, r.z0 - margin, r.z1 + margin), cacheDir });
  const count = (tl) => Object.values(tl).reduce((s, l) => s + l.length, 0);
  console.log(`Terrain v2: heights in ${count(hTiles)} tiles (${Object.entries(hTiles).map(([k, l]) => `${k}: ${l.length}`).join(', ')}), material in ${count(mTiles)}, ${codes.length} codes, ${((Date.now() - tStart) / 1000).toFixed(1)} s`);

  // --- Occluders ------------------------------------------------------------------
  // The box: a 4 m grid, refined to 1 m in cells within FINE of a road; a
  // refined cell's edge against an unrefined one, and the box's edge, follow
  // the coarser line (no cracks). Built in two passes: per block of 64 × 64
  // cells, the heights and material its cells read are found (or taken from
  // the cache), then the mesh is put together from them in one sweep, the
  // same mesh as one sweep over the functions themselves would make.
  // Beyond the box the same holds of 16 m cells refined to 4 m near a road and
  // those to 1 m by it; `edgeOf` gives the height of a vertex on the edge of
  // a coarser cell, or null where it stands on the ground itself.
  const NODE = 16, SUB = 4;
  const splitFar = (x, z) => inBox(D, x, z) || roadDist(x, z) < FINE + 14; // (x, z): the centre of a 16 m cell
  const splitNear = (x, z) => splitFar((Math.floor(x / NODE) + 0.5) * NODE, (Math.floor(z / NODE) + 0.5) * NODE) && roadDist(x, z) < FINE; // of a 4 m cell
  const edgeOf = (Hf, x, z) => {
    const on = (st, split) => {
      const u = ((x % st) + st) % st, v = ((z % st) + st) % st, x0 = x - u, z0 = z - v;
      if (!u && v && !(split(x - st / 2, z0 + st / 2) && split(x + st / 2, z0 + st / 2))) return [x, z0, x, z0 + st, v / st];
      if (!v && u && !(split(x0 + st / 2, z - st / 2) && split(x0 + st / 2, z + st / 2))) return [x0, z, x0 + st, z, u / st];
      return null;
    };
    const far = on(NODE, splitFar);
    if (far) return Hf(far[0], far[1]) * (1 - far[4]) + Hf(far[2], far[3]) * far[4];
    const near = on(SUB, splitNear);
    if (!near) return null;
    const y = (a, b) => edgeOf(Hf, a, b) ?? Hf(a, b);
    return y(near[0], near[1]) * (1 - near[4]) + y(near[2], near[3]) * near[4];
  };
  const A = (() => {
    const st = 4, nx = (D.x1 - D.x0) / st, nz = (D.z1 - D.z0) / st, BLOCK = 64;
    const cellFine = new Uint8Array(nx * nz), cellOff = new Uint8Array(nx * nz);
    for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) {
      const x = D.x0 + (c + 0.5) * st, z = D.z0 + (r + 0.5) * st;
      if (inHole(x, z)) { cellOff[r * nx + c] = 1; continue; }
      // (Fine too where the llaqta's patch begins, whose ground follows the same surface every half metre.)
      if (roadDist(x, z) < FINE || [-6, 6].some((a) => inHole(x + a, z) || inHole(x, z + a))) cellFine[r * nx + c] = 1;
    }
    const fineAt = (c, r) => c >= 0 && r >= 0 && c < nx && r < nz && cellFine[r * nx + c] && !cellOff[r * nx + c];
    const lin = (b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    // One sweep over cells c0 ≤ c < c1, r0 ≤ r < r1 with heights Hf(x, z)
    // and material Mf(x, z) → [r, g, b, code]; with `emit`, building the mesh.
    const sweep = (Hf, Mf, c0, c1, r0, r1, emit) => {
      const pos = [], alb = [], ids = [], idx = [];
      const vmap = new Map();
      const edgeY = (x, z) => {
        // On the box's edge: as the far mesh has it there, linear between its nodes.
        if (x === D.x0 || x === D.x1 || z === D.z0 || z === D.z1) return edgeOf(Hf, x, z) ?? Hf(x, z);
        return null;
      };
      const vertex = (x, z, y) => {
        if (!emit) { Mf(x, z); return 0; }
        const key = (x + 32768) * 65536 + (z + 32768);
        let v = vmap.get(key);
        if (v !== undefined) return v;
        v = pos.length / 3;
        vmap.set(key, v);
        pos.push(x, y, z);
        const m = Mf(x, z);
        alb.push(lin(m[0]), lin(m[1]), lin(m[2]));
        ids.push(m[3]);
        return v;
      };
      const coarseY = (x, z) => edgeY(x, z) ?? Hf(x, z);
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) {
          if (cellOff[r * nx + c]) continue;
          const x0 = D.x0 + c * st, z0 = D.z0 + r * st;
          if (!fineAt(c, r)) {
            const a = vertex(x0, z0, coarseY(x0, z0)), b = vertex(x0 + st, z0, coarseY(x0 + st, z0));
            const d = vertex(x0, z0 + st, coarseY(x0, z0 + st)), e = vertex(x0 + st, z0 + st, coarseY(x0 + st, z0 + st));
            if (emit) idx.push(a, d, b, b, d, e);
            continue;
          }
          // Refined: 1 m vertices; on an edge shared with an unrefined cell (or the box's edge), on the edge's line.
          const W = !fineAt(c - 1, r), E = !fineAt(c + 1, r), N = !fineAt(c, r - 1), S = !fineAt(c, r + 1);
          const yAt = (a, b) => {
            const x = x0 + a, z = z0 + b;
            const e = edgeY(x, z);
            if (e !== null) return e;
            if ((a === 0 && W) || (a === st && E)) return Hf(x, z0) + (Hf(x, z0 + st) - Hf(x, z0)) * (b / st);
            if ((b === 0 && N) || (b === st && S)) return Hf(x0, z) + (Hf(x0 + st, z) - Hf(x0, z)) * (a / st);
            return Hf(x, z);
          };
          const g = [];
          for (let b = 0; b <= st; b++) for (let a = 0; a <= st; a++) g.push(vertex(x0 + a, z0 + b, yAt(a, b)));
          if (!emit) continue;
          for (let b = 0; b < st; b++) for (let a = 0; a < st; a++) {
            const p = g[b * (st + 1) + a], q = g[b * (st + 1) + a + 1], u = g[(b + 1) * (st + 1) + a], w = g[(b + 1) * (st + 1) + a + 1];
            idx.push(p, u, q, q, u, w);
          }
        }
      }
      return { pos, alb, ids, idx };
    };
    // Pass 1: per block, the heights and material its cells read.
    const memoH = new Map(), memoM = new Map();
    const keyOf = (x, z) => (x + 32768) * 65536 + (z + 32768);
    for (let br = 0; br < nz; br += BLOCK) {
      for (let bc = 0; bc < nx; bc += BLOCK) {
        const c1 = Math.min(nx, bc + BLOCK), r1 = Math.min(nz, br + BLOCK);
        const rect = { x0: D.x0 + bc * st, x1: D.x0 + c1 * st, z0: D.z0 + br * st, z1: D.z0 + r1 * st };
        const got = product('occ-a', rect, MARGIN(16), () => {
          const hs = new Map(), ms = new Map();
          const rh = (x, z) => { const k = keyOf(x, z); let v = hs.get(k); if (v === undefined) hs.set(k, (v = H(x, z))); return v; };
          const rm = (x, z) => { const k = keyOf(x, z); if (!ms.has(k)) ms.set(k, material(x, z, 1)); };
          sweep(rh, rm, bc, c1, br, r1, false);
          const mm = new Uint8Array(ms.size * 4);
          let i = 0;
          for (const m of ms.values()) { mm.set(m.slice(0, 4), i * 4); i++; }
          return { hk: Float64Array.from(hs.keys()), hv: Float64Array.from(hs.values()), mk: Float64Array.from(ms.keys()), mv: mm };
        });
        for (let i = 0; i < got.hk.length; i++) memoH.set(got.hk[i], got.hv[i]);
        for (let i = 0; i < got.mk.length; i++) memoM.set(got.mk[i], got.mv.subarray(i * 4, i * 4 + 4));
      }
    }
    // Pass 2: the mesh, in one sweep over the whole box.
    const miss = (x, z) => { throw new Error(`Terrain v2: occluder node ${x}, ${z} missing from its block`); };
    const { pos, alb, ids, idx } = sweep((x, z) => memoH.get(keyOf(x, z)) ?? miss(x, z), (x, z) => memoM.get(keyOf(x, z)) ?? miss(x, z), 0, nx, 0, nz, true);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    geometry.computeVertexNormals();
    return { geometry, albedo: new Float32Array(alb), ids: Uint16Array.from(ids) };
  })();
  // The rest of the tile: a 16 m grid with a hole for the box (its nodes
  // found by block of 64 × 64, cached like the box's).
  const B = (() => {
    const st = 16, i0 = Math.ceil(TB.x0 / st), i1 = Math.floor(TB.x1 / st), j0 = Math.ceil(TB.z0 / st), j1 = Math.floor(TB.z1 / st);
    const nx = i1 - i0 + 1, nz = j1 - j0 + 1, BLOCK = 64;
    const pos = [], alb = [], ids = [], idx = [];
    const lin = (b) => { const q = b / 255; return q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4; };
    for (let br = 0; br < nz; br += BLOCK) {
      for (let bc = 0; bc < nx; bc += BLOCK) {
        const c1 = Math.min(nx, bc + BLOCK), r1 = Math.min(nz, br + BLOCK);
        const rect = { x0: (i0 + bc) * st, x1: (i0 + c1 - 1) * st, z0: (j0 + br) * st, z1: (j0 + r1 - 1) * st };
        const got = product('occ-b', rect, MARGIN(st), () => {
          const y = new Float32Array((c1 - bc) * (r1 - br)), m = new Uint8Array(y.length * 4);
          for (let r = br; r < r1; r++) for (let c = bc; c < c1; c++) {
            const x = (i0 + c) * st, z = (j0 + r) * st, v = (r - br) * (c1 - bc) + (c - bc);
            y[v] = H(x, z);
            m.set(material(x, z, st).slice(0, 4), v * 4);
          }
          return { y, m };
        });
        for (let r = br; r < r1; r++) for (let c = bc; c < c1; c++) {
          const x = (i0 + c) * st, z = (j0 + r) * st, v = r * nx + c, u = (r - br) * (c1 - bc) + (c - bc);
          pos[v * 3] = x; pos[v * 3 + 1] = got.y[u]; pos[v * 3 + 2] = z;
          for (let k = 0; k < 3; k++) alb[v * 3 + k] = lin(got.m[u * 4 + k]);
          ids[v] = got.m[u * 4 + 3];
        }
      }
    }
    for (let r = 0; r < nz - 1; r++) for (let c = 0; c < nx - 1; c++) {
      const x = (i0 + c + 0.5) * st, z = (j0 + r + 0.5) * st;
      if (inBox(D, x, z) || splitFar(x, z)) continue;
      const v = r * nx + c;
      idx.push(v, v + nx, v + 1, v + 1, v + nx, v + nx + 1);
    }
    // The cells the roads cross, refined: their vertices found by 512 m block, cached.
    const vmap = new Map(), keyOf = (x, z) => (x + 32768) * 65536 + (z + 32768), WIDE = 512;
    for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) vmap.set(keyOf((i0 + c) * st, (j0 + r) * st), r * nx + c);
    const cells = (rect, cell) => {
      for (let z = rect.z0; z < rect.z1; z += st) for (let x = rect.x0; x < rect.x1; x += st) {
        if (x < i0 * st || z < j0 * st || x >= i1 * st || z >= j1 * st || inBox(D, x + st / 2, z + st / 2) || !splitFar(x + st / 2, z + st / 2)) continue;
        for (let b = 0; b < st; b += SUB) for (let a = 0; a < st; a += SUB) cell(x + a, z + b, splitNear(x + a + SUB / 2, z + b + SUB / 2) ? 1 : SUB);
      }
    };
    for (let bz = Math.floor((j0 * st) / WIDE) * WIDE; bz < j1 * st; bz += WIDE) for (let bx = Math.floor((i0 * st) / WIDE) * WIDE; bx < i1 * st; bx += WIDE) {
      const rect = { x0: bx, x1: bx + WIDE, z0: bz, z1: bz + WIDE };
      if (!farRoads(rect.x0, rect.x1, rect.z0, rect.z1)) continue;
      const got = product('occ-b-road', rect, MARGIN(st), () => {
        const at = new Map(), hs = new Map(), Hf = (x, z) => { const k = keyOf(x, z); let v = hs.get(k); if (v === undefined) hs.set(k, (v = H(x, z))); return v; };
        cells(rect, (x, z, d) => { for (let b = 0; b <= SUB; b += d) for (let a = 0; a <= SUB; a += d) {
          const k = keyOf(x + a, z + b);
          if (!at.has(k)) at.set(k, [edgeOf(Hf, x + a, z + b) ?? Hf(x + a, z + b), ...material(x + a, z + b, 1).slice(0, 4)]);
        } });
        return { k: Float64Array.from(at.keys()), y: Float32Array.from(at.values(), (v) => v[0]), m: Uint8Array.from([...at.values()].flatMap((v) => v.slice(1))) };
      });
      const local = new Map();
      got.k.forEach((k, i) => local.set(k, i));
      const vertex = (x, z) => {
        const k = keyOf(x, z);
        let v = vmap.get(k);
        if (v === undefined) {
          const i = local.get(k);
          v = pos.length / 3; vmap.set(k, v);
          pos.push(x, got.y[i], z); alb.push(lin(got.m[i * 4]), lin(got.m[i * 4 + 1]), lin(got.m[i * 4 + 2])); ids.push(got.m[i * 4 + 3]);
        }
        return v;
      };
      cells(rect, (x, z, d) => { for (let b = 0; b < SUB; b += d) for (let a = 0; a < SUB; a += d) {
        const p = vertex(x + a, z + b), q = vertex(x + a + d, z + b), u = vertex(x + a, z + b + d), w = vertex(x + a + d, z + b + d);
        idx.push(p, u, q, q, u, w);
      } });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    geometry.computeVertexNormals();
    return { geometry, albedo: new Float32Array(alb), ids: Uint16Array.from(ids), x0: i0 * st, z0: j0 * st };
  })();
  console.log(`Terrain v2: occluders ${A.geometry.index.count / 3} + ${B.geometry.index.count / 3} triangles`);

  // --- Light points: every 8 m over the box, every 32 m over the tile ----------
  const levelGrid = (k, box) => {
    const s = spacing(k), i0 = Math.ceil(box.x0 / s), i1 = Math.floor(box.x1 / s), j0 = Math.ceil(box.z0 / s), j1 = Math.floor(box.z1 / s);
    return { k, s, i0, j0, nx: i1 - i0 + 1, nz: j1 - j0 + 1 };
  };
  // On the box's edge, between the far mesh's 16 m nodes (as the occluder).
  const occY = (x, z) => (x === D.x0 || x === D.x1 || z === D.z0 || z === D.z1 ? edgeOf(H, x, z) : null) ?? H(x, z);
  const pointsPart = (name, grid) => {
    const n = grid.nx * grid.nz, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    const e = grid.s, BLOCK = 32;
    for (let br = 0; br < grid.nz; br += BLOCK) {
      for (let bc = 0; bc < grid.nx; bc += BLOCK) {
        const c1 = Math.min(grid.nx, bc + BLOCK), r1 = Math.min(grid.nz, br + BLOCK), w = c1 - bc;
        const rect = { x0: (grid.i0 + bc) * grid.s, x1: (grid.i0 + c1 - 1) * grid.s, z0: (grid.j0 + br) * grid.s, z1: (grid.j0 + r1 - 1) * grid.s };
        const got = product(`points-${grid.k}`, rect, MARGIN(grid.s), () => {
          const v = new Float32Array(w * (r1 - br) * 4);
          for (let r = br; r < r1; r++) for (let c = bc; c < c1; c++) {
            const x = (grid.i0 + c) * grid.s, z = (grid.j0 + r) * grid.s, o = ((r - br) * w + c - bc) * 4;
            // On the occluder's surface.
            const y = inBox(D, x, z) ? occY(x, z) : H(x, z);
            const gx = (H(x + e, z) - H(x - e, z)) / (2 * e), gz = (H(x, z + e) - H(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz);
            v[o] = y; v[o + 1] = -gx / l; v[o + 2] = 1 / l; v[o + 3] = -gz / l;
          }
          return { v };
        }).v;
        for (let r = br; r < r1; r++) for (let c = bc; c < c1; c++) {
          const x = (grid.i0 + c) * grid.s, z = (grid.j0 + r) * grid.s, i = r * grid.nx + c, o = ((r - br) * w + c - bc) * 4;
          // Inside the llaqta's patch, on the patch (its ground is the llaqta's, not cached here).
          // Where works are laid over the ground (roads.top), on them: a point under a floor would darken the ground round it.
          const y = inHole(x, z) ? llaqta.groundAt?.(x, z) ?? got[o] : Math.max(got[o], roads.top?.(x, z) ?? got[o]);
          pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
          nor[i * 3] = got[o + 1]; nor[i * 3 + 1] = got[o + 2]; nor[i * 3 + 2] = got[o + 3];
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(0), 1));
    return { name, label: 'Light of the ground', evidence: 'measured', points: true, geometry, albedo: new Float32Array(n * 3).fill(0.1),
      collide: false, footprint: 0, bias: 0.3, sky: 0.5 };
  };
  const g3 = levelGrid(3, D), g5 = levelGrid(5, TB);
  const parts = [
    { name: 't2-ground', label: 'Ridge and gorge of Machu Picchu', article, evidence: 'measured', geometry: A.geometry, albedo: A.albedo,
      features: { keys: codes, ids: A.ids }, occluder: true, collide: false, footprint: 0, cells: 8,
      bias: 0.2, sunTexture: { texel: 2, k: 2, origin: [D.x0 - 1, D.z0 - 1] } },
    { name: 't2-ground-far', label: 'Ridge and gorge of Machu Picchu', article, evidence: 'measured', geometry: B.geometry, albedo: B.albedo,
      features: { keys: codes, ids: B.ids }, occluder: true, collide: false, footprint: 0, cells: 32,
      bias: 0.5, sunTexture: { texel: 8, k: 2, origin: [B.x0 - 4, B.z0 - 4] } },
    pointsPart('t2-light-3', g3),
    pointsPart('t2-light-5', g5),
  ];
  const removed = cache.prune();
  console.log(`Terrain v2: ${g3.nx * g3.nz + g5.nx * g5.nz} light points; built in ${((Date.now() - tStart) / 1000).toFixed(1)} s (cache: ${cache.stats.hits} kept, ${cache.stats.misses} computed, ${removed} removed)`);

  // --- After the trace: light and sun tiles, and every tile written ------------
  async function afterLight({ moment, dir, base, S, irradianceScale, light, sunMap, feature }) {
    const t0 = Date.now();
    const gridValue = (grid, L, x, z, c) => {
      const s = grid.s, ci = Math.min(grid.nx - 1, Math.max(0, Math.round(x / s) - grid.i0)), ri = Math.min(grid.nz - 1, Math.max(0, Math.round(z / s) - grid.j0));
      return L[(ri * grid.nx + ci) * 5 + c] / irradianceScale;
    };
    const L3 = light('t2-light-3'), L5 = light('t2-light-5');
    const inside = (x, z) => Math.min(x - D.x0, D.x1 - x, z - D.z0, D.z1 - z);
    const nodeL = (k, tx, tz) => {
      const out = new Float32Array(TILE * TILE * 3), s = spacing(k);
      for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
        const x = (tx * TILE + i) * s, z = (tz * TILE + j) * s, o = (j * TILE + i) * 3;
        for (let c = 0; c < 3; c++) {
          if (k === 5) { out[o + c] = gridValue(g5, L5, x, z, c); continue; }
          const far = sampleLevel(store, 'l', 5, x, z, c) ?? gridValue(g5, L5, x, z, c);
          const w = smooth(inside(x, z) / BLEND);
          out[o + c] = w > 0 ? far + (gridValue(g3, L3, x, z, c) - far) * w : far;
        }
      }
      return out;
    };
    const lTiles = buildLayer(store, 'l', [
      { k: 3, tiles: tilesOf(3, inDetail), compute: nodeL },
      { k: 5, tiles: tilesOf(5, all), compute: nodeL },
    ], F);
    const SA = sunMap('t2-ground'), SB = sunMap('t2-ground-far');
    const texel = (S, x, z) => {
      const i = Math.round((x - S.x0) / S.texel - 0.5), j = Math.round((z - S.z0) / S.texel - 0.5);
      return S.map[Math.min(S.height - 1, Math.max(0, j)) * S.width + Math.min(S.width - 1, Math.max(0, i))];
    };
    const nodeS = (k, tx, tz) => {
      const out = new Uint8Array(TILE * TILE), s = spacing(k);
      for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
        const x = (tx * TILE + i) * s, z = (tz * TILE + j) * s;
        const inA = inside(x, z) >= 0;
        out[j * TILE + i] = k === 3 ? texel(inA ? SA : SB, x, z) : inA ? texel(SA, x, z) : Math.round(sampleLevel(store, 's', 3, x, z) ?? texel(SB, x, z));
      }
      return out;
    };
    const sTiles = buildLayer(store, 's', [
      { k: 1, tiles: tilesOf(1, inDetail), compute: nodeS },
      { k: 3, tiles: tilesOf(3, all), compute: nodeS },
    ], F);
    const root = dirname(dir), rootBase = dirname(base);
    // Tiles whose values are unchanged are not encoded again (the hash of
    // their values when last written, kept with the build cache).
    const indexFile = `${cacheDir}/tiles.json`;
    const index = new Map(existsSync(indexFile) ? Object.entries(JSON.parse(readFileSync(indexFile, 'utf8'))) : []);
    const codec = createHash('sha256');
    for (const f of [new URL('./pyramid.mjs', import.meta.url), new URL('../../../src/shared/terrain2.js', import.meta.url), new URL('../export.mjs', import.meta.url)]) codec.update(readFileSync(f));
    const opts = { index, codec: codec.digest('hex') };
    const ground = writeTiles(store, { h: hTiles, m: mTiles, v: vTiles }, `${root}/t2`, opts);
    // The crowns' shadows, from the tiles just written (the viewer's): layer c.
    const crowns = crownField({ store, dir: `${root}/t2`, tiles: { h: hTiles, v: vTiles }, levels: LEVELS, D, S, V: VEGETATION, cacheDir, id: moment.id });
    const cTiles = crowns.tiles.length ? { [CROWN_LEVEL]: crowns.tiles } : null;
    const lit = writeTiles(store, { l: lTiles, s: sTiles, ...(cTiles ? { c: cTiles } : {}) }, `${dir}/t2`, opts);
    writeFileSync(indexFile, `${JSON.stringify(Object.fromEntries([...index].sort()))}\n`);
    console.log(`Terrain v2: ${ground.files + lit.files} tiles, ${((ground.bytes + lit.bytes) / 1e6).toFixed(2)} MB (heights and material ${(ground.bytes / 1e6).toFixed(2)} MB), ${ground.encoded + lit.encoded} encoded, ${ground.written + lit.written} rewritten, in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    const vBytes = Object.entries(vTiles).reduce((a, [k, l]) => a + l.reduce((b, [tx, tz]) => b + statSync(`${root}/t2/v${k}_${tx}_${tz}.bin`).size, 0), 0);
    console.log(`Terrain v2: vegetation tiles ${(vBytes / 1e3).toFixed(0)} kB`);
    // The llaqta's patch, where the images' ground is not drawn: 7.5 m cells, a bit per cell.
    const bits = new Uint8Array(Math.ceil((hx * hz) / 8));
    for (let i = 0; i < hx * hz; i++) if (holeMask[i]) bits[i >> 3] |= 1 << (i & 7);
    return {
      terrain2: {
        levels: cTiles ? { ...LEVELS, c: [CROWN_LEVEL] } : LEVELS,
        tiles: { h: hTiles, m: mTiles, l: lTiles, s: sTiles, v: vTiles, ...(cTiles ? { c: cTiles } : {}) },
        paths: { h: `${rootBase}/t2`, m: `${rootBase}/t2`, l: `${base}/t2`, s: `${base}/t2`, v: `${rootBase}/t2`, c: `${base}/t2` },
        // The forest's parameters (src/shared/terrain2/forest.js reads them), its
        // feature code, and the crowns' shadows (layer c): the canopy's vertical
        // optical depth at full cover and the lit share under closed canopy (./crowns.mjs).
        vegetation: { params: VEGETATION, code: vegetationCode, crowns: cTiles ? { level: CROWN_LEVEL, tau: crowns.tau, share: crowns.stats.share } : null },
        codes: codes.map((c) => feature(typeof c === 'string' ? c : c.key) ?? 0),
        bounds: TB, detail: D,
        holes: { x0: HB.x0, z0: HB.z0, cell: HC, width: hx, height: hz, bits: Buffer.from(bits).toString('base64') },
        bytes: ground.bytes + lit.bytes,
      },
    };
  }

  // For checks: the heights as the bake wrote them.
  return { parts, afterLight, H, store };
}
