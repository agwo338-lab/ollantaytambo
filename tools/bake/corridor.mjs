// A region's corridor terrain (REGIONS in src/shared/config.js): the ground
// round and between its member sites' tiles, baked as its own target
// (BAKE_SITE=<region>, baked/<region>/) and drawn by the viewer with the
// members' scenes placed at their offsets in the region's frame.
//
// - The surface: the Copernicus GLO-30 heights on the region's grid
//   (data/regions/<region>/terrain/, tools/fetch-dem.mjs), coloured by land
//   cover on the same grid (data/regions/<region>/landcover/), read by the
//   region's rules (each cell by one member's rules, by where it lies;
//   src/shared/params/regions/<region>.js). No plants.
// - Holes: the grid cells that overlap a member's tile are left out. A ring
//   of triangles joins the grid's hole edge to the tile's own edge vertices,
//   with the member's heights there (data/sites/<id>/terrain/), so the two
//   meshes share their seam; a skirt hangs 20 m below the seam, taking the
//   ring's light, so that quantization (the two bakes round to different
//   grids) or a member's own height edits leave no gap to the sky.
// - The hole cells themselves are traced as occluders only, so the corridor
//   next to a tile is shaded and sky-lit as if the tile's ground were there.
//   The members are not relit: their tiles keep the light of their own bakes.

import * as THREE from 'three';
import { frameToLonLat, lonLatToFrame, regionBox, SITE, SITE_DATA, SITES } from '../../src/shared/config.js';
import { HeightField } from '../../src/shared/heightfield.js';
import { COVER_RULES, ROADS, values } from '../../src/shared/params/index.js';
import { groundImages } from './groundImages.mjs';
import { drape, gridLocator } from './drape.mjs';
import { benchRoads } from './parts/inca-roads.mjs';
import { ALBEDO, COVER, coverage, fbm, loadLandcover, RULES, tentFilter } from './landcover.mjs';
import { border, memberEdge, readHeights, zip } from './region.mjs';

const SKIRT = 20; // m below the seam
// The members' rules the region's transition chooses between: the dry
// valley's east of it, the cloud forest's west of it.
const DRY = values(COVER_RULES.ollantaytambo), FOREST = values(COVER_RULES['machu-picchu']);

/** { parts, spawn }: the corridor, its skirts and the occluders in its holes. */
export function siteParts({ LOD = {}, only = null } = {}) {
  const { meta, heights } = readHeights(SITE_DATA);
  const nx = meta.width, nz = meta.height, s = meta.spacing, X0 = meta.originX, Z0 = meta.originZ;
  const box = regionBox(SITE);
  if (X0 !== box.x0 || Z0 !== box.z0 || X0 + (nx - 1) * s !== box.x1) throw new Error(`${SITE.id}: heightmap does not match the region's box; run fetch-dem`);
  const hf = new HeightField(heights, meta);
  if (only === 'ground') return { nat: (x, z) => hf.heightAt(x, z) };
  const vid = (c, r) => r * nx + c;

  // Normals of the whole grid, holes included, so the rim matches what the
  // members' tiles would have had.
  const full = new THREE.BufferGeometry();
  const gridPos = new Float32Array(nx * nz * 3);
  for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) gridPos.set([X0 + c * s, heights[vid(c, r)], Z0 + r * s], vid(c, r) * 3);
  full.setAttribute('position', new THREE.BufferAttribute(gridPos, 3));
  const allCells = [];
  for (let r = 0; r < nz - 1; r++) for (let c = 0; c < nx - 1; c++) { const i = vid(c, r); allCells.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1); }
  full.setIndex(allCells);
  full.computeVertexNormals();
  const gridNor = full.attributes.normal.array;
  const normalAt = (x, z) => {
    const { col, row, u, v } = hf.cell(x, z);
    const N = (c, r) => [0, 1, 2].map((k) => gridNor[vid(c, r) * 3 + k]);
    let o;
    if (u + v <= 1) { const a = N(col, row), b = N(col + 1, row), d = N(col, row + 1); o = a.map((_, k) => a[k] + u * (b[k] - a[k]) + v * (d[k] - a[k])); }
    else { const a = N(col + 1, row + 1), b = N(col, row + 1), d = N(col + 1, row); o = a.map((_, k) => a[k] + (1 - u) * (b[k] - a[k]) + (1 - v) * (d[k] - a[k])); }
    const l = Math.hypot(...o);
    return o.map((q) => q / l);
  };

  // --- Albedo: land cover read by each cell's rules, with the members'
  // sub-grid variation and river channels (as tools/bake/parts/terrain.mjs).
  const [lonDry, lonForest] = RULES.transition;
  const rulesAt = (x, z) => {
    const { lon } = frameToLonLat(SITE.origin, x, z);
    const t = Math.min(1, Math.max(0, (lon - lonDry) / (lonForest - lonDry)));
    return t + 0.3 * fbm(x, z, { minWave: 200, maxWave: 3000, seed: 41 }) > 0.5 ? FOREST : DRY;
  };
  const lc = loadLandcover(hf, () => false, rulesAt);
  if (lc.n !== nx || lc.rows !== nz || lc.meta.originX !== X0) throw new Error(`${SITE.id}: land cover grid does not match the terrain's; run fetch-landcover`);
  const sample = (raster, x, z) => {
    const fx = Math.min(nx - 1.001, Math.max(0, (x - X0) / s)), fz = Math.min(nz - 1.001, Math.max(0, (z - Z0) / s));
    const c0 = Math.floor(fx), r0 = Math.floor(fz), tx = fx - c0, tz = fz - r0;
    return [0, 1, 2].map((k) => {
      const at = (r, c) => raster[(r * nx + c) * 3 + k];
      return (at(r0, c0) * (1 - tx) + at(r0, c0 + 1) * tx) * (1 - tz) + (at(r0 + 1, c0) * (1 - tx) + at(r0 + 1, c0 + 1) * tx) * tz;
    });
  };
  // The members' ground colour at their tiles' edges, for the blend.
  const edges = SITE.members.map((id) => memberEdge(id, SITE));
  const members = edges.map(({ id, tile, frame: f }) => {
    const { meta: m, heights: h } = readHeights(`data/sites/${id}`);
    const own = loadLandcover(new HeightField(h, m), () => false, null,
      { dir: `data/sites/${id}`, toScene: (lon, lat) => lonLatToFrame(SITES[id].origin, lon, lat), rules: values(COVER_RULES[id]) });
    // As the member's coarse terrain samples it (tools/bake/parts/terrain.mjs).
    const blurred = tentFilter(own.albedo, own.n, 2);
    const at = (x, z) => {
      const lx = (x - f.x) / f.scaleX, lz = z - f.z, ln = own.n, sp = own.spacing;
      const fx = Math.min(ln - 1.001, Math.max(0, (lx - own.meta.originX) / sp)), fz = Math.min(ln - 1.001, Math.max(0, (lz - own.meta.originZ) / sp));
      const c0 = Math.floor(fx), r0 = Math.floor(fz), tx = fx - c0, tz = fz - r0;
      return [0, 1, 2].map((k) => {
        const v = (r, c) => blurred[(r * ln + c) * 3 + k];
        return (v(r0, c0) * (1 - tx) + v(r0, c0 + 1) * tx) * (1 - tz) + (v(r0 + 1, c0) * (1 - tx) + v(r0 + 1, c0 + 1) * tx) * tz;
      });
    };
    return { tile, at };
  });
  // Within seamBlend of a member's tile the corridor's colour fades into the
  // member's own (its land cover by its rules on its 10 m grid, as its
  // terrain draws it), so that the two meet without a step.
  const albedoAt = (x, z) => {
    let a = sample(lc.albedo, x, z);
    for (const m of members) {
      const d = Math.hypot(Math.max(0, m.tile.x0 - x, x - m.tile.x1), Math.max(0, m.tile.z0 - z, z - m.tile.z1));
      if (d >= RULES.seamBlend) continue;
      const t = d / RULES.seamBlend, w = 1 - t * t * (3 - 2 * t), b = m.at(x, z);
      a = a.map((v, k) => v + (b[k] - v) * w);
    }
    const cls = lc.cls[Math.min(nz - 1, Math.max(0, Math.round((z - Z0) / s))) * nx + Math.min(nx - 1, Math.max(0, Math.round((x - X0) / s)))];
    const amp = cls === COVER.FIELD ? 0.22 : cls === COVER.WATER ? 0.05 : 0.15;
    const lum = Math.exp(amp * fbm(x, z, { minWave: 3, maxWave: 400, scale: s, seed: 11 }));
    const hue = 0.05 * fbm(x, z, { minWave: 25, maxWave: 800, scale: s, seed: 23 });
    a[0] *= lum * (1 + hue); a[1] *= lum; a[2] *= lum * (1 - hue);
    const riv = lc.ways.nearest(x, z, true);
    const w = coverage(riv.dist, riv.width, s);
    for (let k = 0; k < 3; k++) a[k] += (ALBEDO.water[k] - a[k]) * w;
    return a;
  };

  // --- Holes: grid cells overlapping a member's tile.
  // At least half a metre of ring everywhere (a cell more where a tile's
  // edge falls on a grid line).
  const holes = edges.map(({ tile }) => ({
    c0: Math.floor((tile.x0 - 0.5 - X0) / s), c1: Math.ceil((tile.x1 + 0.5 - X0) / s),
    r0: Math.floor((tile.z0 - 0.5 - Z0) / s), r1: Math.ceil((tile.z1 + 0.5 - Z0) / s),
  }));
  for (const h of holes) {
    // Keep a margin of a cell so the ring has room everywhere.
    if (h.c0 < 1 || h.r0 < 1 || h.c1 > nx - 2 || h.r1 > nz - 2) throw new Error(`${SITE.id}: a member's tile reaches the corridor's edge`);
  }
  const inHole = (c, r) => holes.findIndex((h) => c >= h.c0 && c < h.c1 && r >= h.r0 && r < h.r1);

  // Main part: the grid outside the holes, then the rings' inner vertices.
  const keep = new Int32Array(nx * nz).fill(-1);
  const pos = [], nor = [], alb = [], index = [];
  const addVertex = (x, y, z, n, a) => { pos.push(x, y, z); nor.push(...n); alb.push(...a); return pos.length / 3 - 1; };
  const gridVertex = (c, r) => {
    const i = vid(c, r);
    if (keep[i] < 0) {
      const x = X0 + c * s, z = Z0 + r * s;
      keep[i] = addVertex(x, heights[i], z, [gridNor[i * 3], gridNor[i * 3 + 1], gridNor[i * 3 + 2]], albedoAt(x, z));
    }
    return keep[i];
  };
  for (let r = 0; r < nz - 1; r++) {
    for (let c = 0; c < nx - 1; c++) {
      if (inHole(c, r) >= 0) continue;
      const a = gridVertex(c, r), b = gridVertex(c, r + 1), d = gridVertex(c + 1, r), e = gridVertex(c + 1, r + 1);
      index.push(a, b, d, d, b, e);
    }
  }
  // Rings: the hole's grid border (outer) to the tile's edge (inner).
  const gridTriangles = index.length;
  const seams = [];
  edges.forEach(({ loop, tile }, k) => {
    const h = holes[k];
    const outer = border(h, gridVertex);
    // The tile's edge vertices, with the normals the member's terrain gives them.
    const inner = loop.map((p) => addVertex(p.x, p.y, p.z, p.n, albedoAt(p.x, p.z)));
    seams.push(inner);
    zip(outer, inner, pos, (tile.x0 + tile.x1) / 2, (tile.z0 + tile.z1) / 2, index);
  });
  const main = new THREE.BufferGeometry();
  main.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  main.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  main.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  const mainAlbedo = new Float32Array(alb);

  // Skirts: down from each seam, both faces, taking the seam vertex's light.
  const sPos = [], sNor = [], sAlb = [], sIdx = [], from = [];
  for (const seam of seams) {
    const base = sPos.length / 3;
    for (const v of seam) {
      for (const dy of [0, -SKIRT]) {
        sPos.push(pos[v * 3], pos[v * 3 + 1] + dy, pos[v * 3 + 2]);
        sNor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
        sAlb.push(alb[v * 3], alb[v * 3 + 1], alb[v * 3 + 2]);
        from.push(v);
      }
    }
    const m = seam.length;
    for (let q = 0; q < m; q++) {
      const t0 = base + q * 2, b0 = t0 + 1, t1 = base + ((q + 1) % m) * 2, b1 = t1 + 1;
      sIdx.push(t0, b0, t1, t1, b0, b1, t0, t1, b0, t1, b1, b0);
    }
  }
  const skirt = new THREE.BufferGeometry();
  skirt.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sPos), 3));
  skirt.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(sNor), 3));
  skirt.setIndex(new THREE.BufferAttribute(new Uint32Array(sIdx), 1));

  // Occluders: the hole cells, on the corridor's grid.
  const oKeep = new Int32Array(nx * nz).fill(-1), oPos = [], oNor = [], oAlb = [], oIdx = [];
  const oVertex = (c, r) => {
    const i = vid(c, r);
    if (oKeep[i] < 0) {
      oKeep[i] = oPos.length / 3;
      oPos.push(X0 + c * s, heights[i], Z0 + r * s);
      oNor.push(gridNor[i * 3], gridNor[i * 3 + 1], gridNor[i * 3 + 2]);
      oAlb.push(lc.albedo[i * 3], lc.albedo[i * 3 + 1], lc.albedo[i * 3 + 2]);
    }
    return oKeep[i];
  };
  // The cells wholly inside each tile, and a ring from the tile's edge to them.
  edges.forEach(({ loop, tile }) => {
    const h = {
      c0: Math.ceil((tile.x0 + 0.5 - X0) / s), c1: Math.floor((tile.x1 - 0.5 - X0) / s),
      r0: Math.ceil((tile.z0 + 0.5 - Z0) / s), r1: Math.floor((tile.z1 - 0.5 - Z0) / s),
    };
    for (let r = h.r0; r < h.r1; r++) {
      for (let c = h.c0; c < h.c1; c++) {
        const a = oVertex(c, r), b = oVertex(c, r + 1), d = oVertex(c + 1, r), e = oVertex(c + 1, r + 1);
        oIdx.push(a, b, d, d, b, e);
      }
    }
    const edge = loop.map((p) => { oPos.push(p.x, p.y, p.z); oNor.push(...normalAt(p.x, p.z)); oAlb.push(...albedoAt(p.x, p.z)); return oPos.length / 3 - 1; });
    zip(edge, border(h, oVertex), oPos, (tile.x0 + tile.x1) / 2, (tile.z0 + tile.z1) / 2, oIdx);
  });
  const occluder = new THREE.BufferGeometry();
  occluder.setAttribute('position', new THREE.BufferAttribute(new Float32Array(oPos), 3));
  occluder.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(oNor), 3));
  occluder.setIndex(new THREE.BufferAttribute(new Uint32Array(oIdx), 1));

  // --- The Inca roads (features/inca-roads.geojson, tools/road-route.mjs):
  // built on the corridor's triangles (./parts/inca-roads.mjs, benchRoads),
  // with a strip draped on them under the road for the eye far off, lit by
  // them (./drape.mjs).
  const R = values(ROADS);
  let trailPart = null, roadParts = [];
  {
    // The rings' triangles, bucketed by grid cell, for points between a hole's border and its tile.
    const ringTris = new Map();
    for (let t = gridTriangles; t < index.length; t += 3) {
      const v = [index[t], index[t + 1], index[t + 2]];
      const xs = v.map((i) => pos[i * 3]), zs = v.map((i) => pos[i * 3 + 2]);
      for (let c = Math.floor((Math.min(...xs) - X0) / s); c <= Math.floor((Math.max(...xs) - X0) / s); c++) {
        for (let r = Math.floor((Math.min(...zs) - Z0) / s); r <= Math.floor((Math.max(...zs) - Z0) / s); r++) {
          const k = r * nx + c;
          if (!ringTris.has(k)) ringTris.set(k, []);
          ringTris.get(k).push(v);
        }
      }
    }
    const onGrid = gridLocator(hf, (c, r) => (c >= 0 && r >= 0 && c < nx && r < nz ? keep[vid(c, r)] : -1));
    const locate = (x, z) => {
      const { col, row } = hf.cell(x, z);
      if (inHole(col, row) < 0) return onGrid(x, z);
      for (const [a, b, c] of ringTris.get(row * nx + col) ?? []) {
        const ax = pos[a * 3], az = pos[a * 3 + 2], bx = pos[b * 3] - ax, bz = pos[b * 3 + 2] - az, cx = pos[c * 3] - ax, cz = pos[c * 3 + 2] - az;
        const det = bx * cz - bz * cx;
        if (Math.abs(det) < 1e-9) continue;
        const u = ((x - ax) * cz - (z - az) * cx) / det, v = (bx * (z - az) - bz * (x - ax)) / det;
        if (u < -1e-3 || v < -1e-3 || u + v > 1 + 1e-3) continue;
        const w = [1 - u - v, u, v];
        return { ids: [a, b, c], w, y: w[0] * pos[a * 3 + 1] + w[1] * pos[b * 3 + 1] + w[2] * pos[c * 3 + 1] };
      }
      return null;
    };
    const clsAt = (x, z) => lc.cls[Math.min(nz - 1, Math.max(0, Math.round((z - Z0) / s))) * nx + Math.min(nx - 1, Math.max(0, Math.round((x - X0) / s)))];
    const roads = benchRoads({ ground: (x, z) => { const L = locate(x, z); return L?.y ?? hf.heightAt(x, z); }, LOD, group: 'terrain', name: 'corridor-road', tiles: edges.map((e) => e.tile), planOnly: only === 'plan' });
    if (only === 'plan' || only === 'roads') return { roads };
    roadParts = roads.parts;
    const D = drape({
      lines: roads.lines.map((l) => ({ points: l.points, hw: R.width.trail / 2, verge: R.verge, entry: { key: l.key }, tread: l.tread })),
      grid: { x0: X0, z0: Z0, s, heightAt: (x, z) => hf.heightAt(x, z), locate },
      vertexAlbedo: mainAlbedo, vertexNormal: main.attributes.normal.array,
      canopy: (x, z) => (clsAt(x, z) === COVER.FOREST ? 1 : 0), lift: 0.03, step: 5,
    });
    if (D) {
      console.log(`Inca roads on the corridor: ${roads.lines.length} lines, ${D.geometry.attributes.position.count} vertices`);
      trailPart = { name: 'trail-drape', label: 'Inca Trail', article: 'inca-trail', evidence: 'inferred', geometry: D.geometry, albedo: D.albedo,
        features: { keys: D.features.keys.map((k) => k.key), ids: D.features.ids }, collide: false, footprint: 0, decal: true, across: D.across,
        copyLight: { part: 'corridor', ...D.copyLight }, tile: 2000, step: [0.05, 0.05, 0.05], group: 'terrain' };
    }
  }

  // Simplified levels: about half a pixel of error at their distance
  // (tools/bake.mjs, LOD); tiles of 2 km, positions on a 5 cm grid (a tile's
  // relief stays within 16 bits of it).
  const step = [0.05, 0.05, 0.05];
  const parts = [
    { name: 'corridor', label: SITE.name, article: SITE.article, evidence: 'measured', geometry: main, albedo: mainAlbedo,
      collide: 'ground', surface: 'land', footprint: s * 0.4, sky: 0.25, tile: 2000, step, group: 'terrain',
      lod: [{ far: 2500, error: 2 }, { far: 7000, error: 6 }, { far: 16000, error: 14 }] },
    { name: 'corridor-skirt', label: SITE.name, article: SITE.article, evidence: 'measured', geometry: skirt, albedo: new Float32Array(sAlb),
      collide: false, surface: 'land', footprint: 0, tile: 2000, step, group: 'terrain', copyLight: { part: 'corridor', index: Uint32Array.from(from) } },
    { name: 'corridor-holes', label: SITE.name, evidence: 'measured', geometry: occluder, albedo: new Float32Array(oAlb),
      collide: false, footprint: 0, occluder: true },
    trailPart, ...roadParts,
  ].filter(Boolean);
  const classAt = (x, z) => lc.cls[Math.min(nz - 1, Math.max(0, Math.round((z - Z0) / s))) * nx + Math.min(nx - 1, Math.max(0, Math.round((x - X0) / s)))];
  const ground = { ...groundImages({ albedoAt, classAt, grass: (x, z) => rulesAt(x, z).grassShrubs, grid: { x0: X0, z0: Z0, spacing: s, width: nx, height: nz } }), near: false };
  return { parts, spawn: { x: 0, z: 0, yaw: 0 }, ground };
}
