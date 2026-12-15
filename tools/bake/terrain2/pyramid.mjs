// Terrain v2's image pyramid (src/shared/terrain2.js): which tiles of each
// level a layer stores, their values, the feathering of a level's border
// into the next coarser one, and the tile files.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { createStore, encodeHeights, encodeLayerBytes, fillNode, header, LAYERS, spacing, TILE } from '../../../src/shared/terrain2.js';
import { packRGBE } from '../export.mjs';

export { createStore };

const smoothstep = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/**
 * Tiles of level k whose square, widened by `margin` m, meets `region`
 * ((x0, x1, z0, z1) => bool) and the site's tile `bounds`: [[tx, tz]].
 */
export function presentTiles(k, region, margin, bounds) {
  const w = TILE * spacing(k), out = [];
  const tx0 = Math.floor(bounds.x0 / w), tx1 = Math.floor(bounds.x1 / w), tz0 = Math.floor(bounds.z0 / w), tz1 = Math.floor(bounds.z1 / w);
  for (let tz = tz0; tz <= tz1; tz++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const x0 = tx * w - margin, x1 = (tx + 1) * w - spacing(k) + margin, z0 = tz * w - margin, z1 = (tz + 1) * w - spacing(k) + margin;
      if (region(x0, x1, z0, z1)) out.push([tx, tz]);
    }
  }
  return out;
}

/** A region of axis-aligned boxes. */
export const boxesRegion = (boxes) => (x0, x1, z0, z1) => boxes.some((b) => x1 >= b.x0 && x0 <= b.x1 && z1 >= b.z0 && z0 <= b.z1);

/**
 * A region of cells `cell` m wide marked by mark(x, z) at their centres
 * within `box`, tested by a summed-area table.
 */
export function cellRegion(box, cell, mark) {
  const nx = Math.ceil((box.x1 - box.x0) / cell), nz = Math.ceil((box.z1 - box.z0) / cell);
  const sat = new Int32Array((nx + 1) * (nz + 1));
  for (let r = 0; r < nz; r++) {
    for (let c = 0; c < nx; c++) {
      const v = mark(box.x0 + (c + 0.5) * cell, box.z0 + (r + 0.5) * cell) ? 1 : 0;
      sat[(r + 1) * (nx + 1) + c + 1] = v + sat[r * (nx + 1) + c + 1] + sat[(r + 1) * (nx + 1) + c] - sat[r * (nx + 1) + c];
    }
  }
  const region = (x0, x1, z0, z1) => {
    const c0 = Math.max(0, Math.floor((x0 - box.x0) / cell)), c1 = Math.min(nx, Math.ceil((x1 - box.x0) / cell));
    const r0 = Math.max(0, Math.floor((z0 - box.z0) / cell)), r1 = Math.min(nz, Math.ceil((z1 - box.z0) / cell));
    if (c1 <= c0 || r1 <= r0) return false;
    return sat[r1 * (nx + 1) + c1] - sat[r0 * (nx + 1) + c1] - sat[r1 * (nx + 1) + c0] + sat[r0 * (nx + 1) + c0] > 0;
  };
  region.at = (x, z) => region(x, x, z, z);
  return region;
}

/**
 * Builds one layer's stored levels into `store`, coarsest first.
 * levels: [{ k, tiles: [[tx, tz]], compute(k, tx, tz) → values (TILE² × channels) }]
 * A level whose tiles stop short of the coarser level's is feathered over
 * `feather` nodes at its edge towards that level as the viewer would fill it
 * (fillNode), so the two agree where it ends.
 * Returns { [k]: [[tx, tz]] }.
 */
export function buildLayer(store, layer, levels, feather = 16) {
  const ch = LAYERS[layer].channels, round = layer === 'm' || layer === 's' || layer === 'v';
  const sorted = [...levels].sort((a, b) => b.k - a.k);
  const out = {};
  for (let li = 0; li < sorted.length; li++) {
    const { k, tiles, compute } = sorted[li];
    const coarser = sorted.slice(0, li).map((l) => l.k).sort((a, b) => a - b);
    const present = new Set(tiles.map(([tx, tz]) => `${tx},${tz}`));
    for (const [tx, tz] of tiles) store.set(layer, k, tx, tz, compute(k, tx, tz));
    if (coarser.length) {
      for (const [tx, tz] of tiles) {
        const has = (dx, dz) => present.has(`${tx + dx},${tz + dz}`);
        const open = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].filter(([dx, dz]) => !has(dx, dz));
        if (!open.length) continue;
        const values = store.get(layer, k, tx, tz);
        for (let j = 0; j < TILE; j++) {
          for (let i = 0; i < TILE; i++) {
            // Nodes to the nearest node of an absent neighbour.
            let d = Infinity;
            for (const [dx, dz] of open) {
              const ex = dx < 0 ? i + 1 : dx > 0 ? TILE - i : 0, ez = dz < 0 ? j + 1 : dz > 0 ? TILE - j : 0;
              d = Math.min(d, dx && dz ? Math.hypot(ex, ez) : dx ? ex : ez);
            }
            if (d >= feather) continue;
            const w = smoothstep(d / feather), gi = tx * TILE + i, gj = tz * TILE + j, o = (j * TILE + i) * ch;
            for (let c = 0; c < ch; c++) {
              const target = fillNode(store, layer, coarser, k, gi, gj, c);
              if (target === undefined) continue;
              const v = target + (values[o + c] - target) * w;
              values[o + c] = round ? Math.round(v) : v;
            }
          }
        }
      }
    }
    out[k] = tiles;
  }
  return out;
}

/** The tile file of a layer's tile (src/shared/terrain2.js, codec). */
export function encodeTile(layer, k, tx, tz, values) {
  let head, planes;
  if (layer === 'h') {
    const e = encodeHeights(values, k);
    head = header(layer, k, tx, tz, e.base, e.step); planes = e.planes;
  } else {
    head = header(layer, k, tx, tz);
    planes = encodeLayerBytes(layer, layer === 'l' ? packRGBE(values, 1) : values);
  }
  return Buffer.concat([head, deflateRawSync(planes, { level: 9 })]);
}

/**
 * Writes the tiles of `layers` ({ layer: { [k]: [[tx, tz]] } }) from `store`
 * into `dir`, rewriting a file only where its bytes change and removing
 * tiles no longer stored, so unchanged tiles keep their hashed names in the
 * build. `index` (a Map of file name to the hash of the values it was
 * encoded from, kept by the caller) spares encoding a tile whose values and
 * codec (`codec`, a hash of the encoder's code) are unchanged.
 * Returns { files, bytes, written, encoded }.
 */
export function writeTiles(store, layers, dir, { index = new Map(), codec = '' } = {}) {
  mkdirSync(dir, { recursive: true });
  const keep = new Set();
  let bytes = 0, written = 0, encoded = 0;
  for (const [layer, levels] of Object.entries(layers)) {
    for (const [k, tiles] of Object.entries(levels)) {
      for (const [tx, tz] of tiles) {
        const name = `${layer}${k}_${tx}_${tz}.bin`, file = `${dir}/${name}`;
        const values = store.get(layer, +k, tx, tz);
        const hash = createHash('sha256').update(codec).update(name).update(new Uint8Array(values.buffer, values.byteOffset, values.byteLength)).digest('hex').slice(0, 24);
        keep.add(name);
        if (index.get(file) === hash && existsSync(file)) { bytes += statSync(file).size; continue; }
        const buf = encodeTile(layer, +k, tx, tz, values);
        encoded++;
        index.set(file, hash);
        bytes += buf.length;
        if (existsSync(file) && Buffer.compare(readFileSync(file), buf) === 0) continue;
        writeFileSync(file, buf);
        written++;
      }
    }
  }
  for (const name of readdirSync(dir)) if (name.endsWith('.bin') && !keep.has(name)) rmSync(`${dir}/${name}`);
  return { files: keep.size, bytes, written, encoded };
}
