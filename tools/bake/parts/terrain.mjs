// Terrain part: a heightfield mesh from data/terrain/heightmap.*, with a
// per-vertex albedo derived from slope and elevation.

import { readFileSync } from 'node:fs';
import * as THREE from 'three';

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

export function terrainPart() {
  const meta = JSON.parse(readFileSync('data/terrain/heightmap.json', 'utf8'));
  const buf = readFileSync('data/terrain/heightmap.f32');
  const heights = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
  const n = meta.size;

  const positions = new Float32Array(n * n * 3);
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const i = row * n + col;
      positions[i * 3] = meta.originX + col * meta.spacing;
      positions[i * 3 + 1] = heights[i];
      positions[i * 3 + 2] = meta.originZ + row * meta.spacing;
    }
  }

  const index = new Uint32Array((n - 1) * (n - 1) * 6);
  let k = 0;
  for (let row = 0; row < n - 1; row++) {
    for (let col = 0; col < n - 1; col++) {
      const i = row * n + col;
      index[k++] = i; index[k++] = i + n; index[k++] = i + 1;
      index[k++] = i + 1; index[k++] = i + n; index[k++] = i + n + 1;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeVertexNormals();

  const normals = geometry.attributes.normal.array;
  const albedo = new Float32Array(n * n * 3);
  for (let i = 0; i < n * n; i++) {
    const h = positions[i * 3 + 1];
    const ny = normals[i * 3 + 1];
    const steep = smooth(0.85, 0.6, ny); // 0 flat, 1 cliff
    let c = lerp3(DRY_GRASS, SCRUB, smooth(0.9, 0.75, ny) * 0.6);
    c = lerp3(c, ROCK, steep);
    c = lerp3(c, PUNA, smooth(3900, 4300, h) * (1 - steep));
    c = lerp3(c, SNOW, smooth(4650, 4780, h) * (1 - steep * 0.7));
    albedo.set(c, i * 3);
  }

  // footprint: radius (m) of surface each vertex stands for, for shadow sampling.
  return { name: 'terrain', geometry, albedo, collide: true, footprint: meta.spacing * 0.4 };
}
