// Bakes the scene's lighting for the configured moment and writes
// baked/scene.glb: unlit meshes whose vertex colours carry the final lit,
// tone-mapped colour. The browser does no lighting at all.
//
//   node tools/bake.mjs                       full bake
//   node tools/bake.mjs --quick               fewer sky samples, for iteration
//   node tools/bake.mjs --if-stale            skip if inputs are unchanged since the last bake
//   node tools/bake.mjs --if-stale --strict   ...and treat a --quick bake as stale
//   node tools/bake.mjs --threads=N           worker threads (default: all cores)

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';
import { MOMENT, SITE } from '../src/shared/config.js';
import { jdFromJulianCalendar, sunAtApparentSolarTime } from '../src/shared/sun.js';
import { inputHash } from './bake/cache.mjs';
import { writeScene } from './bake/export.mjs';
import { LIGHTING, skyRadiance, tonemap } from './bake/lighting.mjs';
import { terrainParts } from './bake/parts/terrain.mjs';
import { townParts } from './bake/parts/town.mjs';
import { vegetationPart } from './bake/parts/vegetation.mjs';

const OUT = 'baked/scene.glb';
const META = 'baked/scene.json';
const argv = process.argv.slice(2);
const args = new Set(argv);
const quick = args.has('--quick');
const samples = quick ? 12 : LIGHTING.skySamples;
const threads = Number(argv.find((a) => a.startsWith('--threads='))?.split('=')[1]) || availableParallelism();

const hash = inputHash();
if (args.has('--if-stale') && existsSync(OUT) && existsSync(META)) {
  const last = JSON.parse(readFileSync(META, 'utf8'));
  if (last.hash === hash && !(args.has('--strict') && last.quick)) {
    console.log(`Bake is up to date (${hash}${last.quick ? ', quick' : ''}).`);
    process.exit(0);
  }
}
const t0 = Date.now();

// Scene parts. Each is { name, geometry (indexed, with normals), albedo
// (Float32 RGB per vertex), collide, footprint (m), tile? (m), step? }.
// collide is 'ground' (walkable surface), 'solid' (also blocks sideways
// movement) or false. tile and step control export (see bake/export.mjs);
// parts that meet at a seam must share a step. Add structures here as they
// are built.
const GROUND_STEP = [0.02, 0.02, 0.02];
const town = townParts();
const parts = [...terrainParts({ hole: town.hole }).map((p) => ({ ...p, tile: 1000 })), ...town.parts, vegetationPart()];
for (const p of parts) {
  if (p.collide === 'ground') p.step ??= GROUND_STEP;
  console.log(`${p.name}: ${p.geometry.attributes.position.count} vertices, ${p.geometry.index.count / 3} triangles`);
}

// --- Sun -------------------------------------------------------------------
const jd0 = jdFromJulianCalendar(MOMENT.year, MOMENT.month, MOMENT.day);
const sun = sunAtApparentSolarTime({ jd0, solarHours: MOMENT.solarHours, ...SITE.origin });
const S = sun.direction;
console.log(`Sun: altitude ${sun.altitude.toFixed(2)}°, azimuth ${sun.azimuth.toFixed(2)}°`);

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
const bvh = new MeshBVH(merged, { maxDepth: 64 });
const scene = {
  positions: merged.attributes.position.array,
  index: merged.index.array,
  albedo: mergedAlbedo,
  bvh: MeshBVH.serialize(bvh, { cloneBuffers: false }),
};

// --- Bake ------------------------------------------------------------------
// Vertices go out in batches from a shared counter, so fast and slow regions
// balance across workers. Seeds depend only on the vertex, so the result does
// not depend on the thread count.
const BATCH = 2048;
const jobs = parts.map((p, pi) => ({
  positions: p.geometry.attributes.position.array,
  normals: p.geometry.attributes.normal.array,
  albedo: p.albedo,
  footprint: p.footprint ?? 0,
  seedBase: pi * 1e7,
  colors: new SharedArrayBuffer(p.geometry.attributes.position.count * 3 * 2),
}));
const batches = [];
parts.forEach((p, pi) => {
  const count = p.geometry.attributes.position.count;
  for (let s = 0; s < count; s += BATCH) batches.push([pi, s, Math.min(count, s + BATCH)]);
});
const total = parts.reduce((s, p) => s + p.geometry.attributes.position.count, 0);
const counter = new SharedArrayBuffer(4);
let done = 0, lastReport = 0;
await Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
  const w = new Worker(new URL('./bake/worker.mjs', import.meta.url), {
    workerData: { scene, sun: S, samples, parts: jobs, batches, counter },
  });
  w.on('message', (m) => {
    done += m.done;
    if (Date.now() - lastReport > 1000 || done === total) {
      lastReport = Date.now();
      process.stdout.write(`\rBaking ${((done / total) * 100).toFixed(0)}% of ${total} vertices`);
    }
  });
  w.on('error', reject);
  w.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`bake worker exited with ${code}`))));
})));
process.stdout.write('\n');
console.log(`Baked in ${((Date.now() - t0) / 1000).toFixed(1)} s with ${samples} sky samples on ${threads} threads`);

// Display colours for the runtime sky dome and fog, through the same tonemap.
const skyAt = (d) => tonemap(skyRadiance(d, S));
const horizonDir = [S[0], 0, S[2]];
const hl = Math.hypot(...horizonDir) || 1;
const sunRadiance = LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity);
const display = {
  zenith: skyAt([0, 1, 0]),
  horizon: skyAt([-horizonDir[0] / hl, 0, -horizonDir[2] / hl]),
  horizonSunward: skyAt([horizonDir[0] / hl, 0, horizonDir[2] / hl]),
  sunDisc: tonemap(sunRadiance.map((c) => c * 6)),
};

// --- Export ----------------------------------------------------------------
mkdirSync('baked', { recursive: true });
const stats = await writeScene(OUT, parts.map((p, pi) => ({ ...p, colors: new Uint16Array(jobs[pi].colors) })), {
  moment: { ...MOMENT },
  sun: { altitude: sun.altitude, azimuth: sun.azimuth, direction: S },
  sky: display,
  origin: SITE.origin,
  spawn: town.spawn,
});
writeFileSync(META, `${JSON.stringify({ hash, quick, samples, builtAt: new Date().toISOString() }, null, 2)}\n`);
console.log(`Wrote ${OUT}: ${(statSync(OUT).size / 1e6).toFixed(1)} MB, ${stats.tiles} tiles` +
  (stats.floatTiles ? ` (${stats.floatTiles} unquantized)` : '') + `, total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
