// Bakes the scene's lighting for the configured moment and writes
// baked/scene.glb: unlit meshes whose vertex colours carry the final lit,
// tone-mapped colour. The browser does no lighting at all.
//
//   node tools/bake.mjs                       full bake
//   node tools/bake.mjs --quick               fewer sky samples, for iteration
//   node tools/bake.mjs --if-stale            skip if inputs are unchanged since the last bake
//   node tools/bake.mjs --if-stale --strict   ...and treat a --quick bake as stale
//   node tools/bake.mjs --relight             trace rays even if cached irradiance fits
//   node tools/bake.mjs --threads=N           worker threads (default: all cores)
//
// Rays are traced only when geometry or lighting change. Irradiance is cached
// in baked/irradiance.bin, keyed on geometry and lighting; an albedo or
// exposure change reuses it and only re-exports (the bounce term then uses
// the previous albedo; --strict, as in `npm run build`, traces again).

import { createHash } from 'node:crypto';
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
import { LIGHTING, skyRadiance } from './bake/lighting.mjs';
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
// movement) or false. evidence is the part's STATUS key
// (src/shared/params/schema.js), stored in its nodes' extras. tile and step control export (see bake/export.mjs);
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

// --- Irradiance cache --------------------------------------------------------
const IRR = 'baked/irradiance.bin';
const IRR_META = 'baked/irradiance.json';
const digest = (feed) => { const h = createHash('sha256'); feed(h); return h.digest('hex').slice(0, 16); };
const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const { exposure, toe, ...tracedLighting } = LIGHTING; // runtime-only settings
const geometryKey = digest((h) => {
  h.update(readFileSync(new URL('./bake/radiance.mjs', import.meta.url)));
  h.update(JSON.stringify({ tracedLighting, sky: skyRadiance.toString(), S }));
  for (const p of parts) {
    h.update(`${p.name}|${p.footprint ?? 0}|`);
    h.update(bytes(p.geometry.attributes.position.array));
    h.update(bytes(p.geometry.attributes.normal.array));
    h.update(bytes(p.geometry.index.array));
  }
});
const albedoKey = digest((h) => { for (const p of parts) h.update(bytes(p.albedo)); });
const total = parts.reduce((s, p) => s + p.geometry.attributes.position.count, 0);

let irradiance = null; // one Float32Array per part
let tracedSamples = samples;
if (!args.has('--relight') && existsSync(IRR) && existsSync(IRR_META)) {
  const meta = JSON.parse(readFileSync(IRR_META, 'utf8'));
  const fits = meta.geometryKey === geometryKey && meta.samples >= samples
    && !(args.has('--strict') && meta.albedoKey !== albedoKey);
  if (fits) {
    const buf = readFileSync(IRR);
    const all = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    let o = 0;
    irradiance = parts.map((p) => { const n = p.geometry.attributes.position.count * 3; const a = all.subarray(o, o + n); o += n; return a; });
    tracedSamples = meta.samples;
    console.log(`Reusing traced irradiance (${meta.samples} sky samples${meta.albedoKey === albedoKey ? '' : '; bounce light from previous albedo'}).`);
  }
}

// --- Bake ------------------------------------------------------------------
// Vertices go out in batches from a shared counter, so fast and slow regions
// balance across workers. Seeds depend only on the vertex, so the result does
// not depend on the thread count.
if (!irradiance) {
  const merged = mergeGeometries(parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', p.geometry.attributes.position);
    g.setIndex(p.geometry.index);
    return g;
  }));
  const mergedAlbedo = new Float32Array(merged.attributes.position.count * 3);
  let o = 0;
  for (const p of parts) { mergedAlbedo.set(p.albedo, o); o += p.albedo.length; }
  const bvh = new MeshBVH(merged, { maxDepth: 64 });
  const scene = {
    positions: merged.attributes.position.array,
    index: merged.index.array,
    albedo: mergedAlbedo,
    bvh: MeshBVH.serialize(bvh, { cloneBuffers: false }),
  };
  const BATCH = 2048;
  const jobs = parts.map((p, pi) => ({
    positions: p.geometry.attributes.position.array,
    normals: p.geometry.attributes.normal.array,
    footprint: p.footprint ?? 0,
    seedBase: pi * 1e7,
    irradiance: new SharedArrayBuffer(p.geometry.attributes.position.count * 3 * 4),
  }));
  const batches = [];
  parts.forEach((p, pi) => {
    const count = p.geometry.attributes.position.count;
    for (let s = 0; s < count; s += BATCH) batches.push([pi, s, Math.min(count, s + BATCH)]);
  });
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
        process.stdout.write(`\rTracing ${((done / total) * 100).toFixed(0)}% of ${total} vertices`);
      }
    });
    w.on('error', reject);
    w.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`bake worker exited with ${code}`))));
  })));
  process.stdout.write('\n');
  console.log(`Traced in ${((Date.now() - t0) / 1000).toFixed(1)} s with ${samples} sky samples on ${threads} threads`);
  irradiance = jobs.map((j) => new Float32Array(j.irradiance));
  mkdirSync('baked', { recursive: true });
  const all = new Float32Array(total * 3);
  let off = 0;
  for (const a of irradiance) { all.set(a, off); off += a.length; }
  writeFileSync(IRR, bytes(all));
  writeFileSync(IRR_META, `${JSON.stringify({ geometryKey, albedoKey, samples }, null, 2)}\n`);
}

// --- Export ----------------------------------------------------------------
// Stored per vertex: albedo (linear, COLOR_0) and irradiance (_IRRADIANCE,
// divided by irradianceScale), both 16-bit normalized. The runtime shader
// multiplies them, adds fog and tone-maps with `exposure` and `toe`.
const toU16 = (a, scale) => {
  const out = new Uint16Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = Math.round(Math.min(1, Math.max(0, a[i] / scale)) * 65535);
  return out;
};
let peak = 0;
for (const a of irradiance) for (let i = 0; i < a.length; i++) if (a[i] > peak) peak = a[i];
const irradianceScale = Math.ceil(peak * 4) / 4 || 1;

// Sky and fog as radiance, tone-mapped at runtime like the ground.
const skyAt = (d) => skyRadiance(d, S, [0, 0, 0]);
const horizonDir = [S[0], 0, S[2]];
const hl = Math.hypot(...horizonDir) || 1;
const sky = {
  zenith: skyAt([0, 1, 0]),
  horizon: skyAt([-horizonDir[0] / hl, 0, -horizonDir[2] / hl]),
  horizonSunward: skyAt([horizonDir[0] / hl, 0, horizonDir[2] / hl]),
  sunDisc: LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity * 6),
};

mkdirSync('baked', { recursive: true });
const stats = await writeScene(OUT, parts.map((p, pi) => ({
  ...p,
  attributes: { COLOR_0: toU16(p.albedo, 1), _IRRADIANCE: toU16(irradiance[pi], irradianceScale) },
})), {
  moment: { ...MOMENT },
  sun: { altitude: sun.altitude, azimuth: sun.azimuth, direction: S },
  lighting: { exposure: LIGHTING.exposure, toe: LIGHTING.toe, irradianceScale },
  sky,
  origin: SITE.origin,
  spawn: town.spawn,
});
writeFileSync(META, `${JSON.stringify({ hash, quick: tracedSamples < LIGHTING.skySamples, samples: tracedSamples, builtAt: new Date().toISOString() }, null, 2)}\n`);
console.log(`Wrote ${OUT}: ${(statSync(OUT).size / 1e6).toFixed(1)} MB, ${stats.tiles} tiles` +
  (stats.floatTiles ? ` (${stats.floatTiles} unquantized)` : '') + `, total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
