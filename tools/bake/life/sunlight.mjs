// Where the 09:00 sun falls in the courts, for placing people who seek it
// (spinners, sorters, elders, drying mats) and things kept out of it (jars,
// brewing). A ray test against the town's walls, roofs and terraces, from
// the reference moment (src/shared/config.js); the life geometry is the same
// for every moment, so a later moment would not move anyone.

import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MOMENT, SITE } from '../../../src/shared/config.js';
import { jdFromJulianCalendar, sunAtApparentSolarTime } from '../../../src/shared/sun.js';

export function sunDirection(moment = MOMENT) {
  const jd0 = jdFromJulianCalendar(moment.year, moment.month, moment.day);
  return new THREE.Vector3(...sunAtApparentSolarTime({ jd0, solarHours: moment.solarHours, ...SITE.origin }).direction).normalize();
}

/**
 * `geometries`: indexed or non-indexed BufferGeometries in scene coordinates.
 * Returns `lit(p, y, h)`: whether a point `h` m above the ground at height
 * `y` sees the sun, and `share(p, y, r)`: the lit share of a small disc of
 * radius `r` round p at seated height (five samples).
 */
export function sunlight(geometries, sun = sunDirection()) {
  let n = 0, m = 0;
  for (const g of geometries) { n += g.attributes.position.count; m += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(n * 3), idx = new Uint32Array(m);
  let vo = 0, io = 0;
  for (const g of geometries) {
    pos.set(g.attributes.position.array, vo * 3);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo;
    else for (let i = 0; i < g.attributes.position.count; i++) idx[io++] = vo + i;
    vo += g.attributes.position.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const bvh = new MeshBVH(geo);
  const ray = new THREE.Ray(new THREE.Vector3(), sun.clone());
  const lit = (p, y, h = 0.6) => {
    ray.origin.set(p.x, y + h, p.z);
    return !bvh.raycastFirst(ray, THREE.DoubleSide, 0.02, 400);
  };
  const share = (p, y, r = 0.4, h = 0.6) => {
    const pts = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]];
    return pts.filter(([a, b]) => lit({ x: p.x + a, z: p.z + b }, y, h)).length / pts.length;
  };
  return { lit, share, sun };
}
