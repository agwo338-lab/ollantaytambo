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

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { frameToLonLat, regionBox, SITE, SITE_DATA, siteFrame, SITES, tileHalf } from '../../src/shared/config.js';
import { HeightField } from '../../src/shared/heightfield.js';
import { COVER_RULES, values } from '../../src/shared/params/index.js';
import { ALBEDO, COVER, coverage, fbm, loadLandcover, RULES } from './landcover.mjs';

const SKIRT = 20; // m below the seam
// The members' rules the region's transition chooses between: the dry
// valley's east of it, the cloud forest's west of it.
const DRY = values(COVER_RULES.ollantaytambo), FOREST = values(COVER_RULES['machu-picchu']);

function readHeights(dir) {
  const meta = JSON.parse(readFileSync(`${dir}/terrain/heightmap.json`, 'utf8'));
  const buf = readFileSync(`${dir}/terrain/heightmap.f32`);
  return { meta, heights: new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)) };
}

/**
 * A member's tile edge in the region's frame: its terrain grid's border
 * vertices, once round, counter-clockwise seen from above (x east, z
 * south), with the member's own heights.
 */
function memberEdge(id) {
  const site = SITES[id];
  const { meta, heights } = readHeights(`data/sites/${id}`);
  const n = meta.size, f = siteFrame(id, SITE);
  if (Math.abs(meta.originX + tileHalf(site)) > 1e-6) throw new Error(`${id}: heightmap does not match its tile`);
  const at = (c, r) => ({ x: f.x + f.scaleX * (meta.originX + c * meta.spacing), z: f.z + meta.originZ + r * meta.spacing, y: heights[r * n + c] });
  const loop = [];
  // North edge west to east is clockwise seen from above with z south; walk
  // the other way: west edge north to south, south edge west to east, east
  // edge south to north, north edge east to west.
  for (let r = 0; r < n - 1; r++) loop.push(at(0, r));
  for (let c = 0; c < n - 1; c++) loop.push(at(c, n - 1));
  for (let r = n - 1; r > 0; r--) loop.push(at(n - 1, r));
  for (let c = n - 1; c > 0; c--) loop.push(at(c, 0));
  return { id, loop, tile: { x0: at(0, 0).x, x1: at(n - 1, 0).x, z0: at(0, 0).z, z1: at(0, n - 1).z } };
}

/** The border vertices of a rectangle of grid cells, counter-clockwise seen from above from its north-west corner. */
function border(h, vertex) {
  const out = [];
  for (let r = h.r0; r < h.r1; r++) out.push(vertex(h.c0, r));
  for (let c = h.c0; c < h.c1; c++) out.push(vertex(c, h.r1));
  for (let r = h.r1; r > h.r0; r--) out.push(vertex(h.c1, r));
  for (let c = h.c1; c > h.c0; c--) out.push(vertex(c, h.r0));
  return out;
}

/**
 * Triangulates the band between two closed loops of vertex indices, one
 * inside the other, both counter-clockwise seen from above and starting at
 * their north-west corners: zipped by angle about (cx, cz), triangles facing
 * up. `pos`: flat x, y, z positions; triangles are pushed onto `out`.
 */
function zip(outer, inner, pos, cx, cz, out) {
  // With z south, angles that grow counter-clockwise seen from above.
  const angle = (v) => Math.atan2(-(pos[v * 3 + 2] - cz), pos[v * 3] - cx);
  const a0 = angle(outer[0]);
  const unwrap = (list) => {
    let prev = -Math.PI;
    return list.map((v) => {
      let a = angle(v) - a0;
      while (a < prev - Math.PI) a += 2 * Math.PI;
      while (a > prev + Math.PI) a -= 2 * Math.PI;
      prev = a;
      return a;
    });
  };
  const ao = unwrap(outer), ai = unwrap(inner);
  const no = outer.length, ni = inner.length;
  let i = 0, j = 0;
  while (i < no || j < ni) {
    const nextO = i < no ? (i + 1 < no ? ao[i + 1] : ao[0] + 2 * Math.PI) : Infinity;
    const nextI = j < ni ? (j + 1 < ni ? ai[j + 1] : ai[0] + 2 * Math.PI) : Infinity;
    if (nextO <= nextI) { out.push(outer[i % no], outer[(i + 1) % no], inner[j % ni]); i++; }
    else { out.push(outer[i % no], inner[(j + 1) % ni], inner[j % ni]); j++; }
  }
}

/** { parts, spawn }: the corridor, its skirts and the occluders in its holes. */
export function siteParts() {
  const { meta, heights } = readHeights(SITE_DATA);
  const nx = meta.width, nz = meta.height, s = meta.spacing, X0 = meta.originX, Z0 = meta.originZ;
  const box = regionBox(SITE);
  if (X0 !== box.x0 || Z0 !== box.z0 || X0 + (nx - 1) * s !== box.x1) throw new Error(`${SITE.id}: heightmap does not match the region's box; run fetch-dem`);
  const hf = new HeightField(heights, meta);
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
  const albedoAt = (x, z) => {
    const a = sample(lc.albedo, x, z);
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
  const edges = SITE.members.map(memberEdge);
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
  const seams = [];
  edges.forEach(({ loop, tile }, k) => {
    const h = holes[k];
    const outer = border(h, gridVertex);
    const inner = loop.map((p) => addVertex(p.x, p.y, p.z, normalAt(p.x, p.z), albedoAt(p.x, p.z)));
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

  // Simplified levels: about half a pixel of error at their distance
  // (tools/bake.mjs, LOD); tiles of 2 km, positions on a 5 cm grid (a tile's
  // relief stays within 16 bits of it).
  const step = [0.05, 0.05, 0.05];
  const parts = [
    { name: 'corridor', label: SITE.name, article: SITE.article, evidence: 'measured', geometry: main, albedo: mainAlbedo,
      collide: 'ground', footprint: s * 0.4, sky: 0.25, tile: 2000, step, group: 'terrain',
      lod: [{ far: 2500, error: 2 }, { far: 7000, error: 6 }, { far: 16000, error: 14 }] },
    { name: 'corridor-skirt', label: SITE.name, article: SITE.article, evidence: 'measured', geometry: skirt, albedo: new Float32Array(sAlb),
      collide: false, footprint: 0, tile: 2000, step, group: 'terrain', copyLight: { part: 'corridor', index: Uint32Array.from(from) } },
    { name: 'corridor-holes', label: SITE.name, evidence: 'measured', geometry: occluder, albedo: new Float32Array(oAlb),
      collide: false, footprint: 0, occluder: true },
  ];
  return { parts, spawn: { x: 0, z: 0, yaw: 0 } };
}
