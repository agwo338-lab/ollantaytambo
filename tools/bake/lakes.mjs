// The lakes of a region's ground (data/regions/<region>/osm/lakes.json,
// tools/fetch-waterways.mjs): still water at the level the elevation model
// has them at, as one part drawn from any distance. Parameters: src/shared/params/river.js.
import * as THREE from 'three';
import { existsSync, readFileSync } from 'node:fs';
import { values } from '../../src/shared/params/index.js';
import { RIVER } from '../../src/shared/params/river.js';

const P = values(RIVER);

/** @param toScene (lon, lat) → { x, z }; groundAt (x, z) → the model's ground. */
export function lakeParts({ dir, toScene, groundAt }) {
  const file = `${dir}/osm/lakes.json`;
  if (!existsSync(file)) return [];
  const pos = [], index = [], ids = [], keys = [null], levels = [];
  for (const { id, name, ring } of JSON.parse(readFileSync(file, 'utf8')).lakes) {
    const line = ring.map(([lat, lon]) => { const p = toScene(lon, lat); return new THREE.Vector2(p.x, p.z); });
    if (line[0].equals(line.at(-1))) line.pop();
    // The model has a lake level; its shore's cells mix in the banks, so the lower middle of the ground under it counts.
    const box = new THREE.Box2().setFromPoints(line), heights = [];
    const within = (x, y) => { let hit = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const a = line[i], b = line[j]; if ((a.y > y) !== (b.y > y) && x < a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y)) hit = !hit; } return hit; };
    for (let x = box.min.x; x < box.max.x; x += 30) for (let z = box.min.y; z < box.max.y; z += 30) if (within(x, z)) heights.push(groundAt(x, z));
    if (!heights.length) continue;
    const y = heights.sort((a, b) => a - b)[Math.floor(heights.length * 0.3)] + P.lakes.over, base = pos.length / 3;
    levels.push(`${name ?? id} ${y.toFixed(0)} m`);
    keys.push({ key: `lake:${id}`, label: name ?? 'Lake', kind: 'part', pattern: 'river', evidence: 'measured', source: 'osm', ref: `Outline: OpenStreetMap way ${id}; level: the elevation model's`, article: 'terrain-model' });
    for (const p of line) { pos.push(p.x, y, p.y); ids.push(keys.length - 1); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(line, [])) {
      const [A, B, C] = [line[a], line[b], line[c]], up = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) > 0;
      index.push(base + a, ...(up ? [base + b, base + c] : [base + c, base + b]));
    }
  }
  const n = ids.length, geometry = new THREE.BufferGeometry();
  if (!n) return [];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(new THREE.Uint32BufferAttribute(index, 1));
  console.log(`Lakes: ${levels.join(', ')}`);
  return [{ name: 'lakes', label: 'Lake', article: 'terrain-model', evidence: 'measured', geometry, albedo: new Float32Array(Array.from({ length: n }, () => P.lakes.colour).flat()),
    facing: Uint16Array.from(Array.from({ length: n }, () => [65535, 32768, 0, 65535]).flat()), features: { keys, ids: Uint16Array.from(ids) },
    surface: 'stone', collide: false, footprint: 20, bias: 0.5, sky: 0.5, tile: 8000, step: [0.25, 0.05, 0.25], group: 'terrain' }];
}
