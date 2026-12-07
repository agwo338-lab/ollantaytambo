// Bakes the scene's lighting for the configured moment and writes
// public/baked/scene.glb: unlit meshes whose vertex colours carry the final
// lit, tone-mapped colour. The browser does no lighting at all.
//
//   node tools/bake.mjs               full bake
//   node tools/bake.mjs --quick       fewer sky samples, for iteration
//   node tools/bake.mjs --if-missing  bake only if the output does not exist

import { existsSync, mkdirSync } from 'node:fs';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMaterialsUnlit } from '@gltf-transform/extensions';
import { MOMENT, SITE } from '../src/shared/config.js';
import { jdFromJulianCalendar, sunAtApparentSolarTime } from '../src/shared/sun.js';
import { LIGHTING, skyRadiance, tonemap } from './bake/lighting.mjs';
import { terrainPart } from './bake/parts/terrain.mjs';
import { townParts } from './bake/parts/town.mjs';

const OUT = 'public/baked/scene.glb';
const args = new Set(process.argv.slice(2));
if (args.has('--if-missing') && existsSync(OUT)) process.exit(0);
const samples = args.has('--quick') ? 12 : LIGHTING.skySamples;

// Scene parts. Each is { name, geometry (indexed, with normals), albedo
// (Float32 RGB per vertex), collide, footprint (m) }. collide is 'ground'
// (walkable surface), 'solid' (also blocks sideways movement) or false.
// Add structures here as they are built.
const town = townParts();
const parts = [terrainPart({ hole: town.hole }), ...town.parts];
for (const p of parts) {
  console.log(`${p.name}: ${p.geometry.attributes.position.count} vertices, ${p.geometry.index.count / 3} triangles`);
}

// --- Sun -------------------------------------------------------------------
const jd0 = jdFromJulianCalendar(MOMENT.year, MOMENT.month, MOMENT.day);
const sun = sunAtApparentSolarTime({ jd0, solarHours: MOMENT.solarHours, ...SITE.origin });
const S = sun.direction;
console.log(`Sun: altitude ${sun.altitude.toFixed(2)}°, azimuth ${sun.azimuth.toFixed(2)}°`);
const sunRadiance = LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity);

// --- Occlusion structure over all parts -------------------------------------
const merged = mergeGeometries(parts.map((p) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', p.geometry.attributes.position);
  g.setIndex(p.geometry.index);
  return g;
}));
const mergedAlbedo = new Float32Array(merged.attributes.position.count * 3);
{
  let o = 0;
  for (const p of parts) { mergedAlbedo.set(p.albedo, o); o += p.albedo.length; }
}
const bvh = new MeshBVH(merged);
const ray = new THREE.Ray();
const mIndex = merged.index.array;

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
const hash = (i) => {
  let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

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
      const hnArr = [hn.x, hn.y, hn.z];
      const hp = [hit.point.x, hit.point.y, hit.point.z];
      const hd = sunlit(hp, hnArr);
      for (let c = 0; c < 3; c++) {
        const alb = (mergedAlbedo[a * 3 + c] + mergedAlbedo[b * 3 + c] + mergedAlbedo[cc * 3 + c]) / 3;
        const ambient = (LIGHTING.skyHorizon[c] + LIGHTING.skyZenith[c]) * 0.5 * LIGHTING.skyIntensity * 0.6;
        ind[c] += alb * (sunRadiance[c] * hd + ambient);
      }
    }
  }
  for (let c = 0; c < 3; c++) E[c] += ind[c] / samples;
  return E;
}

// --- Bake ------------------------------------------------------------------
const t0 = Date.now();
const baked = parts.map((part, pi) => {
  const pos = part.geometry.attributes.position.array;
  const nor = part.geometry.attributes.normal.array;
  const count = pos.length / 3;
  const colors = new Uint16Array(count * 3);
  for (let i = 0; i < count; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const n = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
    const E = radianceAt(p, n, i + pi * 1e7, part.footprint ?? 0);
    const out = tonemap([0, 1, 2].map((c) => part.albedo[i * 3 + c] * E[c]));
    for (let c = 0; c < 3; c++) colors[i * 3 + c] = Math.round(out[c] * 65535);
    if (i % 20000 === 0) process.stdout.write(`\r${part.name}: ${((i / count) * 100).toFixed(0)}%`);
  }
  process.stdout.write(`\r${part.name}: 100%\n`);
  return { part, colors };
});
console.log(`Baked in ${((Date.now() - t0) / 1000).toFixed(1)} s with ${samples} sky samples`);

// Display colours for the runtime sky dome and fog, through the same tonemap.
const skyAt = (d) => tonemap(skyRadiance(d, S));
const horizonDir = [S[0], 0, S[2]];
const hl = Math.hypot(...horizonDir) || 1;
const display = {
  zenith: skyAt([0, 1, 0]),
  horizon: skyAt([-horizonDir[0] / hl, 0, -horizonDir[2] / hl]),
  horizonSunward: skyAt([horizonDir[0] / hl, 0, horizonDir[2] / hl]),
  sunDisc: tonemap(sunRadiance.map((c) => c * 6)),
};

// --- Export ----------------------------------------------------------------
const doc = new Document();
const unlit = doc.createExtension(KHRMaterialsUnlit).setRequired(true);
const buffer = doc.createBuffer();
const material = doc.createMaterial('baked')
  .setExtension('KHR_materials_unlit', unlit.createUnlit())
  .setBaseColorFactor([1, 1, 1, 1]);
const scene = doc.createScene('ollantaytambo-1536');

for (const { part, colors } of baked) {
  const g = part.geometry;
  const prim = doc.createPrimitive()
    .setMaterial(material)
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setBuffer(buffer)
      .setArray(new Float32Array(g.attributes.position.array)))
    .setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setBuffer(buffer)
      .setArray(colors).setNormalized(true))
    .setIndices(doc.createAccessor().setType('SCALAR').setBuffer(buffer)
      .setArray(new Uint32Array(g.index.array)));
  const mesh = doc.createMesh(part.name).addPrimitive(prim);
  scene.addChild(doc.createNode(part.name).setMesh(mesh).setExtras({ collide: part.collide || false }));
}

scene.setExtras({
  moment: { ...MOMENT },
  sun: { altitude: sun.altitude, azimuth: sun.azimuth, direction: S },
  sky: display,
  origin: SITE.origin,
  spawn: town.spawn,
});

mkdirSync('public/baked', { recursive: true });
await new NodeIO().registerExtensions([KHRMaterialsUnlit]).write(OUT, doc);
console.log(`Wrote ${OUT}`);
