// A road over a v1 site's coarse terrain, seen from far off.

import { ROADS, values } from '../../src/shared/params/index.js';
import { drape, gridLocator, STRIP_LOD } from './drape.mjs';
import { loadTerrain, NEAR } from './parts/terrain.mjs';

/** Beyond the near terrain, a strip draped on the 30 m ground under the road, for the eye far off (./drape.mjs). `more`: other lines for ./drape.mjs, such as the villages' paths. `margin`: m it keeps from the near terrain. */
export function roadStrip(lines, lift = () => 0, more = [], margin = 30) {
  const t = loadTerrain(), n = t.n, R = values(ROADS), M = margin;
  const strip = drape({
    lines: [...lines.map((l) => ({ points: l.points, hw: R.bench.width / 2, verge: R.verge, entry: { key: l.key }, tread: l.tread })), ...more],
    grid: { x0: t.meta.originX, z0: t.meta.originZ, s: t.meta.spacing, heightAt: (x, z) => t.hf.heightAt(x, z) + lift(x, z),
      locate: ((at) => (x, z) => (x > NEAR.x0 - M && x < NEAR.x1 + M && z > NEAR.z0 - M && z < NEAR.z1 + M ? null : at(x, z)))(gridLocator(t.hf, (c, r) => (c >= 0 && r >= 0 && c < n && r < n ? r * n + c : -1))) },
    vertexAlbedo: t.albedo, vertexNormal: t.normals, lift: 0.03, step: 4,
  });
  if (!strip) return [];
  return [{ name: 'road-drape', label: 'Inca roads', article: 'inca-trail', evidence: 'inferred', geometry: strip.geometry, albedo: strip.albedo, features: { keys: strip.features.keys.map((k) => (k.label ? k : k.key)), ids: strip.features.ids },
    collide: false, footprint: 0, decal: true, across: strip.across, copyLight: { part: 'terrain', ...strip.copyLight }, group: 'terrain', tile: 1000, lod: STRIP_LOD }];
}
