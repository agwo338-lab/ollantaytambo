// Terrain part: a heightfield mesh from data/terrain/heightmap.*, with a
// per-vertex albedo derived from slope and elevation.

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { HeightField } from '../../../src/shared/heightfield.js';

const lerp3 = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t);
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// Linear albedos. June is the dry season: valley grass is straw-coloured.
const DRY_GRASS = [0.32, 0.27, 0.15];
const SCRUB = [0.16, 0.17, 0.10];
const ROCK = [0.22, 0.19, 0.16];
const PUNA = [0.36, 0.31, 0.20];
const SNOW = [0.80, 0.82, 0.86];

let cached = null;

/**
 * The terrain grid: positions, normals, per-vertex albedo, the HeightField,
 * and albedoAt(x, z), which interpolates the albedo exactly as the mesh does.
 */
export function loadTerrain() {
  if (cached) return cached;
  const meta = JSON.parse(readFileSync('data/terrain/heightmap.json', 'utf8'));
  const buf = readFileSync('data/terrain/heightmap.f32');
  const heights = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  const n = meta.size;
  const hf = new HeightField(heights, meta);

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
  full.setIndex(new THREE.BufferAttribute(cellIndices(n, () => false), 1));
  full.computeVertexNormals();
  const normals = full.attributes.normal.array;

  const albedo = new Float32Array(n * n * 3);
  const channels = [0, 1, 2].map(() => new Float32Array(n * n));
  for (let i = 0; i < n * n; i++) {
    const h = positions[i * 3 + 1];
    const ny = normals[i * 3 + 1];
    const steep = smooth(0.85, 0.6, ny); // 0 flat, 1 cliff
    let c = lerp3(DRY_GRASS, SCRUB, smooth(0.9, 0.75, ny) * 0.6);
    c = lerp3(c, ROCK, steep);
    c = lerp3(c, PUNA, smooth(3900, 4300, h) * (1 - steep));
    c = lerp3(c, SNOW, smooth(4650, 4780, h) * (1 - steep * 0.7));
    albedo.set(c, i * 3);
    for (let k = 0; k < 3; k++) channels[k][i] = c[k];
  }
  const albedoFields = channels.map((ch) => new HeightField(ch, meta));
  const albedoAt = (x, z) => albedoFields.map((f) => f.heightAt(x, z));

  cached = { meta, n, hf, positions, normals, albedo, albedoAt };
  return cached;
}

function cellIndices(n, isHole) {
  const out = [];
  for (let row = 0; row < n - 1; row++) {
    for (let col = 0; col < n - 1; col++) {
      if (isHole(col, row)) continue;
      const i = row * n + col;
      out.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
    }
  }
  return new Uint32Array(out);
}

/**
 * @param hole optional { col0, col1, row0, row1 }: cells left out (half-open
 *   ranges) because another part covers them in more detail.
 */
export function terrainPart({ hole = null } = {}) {
  const t = loadTerrain();
  const isHole = hole
    ? (c, r) => c >= hole.col0 && c < hole.col1 && r >= hole.row0 && r < hole.row1
    : () => false;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(t.positions, 3));
  // Normals from the full grid, so the rim of a hole matches the patch in it.
  geometry.setAttribute('normal', new THREE.BufferAttribute(t.normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(cellIndices(t.n, isHole), 1));

  // footprint: radius (m) of surface each vertex stands for, for shadow sampling.
  return { name: 'terrain', geometry, albedo: t.albedo, collide: 'ground', footprint: t.meta.spacing * 0.4 };
}
