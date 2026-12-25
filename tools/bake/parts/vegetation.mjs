// Vegetation part: trees, shrubs and columnar cacti at the places chosen by
// ../vegetation/place.mjs, grown by ../vegetation/trees.mjs and merged into one
// mesh whose lighting is baked like everything else, and the sprays of leaves
// near the town, which take its light.

import * as THREE from 'three';
import { VEGETATION } from '../../../src/shared/params/vegetation.js';
import { buildPlants, detailAt, leavesPart } from '../vegetation/trees.mjs';
import { loadTerrain } from './terrain.mjs';

export { buildPlants };

/** A builder's (or its leaves') arrays as a geometry. */
export function plantGeometry(b) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.nor), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(b.idx), 1));
  return geometry;
}

/** The parts of plants grown by a builder: [the plants, their leaves near by]. `more`: what both parts say of themselves. */
export function plantParts(b, name, more) {
  return [
    { ...more, name, geometry: plantGeometry(b), albedo: new Float32Array(b.col), frame: Float32Array.from(b.frame), surface: 'foliage', collide: false, sky: 1 / 3,
      // Footprint under the size of a near clump, so that clumps keep their own sun and shade.
      footprint: 0.4, bias: 0.05 },
    leavesPart(b, name, plantGeometry, { ...more, name: `${name}-leaves` }),
  ].filter(Boolean);
}

const D = VEGETATION.detail, FULL = { house: D.house.value, road: D.road.value };

/**
 * The site's plants. Those where people walk away from the town, by a
 * village's houses or a road, stand in their full form too, as parts of
 * their own (`vegetation-ways`) in smaller tiles.
 * @param houses (x, z) => distance to the nearest house (or work one walks about)
 * @param road (x, z) => distance to the nearest road
 */
export function vegetationParts({ block, lod, houses = () => Infinity, road = () => Infinity }) {
  const more = { label: 'Trees and shrubs', article: 'ground-cover-model', evidence: 'inferred', group: 'vegetation' };
  const { ways = [], open = [] } = Object.groupBy(loadTerrain().vegetation.plants, (p) => (detailAt(p.x, p.z) < 2 && (houses(p.x, p.z) < FULL.house || road(p.x, p.z) < FULL.road) ? 'ways' : 'open'));
  const set = (list, name, tile, detail) => (list.length ? plantParts(buildPlants(list, detail), name, more).map((p) => (p.thin ? p : { ...p, tile, step: [0.02, 0.02, 0.02], block, lod })) : []);
  return [...set(open, 'vegetation', 500), ...set(ways, 'vegetation-ways', 100, () => 2)];
}
