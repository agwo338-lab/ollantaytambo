// The lighting kernel: irradiance at a surface point from the sun (soft,
// sampled over the vertex's footprint), the sky and one bounce. Shared by the
// bake's worker threads; everything it needs comes in as plain data so that
// each worker can rebuild it.

import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { LIGHTING, skyRadiance } from './lighting.mjs';

export const hash = (i) => {
  let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

/**
 * @param scene { positions (Float32Array), index (Uint32Array), albedo
 *   (Float32Array, per vertex), bvh (MeshBVH.serialize output) } — the merged
 *   occluding geometry of all parts.
 * @param sun unit vector towards the sun.
 * @param samples sky rays per vertex.
 */
export function createKernel(scene, sun, samples) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(scene.positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(scene.index, 1));
  const bvh = MeshBVH.deserialize(scene.bvh, geometry);
  const mIndex = scene.index;
  const mergedAlbedo = scene.albedo;
  const S = sun;
  const sunRadiance = LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity);
  const ray = new THREE.Ray();

  function occluded(origin, dir, near = 0, far = Infinity) {
    ray.origin.set(origin[0], origin[1], origin[2]);
    ray.direction.set(dir[0], dir[1], dir[2]);
    return bvh.raycastFirst(ray, THREE.DoubleSide, near, far);
  }

  // Moves a point on a vertex's tangent plane onto the actual surface, so that
  // footprint samples on curved ground are not buried or floating.
  function projectToSurface(q, n, reach) {
    const from = [q[0] + n[0] * reach, q[1] + n[1] * reach, q[2] + n[2] * reach];
    const hit = occluded(from, [-n[0], -n[1], -n[2]], 0, reach * 2);
    if (!hit) return { p: q, n };
    const hn = hit.face.normal;
    return { p: [hit.point.x, hit.point.y, hit.point.z], n: [hn.x, hn.y, hn.z] };
  }

  // Fixed cosine-weighted hemisphere pattern (Fibonacci spiral on the disc),
  // rotated per vertex by a hash so the pattern does not band.
  const golden = Math.PI * (3 - Math.sqrt(5));
  const pattern = Array.from({ length: samples }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / samples);
    const a = i * golden;
    return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
  });

  const sunlit = (p, n) => {
    const ndl = n[0] * S[0] + n[1] * S[1] + n[2] * S[2];
    if (ndl <= 0) return 0;
    const o = [p[0] + n[0] * LIGHTING.bias, p[1] + n[1] * LIGHTING.bias, p[2] + n[2] * LIGHTING.bias];
    return occluded(o, S) ? 0 : ndl;
  };

  const sky = [0, 0, 0];
  function radianceAt(p, n, seed, footprint) {
    const E = [0, 0, 0];

    // Tangent frame, rotated by a per-vertex angle.
    const t = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let tx = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
    const tl = Math.hypot(...tx); tx = tx.map((v) => v / tl);
    const ty = [n[1] * tx[2] - n[2] * tx[1], n[2] * tx[0] - n[0] * tx[2], n[0] * tx[1] - n[1] * tx[0]];
    const rot = hash(seed) * Math.PI * 2;
    const cr = Math.cos(rot), sr = Math.sin(rot);

    // Direct sun, averaged over the vertex's footprint on its tangent plane.
    let direct = 0;
    for (let k = 0; k < LIGHTING.sunSamples; k++) {
      const r = k === 0 ? 0 : footprint;
      const a = rot + (k * Math.PI * 2) / Math.max(1, LIGHTING.sunSamples - 1);
      const u = r * Math.cos(a), v = r * Math.sin(a);
      if (r === 0) { direct += sunlit(p, n); continue; }
      const q = projectToSurface([0, 1, 2].map((c) => p[c] + tx[c] * u + ty[c] * v), n, footprint);
      direct += sunlit(q.p, q.n);
    }
    direct /= LIGHTING.sunSamples;
    for (let c = 0; c < 3; c++) E[c] += sunRadiance[c] * direct;
    const o = [p[0] + n[0] * LIGHTING.bias, p[1] + n[1] * LIGHTING.bias, p[2] + n[2] * LIGHTING.bias];

    const ind = [0, 0, 0];
    for (const [u0, v0, w] of pattern) {
      const u = u0 * cr - v0 * sr, v = u0 * sr + v0 * cr;
      const d = [0, 1, 2].map((c) => tx[c] * u + ty[c] * v + n[c] * w);
      const hit = occluded(o, d);
      if (!hit) {
        skyRadiance(d, S, sky);
        for (let c = 0; c < 3; c++) ind[c] += sky[c];
      } else {
        // One bounce: the hit surface's albedo times its direct sun plus a
        // flat ambient estimate of its own sky light.
        const fi = hit.faceIndex * 3;
        const a = mIndex[fi], b = mIndex[fi + 1], cc = mIndex[fi + 2];
        const hn = hit.face.normal;
        const hd = sunlit([hit.point.x, hit.point.y, hit.point.z], [hn.x, hn.y, hn.z]);
        for (let c = 0; c < 3; c++) {
          const alb = (mergedAlbedo[a * 3 + c] + mergedAlbedo[b * 3 + c] + mergedAlbedo[cc * 3 + c]) / 3;
          const ambient = (LIGHTING.skyHorizon[c] + LIGHTING.skyZenith[c]) * 0.5 * LIGHTING.skyIntensity * LIGHTING.bounceSky;
          ind[c] += alb * (sunRadiance[c] * hd + ambient);
        }
      }
    }
    for (let c = 0; c < 3; c++) E[c] += ind[c] / samples;
    return E;
  }

  /**
   * Bakes the irradiance arriving at vertices [start, end) of a part into
   * `out` (linear RGB, unbounded). Albedo, exposure and tone mapping are
   * applied at runtime, so they can change without tracing rays again.
   */
  function bakeRange(part, start, end, out) {
    const { positions: pos, normals: nor, footprint, seedBase } = part;
    for (let i = start; i < end; i++) {
      const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      const n = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
      const E = radianceAt(p, n, i + seedBase, footprint);
      out[i * 3] = E[0]; out[i * 3 + 1] = E[1]; out[i * 3 + 2] = E[2];
    }
  }

  return { radianceAt, bakeRange };
}
