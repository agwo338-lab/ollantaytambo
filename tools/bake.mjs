// Bakes the scene's lighting for each configured moment (MOMENTS in
// src/shared/config.js). Writes baked/<moment>/<group>.glb, meshes carrying
// albedo, traced light and shadow textures for the runtime shader
// (src/render/bakedMaterial.js), and baked/manifest.json, which lists the
// moments, their files in load order and their lighting and sky.
//
//   node tools/bake.mjs                       full bake
//   node tools/bake.mjs --quick               fewer sky samples, for iteration
//   node tools/bake.mjs --if-stale            skip if inputs are unchanged since the last bake
//   node tools/bake.mjs --if-stale --strict   ...and treat a --quick bake as stale
//   node tools/bake.mjs --relight             trace rays even if cached irradiance fits
//   node tools/bake.mjs --threads=N           worker threads (default: all cores the CPU quota allows)
//
// Rays are traced only when geometry or lighting change. Traced light is cached
// in baked/<moment>/light.bin, keyed on geometry and lighting; an albedo or
// exposure change reuses it and only re-exports (the bounce term then uses
// the previous albedo; --strict, as in `npm run build`, traces again).

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism, totalmem } from 'node:os';
import { Worker } from 'node:worker_threads';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';
import { MOMENTS, SITE } from '../src/shared/config.js';
import { jdFromJulianCalendar, sunAtApparentSolarTime } from '../src/shared/sun.js';
import { inputHash } from './bake/cache.mjs';
import { writeScene } from './bake/export.mjs';
import { encodeGreyPng } from './bake/png.mjs';
import { shadowField } from './bake/shadowfield.mjs';
import { createSky, LIGHTING } from './bake/lighting.mjs';
import { skyRadianceFrom, skyUniforms } from '../src/shared/sky.js';
import { terrainParts } from './bake/parts/terrain.mjs';
import { loadFeatures } from './bake/features.mjs';
import { surveyedParts } from './bake/parts/surveyed.mjs';
import { townParts } from './bake/parts/town.mjs';
import { lifePart } from './bake/parts/life.mjs';
import { vegetationPart } from './bake/parts/vegetation.mjs';

const MANIFEST = 'baked/manifest.json';
const argv = process.argv.slice(2);
const args = new Set(argv);
const quick = args.has('--quick');
const samples = quick ? 12 : LIGHTING.skySamples;
const threads = Number(argv.find((a) => a.startsWith('--threads='))?.split('=')[1]) || cpuLimit();

/**
 * Cores the process may use: the CPU quota of its cgroup where one is set
 * (v2 cpu.max, else v1 cfs quota: build containers such as Vercel's report
 * the host's cores), else all. BAKE_THREADS overrides.
 */
function cpuLimit() {
  if (process.env.BAKE_THREADS) return Math.max(1, Number(process.env.BAKE_THREADS));
  const cores = availableParallelism();
  const read = (p) => { try { return readFileSync(p, 'utf8').trim(); } catch { return null; } };
  let quota = null;
  const v2 = read('/sys/fs/cgroup/cpu.max');
  if (v2) {
    const [q, period] = v2.split(/\s+/);
    if (q !== 'max') quota = Number(q) / Number(period);
  } else {
    for (const dir of ['/sys/fs/cgroup/cpu', '/sys/fs/cgroup/cpu,cpuacct']) {
      const q = Number(read(`${dir}/cpu.cfs_quota_us`)), period = Number(read(`${dir}/cpu.cfs_period_us`));
      if (q > 0 && period > 0) { quota = q / period; break; }
    }
  }
  const n = quota ? Math.max(1, Math.min(cores, Math.floor(quota))) : cores;
  console.log(`CPU: ${cores} cores reported, cgroup quota ${quota ?? 'none'}, ${n} usable; memory ${(totalmem() / 2 ** 30).toFixed(1)} GB`);
  return n;
}

const hash = inputHash();
if (args.has('--if-stale') && existsSync(MANIFEST)) {
  const last = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  const complete = last.moments?.every((m) => m.groups.every((g) => existsSync(`baked/${g.file}`)));
  if (complete && last.hash === hash && !(args.has('--strict') && last.quick)) {
    console.log(`Bake is up to date (${hash}${last.quick ? ', quick' : ''}).`);
    process.exit(0);
  }
}
const t0 = Date.now();

// Scene parts. Each is { name, label, article, geometry (indexed, with
// normals), albedo (Float32 RGB per vertex), collide, evidence, footprint (m),
// features?, bias? (m), sunTexture?, tile? (m), step? }.
// - label, article: the name the viewer shows for the part and the
//   encyclopedia article (file name without .md) it links to.
// - collide: 'ground' (walkable surface), 'solid' (also blocks sideways
//   movement) or false.
// - evidence: the part's STATUS key (src/shared/params/schema.js), stored in
//   its nodes' extras.
// - features { keys, ids }: for parts built from feature layers, the feature
//   each vertex comes from: ids (Uint16 per vertex) index `keys`, feature
//   keys (`layer:id`) or inline entries for generated features (street
//   channels); key null, and parts without `features`, stand for the part
//   itself. The bake turns these into the scene's feature table.
// - bias: ray origin offset along the normal; small for flat-shaded
//   buildings, larger for coarse smooth-shaded terrain (default
//   LIGHTING.bias).
// - sky: share of the bake's sky rays its vertices take (default 1). Small,
//   dense or busy parts (people, objects, trees, timbers) take fewer: their
//   noise does not show, and they are much of the trace's cost.
// - sunTexture { texel (m), k (k×k samples per texel) }: direct sun on the
//   part's upward faces comes from a top-down shadow texture at this
//   resolution instead of from the vertices, for sharp shadows. The texture
//   stores a signed distance to the shadow edge (bake/shadowfield.mjs).
// - tile, step: export (see bake/export.mjs); parts that meet at a seam
//   must share a step.
// Add structures here as they are built.
// Parts are written in groups, one file each, which the viewer loads in this
// order: it starts once the groups marked `required` are in.
const GROUPS = [
  { name: 'terrain', required: true },
  { name: 'town', required: true },
  { name: 'vegetation', required: false },
  { name: 'life', required: false },
];
const GROUND_STEP = [0.02, 0.02, 0.02];
// Simplified levels per tile (tools/bake/export.mjs): beyond `far` metres
// from a tile's bounds the viewer draws a level whose error stays under about
// half a pixel at that distance (1280×720, 70° field of view). Town tiles are
// 50 m so that the full detail is drawn only close by.
const LOD = {
  town: [{ far: 60, error: 0.03 }, { far: 250, error: 0.12 }],
  vegetation: [{ far: 150, error: 0.08 }, { far: 600, error: 0.3 }],
};
// Build order follows data/features/README.md: the terrain loads the edited
// ground; the surveyed structures and the claims-aware typology stand on it.
const anchors = [];
const surveyed = surveyedParts({ anchors });
const town = townParts({ anchors });
anchors.push(...town.anchors);
const life = lifePart(anchors, town.ground);
const parts = [
  ...terrainParts({ hole: town.hole }).map((p) => ({ ...p, tile: 1000, group: 'terrain' })),
  ...town.parts.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
  ...surveyed.map((p) => ({ tile: 50, ...p, group: 'town', lod: LOD.town })),
  { ...vegetationPart(), group: 'vegetation', lod: LOD.vegetation },
  ...(life ? [{ ...life, group: 'life' }] : []),
];
for (const p of parts) {
  if (p.collide === 'ground') p.step ??= GROUND_STEP;
  console.log(`${p.name}: ${p.geometry.attributes.position.count} vertices, ${p.geometry.index.count / 3} triangles`);
}

// --- Feature table ---------------------------------------------------------
// One entry per part and per feature that geometry came from; every vertex
// stores its entry's index (_FEATURE). The viewer names what the crosshair
// rests on and colours the evidence overlay from this table.
const featureTable = [];
const featureIndex = new Map();
const featureByKey = new Map(loadFeatures().features.map((f) => [f.key, f]));
const tableEntry = (key, make) => {
  if (!featureIndex.has(key)) { featureIndex.set(key, featureTable.length); featureTable.push({ key, ...make() }); }
  return featureIndex.get(key);
};
const describeFeature = (f, part) => ({
  label: f.label, kind: f.kind, evidence: f.evidence, source: f.source, ref: f.ref, article: f.article ?? part.article ?? null,
  // Attributes the feature gives, each with its own status; the rest are typology.
  attributes: Object.fromEntries(Object.entries(f.attributes).map(([k, v]) => [k,
    v && typeof v === 'object' && 'value' in v ? { value: v.value, status: v.status } : { value: v, status: f.evidence }])),
});
const vertexFeatures = parts.map((p) => {
  const own = tableEntry(`part:${p.name}`, () => ({ label: p.label ?? p.name, kind: 'part', evidence: p.evidence ?? null, article: p.article ?? null }));
  const ids = new Uint16Array(p.geometry.attributes.position.count).fill(own);
  if (p.features) {
    // A key is null (the part), a feature key, or an entry described inline
    // ({ key, label, kind, evidence, source?, ref? }) for generated features.
    const map = p.features.keys.map((k) => (k === null ? own
      : typeof k === 'object' ? tableEntry(k.key, () => { const { key, ...rest } = k; return { article: p.article ?? null, ...rest }; })
      : tableEntry(k, () => describeFeature(featureByKey.get(k), p))));
    for (let i = 0; i < ids.length; i++) ids[i] = map[p.features.ids[i]];
  }
  return ids;
});
// Areas carry their outline (scene x, z pairs, cm), so the viewer can find
// the most specific place the player stands in and open its article (Q).
const PLACE_KINDS = new Set(['kancha', 'building', 'platform', 'street']);
for (const f of featureByKey.values()) {
  if (!f.ring || !PLACE_KINDS.has(f.kind)) continue;
  const entry = featureTable[tableEntry(f.key, () => describeFeature(f, {}))];
  entry.ring = f.ring.flatMap((p) => [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100]);
}
if (featureTable.length > 65535) throw new Error('feature table exceeds 16-bit ids');

/** Traces (or reuses) and writes one moment; returns its manifest entry. */
async function bakeMoment(MOMENT) {
  // --- Sun -------------------------------------------------------------------
  const jd0 = jdFromJulianCalendar(MOMENT.year, MOMENT.month, MOMENT.day);
  const sun = sunAtApparentSolarTime({ jd0, solarHours: MOMENT.solarHours, ...SITE.origin });
  const S = sun.direction;
  console.log(`${MOMENT.id}: sun altitude ${sun.altitude.toFixed(2)}°, azimuth ${sun.azimuth.toFixed(2)}°`);

  // --- Light cache -------------------------------------------------------------
  // Traced light (per-vertex sky, bounce and sun terms, and shadow textures) is
  // cached, keyed on geometry and lighting but not albedo, exposure or tone.
  const DIR = `baked/${MOMENT.id}`;
  mkdirSync(DIR, { recursive: true });
  const CACHE = `${DIR}/light.bin`;
  const CACHE_META = `${DIR}/light.json`;
  const digest = (feed) => { const h = createHash('sha256'); feed(h); return h.digest('hex').slice(0, 16); };
  const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const { exposure, toe, ...tracedLighting } = LIGHTING; // runtime-only settings
  const UP = 0.3; // faces with n.y above this take their sun from the texture

  // Shadow-texture layout: the part's x/z bounds on its texel grid.
  const textures = [];
  parts.forEach((p, pi) => {
    if (!p.sunTexture) return;
    const pos = p.geometry.attributes.position.array;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, top = -Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      minX = Math.min(minX, pos[i]); maxX = Math.max(maxX, pos[i]);
      minZ = Math.min(minZ, pos[i + 2]); maxZ = Math.max(maxZ, pos[i + 2]);
      top = Math.max(top, pos[i + 1]);
    }
    const { texel, k = 1 } = p.sunTexture;
    const x0 = Math.floor(minX / texel) * texel, z0 = Math.floor(minZ / texel) * texel;
    const width = Math.ceil((maxX - x0) / texel), height = Math.ceil((maxZ - z0) / texel);
    if (width > 4096 || height > 4096) throw new Error(`${p.name}: shadow texture ${width}×${height} exceeds 4096`);
    textures.push({ pi, part: p.name, x0, z0, texel, k, width, height, top: top + 1, bias: p.bias ?? LIGHTING.bias });
  });
  const textured = parts.map((p) => {
    if (!p.sunTexture) return null;
    const n = p.geometry.attributes.normal.array;
    const flags = new Uint8Array(n.length / 3);
    for (let i = 0; i < flags.length; i++) flags[i] = n[i * 3 + 1] > UP ? 1 : 0;
    return flags;
  });

  // Sky rays per vertex for a part: its `sky` share of the bake's count.
  const skyCount = (p) => Math.max(6, Math.round(samples * (p.sky ?? 1)));
  const geometryKey = digest((h) => {
    for (const f of ['radiance.mjs', 'shadowfield.mjs']) h.update(readFileSync(new URL(`./bake/${f}`, import.meta.url)));
    h.update(readFileSync(new URL('../src/shared/sky.js', import.meta.url)));
    h.update(JSON.stringify({ tracedLighting, S, UP }));
    for (const p of parts) {
      h.update(`${p.name}|${p.footprint ?? 0}|${p.bias ?? ''}|${p.sky ?? 1}|${JSON.stringify(p.sunTexture ?? null)}|`);
      h.update(bytes(p.geometry.attributes.position.array));
      h.update(bytes(p.geometry.attributes.normal.array));
      h.update(bytes(p.geometry.index.array));
    }
  });
  const albedoKey = digest((h) => { for (const p of parts) h.update(bytes(p.albedo)); });
  const total = parts.reduce((s, p) => s + p.geometry.attributes.position.count, 0);
  const totalTexels = textures.reduce((s, t) => s + t.width * t.height, 0);

  let light = null; // { vertices: Float32Array[] (5 per vertex), maps: Uint8Array[] }
  let tracedSamples = samples;
  if (!args.has('--relight') && existsSync(CACHE) && existsSync(CACHE_META)) {
    const meta = JSON.parse(readFileSync(CACHE_META, 'utf8'));
    const fits = meta.geometryKey === geometryKey && meta.samples >= samples
      && !(args.has('--strict') && meta.albedoKey !== albedoKey);
    if (fits) {
      const buf = readFileSync(CACHE);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      let o = 0;
      const vertices = parts.map((p) => { const n = p.geometry.attributes.position.count * 5; const a = new Float32Array(ab, o, n); o += n * 4; return a; });
      const maps = textures.map((t) => { const n = t.width * t.height; const a = new Uint8Array(ab, o, n); o += n; return a; });
      light = { vertices, maps };
      tracedSamples = meta.samples;
      console.log(`Reusing traced light (${meta.samples} sky samples${meta.albedoKey === albedoKey ? '' : '; bounce light from previous albedo'}).`);
    }
  }

  // --- Trace -------------------------------------------------------------------
  // Work goes out in batches from a shared counter, so fast and slow regions
  // balance across workers. Seeds depend only on the vertex, so the result does
  // not depend on the thread count.
  if (!light) {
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
    const jobs = parts.map((p, pi) => ({
      positions: p.geometry.attributes.position.array,
      normals: p.geometry.attributes.normal.array,
      footprint: p.footprint ?? 0,
      bias: p.bias ?? LIGHTING.bias,
      seedBase: pi * 1e7,
      samples: skyCount(p),
      textured: textured[pi],
      out: new SharedArrayBuffer(p.geometry.attributes.position.count * 5 * 4),
    }));
    const texJobs = textures.map((t) => ({
      ...t,
      positions: parts[t.pi].geometry.attributes.position.array,
      index: parts[t.pi].geometry.index.array,
      out: new SharedArrayBuffer(t.width * t.height * t.k * t.k),
    }));
    const batches = [];
    parts.forEach((p, pi) => {
      const count = p.geometry.attributes.position.count;
      for (let s = 0; s < count; s += 2048) batches.push(['v', pi, s, Math.min(count, s + 2048)]);
    });
    texJobs.forEach((t, ti) => {
      const count = t.width * t.height;
      for (let s = 0; s < count; s += 16384) batches.push(['t', ti, s, Math.min(count, s + 16384)]);
    });
    // Each worker holds its own copy of the scene and its BVH: never start
    // more than three quarters of the machine's memory can hold.
    const sceneBytes = scene.positions.byteLength + scene.index.byteLength + scene.albedo.byteLength
      + scene.bvh.roots.reduce((a, r) => a + r.byteLength, 0) + (scene.bvh.index?.byteLength ?? 0);
    const perWorker = 2 * sceneBytes + 64 * 2 ** 20;
    const fit = Math.max(1, Math.floor((0.75 * totalmem() - process.memoryUsage().rss) / perWorker));
    const workers = Math.min(threads, fit);
    if (workers < threads) console.log(`Memory allows ${workers} of ${threads} workers (${(perWorker / 2 ** 20).toFixed(0)} MB each).`);
    const counter = new SharedArrayBuffer(4);
    const done = { v: 0, t: 0 };
    const cost = new Map(); // thread-seconds per part and shadow texture
    let lastReport = 0;
    await Promise.all(Array.from({ length: workers }, () => new Promise((resolve, reject) => {
      const w = new Worker(new URL('./bake/worker.mjs', import.meta.url), {
        workerData: { scene, sun: S, samples, parts: jobs, textures: texJobs, batches, counter },
      });
      w.on('message', (m) => {
        done[m.kind] += m.done;
        const key = m.kind === 'v' ? parts[m.i].name : `${parts[texJobs[m.i].pi].name} (sun texture)`;
        cost.set(key, (cost.get(key) ?? 0) + m.ms / 1000);
        if (Date.now() - lastReport > 1000) {
          lastReport = Date.now();
          process.stdout.write(`\rTracing ${((done.v / total) * 100).toFixed(0)}% of ${total} vertices, ${((done.t / Math.max(1, totalTexels)) * 100).toFixed(0)}% of ${totalTexels} texels`);
        }
      });
      w.on('error', reject);
      w.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`bake worker exited with ${code}`))));
    })));
    process.stdout.write('\n');
    console.log(`Traced in ${((Date.now() - t0) / 1000).toFixed(1)} s with ${samples} sky samples on ${workers} threads`);
    const sum = [...cost.values()].reduce((a, b) => a + b, 0);
    console.log(`Trace cost (thread-seconds): ${[...cost].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(0)} (${((100 * v) / sum).toFixed(0)}%)`).join(', ')}`);
    const maps = texJobs.map((t) => shadowField(new Uint8Array(t.out), t.width, t.height, t.k));
    light = { vertices: jobs.map((j) => new Float32Array(j.out)), maps };
    writeFileSync(CACHE, Buffer.concat([...light.vertices.map(bytes), ...light.maps.map(bytes)]));
    writeFileSync(CACHE_META, `${JSON.stringify({ geometryKey, albedoKey, samples }, null, 2)}\n`);
  }

  // --- Export ----------------------------------------------------------------
  // Stored per vertex: albedo (COLOR_0, linear) and _IRRADIANCE (VEC4): RGB is
  // sky + bounce, plus the shadowed sun where the vertex carries it, divided by
  // irradianceScale; A is n·S for faces whose sun visibility comes from the
  // part's shadow texture. The runtime shader multiplies them out, adds fog
  // and tone-maps with `exposure` and `toe`.
  const sunRadiance = LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity);
  const irradiance = parts.map((p, pi) => {
    const L = light.vertices[pi];
    const n = p.geometry.attributes.position.count;
    const rgb = new Float32Array(n * 3), a = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const viaTexture = textured[pi]?.[i];
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = L[i * 5 + c] + (viaTexture ? 0 : sunRadiance[c] * L[i * 5 + 3]);
      a[i] = viaTexture ? L[i * 5 + 4] : 0;
    }
    return { rgb, a };
  });
  let peak = 0;
  for (const { rgb } of irradiance) for (let i = 0; i < rgb.length; i++) if (rgb[i] > peak) peak = rgb[i];
  const irradianceScale = Math.ceil(peak * 4) / 4 || 1;
  const u16 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 65535);
  const packIrradiance = ({ rgb, a }) => {
    const out = new Uint16Array(a.length * 4);
    for (let i = 0; i < a.length; i++) {
      for (let c = 0; c < 3; c++) out[i * 4 + c] = u16(rgb[i * 3 + c] / irradianceScale);
      out[i * 4 + 3] = u16(a[i]);
    }
    return out;
  };
  const packAlbedo = (alb) => Uint16Array.from(alb, u16);
  const sunMaps = parts.map((p, pi) => {
    const ti = textures.findIndex((t) => t.pi === pi);
    if (ti < 0) return null;
    const t = textures[ti];
    return { png: encodeGreyPng(light.maps[ti], t.width, t.height), bounds: [t.x0, t.z0, t.width * t.texel, t.height * t.texel] };
  });

  // Sky and fog as radiance, tone-mapped at runtime like the ground: the sky
  // model's uniforms for the dome, the horizon's mean radiance for fog.
  const skyModel = createSky(S).model;
  const horizon = [0, 0, 0];
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2;
    const r = skyRadianceFrom(skyModel, [Math.cos(a), 0, Math.sin(a)]);
    for (let c = 0; c < 3; c++) horizon[c] += r[c] / 64;
  }
  const sky = {
    model: skyUniforms(skyModel),
    horizon,
    sunDisc: LIGHTING.sunColor.map((c) => c * LIGHTING.sunIntensity * 6),
  };

  const files = [];
  for (const group of GROUPS) {
    const file = `${MOMENT.id}/${group.name}.glb`;
    const members = parts.map((p, pi) => ({ p, pi })).filter(({ p }) => p.group === group.name);
    const stats = await writeScene(`baked/${file}`, members.map(({ p, pi }) => ({
      ...p,
      attributes: {
        COLOR_0: packAlbedo(p.albedo), _IRRADIANCE: packIrradiance(irradiance[pi]),
        _FEATURE: { array: vertexFeatures[pi], normalized: false },
      },
      sunMap: sunMaps[pi],
    })), { moment: MOMENT.id, group: group.name });
    const size = statSync(`baked/${file}`).size;
    console.log(`Wrote baked/${file}: ${(size / 1e6).toFixed(1)} MB, ${stats.tiles} tiles, ${stats.triangles} triangles`
      + (stats.lodTriangles ? ` (+${stats.lodTriangles} in simplified levels)` : '') + (stats.floatTiles ? ` (${stats.floatTiles} unquantized)` : ''));
    files.push({ name: group.name, file, required: group.required, bytes: size });
  }
  return {
    id: MOMENT.id,
    moment: { ...MOMENT },
    sun: { altitude: sun.altitude, azimuth: sun.azimuth, direction: S },
    lighting: { exposure: LIGHTING.exposure, toe: LIGHTING.toe, irradianceScale, sunRadiance },
    sky,
    origin: SITE.origin,
    spawn: town.spawn,
    groups: files,
    samples: tracedSamples,
  };
}

const moments = [];
for (const m of MOMENTS) moments.push(await bakeMoment(m));
const quickBake = moments.some((m) => m.samples < LIGHTING.skySamples);
writeFileSync(`${MANIFEST}.tmp`, `${JSON.stringify({
  hash, quick: quickBake, builtAt: new Date().toISOString(), moments, features: featureTable,
}, null, 2)}\n`);
renameSync(`${MANIFEST}.tmp`, MANIFEST);
// Outputs of earlier layouts.
for (const f of ['baked/scene.glb', 'baked/scene.json', 'baked/light.bin', 'baked/light.json']) rmSync(f, { force: true });
console.log(`Wrote ${MANIFEST}, total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
