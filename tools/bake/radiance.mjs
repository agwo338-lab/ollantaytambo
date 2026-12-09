// The lighting kernel: irradiance at a surface point from the sun (soft,
// sampled over the vertex's footprint), the sky and one bounce. Shared by the
// bake's worker threads; everything it needs comes in as plain data so that
// each worker can rebuild it.

import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { createSky, LIGHTING } from './lighting.mjs';
import { skyRadianceFrom } from '../../src/shared/sky.js';
import { EMPTY, LIT, UNLIT } from './shadowfield.mjs';
const BOUNCE_CELL = 1; // m: bounce hits share their sun test per triangle and cell (bounceSun)
const INSIDE = 0.3; // m: a back face nearer than this along the sun ray means the sample is buried (bakeAtlas)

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
export function createKernel(scene, sun, samples, { bounceCache = true } = {}) {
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

  // The first surface a ray from a surface point meets. A back face close by
  // means the point is buried in another solid: where pieces of wall cross
  // at a slight angle, the buried piece shows through along the crossing
  // (depth ties) and in the wedges where it comes out in front, and would
  // show as shadowed and sky-less there. Its ray goes on from where it
  // leaves the solid, so the buried point takes the light of the surface
  // above it.
  function firstHit(origin, dir) {
    let hit = occluded(origin, dir);
    for (let k = 0; k < 3 && hit && hit.distance < INSIDE && hit.face.normal.x * dir[0] + hit.face.normal.y * dir[1] + hit.face.normal.z * dir[2] > 0; k++) {
      const q = hit.point;
      hit = occluded([q.x + dir[0] * 1e-3, q.y + dir[1] * 1e-3, q.z + dir[2] * 1e-3], dir);
    }
    return hit;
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
  // One pattern per sample count: parts may take fewer than `samples`.
  const patterns = new Map();
  const patternOf = (m) => {
    if (!patterns.has(m)) {
      patterns.set(m, Array.from({ length: m }, (_, i) => {
        const r = Math.sqrt((i + 0.5) / m);
        const a = i * golden;
        return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
      }));
    }
    return patterns.get(m);
  };

  // Sun visibility (n·S when lit, else 0) from p, offset by `bias` along n.
  const sunlit = (p, n, bias) => {
    const ndl = n[0] * S[0] + n[1] * S[1] + n[2] * S[2];
    if (ndl <= 0) return 0;
    const o = [p[0] + n[0] * bias, p[1] + n[1] * bias, p[2] + n[2] * bias];
    return firstHit(o, S) ? 0 : ndl;
  };
  // Hit points lie exactly on a face and use its own normal, so a small
  // offset suffices there.
  const HIT_BIAS = 0.02;

  // The sun on a surface a bounce ray meets. With `bounceCache` it is
  // decided once per triangle and BOUNCE_CELL-metre cell, from the cell's
  // centre projected onto the triangle's plane, and shared by every ray that
  // meets the triangle in that cell: bounce light is soft, and the saved
  // shadow rays are a fifth of the trace. The test point depends only on the
  // triangle and the cell, so the result does not depend on which vertex or
  // thread asked first. Measured on the town (2026-12-09): per-vertex error a
  // third of the sky sampling's own noise, bias under 1%.
  const bounceMemo = new Map(); // triangle → Map(cell → sun)
  let memoSize = 0;
  const AXIS = 2 ** 14, HALF = AXIS / 2;
  const bounceSun = (hit, hn) => {
    const n = [hn.x, hn.y, hn.z];
    if (!bounceCache) return sunlit([hit.point.x, hit.point.y, hit.point.z], n, HIT_BIAS);
    if (n[0] * S[0] + n[1] * S[1] + n[2] * S[2] <= 0) return 0;
    const C = BOUNCE_CELL;
    const cx = Math.floor(hit.point.x / C), cy = Math.floor(hit.point.y / C), cz = Math.floor(hit.point.z / C);
    const test = () => {
      const q = [(cx + 0.5) * C, (cy + 0.5) * C, (cz + 0.5) * C];
      const dd = (q[0] - hit.point.x) * n[0] + (q[1] - hit.point.y) * n[1] + (q[2] - hit.point.z) * n[2];
      return sunlit([q[0] - n[0] * dd, q[1] - n[1] * dd, q[2] - n[2] * dd], n, HIT_BIAS);
    };
    if (Math.abs(cx) >= HALF || Math.abs(cz) >= HALF || cy < 0 || cy >= AXIS) return test();
    const key = ((cx + HALF) * AXIS + cy) * AXIS + (cz + HALF); // exact: 42 bits
    let cells = bounceMemo.get(hit.faceIndex);
    if (!cells) bounceMemo.set(hit.faceIndex, (cells = new Map()));
    let v = cells.get(key);
    if (v === undefined) {
      v = test();
      if (++memoSize > 1e6) { bounceMemo.clear(); memoSize = 0; } // about 100 MB per worker
      cells.set(key, v);
    }
    return v;
  };

  const sky = [0, 0, 0];
  const skyModel = createSky(S);
  /**
   * Light arriving at a vertex: `direct` is the sun's n·S averaged over the
   * vertex's footprint with shadowing (skipped when `withSun` is false),
   * `ndl` the unshadowed n·S, `indirect` the sky and one-bounce irradiance.
   */
  function lightAt(p, n, seed, footprint, bias, withSun, m = samples, skyFootprint = 0) {
    const pattern = patternOf(m);
    // Tangent frame, rotated by a per-vertex angle.
    const t = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let tx = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
    const tl = Math.hypot(...tx); tx = tx.map((v) => v / tl);
    const ty = [n[1] * tx[2] - n[2] * tx[1], n[2] * tx[0] - n[0] * tx[2], n[0] * tx[1] - n[1] * tx[0]];
    const rot = hash(seed) * Math.PI * 2;
    const cr = Math.cos(rot), sr = Math.sin(rot);

    // Direct sun, averaged over the vertex's footprint on its tangent plane.
    let direct = 0;
    if (withSun) {
      for (let k = 0; k < LIGHTING.sunSamples; k++) {
        const r = k === 0 ? 0 : footprint;
        const a = rot + (k * Math.PI * 2) / Math.max(1, LIGHTING.sunSamples - 1);
        const u = r * Math.cos(a), v = r * Math.sin(a);
        if (r === 0) { direct += sunlit(p, n, bias); continue; }
        const q = projectToSurface([0, 1, 2].map((c) => p[c] + tx[c] * u + ty[c] * v), n, footprint);
        direct += sunlit(q.p, q.n, bias);
      }
      direct /= LIGHTING.sunSamples;
    }
    const o = [p[0] + n[0] * bias, p[1] + n[1] * bias, p[2] + n[2] * bias];

    const ind = [0, 0, 0];
    // With `skyFootprint`, each sky ray starts from its own point on a disc
    // of that radius on the tangent plane, if that point is in the open
    // space the vertex faces (reachable from it unobstructed): the vertex
    // then carries the sky its triangles see on average, rather than that of
    // a crease (a wall head under its cap, a wall under an eave), which the
    // triangles would spread over metres.
    const skyRay = (k) => {
      const [u0, v0, w] = pattern[k];
      const u = u0 * cr - v0 * sr, v = u0 * sr + v0 * cr;
      const d = [0, 1, 2].map((c) => tx[c] * u + ty[c] * v + n[c] * w);
      const hit = firstHitFrom(k, d);
      if (!hit) {
        // Cosine-weighted directions: irradiance is π times the mean radiance.
        skyRadianceFrom(skyModel.model, d, sky);
        for (let c = 0; c < 3; c++) ind[c] += Math.PI * sky[c];
        return;
      }
      // One bounce: the hit surface reflects albedo/π of its direct sun
      // plus a flat estimate of its own skylight (times π, as above).
      const fi = hit.faceIndex * 3;
      const a = mIndex[fi], b = mIndex[fi + 1], cc = mIndex[fi + 2];
      const hn = hit.face.normal;
      const hd = bounceSun(hit, hn);
      for (let c = 0; c < 3; c++) {
        const alb = (mergedAlbedo[a * 3 + c] + mergedAlbedo[b * 3 + c] + mergedAlbedo[cc * 3 + c]) / 3;
        const ambient = skyModel.horizontal[c] * LIGHTING.bounceSky;
        ind[c] += alb * (sunRadiance[c] * hd + ambient);
      }
    };
    const firstHitFrom = (k, d) => {
      let from = o;
      if (skyFootprint > 0) {
        const r = skyFootprint * Math.sqrt(hash(seed * 131 + k * 7 + 1)), a = hash(seed * 137 + k * 11 + 3) * Math.PI * 2;
        const step = [0, 1, 2].map((c) => tx[c] * r * Math.cos(a) + ty[c] * r * Math.sin(a));
        if (!occluded(o, step.map((x) => x / r), 0, r)) from = o.map((x, c) => x + step[c]);
      }
      return firstHit(from, d);
    };
    for (let k = 0; k < m; k++) skyRay(k);
    const ndl = Math.max(0, n[0] * S[0] + n[1] * S[1] + n[2] * S[2]);
    return { direct, ndl, indirect: ind.map((x) => x / m) };
  }

  /**
   * Bakes vertices [start, end) of a part into `out`, 5 floats per vertex:
   * indirect RGB, shadowed direct n·S, unshadowed n·S. Vertices whose sun
   * comes from a shadow texture (`part.textured[i]`) skip the direct term.
   */
  function bakeVertices(part, start, end, out) {
    const { positions: pos, normals: nor, footprint, skyFootprint = 0, seedBase, bias, textured, samples: m = samples } = part;
    for (let i = start; i < end; i++) {
      const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      // A vertex of degenerate triangles only has no normal: light it as
      // facing up rather than leave its light undefined (it would be black).
      const nl = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      const n = nl > 1e-6 ? [nor[i * 3] / nl, nor[i * 3 + 1] / nl, nor[i * 3 + 2] / nl] : [0, 1, 0];
      const L = lightAt(p, n, i + seedBase, footprint, bias, !(textured && textured[i]), m, skyFootprint);
      out.set([...L.indirect, L.direct, L.ndl], i * 5);
    }
  }

  /**
   * Bakes texels [start, end) of a top-down sun-visibility texture: each
   * texel finds the part's uppermost surface by a ray down onto the part
   * alone, then tests the sun against the whole scene, on a k×k grid of
   * sub-samples. Writes 0–255 to `out`, or leaves 0 and marks `empty` where
   * the part has no surface.
   */
  const partBvhs = new Map();
  // Shadow-texture samples: k×k per texel, written to `out` on the sample grid
  // ((width·k) wide) as LIT, UNLIT or EMPTY (see shadowfield.mjs).
  function bakeTexels(tex, start, end, out) {
    let own = partBvhs.get(tex.part);
    if (!own) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(tex.positions, 3));
      g.setIndex(new THREE.BufferAttribute(tex.index, 1));
      own = new MeshBVH(g);
      partBvhs.set(tex.part, own);
    }
    // The top-down block sits at the texture's origin; the texture may be
    // wider (a sun atlas, bake/atlas.mjs).
    const { k, top, bias } = tex;
    const { x0, z0, texel, width } = tex.block;
    const W = tex.width * k;
    const down = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    for (let i = start; i < end; i++) {
      const cx = i % width, cz = Math.floor(i / width);
      for (let sz = 0; sz < k; sz++) {
        for (let sx = 0; sx < k; sx++) {
          const j = (cz * k + sz) * W + cx * k + sx;
          down.origin.set(x0 + (cx + (sx + 0.5) / k) * texel, top, z0 + (cz + (sz + 0.5) / k) * texel);
          const hit = own.raycastFirst(down, THREE.DoubleSide);
          if (!hit) { out[j] = EMPTY; continue; }
          const n = hit.face.normal;
          const p = [hit.point.x, hit.point.y, hit.point.z];
          const o = [p[0] + n.x * bias, p[1] + n.y * bias, p[2] + n.z * bias];
          out[j] = firstHit(o, S) ? UNLIT : LIT;
        }
      }
    }
  }

  /**
   * Bakes triangles [start, end) of a sun atlas: every sample whose centre
   * lies in a triangle (in the atlas's sample grid) tests the sun from the
   * matching point on the face. Samples no triangle covers stay EMPTY.
   */
  function bakeAtlas(tex, start, end, out) {
    const { k, atlasBias: bias, tris } = tex;
    const W = tex.width * k;
    const o = [0, 0, 0];
    for (let t = start; t < end; t++) {
      const f = t * 18;
      const ax = tris[f] * k, ay = tris[f + 1] * k, bx = tris[f + 2] * k, by = tris[f + 3] * k, cx = tris[f + 4] * k, cy = tris[f + 5] * k;
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(det) < 1e-12) continue;
      const nx = tris[f + 15], ny = tris[f + 16], nz = tris[f + 17];
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)), x1 = Math.ceil(Math.max(ax, bx, cx) - 0.5);
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)), y1 = Math.ceil(Math.max(ay, by, cy) - 0.5);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / det;
          const l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / det;
          const l3 = 1 - l1 - l2;
          if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
          for (let c = 0; c < 3; c++) o[c] = l1 * tris[f + 6 + c] + l2 * tris[f + 9 + c] + l3 * tris[f + 12 + c];
          o[0] += nx * bias; o[1] += ny * bias; o[2] += nz * bias;
          out[y * W + x] = firstHit(o, S) ? UNLIT : LIT;
        }
      }
    }
  }

  return { bakeVertices, bakeTexels, bakeAtlas };
}
