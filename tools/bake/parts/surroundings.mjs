// The ground round a region's member site, as its bake shades itself with:
// the region's corridor surface (data/regions/<region>/terrain/) outside the
// site's tile, out to `reach`, on every other point of the corridor's grid,
// joined to the tile's own edge vertices. It is an occluder only (traced
// against, neither traced nor exported): ridges beyond the tile now cast
// their shadows into it and hide its low sky, so the light at a tile's edge
// agrees with the corridor's beyond it. The bake's light cache traces again
// only what the new ground can shade (tools/bake.mjs, occluder changes).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { regionOf, SITE } from '../../../src/shared/config.js';
import { border, memberEdge, readHeights, zip } from '../region.mjs';

const REACH = 8000; // m beyond the tile: ridges 2,000 m above it shade 2.9 km out at 09:00 (sun at 35°)
const EVERY = 2; // grid points: 90 m on the corridor's 45 m grid

const toLinear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

/** The occluder part for the active site, or null outside a region. */
export function surroundingsPart(id = SITE.id) {
  const region = regionOf(id);
  if (!region) return null;
  const dir = `data/regions/${region.id}`;
  const { meta, heights } = readHeights(dir);
  const nx = meta.width, nz = meta.height, s = meta.spacing, X0 = meta.originX, Z0 = meta.originZ;
  // Surface reflectance from the corridor's Sentinel-2 composite, for the
  // bounce the occluder sends back (its colour is never drawn).
  const lc = JSON.parse(readFileSync(`${dir}/landcover/landcover.json`, 'utf8'));
  const rgb = gunzipSync(readFileSync(`${dir}/landcover/${lc.layers.s2rgb.file}`));
  const { local, frame: f } = memberEdge(id, region);
  const tile = { x0: local[0].x, z0: local[0].z, x1: -local[0].x, z1: -local[0].z }; // the tile is centred on the origin
  // The corridor's grid in the site's frame.
  const xOf = (c) => (X0 + c * s - f.x) / f.scaleX, zOf = (r) => Z0 + r * s - f.z;
  const S = s * EVERY;
  const g = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // Sub-grid (every EVERY-th point) indices of the reach box and of the hole
  // (cells overlapping the tile, with at least half a metre to spare).
  const cOf = (x) => (x * f.scaleX + f.x - X0) / S, rOf = (z) => (z + f.z - Z0) / S;
  const cMax = Math.floor((nx - 1) / EVERY), rMax = Math.floor((nz - 1) / EVERY);
  const box = { c0: g(Math.floor(cOf(tile.x0 - REACH)), 0, cMax), c1: g(Math.ceil(cOf(tile.x1 + REACH)), 0, cMax),
    r0: g(Math.floor(rOf(tile.z0 - REACH)), 0, rMax), r1: g(Math.ceil(rOf(tile.z1 + REACH)), 0, rMax) };
  const hole = { c0: Math.floor(cOf(tile.x0 - 0.5)), c1: Math.ceil(cOf(tile.x1 + 0.5)), r0: Math.floor(rOf(tile.z0 - 0.5)), r1: Math.ceil(rOf(tile.z1 + 0.5)) };
  if (hole.c0 <= box.c0 || hole.r0 <= box.r0 || hole.c1 >= box.c1 || hole.r1 >= box.r1) throw new Error(`${id}: the region's grid does not reach round the tile`);

  const pos = [], alb = [], index = [];
  const keep = new Map();
  const vertex = (c, r) => {
    const k = r * (cMax + 1) + c;
    if (!keep.has(k)) {
      const gc = c * EVERY, gr = r * EVERY, i = gr * nx + gc;
      keep.set(k, pos.length / 3);
      pos.push(xOf(gc), heights[i], zOf(gr));
      alb.push(...(rgb[i * 3] ? [0, 1, 2].map((q) => toLinear(rgb[i * 3 + q])) : [0.1, 0.1, 0.1]));
    }
    return keep.get(k);
  };
  for (let r = box.r0; r < box.r1; r++) {
    for (let c = box.c0; c < box.c1; c++) {
      if (c >= hole.c0 && c < hole.c1 && r >= hole.r0 && r < hole.r1) continue;
      const a = vertex(c, r), b = vertex(c, r + 1), d = vertex(c + 1, r), e = vertex(c + 1, r + 1);
      index.push(a, b, d, d, b, e);
    }
  }
  // The band from the hole's border to the tile's edge vertices, which the
  // site's terrain shares: no gap for light to pass under.
  const outer = border(hole, vertex);
  const inner = local.map((p) => {
    pos.push(p.x, p.y, p.z);
    const i = g(Math.round(rOf(p.z) * EVERY), 0, nz - 1) * nx + g(Math.round(cOf(p.x) * EVERY), 0, nx - 1);
    alb.push(...(rgb[i * 3] ? [0, 1, 2].map((q) => toLinear(rgb[i * 3 + q])) : [0.1, 0.1, 0.1]));
    return pos.length / 3 - 1;
  });
  zip(outer, inner, pos, 0, 0, index);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  geometry.computeVertexNormals();
  return {
    name: 'surroundings', label: `Ground round the site (${region.name}, shading only)`, evidence: 'measured',
    geometry, albedo: new Float32Array(alb), collide: false, footprint: 0, occluder: true,
  };
}
